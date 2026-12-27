# Notices

FrameCue Studio is released under the Unlicense. Third-party components keep their own licenses. The public distribution contains no user uploads.

## Artwork and references

- clothes.png, coast.png, faces.png, heads.png, interiors.png, scenes.png and stories.png are original AI-generated examples of fictitious people, objects or settings, offered under the project license to the extent applicable.
- wardrobe.png, evening.png and lounge.png contain original garment illustrations. gestures.png contains original pose illustrations. Their drawing scripts, the card catalog and the prompt examples are distributed under the project license.
- sc01.jpg through sc40.jpg are photographs from Wikimedia Commons made available by their contributors under CC0 1.0. Individual authors, permanent source links, rendition URLs and file hashes are recorded in licenses/Scenes.md and licenses/Scenes.json. The standalone build embeds both files.
- The research links in the documentation are for reference only. Linked sites and materials remain the work of their respective authors.

## Runtime and models

- MediaPipe Tasks Vision runtime including WASM. Google, Apache-2.0. https://www.npmjs.com/package/@mediapipe/tasks-vision
- EfficientDet Lite0 int8. Google, Apache-2.0. https://huggingface.co/litert-community/MediaPipe-ObjectDetector-EfficientDet-Lite0
- Pose Landmarker Lite. Google, Apache-2.0. https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Lite
- Hand Landmarker. Google, Apache-2.0. https://huggingface.co/litert-community/MediaPipe-HandLandmarker-Full
- Lucide icons. Lucide contributors and Feather contributors, ISC and MIT.
- fflate. Arjun Barrett and contributors, MIT.

Runtime and model files are used unmodified. The source release downloads pinned public models during build. Model URLs and SHA-256 hashes appear in tools/prepare.mjs. License texts are included in licenses/. No claim of endorsement is made.
