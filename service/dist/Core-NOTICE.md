# Notices

FrameCue Studio is released under the Unlicense. Third-party components keep their own licenses. The public distribution contains no user uploads.

## Artwork and references

- Real photographs and their associated layers under core/portraits/ are individually licensed. For per-file authors, sources, Creative Commons terms and modifications, see [the portrait credits](core/portraits/ATTRIBUTION.md) and index.jsonl. These terms also apply to distributed cutouts, skeletons, landmark data and action descriptions. The photographs are ordinary editorial pose references. They convey no endorsement or grant of personality rights.

- FrameCue 2.1 adds original wardrobe drawings, pose and hand parameter tables, and model thumbnails rendered with the FrameCue mesh renderer. The source is in art/ and src/. Private collections are separate from the source distribution.

- clothes.png, coast.png, faces.png, heads.png, interiors.png, scenes.png and stories.png are original AI-generated examples of fictitious people, objects or settings, offered under the project license to the extent applicable.
- wardrobe.png, evening.png, lounge.png, atelier.png and editorial.webp contain original garment illustrations. gestures.png contains original pose illustrations. Their drawing scripts, the card catalog and the prompt examples are distributed under the project license.
- assets/guide-park.png, assets/guide-413.png and assets/guide-430.png are fictional fashion photographs generated with ChatGPT image generation from the public FrameCue #425, #413 and #430 instructions, reference sheets, pose and depth maps. The inputs use public FrameCue artwork and selected CC0 views described below. assets/guide-425.zip, assets/guide-413.zip and assets/guide-430.zip retain the unmodified FrameCue input sets for these examples. See docs/production.md for the method and limitations.
- assets/ref-0.webp through assets/ref-131.webp are contact sheets of 2,015 image views from Shisei © 2026 The Shisei Authors (https://github.com/wquguru/shisei, revision 4ad9e43c96dafbeec74b453a58b83e3708aa617d). These images and original Shisei data are available under CC0 1.0. The sheets were resampled, padded where needed and re-encoded. See licenses/Shisei-CC0.txt and licenses/Shisei.json for terms, per-view paths and blob IDs. Third-party pose directory entries, titles and classifications are excluded. The FrameCue card text, grouping, rigging and prompt logic are independently authored.
- sc01.jpg through sc40.jpg are photographs from Wikimedia Commons made available by their contributors under CC0 1.0. Individual authors, permanent source links, rendition URLs and file hashes are recorded in licenses/Scenes.md and licenses/Scenes.json. The standalone build embeds both files.
- assets/trial-garnet.png, assets/trial-sunset.png and assets/trial-flowers.png were generated with the optional local renderer from public FrameCue looks T01, T09 and N18. docs/camera.png shows the first result in the studio. The subjects are fictional. The training report contains metrics for garment drawings only.
- assets/trial-teal.png and docs/teal-before.png show two interpretations of a fictional adult in public look 007 (W09, M01, SC05) before and after changing the outfit and scene descriptions. Both were generated locally with seed 18527. Neither image contains a user upload.
- The authored templates, pose directions, study descriptions and outfit pairings are included in art/. The via fields credit public posts used for visual research. Links do not grant rights to reuse those posts. The standard source build includes no downloaded post images or personal reference images.
- An optional private build can add a local reference book. Its photo-credits.txt identifies original AI studies and the sources of third-party images. Third-party images remain subject to their authors’ rights. The private book is excluded from the code license.
- The research links in the documentation are for reference only. Linked sites and materials remain the work of their respective authors.

## Runtime and models

- MediaPipe Tasks Vision runtime including WASM. Google, Apache-2.0. https://www.npmjs.com/package/@mediapipe/tasks-vision
- EfficientDet Lite0 int8. Google, Apache-2.0. https://huggingface.co/litert-community/MediaPipe-ObjectDetector-EfficientDet-Lite0
- Pose Landmarker Lite. Google, Apache-2.0. https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Lite
- MediaPipe SelfieMulticlass 256×256 image segmenter, float32 version 1. Google. https://ai.google.dev/edge/mediapipe/solutions/vision/image_segmenter#multiclass_selfie_segmentation
- Hand Landmarker. Google, Apache-2.0. https://huggingface.co/litert-community/MediaPipe-HandLandmarker-Full
- Lucide icons. Lucide contributors and Feather contributors, ISC and MIT.
- fflate. Arjun Barrett and contributors, MIT.

The browser analysis runtime and MediaPipe models are used unmodified. The source release downloads pinned public models during build. Model URLs and SHA-256 hashes appear in tools/prepare.mjs. License texts are included in licenses/. No claim of endorsement is made.

## Optional renderer

Running the renderer downloads additional models only through the explicit setup command. These weights and their derivatives keep their own terms. They are outside the public source and static downloads. Review the license and use conditions at each pinned source before installing. Releases do not include an inference account, hosted API access or a pretrained adapter.

- SG161222 / Realistic Vision V6.0 B1, CreativeML Open RAIL-M. https://huggingface.co/SG161222/Realistic_Vision_V6.0_B1_noVAE
- Lykon / DreamShaper 8 LCM, CreativeML Open RAIL-M. Only the SD 1.5 pipeline configurations, tokenizer, feature processor and safety checker are used. https://huggingface.co/Lykon/dreamshaper-8-lcm
- Stability AI / SD VAE ft-MSE, MIT. https://huggingface.co/stabilityai/sd-vae-ft-mse
- Latent Consistency / LCM-LoRA SD v1.5, OpenRAIL++. https://huggingface.co/latent-consistency/lcm-lora-sdv1-5
- madebyollin / TAESD, MIT. https://huggingface.co/madebyollin/taesd
- Falconsai / NSFW image detection, Apache-2.0. https://huggingface.co/Falconsai/nsfw_image_detection
- lllyasviel / ControlNet v1.1 OpenPose, OpenRAIL. https://huggingface.co/lllyasviel/control_v11p_sd15_openpose

Exact revisions, sizes and SHA-256 digests are listed in renderer/models.lock.json. The optional garment training corpus consists exclusively of the four FrameCue illustration atlases identified in renderer/garments.lock.json. Python dependencies in renderer/requirements.txt retain the licenses of their authors.

### OpenAI CLIP vocabulary

`art/clip-merges.json` contains the first 48,894 ranked merges from
[OpenAI CLIP](https://github.com/openai/CLIP/blob/main/clip/bpe_simple_vocab_16e6.txt.gz),
Git blob `7b5088a527f720063f044eb928eee315f63b2fc0`.
Copyright (c) 2021 OpenAI. MIT, [license here](licenses/OpenAI-CLIP.txt).
The offline estimator follows the CLIP tokenizer, excluding start/end tokens.
It does not run a neural network. Rebuild with `tools/clip-tokens.mjs`.

## Windows 2.1 upgrade

vision/matte.tflite is the unmodified Google MediaPipe SelfieMulticlass 256x256 float32 v1 image segmenter. [Apache-2.0](core/licenses/Apache-2.0.txt). [Model card](https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-Selfie-Multiclass).
