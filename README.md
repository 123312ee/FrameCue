# FrameCue 试装样例与验收资料

本目录保存[首版试装工作台](https://github.com/123312ee/FrameCue/tree/9875e121da5bf3a0caf787d51bffe85de6d84a9e)的实测记录。可[下载全部示例](https://codeload.github.com/123312ee/FrameCue/zip/refs/heads/assets/fitting-examples)，解压到新目录后在浏览器中打开 HTML。无需联网或提供密钥。

- [海边针织开衫的 18 种方案](FrameCue-001/FrameCue-18.json)在工作台「导入 → 方案 JSON」打开。三个动作、三套上装和两种光线可以分别编辑。拍摄与模型缺口清单记录了最初检查时的状态。
- 在浏览器打开 [FrameCue-Compare.html](FrameCue-Compare.html) 查看 22 组前后对照，含 9 套回望动作的关节核对。详细环境与复测步骤在 [FrameCue-QA](FrameCue-QA/README.md)。其中的工程人台只测试骨架接口。
- 在浏览器打开 [FrameCue-430.html](FrameCue-430.html) 查看 15 张本地 CPU 试拍。保留手部或持花不理想的结果，原始工作流、输入和关节记录见 [FrameCue-430](FrameCue-430/README.md)。图片为模型生成的成年人物演示，不能作为实拍标注。
- 在 FrameCue 源码根目录运行 `node <示例包目录>/FrameCue-001/verify.mjs` 或 `node <示例包目录>/FrameCue-430/verify.mjs`，也可以在解压的子目录核对 `SHA256SUMS.txt`。原始哈希覆盖各子目录的全部文件。Windows 上建议直接下载 ZIP，以免 Git 自动改写文本换行。

[项目与许可](NOTICE.md) · [引用照片署名](assets/portraits/ATTRIBUTION.md) · [源代码](https://github.com/123312ee/FrameCue/tree/feature/fitting-room) · [可执行工作台](https://github.com/123312ee/FrameCue/tree/dist/windows-fitting)

[首版实测报告](FrameCue-Report.md) · [首版变更补丁](FrameCue-Fitting.patch) · [原始交付件校验值](original-archives.sha256)
