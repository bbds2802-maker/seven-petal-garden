# 大家都这样 · Everybody Does It

【PICO Space Program 参赛作品】

上次聚会，你没听清那个笑话，却跟着大家笑了。今晚，七瓣花园寄来第 007 号邀请函。六位居民围成一圈，把第七个位置留给你。

## 体验 0.1 版

[下载 Android APK](./PICO/Everybody-Does-It-0.1.apk) · [浏览器备用入口脚本](./PICO/browser.py)

请在本版本的 PICO 目录中打开 APK 文件，点击 Download raw file 下载。目标设备为 PICO Space Pro，系统为 PICO OS 6。安装包名为 `com.sevenpetal.midnight`，使用本地测试签名。游戏资源随包提供。此版本经过构建和签名校验，尚未通过 PICO 真机验证。

1. 使用 Android Platform Tools 连接已开启 USB 调试的头显。确认只连接一台设备后，在仓库根目录执行 `adb install -r PICO/Everybody-Does-It-0.1.apk`。
2. 打开《大家都这样》，开启手部追踪，选择 ENTER VR。麦克风可选，关闭时可以持续捏合代替合唱。请在安全区内原地体验。
3. 看向选项，捏合确认。跟着身边的居民举手、前推、屈膝、合唱。音乐停下时立刻停住，保持安静。第二关节奏会加快。
4. 若系统 WebView 未提供沉浸模式，保持 USB 连接并执行 `python3 PICO/browser.py adb PICO/Everybody-Does-It-0.1.apk`，在头显浏览器打开脚本显示的本机地址。退出后按 Ctrl+C 停止。也可以在应用内选择 PLAY IN 2D 试玩。

## 从源码构建

运行环境为 Node.js 18 以上、JDK 17、Android SDK 35、Build Tools 36.0.0。设置 ANDROID_HOME，确保 java、javac、keytool、Python 3、OpenSSL 及 zip 在 PATH 中。在 macOS 或 Linux 终端运行以下命令。

```sh
cd game
npm ci
bash pico/build.sh
```

构建脚本将 Three.js 和 WebXR 游戏打包到 Android 应用中，输出到 PICO 目录。首次本地构建会生成独立的测试签名，请妥善保管。只构建网页可执行 `npm run share`，打开生成的七瓣花园.html。第三方软件和字体许可见 [game/licenses](./game/licenses/)。

本作品所用字魂无外润黑体由作者获授权用于游戏。字体、美术与音乐的权利归各自权利人所有，未授予独立使用或再分发许可。
