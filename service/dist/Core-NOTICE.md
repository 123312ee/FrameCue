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
- Three.js 0.180.0 and GLTFLoader. Three.js authors, [MIT](licenses/Three.txt). The optional loader operates on local, self-contained GLBs. No third-party avatar is bundled.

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

<!-- portrait previews -->
### Portrait preview credits · 真人预览署名

The photographs in `art/portrait-picks.json` keep the licenses below. Each thumbnail was oriented for display, reduced to fit 440 × 520 px without cropping and encoded as WebP. Each derivative is offered under the same terms as its source. The software license does not replace those terms. Photographers and subjects do not endorse the project.

仅作普通摄影参考。下方编号链接到出处。缩略图按原方向显示、等比缩小并转为 WebP，逐张沿用原许可。人物肖像等其他权利另行确认。

| Source | Credit | License | Notes |
| --- | --- | --- | --- |
| [FC3A0A611AC2977BF0](<https://commons.wikimedia.org/wiki/File:Ayano-Aikawa1.jpg>) | ST-Kura | [CC BY-SA 4.0](<https://creativecommons.org/licenses/by-sa/4.0>) |  |
| [FC8BA51D348DE8D064](<https://commons.wikimedia.org/wiki/File:%E7%B1%B3%E6%81%A9_-_53872603889.jpg>) | 迷惘的人生 | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FC607F749FBB3728F0](<https://commons.wikimedia.org/wiki/File:Park_Min-young_at_the_2010_KBS_Drama_Acting_Awards_557.jpg>) | KIYOUNG KIM | [CC BY 2.0](<https://creativecommons.org/licenses/by/2.0>) | Flickr 摄影者原页许可链接与 Commons 复审记录一致。许可为 CC BY 2.0，保留署名与原图链接、许可及修改声明。仅作普通人像摄影编辑参考。 |
| [FC7C76C318A57F6E92](<https://commons.wikimedia.org/wiki/File:Joey_Thye.jpg>) | JayIpoh | [CC BY-SA 4.0](<https://creativecommons.org/licenses/by-sa/4.0>) |  |
| [FC3EC3FFD4BE1C8FDA](<https://commons.wikimedia.org/wiki/File:Ellyn_Ngai_20240915_Swimsuit.jpg>) | Will629 | [CC0](<https://creativecommons.org/publicdomain/zero/1.0/deed.en>) |  |
| [FC4737A8487E2CF6AA](<https://commons.wikimedia.org/wiki/File:IU_at_Arakara_festival,_20_May_2017_07.jpg>) | Yoon Min-hoo | [CC BY 4.0](<https://creativecommons.org/licenses/by/4.0>) |  |
| [FCF21C05F87ED93107](<https://commons.wikimedia.org/wiki/File:Cloud_Wan_20221210.jpg>) | Tombus20032000 | [CC BY-SA 4.0](<https://creativecommons.org/licenses/by-sa/4.0>) |  |
| [FCBD5E0FAB37016479](<https://commons.wikimedia.org/wiki/File:Son_Na-eun_at_Duoback_fansigning_event,_5_March_2016_01.jpg>) | HDPICS | [CC BY 4.0](<https://creativecommons.org/licenses/by/4.0>) | Commons 文件页已核实原发布站的许可。许可为 CC BY 4.0，保留署名与原图链接、许可及修改声明。仅作普通人像摄影编辑参考。 |
| [FC282ED8EA3598A53E](<https://commons.wikimedia.org/wiki/File:180722_Apink_%EC%BD%94%EC%97%91%EC%8A%A4_%EB%9D%BC%EC%9D%B4%EB%B8%8C%ED%94%84%EB%9D%BC%EC%9E%90_%ED%8C%AC%EC%8B%B8%EC%9D%B8%ED%9A%8C_(%EB%82%98%EC%9D%80)_2.jpg>) | Explicit | [CC BY-SA 4.0](<https://creativecommons.org/licenses/by-sa/4.0>) | Commons 原作者自有作品授权。许可为 CC BY-SA 4.0，保留署名与原图链接、许可及修改声明。衍生作品使用相同许可。仅作普通人像摄影编辑参考。 |
| [FC31717102169AB270](<https://commons.wikimedia.org/wiki/File:160305_%EB%93%80%EC%98%A4%EB%B0%B1_%ED%8C%AC%EC%82%AC%EC%9D%B8%ED%9A%8C_%EC%97%90%EC%9D%B4%ED%95%91%ED%81%AC_%EB%B0%95%EC%B4%88%EB%A1%B1_%EC%A7%81%EC%B0%8D.jpg>) | 2e0lskjaer | [CC BY 4.0](<https://creativecommons.org/licenses/by/4.0>) | Commons 文件页已核实原发布站的许可。许可为 CC BY 4.0，保留署名与原图链接、许可及修改声明。仅作普通人像摄影编辑参考。 |
| [FCE28ADBA17552B82D](<https://commons.wikimedia.org/wiki/File:%E5%90%B3%E5%80%A9%E6%80%A1@AUG_2023.jpg>) | Tonymc52 | [CC BY-SA 4.0](<https://creativecommons.org/licenses/by-sa/4.0>) |  |
| [FC18FFFAF9454E4E6F](<https://commons.wikimedia.org/wiki/File:Rain_Tree_Early_Summer_Free_Live_~Your_Place_is_Here~_(55378236529).jpg>) | Dick Thomas Johnson | [CC BY 4.0](<https://creativecommons.org/licenses/by/4.0>) |  |
| [FC51917D155127A822](<https://commons.wikimedia.org/wiki/File:Suzy_at_a_fansigning_event,_4_February_2017_01.jpg>) | Yoon Min-hoo | [CC BY 4.0](<https://creativecommons.org/licenses/by/4.0>) |  |
| [FCE18E47396D6FDC35](<https://commons.wikimedia.org/wiki/File:Son_Na-eun_at_Duoback_fansigning_event,_5_March_2016_03.jpg>) | HDPICS | [CC BY 4.0](<https://creativecommons.org/licenses/by/4.0>) | Commons 文件页已核实原发布站的许可。许可为 CC BY 4.0，保留署名与原图链接、许可及修改声明。仅作普通人像摄影编辑参考。 |
| [FC31279E0B2D6B2661](<https://commons.wikimedia.org/wiki/File:Son_Na-eun_at_Duoback_fansigning_event,_5_March_2016_04.jpg>) | HDPICS | [CC BY 4.0](<https://creativecommons.org/licenses/by/4.0>) | Commons 文件页已核实原发布站的许可。许可为 CC BY 4.0，保留署名与原图链接、许可及修改声明。仅作普通人像摄影编辑参考。 |
| [FC9A47DF98846BEC0A](<https://commons.wikimedia.org/wiki/File:Moon_Chae-won_in_2011_Korea_LifeStyle_Awards4.jpg>) | KIYOUNG KIM from Seoul, South Korea | [CC BY 2.0](<https://creativecommons.org/licenses/by/2.0>) | Flickr 摄影者原页许可链接与 Commons 复审记录一致。许可为 CC BY 2.0，保留署名与原图链接、许可及修改声明。仅作普通人像摄影编辑参考。 |
| [FC65783E887DF3F571](<https://commons.wikimedia.org/wiki/File:Park_Min-young_at_the_2010_KBS_Drama_Acting_Awards_562.jpg>) | KIYOUNG KIM | [CC BY 2.0](<https://creativecommons.org/licenses/by/2.0>) | Flickr 摄影者原页许可链接与 Commons 复审记录一致。许可为 CC BY 2.0，保留署名与原图链接、许可及修改声明。仅作普通人像摄影编辑参考。 |
| [FCC5AF6AE7D1C9AFF8](<https://commons.wikimedia.org/wiki/File:TOKYO_AUTO_SALON_2017_%EF%BC%88%E6%9D%B1%E4%BA%AC%E3%82%AA%E3%83%BC%E3%83%88%E3%82%B5%E3%83%AD%E3%83%B32017%EF%BC%89-262_(32286293316).jpg>) | TAKA@P.P.R.S | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FC1AA07EA8867A30F1](<https://commons.wikimedia.org/wiki/File:%E7%B1%B3%E6%81%A9_-_53831973800.jpg>) | 迷惘的人生 | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FC1289FA2C56B72198](<https://commons.wikimedia.org/wiki/File:%E7%B1%B3%E6%81%A9_-_54064181512.jpg>) | 迷惘的人生 | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FC42D82CA00909943A](<https://commons.wikimedia.org/wiki/File:Hannah_Quinlivan_by_%E5%BC%B5%E8%8A%AE.jpg>) | 張芮-塞席爾商米淩有限公司台灣分公司 | [CC BY-SA 4.0](<https://creativecommons.org/licenses/by-sa/4.0>) |  |
| [FCF873E6277D57030A](<https://commons.wikimedia.org/wiki/File:%E7%B1%B3%E6%81%A9_-_54005716250.jpg>) | 迷惘的人生 | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FC963F3030E1D8D587](<https://commons.wikimedia.org/wiki/File:YUS_3625.jpg>) | 雪米糍 | [CC BY-SA 4.0](<https://creativecommons.org/licenses/by-sa/4.0>) |  |
| [FC850211DA4EAA1330](<https://commons.wikimedia.org/wiki/File:%E7%B1%B3%E6%81%A9_-_54080737212.jpg>) | 迷惘的人生 | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FCFEBF707D9847E218](<https://commons.wikimedia.org/wiki/File:IU_at_a_fansigning_event_for_%22Palette%22,_Yeongdeungpo_Times_Square,_7_May_2017_05.jpg>) | Yoon Min-hoo | [CC BY 4.0](<https://creativecommons.org/licenses/by/4.0>) |  |
| [FCF5F5268DAF6934E5](<https://commons.wikimedia.org/wiki/File:%E7%B1%B3%E6%81%A9_-_54004075070.jpg>) | 迷惘的人生 | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FCE356DDF9B1832033](<https://commons.wikimedia.org/wiki/File:TOKYO_AUTO_SALON_2017_%EF%BC%88%E6%9D%B1%E4%BA%AC%E3%82%AA%E3%83%BC%E3%83%88%E3%82%B5%E3%83%AD%E3%83%B32017%EF%BC%89-45_(32203399271).jpg>) | TAKA@P.P.R.S | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FCDA0211164BC1A602](<https://commons.wikimedia.org/wiki/File:%E7%B1%B3%E6%81%A9_-_53881376352.jpg>) | 迷惘的人生 | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FC911B5AFA62327BC9](<https://commons.wikimedia.org/wiki/File:Moon_Chae-won_in_2011_Korea_LifeStyle_Awards2.jpg>) | KIYOUNG KIM from Seoul, South Korea | [CC BY 2.0](<https://creativecommons.org/licenses/by/2.0>) | Flickr 摄影者原页许可链接与 Commons 复审记录一致。许可为 CC BY 2.0，保留署名与原图链接、许可及修改声明。仅作普通人像摄影编辑参考。 |
| [FC75B05D624770D24C](<https://commons.wikimedia.org/wiki/File:Suzy_at_a_fansigning_event,_4_February_2017_03.jpg>) | Yoon Min-hoo | [CC BY 4.0](<https://creativecommons.org/licenses/by/4.0>) |  |
| [FCBBCEBB77CF0FD442](<https://commons.wikimedia.org/wiki/File:%E7%B1%B3%E6%81%A9_-_53849178434.jpg>) | 迷惘的人生 | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FCB1A8F9FE461A8932](<https://commons.wikimedia.org/wiki/File:Lee_Pa-Ni.jpg>) | KIYOUNG KIM | [CC BY 2.0](<https://creativecommons.org/licenses/by/2.0>) |  |
| [FC06D329FD7944F6EA](<https://commons.wikimedia.org/wiki/File:TOKYO_AUTO_SALON_2017_%EF%BC%88%E6%9D%B1%E4%BA%AC%E3%82%AA%E3%83%BC%E3%83%88%E3%82%B5%E3%83%AD%E3%83%B32017%EF%BC%89-138_(32324486845).jpg>) | TAKA@P.P.R.S | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FC4607B844B04B87B0](<https://commons.wikimedia.org/wiki/File:160213_%EC%84%9C%EB%93%A0%EC%96%B4%ED%83%9D_%ED%8C%AC%EB%AF%B8%ED%8C%85_%EC%97%90%EC%9D%B4%ED%95%91%ED%81%AC_02.jpg>) | Shaq | [CC BY 4.0](<https://creativecommons.org/licenses/by/4.0>) | Commons 文件页已核实原发布站的许可。许可为 CC BY 4.0，保留署名与原图链接、许可及修改声明。仅作普通人像摄影编辑参考。 |
| [FCEC6907E7C3B08A32](<https://commons.wikimedia.org/wiki/File:Sharon@ATVpromotion.jpg>) | Karman mat | [CC BY-SA 3.0](<https://creativecommons.org/licenses/by-sa/3.0>) |  |
| [FC77B27B570B214AD8](<https://commons.wikimedia.org/wiki/File:Rain_Tree_Early_Summer_Free_Live_~Your_Place_is_Here~_(55378182853).jpg>) | Dick Thomas Johnson | [CC BY 4.0](<https://creativecommons.org/licenses/by/4.0>) |  |
| [FCCB9C46309C6ABDCD](<https://commons.wikimedia.org/wiki/File:Suzy_at_a_fansigning_event,_4_February_2017_02.jpg>) | Yoon Min-hoo | [CC BY 4.0](<https://creativecommons.org/licenses/by/4.0>) |  |
| [FCE11AA2E688435ACF](<https://commons.wikimedia.org/wiki/File:Moon_Chae-won_in_2011_Korea_LifeStyle_Awards3.jpg>) | KIYOUNG KIM from Seoul, South Korea | [CC BY 2.0](<https://creativecommons.org/licenses/by/2.0>) | Flickr 摄影者原页许可链接与 Commons 复审记录一致。许可为 CC BY 2.0，保留署名与原图链接、许可及修改声明。仅作普通人像摄影编辑参考。 |
| [FC5EBE221A821ECFF7](<https://commons.wikimedia.org/wiki/File:Moon_Chae-won_in_2011_Korea_LifeStyle_Awards5.jpg>) | KIYOUNG KIM from Seoul, South Korea | [CC BY 2.0](<https://creativecommons.org/licenses/by/2.0>) | Flickr 摄影者原页许可链接与 Commons 复审记录一致。许可为 CC BY 2.0，保留署名与原图链接、许可及修改声明。仅作普通人像摄影编辑参考。 |
| [FCC5C3D80248265DEF](<https://commons.wikimedia.org/wiki/File:Park_Min-young_at_the_2010_KBS_Drama_Acting_Awards_561.jpg>) | KIYOUNG KIM | [CC BY 2.0](<https://creativecommons.org/licenses/by/2.0>) | Flickr 摄影者原页许可链接与 Commons 复审记录一致。许可为 CC BY 2.0，保留署名与原图链接、许可及修改声明。仅作普通人像摄影编辑参考。 |
| [FC2F9FB9FEDBE6D2A4](<https://commons.wikimedia.org/wiki/File:TOKYO_AUTO_SALON_2017_%EF%BC%88%E6%9D%B1%E4%BA%AC%E3%82%AA%E3%83%BC%E3%83%88%E3%82%B5%E3%83%AD%E3%83%B32017%EF%BC%89-43_(31512156133).jpg>) | TAKA@P.P.R.S | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FCA543C2D4E8179314](<https://commons.wikimedia.org/wiki/File:%E7%B1%B3%E6%81%A9_-_53872668415.jpg>) | 迷惘的人生 | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FC725A4737D4BB201E](<https://commons.wikimedia.org/wiki/File:%E7%B1%B3%E6%81%A9_-_53904148157.jpg>) | 迷惘的人生 | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FCDC73EF3924AA9F17](<https://commons.wikimedia.org/wiki/File:%E7%B1%B3%E6%81%A9_-_53936921821.jpg>) | 迷惘的人生 | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FC0A0D9208658795AA](<https://commons.wikimedia.org/wiki/File:%E7%B1%B3%E6%81%A9_-_53953248960.jpg>) | 迷惘的人生 | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FC7025B7F9D29794E1](<https://commons.wikimedia.org/wiki/File:%E7%B1%B3%E6%81%A9_-_54017390086.jpg>) | 迷惘的人生 | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FC3B58ACB61557A9FF](<https://commons.wikimedia.org/wiki/File:%E7%B1%B3%E6%81%A9_-_54038661707.jpg>) | 迷惘的人生 | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FC15B05E5B8B177E93](<https://commons.wikimedia.org/wiki/File:%E7%B1%B3%E6%81%A9_-_53992995615.jpg>) | 迷惘的人生 | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FC00E86404F87543C5](<https://commons.wikimedia.org/wiki/File:%E7%B1%B3%E6%81%A9_-_54057536792.jpg>) | 迷惘的人生 | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FC6D783AE55801EED7](<https://commons.wikimedia.org/wiki/File:%E7%B1%B3%E6%81%A9_-_53966099804.jpg>) | 迷惘的人生 | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FCA3CFBFA35298C2A7](<https://commons.wikimedia.org/wiki/File:%E7%B1%B3%E6%81%A9_-_53966222435.jpg>) | 迷惘的人生 | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FCF666BFA950A6D7F8](<https://commons.wikimedia.org/wiki/File:%E7%B1%B3%E6%81%A9_-_54072416596.jpg>) | 迷惘的人生 | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FC780FF7F990B0DEC7](<https://commons.wikimedia.org/wiki/File:%E7%B1%B3%E6%81%A9_-_54033040235.jpg>) | 迷惘的人生 | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FC57F4F0A440B98835](<https://commons.wikimedia.org/wiki/File:%E7%B1%B3%E6%81%A9_-_54072743934.jpg>) | 迷惘的人生 | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FC97228AF5F2696384](<https://commons.wikimedia.org/wiki/File:%E7%B1%B3%E6%81%A9_-_54080737247.jpg>) | 迷惘的人生 | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FCCD46CBA305A90715](<https://commons.wikimedia.org/wiki/File:%E7%B1%B3%E6%81%A9_-_54082999114.jpg>) | 迷惘的人生 | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FCCE472D0731BDD805](<https://commons.wikimedia.org/wiki/File:%E7%B1%B3%E6%81%A9_-_54083130850.jpg>) | 迷惘的人生 | [CC BY-SA 2.0](<https://creativecommons.org/licenses/by-sa/2.0>) |  |
| [FC00E79E4D0DA24686](<https://commons.wikimedia.org/wiki/File:Open_Make_Up_For_Ever_2013_-_Yukiko_Inui_-_03.jpg>) | Pierre-Yves Beaudouin | [CC BY-SA 3.0](<https://creativecommons.org/licenses/by-sa/3.0>) |  |
<!-- /portrait previews -->

## Windows 2.1 upgrade

vision/matte.tflite is the unmodified Google MediaPipe SelfieMulticlass 256x256 float32 v1 image segmenter. [Apache-2.0](core/licenses/Apache-2.0.txt). [Model card](https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-Selfie-Multiclass).
