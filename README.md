<p align="center">
  <a href="./docs/hagemi.webp"><img src="./docs/cover.jpg" width="100%" alt="Hagemi 三维虚拟主播戴着耳机斜坐在椅子上。点击封面看她回头眨眼。"></a>
</p>

<p align="center">
  <a href="./docs/hagemi.webp">▶ 6 秒回望</a>　·　<a href="./README.en.md">English</a>　·　<a href="./README.zh-CN.md">中文使用指南</a>　·　<a href="https://github.com/rubyone2022/hagemi-3d-avatar/archive/refs/heads/main.zip">下载完整项目</a>　·　<a href="./NOTICE.md">署名与许可</a>
</p>

**Hagemi 是一位可以坐在游戏画面角落里的三维虚拟主播。** 她握着手柄看向屏幕，听见动静时耳朵轻轻一抖。等她转过头，发梢和尾巴还会多晃一下。

这套 Three.js 工程把角色造型、动作和口型分开控制。你可以在浏览器里绕着她看一圈，给她换一段配音，或者把透明的角色画面放进自己的游戏实况。

## 她为什么又喝了一口？

茶里放了盐，还加了奶。说好只尝尝，结果杯子又举起来了。留意左下角，她等第二口喝完才笑。

<p align="center">
  <a href="https://raw.githubusercontent.com/rubyone2022/hagemi-3d-avatar/main/docs/second-sip.mp4"><img src="./docs/sip-preview.webp" width="100%" alt="茶摊实机动图，左下角的主播跟着喝茶动作回头。点击打开有声片段。"></a>
  <br>
  <strong><a href="https://raw.githubusercontent.com/rubyone2022/hagemi-3d-avatar/main/docs/second-sip.mp4">▶ 看有声版《第二口》</a></strong>　·　9.64 秒　·　中文口播与游戏原声
</p>

这段表演跟着实机录像编排。创作者可以自己决定她在哪一秒接话，什么时候只回头看一眼。想换一句吐槽时，可以保留原来的游戏画面。

## 从侧脸到一声笑

- **转过去，看看她的侧脸。** 猫耳、发髻、分层卷发、耳机和椅背都有立体结构。拖动视角，能看见发束绕过肩膀，手柄藏在袖口之间。
- **把回望放慢看。** 视线先动，头和肩膀跟上，发梢随后回落。预览里可以切换斜坐、回望和站姿，也可以把时间轴停在一次眨眼上。
- **让她说自己的台词。** [声音示例](./examples/README.md)有四句短台词，支持浏览器朗读和无声口型回放。选择自己的录音，播放器会在本机估算张嘴和圆唇幅度。
- **把她放进画面。** 可保存透明 PNG，或把透明窗口作为 OBS 浏览器源。要精确到某一帧，可以按时间指定视线、眨眼、单眼眨动和口型。

![Hagemi 的预览台，带旋转角度、动作切换、播放进度和透明导出](./docs/studio.jpg)

## 在浏览器里试试

用 Node.js 20 或更高版本和支持 WebGL 2 的浏览器。[下载并解压](https://github.com/rubyone2022/hagemi-3d-avatar/archive/refs/heads/main.zip)后，在项目根目录运行 `node serve.mjs`。Three.js 已随项目附带，无需安装依赖。

打开[本地预览](http://127.0.0.1:4173/?lang=zh)，选「回望」，把进度拖到 **3.6 秒**。想把这一眼放进自己的录屏，可以直接打开[透明窗口](http://127.0.0.1:4173/?overlay=1&motion=glance&size=720&paused=0)，也可以看[如何接入自己的时间轴](./README.zh-CN.md#接入自己的时间轴)。

---

角色改编自 [CrossPet](https://github.com/lokicorvus/crosspet/tree/6e98970/characters/gemini) 社区原画，参考了 [Hagemi Pet](https://github.com/KCFindstr/hagemi-pet-agy) 收录的形象。本项目为非官方创作。

角色、动作和示例台词按 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans) 分享，限非商业使用。通用预览工具采用 [MIT](./LICENSE) 许可。游戏片段仅供观看，完整署名和适用范围见[许可说明](./NOTICE.md)。
