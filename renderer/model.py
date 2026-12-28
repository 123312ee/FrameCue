"""Local-only Stable Diffusion pipeline shared by training and the web worker."""

import os

os.environ.update(
    HF_HUB_OFFLINE="1",
    TRANSFORMERS_OFFLINE="1",
    HF_HUB_DISABLE_TELEMETRY="1",
    TOKENIZERS_PARALLELISM="false",
)

import torch
from diffusers import (
    AutoencoderKL,
    AutoencoderTiny,
    ControlNetModel,
    LCMScheduler,
    StableDiffusionControlNetPipeline,
    StableDiffusionPipeline,
)
from diffusers.pipelines.stable_diffusion.safety_checker import (
    StableDiffusionSafetyChecker,
)
from transformers import (
    CLIPImageProcessor,
    ViTForImageClassification,
    ViTImageProcessor,
)

from .adapter import check_adapter
from .fetch import verify

BASE = "Realistic_Vision_V6.0_NV_B1_fp16.safetensors"
LOCAL = dict(local_files_only=True)
SAFE = dict(local_files_only=True, use_safetensors=True)


def configure(threads=4):
    torch.set_num_threads(max(1, min(os.cpu_count() or 1, threads)))
    torch.set_num_interop_threads(1)


def load_base(root, *, device="cpu", pose=False):
    verify(root, pose)
    # x86 servers without AMX can be significantly faster and more accurate with FP32.
    dtype = torch.float16 if device == "cuda" else torch.float32
    config = root / "lcm"
    checker = StableDiffusionSafetyChecker.from_pretrained(
        config / "safety_checker", dtype=dtype, **SAFE
    )
    processor = CLIPImageProcessor.from_pretrained(
        config / "feature_extractor", **LOCAL
    )
    vae = AutoencoderKL.from_pretrained(root / "vae", torch_dtype=dtype, **SAFE)
    pipe = StableDiffusionPipeline.from_single_file(
        str(root / "rv" / BASE),
        config=str(config),
        torch_dtype=dtype,
        vae=vae,
        safety_checker=checker,
        feature_extractor=processor,
        **SAFE,
    )
    if pipe.safety_checker is not checker or pipe.feature_extractor is not processor:
        raise RuntimeError("Model safety components are unavailable")
    pipe.load_lora_weights(
        str(root / "lcmlora"),
        weight_name="pytorch_lora_weights.safetensors",
        adapter_name="fast",
        **LOCAL,
    )
    pipe.fuse_lora(safe_fusing=True)
    pipe.unload_lora_weights()
    pipe.scheduler = LCMScheduler.from_config(pipe.scheduler.config)
    pipe.unet.to(memory_format=torch.channels_last)
    pipe.vae.to(memory_format=torch.channels_last)
    pipe.set_progress_bar_config(disable=True)
    return pipe.to(device)


class Camera:
    def __init__(self, root, *, device="cpu", pose=False, adapter=None):
        if adapter:
            check_adapter(adapter)
        self.device = device
        self.pipe = pipe = load_base(root, device=device, pose=pose)
        self.vae = pipe.vae
        self.tiny = AutoencoderTiny.from_pretrained(
            root / "taesd", torch_dtype=pipe.unet.dtype, **SAFE
        ).to(device=device, memory_format=torch.channels_last)
        self.processor = ViTImageProcessor.from_pretrained(root / "guard", **LOCAL)
        self.guard = (
            ViTForImageClassification.from_pretrained(root / "guard", **SAFE)
            .eval()
            .to(device)
        )
        if self.guard.config.id2label != {0: "normal", 1: "nsfw"}:
            raise RuntimeError("Unexpected image classifier labels")
        self.adapted = adapter is not None
        if self.adapted:
            from .weights import attach

            attach(pipe, adapter)
        self.controlled = None
        if pose:
            controlnet = ControlNetModel.from_pretrained(
                root / "control", torch_dtype=pipe.unet.dtype, variant="fp16", **SAFE
            ).to(device=device, memory_format=torch.channels_last)
            self.controlled = StableDiffusionControlNetPipeline(
                vae=pipe.vae,
                text_encoder=pipe.text_encoder,
                tokenizer=pipe.tokenizer,
                unet=pipe.unet,
                controlnet=controlnet,
                scheduler=LCMScheduler.from_config(pipe.scheduler.config),
                safety_checker=pipe.safety_checker,
                feature_extractor=pipe.feature_extractor,
                requires_safety_checker=True,
            )
            self.controlled.set_progress_bar_config(disable=True)

    @torch.inference_mode()
    def approve(self, result):
        # Both checks have to succeed. A blocked image is never encoded or cached.
        if result.nsfw_content_detected is None or list(
            result.nsfw_content_detected
        ) != [False]:
            return False
        if len(result.images) != 1:
            return False
        values = self.processor(images=result.images[0], return_tensors="pt").to(
            self.device
        )
        scores = self.guard(**values).logits.float().softmax(-1)
        return tuple(scores.shape) == (1, 2) and scores[0, 0].item() > 0.95
