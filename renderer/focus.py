"""Give garment, legwear and shoe words different spatial attention on a standing figure."""

from .prompt import SHOES, SOCKS, dressed


def ranges(plan, job, book, tokenizer):
    """Map complete clothing phrases into the CLIP windows actually being used."""
    parts = job["parts"]
    code = job["cards"]["outfit"]
    rear = job["view"] == "back" or parts["torso"] == 5
    names = {
        "clothes": dressed(book, code, parts, rear).removeprefix("wearing "),
        "socks": SOCKS[parts["hosiery"]],
        "shoes": SHOES[parts["shoes"]],
    }
    if parts["frame"] != 1:
        names["main"] = names["clothes"].split(" with ", 1)[0].split(",", 1)[0]

    def count(text):
        return len(tokenizer(text, verbose=False, add_special_tokens=False).input_ids)

    out = {k: [] for k in names}
    for i, text in enumerate(plan["segments"]):
        for k, name in names.items():
            if not name or name not in text:
                continue
            a, _, _ = text.rpartition(name)
            start = i * 77 + 1 + count(a)
            end = start + count(name)
            if end <= (i + 1) * 77 - 1:
                out[k].append((start, end))
    return out


class GarmentGuide:
    """Temporary attention bias on the conditional branch, with prompt- and job-local state."""

    def __init__(self, pipe, plan, job, book, joints):
        self.hooks = []
        self.cache = {}
        self.height = plan["height"] // 8
        self.width = plan["width"] // 8
        self.spans = ranges(plan, job, book, pipe.tokenizer)
        self.tokens = 77 * len(plan["segments"])

        def center(idx, fallback):
            if not joints:
                return fallback
            positions = [joints[i][1] for i in idx if joints[i] is not None]
            return sum(positions) / len(positions) / 10000 if positions else fallback

        guide = [
            (0.46, 0.95, 1.8),
            (0.25, 0.49, 0.91),
            (0.32, 0.64, 1.26),
            (0.64, 1.5, 3),
            (0.36, 0.8, 1.53),
        ][job["parts"]["frame"]]
        self.shoulders = center([2, 5], guide[0])
        self.hips = center([8, 11], guide[1])
        self.ankles = center([10, 13], guide[2])
        if not (self.shoulders + 0.08 < self.hips and self.hips + 0.18 < self.ankles):
            return
        try:
            for name, module in pipe.unet.named_modules():
                if name.endswith(".attn2"):
                    self.hooks.append(
                        module.register_forward_pre_hook(self.before, with_kwargs=True)
                    )
        except Exception:
            self.close()
            raise

    def close(self):
        for hook in self.hooks:
            hook.remove()
        self.hooks.clear()
        self.cache.clear()

    def before(self, module, inputs, kwargs):
        if not inputs or kwargs.get("attention_mask") is not None:
            return
        hidden = inputs[0]
        context = kwargs.get("encoder_hidden_states")
        if (
            hidden.ndim != 3
            or hidden.shape[0] != 2
            or context is None
            or context.shape[1] != self.tokens
        ):
            return
        h, w = self.height, self.width
        while h * w > hidden.shape[1]:
            h = (h + 1) // 2
            w = (w + 1) // 2
        if h * w != hidden.shape[1]:
            return
        key = h, w, module.heads
        if key not in self.cache:
            self.cache[key] = self.bias(h, w, module.heads, hidden)
        kwargs["attention_mask"] = self.cache[key]
        return inputs, kwargs

    def bias(self, h, w, heads, hidden):
        import torch

        y = (torch.arange(h, device=hidden.device, dtype=hidden.dtype) + 0.5) / h

        def above(edge):
            return torch.sigmoid((edge - y) * 28)

        values = {
            "clothes": 1.35
            * (1 - above(self.shoulders - 0.04))
            * above(self.hips + 0.16)
            - 0.25,
            "main": 0.58 * (1 - above(self.shoulders)) * above(self.hips + 0.12),
            "socks": 1.6
            - 5.5 * above(self.hips + 0.125)
            - 2 * (1 - above(self.ankles)),
            "shoes": 1.8 - 5.6 * above(self.ankles - 0.08),
        }
        mask = hidden.new_zeros((2, h, 1, self.tokens))
        for name, ranges in self.spans.items():
            for a, b in ranges:
                mask[1, :, :, a:b] += values[name][:, None, None]
        return (
            mask.expand(-1, -1, w, -1)
            .reshape(2, h * w, self.tokens)
            .repeat_interleave(heads, dim=0)
        )
