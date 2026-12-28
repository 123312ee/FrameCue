"""Rank-4 cross-attention adapter. Only the garment keys and values are trainable."""

import torch
from peft import LoraConfig, get_peft_model_state_dict, set_peft_model_state_dict
from safetensors import safe_open
from safetensors.torch import save_file

from .adapter import FORMAT, check_adapter

NAME = "tailor"
RANK = 4


def prepare(unet):
    unet.requires_grad_(False)
    unet.add_adapter(
        LoraConfig(
            r=RANK,
            lora_alpha=RANK,
            init_lora_weights="gaussian",
            target_modules=["attn2.to_k", "attn2.to_v"],
        ),
        adapter_name=NAME,
    )
    trainable = [v for v in unet.parameters() if v.requires_grad]
    if not trainable or sum(v.numel() for v in trainable) > 500000:
        raise ValueError("Unexpected trainable parameters")
    return trainable


def state(unet):
    return get_peft_model_state_dict(unet, adapter_name=NAME)


def save(unet, destination, metadata):
    weights = {
        key: value.detach().contiguous().cpu().float()
        for key, value in state(unet).items()
    }
    if not all(torch.isfinite(t).all() for t in weights.values()):
        raise ValueError("Non-finite weights")
    save_file(weights, destination, metadata={"format": FORMAT, **metadata})


def attach(pipe, path):
    check_adapter(path)
    unet = pipe.unet
    prepare(unet)
    expected = state(unet)
    with safe_open(path, framework="pt", device="cpu") as source:
        if (source.metadata() or {}).get("format") != FORMAT or set(
            source.keys()
        ) != set(expected):
            raise ValueError("Unsupported garment adapter")
        params = {key: source.get_tensor(key) for key in source.keys()}
    for key, value in params.items():
        if (
            value.dtype != torch.float32
            or value.shape != expected[key].shape
            or not torch.isfinite(value).all()
            or value.abs().max().item() > 4
        ):
            raise ValueError("Invalid adapter weights")
    loaded = set_peft_model_state_dict(unet, params, adapter_name=NAME)
    if loaded.unexpected_keys or any("lora_" in k for k in loaded.missing_keys):
        raise ValueError("Adapter does not match current backbone")
    unet.requires_grad_(False)
    unet.eval()
    unet.set_adapters([NAME], weights=[0.0])
