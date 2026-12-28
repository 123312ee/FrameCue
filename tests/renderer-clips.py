"""Run the installed CLIP tokenizer across 5 variants of every public starter look."""

import argparse
from collections import Counter
import json
import os
from pathlib import Path
import re
import subprocess
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from renderer.fetch import DEFAULT
from renderer.prompt import phrases, prompt, portrait_prompt
from renderer.focus import ranges

root = Path(__file__).resolve().parents[1]


def verify(data, book, tokenizer):
    plan = prompt(data, book, tokenizer)
    assert plan["omitted"] == [] and 1 <= len(plan["segments"]) <= 3
    tokens = []
    for segment, n in zip(plan["segments"], plan["lengths"], strict=True):
        ids = tokenizer(segment, verbose=False).input_ids
        assert n + 2 == len(ids) <= 77
        assert "adult East Asian woman aged 22" in segment
        tokens.append(ids)
    assert len(tokenizer(plan["negative"], verbose=False).input_ids) <= 77
    if data["view"] != "back":
        assert book["face"][data["cards"]["face"]] in plan["text"]
    if data["parts"]["frame"] == 3:
        assert not re.search(
            r"\b(jeans|skirt|shorts|trousers|pants|heels|ankles|knees)\b",
            plan["text"],
            flags=re.I,
        )
    if data["parts"]["frame"] == 1 and data["view"] == "front":
        assert (
            len(tokenizer(portrait_prompt(data, book), verbose=False).input_ids) <= 77
        )
    focus = ranges(plan, data, book, tokenizer)
    assert len(focus["clothes"]) == len(tokens)
    for blocks in focus.values():
        for a, b in blocks:
            i = a // 77
            assert (
                i < len(tokens) and 1 <= a - 77 * i < b - 77 * i <= len(tokens[i]) - 1
            )
    return len(tokens)


def main():
    os.environ.update(
        HF_HUB_OFFLINE="1",
        TRANSFORMERS_OFFLINE="1",
        USE_TORCH="0",
        USE_TF="0",
        TRANSFORMERS_VERBOSITY="error",
    )
    from transformers import CLIPTokenizer

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", type=Path, default=DEFAULT)
    args = parser.parse_args()
    tokenizer = CLIPTokenizer.from_pretrained(
        args.model / "lcm" / "tokenizer", local_files_only=True
    )
    book = phrases()
    raw = subprocess.check_output(
        ["node", "--experimental-strip-types", "tests/clip-cases.mjs"], cwd=root
    )
    counts = Counter()
    for line in raw.splitlines():
        case = json.loads(line)
        try:
            counts[verify(case["data"], book, tokenizer)] += 1
        except Exception as error:
            raise AssertionError(
                f"Look {case['number']}, variant {case['label']}"
            ) from error
    assert counts.total() == 174 * 5
    print(f"{counts.total()} passed. CLIP windows per prompt {dict(counts)}")


if __name__ == "__main__":
    main()
