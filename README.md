# FrameCue 镜语 · 单文件离线版

此处保留[首版工作台](https://github.com/123312ee/FrameCue/tree/9875e121da5bf3a0caf787d51bffe85de6d84a9e)打包时的独立 HTML。每个文件块小于 50 MiB。[下载三个文件块和合并工具](https://codeload.github.com/123312ee/FrameCue/zip/refs/heads/dist/single-fitting)。直接在浏览器使用也可以选[离线文件夹](https://codeload.github.com/123312ee/FrameCue/zip/refs/heads/dist/offline-fitting)，后者解压一次即可打开。

1. 先完整解压 GitHub 提供的 ZIP 到新文件夹。将三个以 .001、.002、.003 结尾的文件保留在同一目录。
2. Windows 用户双击 Join.cmd。它只在当前目录合并，检查原件 SHA-256 后解开 HTML，不需要联网。已有同名文件时停止。也可用 7-Zip 打开 .001 解压。
3. 用浏览器打开 FrameCue.html。单独移动此文件时可保留编辑器、图卡和本地检测功能。写真大图用本机目录或 ZIP 另行载入。

在 macOS / Linux 可用下列命令。

~~~sh
cat FrameCue-single.zip.001 FrameCue-single.zip.002 FrameCue-single.zip.003 > FrameCue-single.zip
shasum -a 256 FrameCue-single.zip
unzip -n FrameCue-single.zip
~~~

合并后 ZIP 的 SHA-256 应为 24fa4352abd65b72cbc1273b9f85cc8e909750b769b7caacfb29aed3cc478055。各分卷的校验值见 [SHA256SUMS.txt](SHA256SUMS.txt)。浏览器与资源的许可说明也包含在 HTML 中。
