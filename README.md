# 大家都这样 · Everybody Does It

【PICO Space Program 参赛作品】

上次聚会，你没听清那个笑话，却跟着大家笑了。今晚，七瓣花园的六位居民为你留好了第七个位置。

## 参赛版本 1.0.13

[下载 PICO 原生测试包](./PICO/Everybody-Does-It-1.0.13.apk) · [原生应用](./app/) · [文件校验值](./SHA256SUMS)

本版使用 PICO Spatial SDK 6.3.4，面向 PICO Space Pro 和 PICO OS 6，包名为 `com.sevenpetal.gardenpico`，本地测试包的 versionCode 为 14。Vibe Lab 构建时会注入平台版本号。下载链接提供的是测试签名包。游戏内置两关、手势追踪、麦克风合唱、音乐和场景素材。

### 如何体验

1. 在已设置安全边界的空地原地体验。安装后打开《大家都这样》，允许手部追踪和麦克风权限。
2. 看向封面的开始按钮，捏合进入邀请函。接受邀请后查看规则和动作示范，也可跳过引导。
3. 跟着音乐观察六位居民，模仿他们的动作。轮到合唱时，跟着他们一起怪叫。音乐一停，立刻停住，也别出声。怀疑度达到 100%，或乐停后被发现有动作或发声，就会出局。
4. 通过第一关后，在邀请页进入节奏更快的第二关。

### 安装与构建

用 USB 调试连接一台头显。以下命令在仓库根目录运行。

```sh
shasum -a 256 -c SHA256SUMS
adb install -r PICO/Everybody-Does-It-1.0.13.apk
adb shell am start -n com.sevenpetal.gardenpico/.platform.LaunchActivity
```

源码构建需要 JDK 21 和 Android SDK 35。配置 `ANDROID_HOME` 后执行以下命令。Gradle Wrapper 使用 8.13，首次构建需联网获取依赖。

```sh
./gradlew --no-daemon assembleRelease
./gradlew :app:testDebugUnitTest :app:assembleDebug
```

在仓库根目录执行构建。未签名的发布包输出到 `app/build/outputs/apk/release/`。调试包输出到 `app/build/outputs/apk/debug/app-debug.apk`。不同电脑生成的调试签名可能不同。仓库不包含签名私钥。

### 本次更新

- 舞池里显示兔子手套，按两只手各自的手指长度和掌宽调整大小。回到菜单或结算时恢复系统手部显示。
- 修复礼貌先生内耳的深色斑块，保留两关动作示范、随音乐律动的花园和居民走近递交遣返信的演出。

原先的 0.1 版保留在 `game/` 和 `PICO/Everybody-Does-It-0.1.apk`，包名为 `com.sevenpetal.midnight`。两个版本可并存，体验本次参赛作品请使用上方的 1.0.13 安装包。

第三方软件及字体许可见 [game/licenses](./game/licenses/)。本作品所用字魂字体由作者获授权用于游戏。字体、美术与音乐的权利归各自权利人所有，未授予独立使用或再分发许可。
