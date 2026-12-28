"""Construct a ControlNet input tensor from FrameCue's COCO-18 sketch geometry."""

import torch

EDGES = (
    (1, 2),
    (1, 5),
    (2, 3),
    (3, 4),
    (5, 6),
    (6, 7),
    (1, 8),
    (8, 9),
    (9, 10),
    (1, 11),
    (11, 12),
    (12, 13),
    (1, 0),
    (0, 14),
    (14, 16),
    (0, 15),
    (15, 17),
)
COLORS = (
    (255, 0, 0),
    (255, 85, 0),
    (255, 170, 0),
    (255, 255, 0),
    (170, 255, 0),
    (85, 255, 0),
    (0, 255, 0),
    (0, 255, 85),
    (0, 255, 170),
    (0, 255, 255),
    (0, 170, 255),
    (0, 85, 255),
    (0, 0, 255),
    (85, 0, 255),
    (170, 0, 255),
    (255, 0, 255),
    (255, 0, 170),
    (255, 0, 85),
)


def condition(joints, width, height):
    if not isinstance(joints, list) or len(joints) != 18:
        raise ValueError("Expected an 18 joint sketch")
    points = []
    for pair in joints:
        if pair is None:
            points.append(None)
            continue
        if (
            not isinstance(pair, list)
            or len(pair) != 2
            or not all(type(v) is int and 0 <= v <= 10000 for v in pair)
        ):
            raise ValueError("Invalid joint")
        points.append((pair[0] * (width - 1) / 10000, pair[1] * (height - 1) / 10000))
    output = torch.zeros((3, height, width), dtype=torch.float32)
    rgb = torch.tensor(COLORS, dtype=torch.float32) / 255
    radius = max(2.5, min(width, height) / 108)

    def stroke(a, b, color, factor):
        if a is None or b is None:
            return
        x, y = a
        dx, dy = b[0] - x, b[1] - y
        x0 = max(0, int(min(x, b[0]) - radius))
        x1 = min(width, int(max(x, b[0]) + radius) + 2)
        y0 = max(0, int(min(y, b[1]) - radius))
        y1 = min(height, int(max(y, b[1]) + radius) + 2)
        cx = torch.arange(x0, x1, dtype=torch.float32)[None, :] - x
        cy = torch.arange(y0, y1, dtype=torch.float32)[:, None] - y
        t = ((cx * dx + cy * dy) / max(1e-6, dx * dx + dy * dy)).clamp(0, 1)
        mask = (cx - dx * t) ** 2 + (cy - dy * t) ** 2 <= radius**2
        area = output[:, y0:y1, x0:x1]
        area[:, mask] = color[:, None] * factor

    for i, (left, right) in enumerate(EDGES):
        stroke(points[left], points[right], rgb[i], 0.62)
    for i, point in enumerate(points):
        stroke(point, point, rgb[i], 1.0)
    if not torch.any(output):
        raise ValueError("Pose outside the frame")
    return output.unsqueeze(0)
