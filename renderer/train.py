"""Fit a small garment adapter from the four project-authored illustration atlases."""

import argparse
import hashlib
import json
import random
import shutil
import time
from pathlib import Path

from .fetch import DEFAULT, ROOT

ART = ROOT.parent / "art"
SEED = 71603
HOLDOUT = {"W": 8, "V": 5, "L": 3, "T": 8}


def output_directory(path):
    target = path.expanduser().resolve()
    if target.is_relative_to((ROOT.parent / "dist").resolve()):
        raise ValueError(
            "Keep trained weights and evaluations outside the public directory."
        )
    if target.exists() and (not target.is_dir() or any(target.iterdir())):
        raise ValueError("Use an empty output directory to preserve existing results.")
    return target


def training_data():
    """Take one snapshot of the public sheets and the exact captions to encode."""
    # No folder scan or arbitrary path supplied by a client. No reference photos.
    catalog = json.loads((ART / "phrases.json").read_text("utf-8"))["outfit"]
    manifest = (ROOT / "garments.lock.json").read_bytes()
    sources = json.loads(manifest)
    captions = {}
    for info in sources.values():
        for i in range(1, 8 * info["rows"] + 1):
            code = info["prefix"] + f"{i:02d}"
            captions[code] = (
                f"flat garment illustration of {catalog[code]}, plain light background"
            )
    canonical = json.dumps(
        captions, ensure_ascii=False, sort_keys=True, separators=(",", ":")
    ).encode("utf-8")
    inputs = {
        "captionsSha256": hashlib.sha256(canonical).hexdigest(),
        "garmentsLockSha256": hashlib.sha256(manifest).hexdigest(),
        "modelsLockSha256": hashlib.sha256(
            (ROOT / "models.lock.json").read_bytes()
        ).hexdigest(),
        "requirementsSha256": hashlib.sha256(
            (ROOT / "requirements.txt").read_bytes()
        ).hexdigest(),
    }
    return sources, captions, inputs


def training_inputs():
    """Compare a training record with this checkout without importing PyTorch."""
    return training_data()[2]


