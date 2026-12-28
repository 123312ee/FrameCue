"""Single inference process. Local stdin/stdout only, no server or prompt log."""

import argparse
import base64
import io
import json
import queue
import sys
import threading
import time
from pathlib import Path

from .fetch import DEFAULT
from .prompt import phrases, prompt, valid


def emit(event, **data):
    print(json.dumps({"event": event, **data}, separators=(",", ":")), flush=True)


class Cancelled(Exception):
    pass


def render(cam, book, request, cancelled, progress, strength):
    from .model import torch
    from .skeleton import condition
    from .detail import face_window, sample, PyramidDecoder
    from .focus import GarmentGuide
    from .weights import NAME

    start = time.perf_counter()

    def check():
        if cancelled.is_set():
            raise Cancelled()

    check()
    plan = prompt(request, book, cam.pipe.tokenizer)
    use_pose = request["joints"] is not None
    pipe = cam.controlled if use_pose else cam.pipe
    if pipe is None:
        raise ValueError("Pose guide unavailable")
    pipe.vae = cam.tiny if request["pass"] == "quick" else cam.vae
    if request["adapt"] and not cam.adapted:
        raise ValueError("Adapter unavailable")
    if cam.adapted:
        pipe.unet.set_adapters([NAME], weights=[strength if request["adapt"] else 0.0])
    window = None
    decoder = pipe.vae
    guide = None

    def step_done(_pipe, index, _t, kwargs):
        check()
        progress("sampling", step=index + 1)
        if guide and index + 1 == plan["steps"]:
            guide.close()
        if window and index + 1 == plan["steps"]:
            detail = sample(
                pipe,
                kwargs["latents"],
                window,
                plan["portrait"],
                plan["negative"],
                request["seed"],
                check,
                lambda n: progress("sampling", step=plan["steps"] + n),
                plan["portraitSteps"],
            )
            pipe.vae = PyramidDecoder(decoder, cam.vae, detail, window)
        return kwargs

    w, h = plan["width"], plan["height"]
    kwargs = {}
    joints = None
    if use_pose:
        joints = request["joints"]
        if request["parts"]["frame"] == 1:
            # Leave room below ankle markers for the soles.
            joints = [
                None
                if pt is None
                else [5000 + round((pt[0] - 5000) * 0.95), round(pt[1] * 0.95 + 170)]
                for pt in joints
            ]
            if (
                request["view"] == "front"
                and request["parts"]["style"] != 4
                and request["parts"]["torso"] != 5
            ):
                window = face_window(joints, w, h)
        kwargs.update(
            image=condition(joints, w, h),
            controlnet_conditioning_scale=0.73,
            control_guidance_end=0.82,
        )
    if window:
        from .prompt import CAMERA, portrait_prompt

        description = portrait_prompt(request, book)
        if len(pipe.tokenizer(description, verbose=False).input_ids) > 77:
            # A long extension phrase can be used in the global semantic windows.
            # Avoid sending a cropped local prompt to the face sampler.
            window = None
        else:
            plan.update(
                portrait=description,
                portraitSteps=CAMERA["passes"][request["pass"]]["portraitSteps"],
            )
    progress("sampling", step=0, plan=plan)
    with torch.inference_mode():
        # Every global sampling step uses the entire prompt across its semantic windows.
        positive, negative = pipe.encode_prompt(
            prompt=plan["segments"],
            device=cam.device,
            num_images_per_prompt=1,
            do_classifier_free_guidance=True,
            negative_prompt=[plan["negative"]] * len(plan["segments"]),
        )
        check()
        try:
            if request["parts"]["frame"] != 3:
                guide = GarmentGuide(pipe, plan, request, book, joints)
            result = pipe(
                prompt_embeds=positive.flatten(0, 1).unsqueeze(0),
                negative_prompt_embeds=negative.flatten(0, 1).unsqueeze(0),
                width=w,
                height=h,
                generator=torch.Generator(device="cpu").manual_seed(request["seed"]),
                num_inference_steps=plan["steps"],
                guidance_scale=1.8,
                callback_on_step_end=step_done,
                **kwargs,
            )
        finally:
            if guide:
                guide.close()
            pipe.vae = decoder
        check()
        progress("checking")
        if not cam.approve(result):
            return None
        check()
        image = result.images[0]
        if image.size != (w, h) or image.mode != "RGB":
            raise ValueError("Unexpected output")
        png = io.BytesIO()
        image.save(png, format="PNG", compress_level=3)
        check()
        return {
            "png": base64.b64encode(png.getvalue()).decode("ascii"),
            "ms": round((time.perf_counter() - start) * 1000),
        }


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--model", type=Path, default=DEFAULT)
    cli.add_argument("--phrases", type=Path)
    cli.add_argument("--adapter", type=Path)
    cli.add_argument("--pose", action="store_true")
    cli.add_argument("--threads", type=int, default=4)
    cli.add_argument("--device", choices=("cpu", "cuda"), default="cpu")
    cli.add_argument("--strength", type=float, default=0.35)
    args = cli.parse_args()
    if not (0 < args.strength <= 1 and 1 <= args.threads <= 64):
        cli.error("Invalid inference settings")
    book = phrases(args.phrases)
    requests = queue.Queue(maxsize=2)
    flags = {}

    def read_commands():
        try:
            for line in sys.stdin:
                if len(line) > 8192:
                    del line
                    continue
                msg = json.loads(line)
                job = msg["id"]
                if msg.get("cancel"):
                    if job in flags:
                        flags[job].set()
                else:
                    stop = threading.Event()
                    flags[job] = stop
                    requests.put((job, msg["request"], stop))
                    del stop
                del msg, line, job
        finally:
            for flag in list(flags.values()):
                flag.set()
            requests.put(None)

    threading.Thread(target=read_commands, daemon=True).start()

    from .model import configure, Camera

    configure(args.threads)
    cam = Camera(args.model, device=args.device, pose=args.pose, adapter=args.adapter)
    emit("ready")
    while True:
        item = requests.get()
        if item is None:
            break
        job, data, stop = item
        try:
            if not valid(data, book):
                emit("invalid", id=job)
                continue

            def progress(event, **values):
                emit(event, id=job, **values)

            out = render(cam, book, data, stop, progress, args.strength)
            if stop.is_set():
                emit("cancelled", id=job)
            elif out is None:
                emit("blocked", id=job)
            else:
                emit("done", id=job, **out)
            out = None
        except Cancelled:
            emit("cancelled", id=job)
        except Exception as err:
            # Never print private content, user IDs or images to application logs.
            print(
                f"FrameCue renderer: {type(err).__name__}", file=sys.stderr, flush=True
            )
            emit("failed", id=job)
        finally:
            flags.pop(job, None)
            out = None
            del item, data, job, stop


if __name__ == "__main__":
    main()
