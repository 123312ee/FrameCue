"""Regional latent sampling for small faces in pose-guided full-length fashion shots."""

import math


def face_window(points, width, height):
    """Locate a tile from the same synthetic guide as ControlNet. No photo input."""
    if not points or any(points[i] is None for i in (0, 1, 14, 15)):
        return None

    def xy(i):
        return points[i][0] * width / 10000, points[i][1] * height / 10000

    nx, ny = xy(0)
    left, right = xy(14), xy(15)
    gap = math.dist(left, right)
    neck = math.dist((nx, ny), xy(1))
    if not 8 <= gap <= width * 0.18 or not 0.6 * gap < neck < gap * 5:
        return None
    scale = min(max(neck, 2 * gap), 3 * gap)
    x = (left[0] + right[0] + nx * 2) / 4
    y = (left[1] + right[1] + ny * 2) / 4
    side = min(width // 8, height // 8, max(12, 2 * round(scale * 3.0 / 16)))
    if side > 36 or not gap < x < width - gap or not gap < y < height - gap:
        return None
    x0 = min(max(round(x / 8 - side / 2), 0), width // 8 - side)
    y0 = min(max(round(y / 8 - side / 2), 0), height // 8 - side)
    return x0, y0, side, x - x0 * 8, y - y0 * 8, scale


def sample(
    pipe, latents, window, description, negative, seed, check, advance, step_count
):
    """Denoise one magnified facial latent tile within the current sampling pass."""
    import torch
    import torch.nn.functional as F
    from diffusers import LCMScheduler
    from diffusers.utils.torch_utils import randn_tensor

    left, top, size, x, y, radius = window
    src = latents[:, :, top : top + size, left : left + size]
    edge = 40 if step_count == 3 else 48
    detail = F.interpolate(src, size=(edge, edge), mode="bicubic", align_corners=False)
    schedule = LCMScheduler.from_config(pipe.scheduler.config)
    schedule.set_timesteps(num_inference_steps=step_count + 2, device=latents.device)
    schedule.set_begin_index(2)
    steps = schedule.timesteps[2:]
    pos, neg = pipe.encode_prompt(
        description, latents.device, 1, True, negative_prompt=negative
    )
    context = torch.cat([neg, pos])
    rng = torch.Generator(device="cpu").manual_seed(seed + 17137)
    noise = randn_tensor(
        detail.shape, generator=rng, device=detail.device, dtype=detail.dtype
    )
    detail = schedule.add_noise(detail, noise, steps[:1])
    for index, moment in enumerate(steps):
        check()
        advance(index)
        pair = schedule.scale_model_input(torch.cat([detail, detail]), moment)
        pred = pipe.unet(
            pair, moment, encoder_hidden_states=context, return_dict=False
        )[0]
        bg, fg = pred.chunk(2)
        guided = bg + 1.65 * (fg - bg)
        detail = schedule.step(
            guided, moment, detail, generator=rng, return_dict=False
        )[0]
    check()
    advance(len(steps))
    return detail


class PyramidDecoder:
    """Decode a detail tile and its surroundings at their own native sampling densities.

    Both scales are from this forward pass. Only the combined tensor enters the
    pipeline's image checks. The decoder does not accept images, file paths or text.
    """

    def __init__(self, base, high, detail, window):
        self.base = base
        self.high = high
        self.tile = detail
        self.window = window
        self.config = base.config

    def decode(self, latents, **kwargs):
        import torch
        import torch.nn.functional as F

        left, top, side, cx, cy, radius = self.window
        size = side * 8
        image = self.base.decode(latents, **kwargs)[0]
        dense = self.high.decode(
            self.tile / self.high.config.scaling_factor, return_dict=False
        )[0]
        values = F.interpolate(
            dense.float(),
            size=(size, size),
            mode="bicubic",
            align_corners=False,
            antialias=True,
        )
        axis = torch.arange(size, device=latents.device, dtype=torch.float32) + 0.5
        dist = (((axis - cx) / (0.8 * radius)) ** 2)[None, :] + (
            ((axis - cy) / (0.95 * radius)) ** 2
        )[:, None]
        weight = ((1 - dist) / 0.64).clamp(0, 1)
        weight = weight.square() * (3 - 2 * weight)
        part = image[:, :, top * 8 : top * 8 + size, left * 8 : left * 8 + size]
        part.copy_(torch.lerp(part, values.to(part), weight.to(part)))
        return (image,)