def batches(sources, captions):
    from torchvision.io import decode_image, ImageReadMode

    rng = random.Random(SEED)
    for file, info in sources.items():
        path = ROOT.parent / "assets" / file
        with path.open("rb") as handle:
            if hashlib.file_digest(handle, "sha256").hexdigest() != info["sha256"]:
                raise ValueError(f"Unverified training data in {file}")
        atlas = decode_image(str(path), mode=ImageReadMode.RGB)
        rows, prefix = info["rows"], info["prefix"]
        if tuple(atlas.shape) != (3, rows * 480, 8 * 360):
            raise ValueError("Unexpected atlas size")
        valid = set(rng.sample(range(rows * 8), HOLDOUT[prefix]))
        tiles = atlas.view(3, rows, 480, 8, 360).permute(1, 3, 0, 2, 4)
        for j in range(rows * 8):
            tile = tiles[j // 8, j % 8].float().unsqueeze(0) / 255
            code = prefix + f"{j + 1:02d}"
            yield code, captions[code], tile, j in valid


def encode(pipe, device, sources, captions):
    import torch
    import torch.nn.functional as F

    timer = time.perf_counter()
    samples = []
    for i, (code, words, x, holdout) in enumerate(batches(sources, captions)):
        # Weighted loss gives the flat color of the sheet very little influence.
        # Preprocessing acts on tensors only. The original artwork stays untouched.
        x = F.interpolate(
            x, size=(256, 192), mode="bilinear", align_corners=False, antialias=True
        )
        bg = x[:, :, :5, :5].mean((2, 3), keepdim=True)
        alpha = ((x - bg).abs().amax(1, keepdim=True) * 14).clamp(0, 1)
        mask = (F.avg_pool2d(alpha, 8) * 0.9 + 0.1).to(device)
        latents = pipe.vae.encode(
            (x.to(device) * 2 - 1).contiguous(memory_format=torch.channels_last)
        ).latent_dist.mode()
        latents = latents * pipe.vae.config.scaling_factor
        tokens = pipe.tokenizer(
            words, padding="max_length", max_length=77, return_tensors="pt"
        )
        if tokens.input_ids.shape[1] != 77:
            raise ValueError("Caption too long")
        emb = pipe.text_encoder(tokens.input_ids.to(device))[0]
        samples.append((code, holdout, latents, mask, emb))
        if i % 12 == 11:
            print(
                f"Encoded {i + 1}/144 in {time.perf_counter() - timer:.1f}s", flush=True
            )
    if (
        len(samples) != 144
        or len({s[0] for s in samples}) != 144
        or sum(a[1] for a in samples) != 24
    ):
        raise ValueError("Unexpected training split")
    return samples


def run(args):
    args.out = output_directory(args.out)
    sources, captions, inputs = training_data()
    from .model import configure, load_base, torch
    from .weights import prepare, save

    started = time.perf_counter()
    torch.manual_seed(SEED)
    configure(args.threads)
    args.out.mkdir(parents=True, exist_ok=True)
    pipe = load_base(args.model, device="cpu")
    with torch.no_grad():
        samples = encode(pipe, "cpu", sources, captions)
    train = [s for s in samples if not s[1]]
    valid = [s for s in samples if s[1]]
    unet = pipe.unet
    scheduler = pipe.scheduler
    del pipe
    params = prepare(unet)
    optimizer = torch.optim.AdamW(params, lr=args.rate, weight_decay=0.01)
    rng = random.Random(SEED)
    result = {
        "format": "framecue-evaluation/1",
        "inputs": inputs,
        "seed": SEED,
        "objective": "masked latent noise MSE on 24 held-out garment flats",
        "training": len(train),
        "holdout": [s[0] for s in valid],
        "parameters": sum(p.numel() for p in params),
        "learningRate": args.rate,
        "accumulation": 4,
        "rank": 4,
        "scores": [],
    }
    print(
        f"Training {result['parameters']:,} weights on {len(train)} illustrations",
        flush=True,
    )

    def loss(sample, generator):
        _, _, z, mask, context = sample
        noise = torch.randn(z.shape, generator=generator)
        t = torch.randint(60, 900, (1,), generator=generator)
        noisy = scheduler.add_noise(z, noise, t)
        pred = unet(noisy, t, encoder_hidden_states=context).sample
        return ((pred - noise).square() * mask).mean() / mask.mean()

    @torch.no_grad()
    def evaluate(epoch):
        unet.eval()
        g = torch.Generator().manual_seed(SEED + 1)
        errors = [float(loss(s, g)) for s in valid]
        err = sum(errors) / len(errors)
        if not 0 < err < 100:
            raise ValueError("Invalid validation loss")
        result["scores"].append({"epoch": epoch, "mean": err, "perItem": errors})
        result["elapsedSeconds"] = round(time.perf_counter() - started, 2)
        result["bestEpoch"] = min(result["scores"], key=lambda s: s["mean"])["epoch"]
        # Concurrent runs must not overwrite the first run's results.
        with (args.out / "evaluation.json").open(
            "x" if epoch == 0 else "w", encoding="utf-8"
        ) as output:
            output.write(json.dumps(result, indent=2) + "\n")
        print(
            f"Epoch {epoch}: holdout {err:.6f} at {result['elapsedSeconds']:.1f}s",
            flush=True,
        )
        return err

    baseline = evaluate(0)
    g = torch.Generator().manual_seed(SEED + 2)
    for epoch in range(1, args.epochs + 1):
        unet.train()
        rng.shuffle(train)
        optimizer.zero_grad(set_to_none=True)
        running = 0
        for n, sample in enumerate(train, start=1):
            step = loss(sample, g)
            (step / 4).backward()
            running += float(step.detach())
            if n % 4 == 0:
                torch.nn.utils.clip_grad_norm_(params, 1.0, error_if_nonfinite=True)
                optimizer.step()
                optimizer.zero_grad(set_to_none=True)
            if n % 12 == 0:
                print(
                    f"Epoch {epoch} / {n} of {len(train)} / loss {running / n:.5f} / {time.perf_counter() - started:.1f}s",
                    flush=True,
                )
        error = evaluate(epoch)
        file = args.out / f"epoch-{epoch}.safetensors"
        save(
            unet,
            file,
            {"samples": str(len(train)), "epoch": str(epoch), "validation": str(error)},
        )
        if result["bestEpoch"] == epoch:
            shutil.copyfile(file, args.out / "garments.safetensors")
    print(f"Baseline {baseline:.6f}. Selected epoch {result['bestEpoch']}.")
    if not result["bestEpoch"]:
        print("No improvement on holdout. Keep the base model.")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--model", type=Path, default=DEFAULT)
    cli.add_argument("--out", type=Path, default=DEFAULT.parent / "fit")
    cli.add_argument("--epochs", type=int, default=3, choices=range(1, 11))
    cli.add_argument("--rate", type=float, default=0.00015)
    cli.add_argument("--threads", type=int, default=4)
    args = cli.parse_args()
    try:
        run(args)
    except (ValueError, OSError) as err:
        cli.error(str(err))
