# 大家都这样 · 七瓣花园

**版本说明**　`main` 是新版角色的 Web 开发分支。复现 PICO 原生版请按 Vibe Lab 提交记录中的 Commit ID 检出代码。可查看 [1.0.13 原生工程](https://github.com/bbds2802-maker/seven-petal-garden/tree/472e69bf11a1cf08704476cebca10b3a3a42bd26) 和 [1.0.14 原生工程](https://github.com/bbds2802-maker/seven-petal-garden/tree/7d3163ff39fd47394183cf08e9da3e2a714e5e4d) 的固定快照。

主分支包含六位居民的最新 Web 模型和两关舞会。下载 [main 分支源码包](https://github.com/bbds2802-maker/seven-petal-garden/archive/refs/heads/main.zip) 并解压，用桌面浏览器打开根目录的 **七瓣花园.html**。进入游戏后选择「接受邀请」或「跳过引导」，即可看到六位居民入场。历史发布包不会随主分支更新。

## 修改角色

角色的几何、骨骼和材质由 [工程源码](工程源码/) 中的 JavaScript 生成。同目录的 GLB 是供建模工具使用的导出文件，游戏运行时通过源码创建角色。

| 居民 | 建模源码 | 骨骼模型 |
| --- | --- | --- |
| 正确先生 | [面具猫](工程源码/masked-cat.js) · [面具与颈毛](工程源码/masked-cat-head.js) · [格纹长衣](工程源码/masked-cat-body.js) | [MaskedCat.glb](工程源码/MaskedCat.glb) |
| 忠诚先生 | [长吻犬](工程源码/mr-loyal.js) | [MrLoyal.glb](工程源码/MrLoyal.glb) |
| 眼红小姐 | [花朵](工程源码/flower-girl.js) | [FlowerGirl.glb](工程源码/FlowerGirl.glb) |
| 造谣先生 | [蜡烛](工程源码/candle.js) | [Candle.glb](工程源码/Candle.glb) |
| 完美女士 | [青蛙](工程源码/ms-perfect.js) | [MsPerfect.glb](工程源码/MsPerfect.glb) |
| 礼貌先生 | [兔子](工程源码/mr-polite.js) | [MrPolite.glb](工程源码/MrPolite.glb) |

使用 Node.js 22 或更新版本。在仓库根目录执行以下命令，修改过模型网格时需要重新烘焙遮蔽数据。

```sh
cd 工程源码
npm ci
node scripts/bake-residents.mjs
npm test
npm run export:residents
npm run share
cp 七瓣花园.html ../七瓣花园.html
```

游戏内的走位、舞蹈和递信动作由 [party-cast.js](工程源码/party-cast.js)、[party-dance.js](工程源码/party-dance.js) 和 [moon-motion.js](工程源码/moon-motion.js) 控制。场景编辑器可通过 [工程源码/editor.html](工程源码/editor.html) 打开。

第三方软件与字体许可见 [licenses](工程源码/licenses/)。字魂字体由作者获授权用于游戏。字体、美术与音乐的权利归各自权利人所有，未授予独立使用或再分发许可。
