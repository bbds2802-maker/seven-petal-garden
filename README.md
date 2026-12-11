# 七瓣花园

可离线编辑的 Three.js 花园场景。当前布局、配色、模型与编辑器都包含在工程中。

## 打开和编辑

从 [版本下载页](https://github.com/bbds2802-maker/seven-petal-garden/releases/latest) 下载 `seven-petal-garden-editable.zip`，解压后用 Edge 或 Chrome 打开 **七瓣花园.html**。克隆仓库后也可以直接打开根目录里的同名文件。

点击右上角 **编辑场景** 可以选中物件并调整位置、大小、角度和颜色。要把改好的场景交给下一位编辑者，点击 **导出当前花园**，把导出的 HTML 发给对方。更多操作见 [使用说明](使用说明.txt)。

## 修改源码

安装 Node.js 18 或以上版本后，在仓库根目录运行以下命令。

```sh
cd 工程源码
npm ci
npm run share
```

构建结果写入 `工程源码/七瓣花园.html`。模型、贴图、依赖锁文件和第三方许可证均在 [工程源码](工程源码/) 中。
