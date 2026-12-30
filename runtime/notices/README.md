# Windows components

Each component retains its upstream license. Executables run in separate processes.
FrameCue's own source license does not apply to third-party weights or engines.

| Component | Source | Included notice or source |
| --- | --- | --- |
| Node.js 22.24.0, x64 | https://nodejs.org/dist/v22.24.0/ | Node-LICENSE.txt |
| llama.cpp b13792, CPU x64 | https://github.com/ggml-org/llama.cpp/releases/tag/b13792 | llama-LICENSE.txt and writer/LICENSE-LLVM-OpenMP |
| 7-Zip console x64 26.06 | https://github.com/ip7z/7zip/releases/tag/26.06 | 7zip-LICENSE.txt, 7z2606-src.tar.xz |
| ComfyUI v0.50.0 | https://github.com/Comfy-Org/ComfyUI/releases/tag/v0.50.0 | ComfyUI-LICENSE.txt, ComfyUI-0.50.0-source.tar.gz |
| Qwen3-VL GGUF | https://huggingface.co/Qwen/Qwen3-VL-2B-Instruct-GGUF | Qwen-Apache-2.0.txt |
| Optional larger Qwen3-VL | https://huggingface.co/Qwen/Qwen3-VL-4B-Instruct-GGUF | Qwen-Apache-2.0.txt |

The ComfyUI portable archive, when present, is the unmodified NVIDIA distribution.
Its embedded Python packages carry their notices in python_embeded/Lib/site-packages.
Check binaries.json for release links, revisions, byte lengths and SHA-256.
Image checkpoint, ControlNet, VAE and LoRA sources and licenses are recorded
in service/renderer/models.lock.json and the upstream model cards.
Review upstream terms before redistribution or commercial use. The private package
may additionally contain personal images and locally generated work.
