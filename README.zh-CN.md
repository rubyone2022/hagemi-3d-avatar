# Hagemi 三维主播

[首页](./README.md) · [English](./README.en.md) · [声音与口型](./examples/README.md) · [署名和许可](./NOTICE.md)

用 Three.js 直接生成的三维主播。支持转动查看造型、逐帧看回望动作、导出透明 PNG，也可作为透明浏览器源。角色美术按 **CC BY-NC-SA 4.0** 分享，限非商业使用。通用预览工具按 **MIT** 分享。

![斜坐、回望和眨眼](./docs/glance.webp)

**[有声实机演示 · 第二口 · 9.64 秒](./docs/second-sip.mp4)**
留意杯子再次举起时左下角的反应。第二口喝完，主播才笑出声。保留了中文口播、字幕和游戏原声。[直接播放 MP4](https://raw.githubusercontent.com/rubyone2022/hagemi-3d-avatar/main/docs/second-sip.mp4) · [片段使用说明](./NOTICE.md#gameplay)

## 直接预览

准备 Node.js 20 及以上版本，使用支持 WebGL 2 和 import map 的浏览器。下载并解压仓库，在根目录运行以下命令。

```sh
node serve.mjs
```

在本机打开[预览页](http://127.0.0.1:4173/?lang=zh)。项目内附 Three.js，预览页可离线运行，免安装依赖和构建。按 Ctrl+C 停止服务。端口冲突时可设置环境变量 `PORT`。

![角色预览界面](./docs/studio.jpg)

- **看造型**　切换斜坐、回望和站姿。左右拖动旋转，双击复位。画布获得焦点后可用左右方向键微调，按住 Shift 每次转 15°。
- **保存透明 PNG**　按实际画布分辨率导出角色，背景和操作按钮不入图。
- **透明窗口**　打开纯角色页面。在录制软件添加 720 × 720 浏览器源，粘贴[透明窗口地址](http://127.0.0.1:4173/?overlay=1&motion=idle&size=720&paused=0)，录制期间保持本地服务运行。公开分享请保留角色署名并遵守非商业许可。
- **声音示例**　在[示例播放器](http://127.0.0.1:4173/examples/voice.html)选一句台词，试听朗读、单看口型或加载本地音频。本地文件留在浏览器里，在线音色可能将所选文字发送给语音服务商。详见[播放器源码](./examples/voice.html)和[声音说明](./examples/README.md)。

### 地址参数

| 参数 | 取值 |
| --- | --- |
| `motion` | `idle` 斜坐 12 秒，`glance` 回望 6 秒，`stand` 站姿 6 秒 |
| `yaw` | 相对原始视角转动的角度 |
| `t`、`paused` | 起始秒数。后者填 `1` 暂停、`0` 播放，默认遵循系统减少动态效果偏好 |
| `size` | 正方形渲染边长 256–1536 像素。预览默认 900，透明窗口默认 720 |
| `overlay`、`lang` | 前者填 `1` 显示纯角色，后者可选 `zh` 或 `en` |

## 接入自己的时间轴

将下面的 HTML 保存到与 `index.html` 同级的文件，通过本地服务打开。每块正方形画布创建一个角色实例。

```html
<canvas id="host" width="720" height="720"></canvas>
<script type="importmap">
{
  "imports": {
    "three": "./vendor/three/three.module.min.js",
    "three/examples/jsm/geometries/RoundedBoxGeometry.js": "./vendor/three/RoundedBoxGeometry.js"
  }
}
</script>
<script type="module">
  import { createAvatar } from './src/avatar.js'

  const actor = createAvatar(document.querySelector('#host'))
  function draw(ms) {
    actor.render(ms / 1000, { motion: 'glance', yaw: 0 })
    requestAnimationFrame(draw)
  }
  requestAnimationFrame(draw)
</script>
```

`actor.render(seconds, options)` 根据绝对秒数渲染一帧。导出视频可用帧序号除以帧率。配音时可传入 `audio.currentTime` 和这一帧的口型值。

```js
actor.render(2.8, { motion: 'idle', mouth: 0.46, round: 0.18, gaze: 0.24 })
```

`mouth` 张嘴、`round` 圆唇、`blink` 眨眼、`wink` 单眼闭合均取 0 到 1。视线 `gaze` 取 −1 到 1，`headphones` 为布尔值。省略某项会恢复动作原值。在内置预览或透明窗口内，也可调用 `window.avatarPreview.setVoice({ mouth: 0.4, round: 0.1 })` 更新口型，传入 `null` 恢复默认。可参考[从声音驱动口型的示例](./examples/voice.js)。

## 调整文件

| 文件 | 用途 |
| --- | --- |
| [avatar/host.js](./avatar/host.js) | 三维网格、材质、眼睛投影、关节、头发和椅背接触 |
| [avatar/pose.js](./avatar/pose.js) 和 [avatar/reaction.js](./avatar/reaction.js) | 斜坐与回望动作 |
| [src/avatar.js](./src/avatar.js) | 渲染和表情参数 |
| [src/studio.js](./src/studio.js) | 预览播放、旋转和透明导出 |

运行 `node --test test/preview.test.mjs` 检查本地服务、模块和声音示例文件。

## 许可

角色、动作、渲染图和示例台词数据使用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans)。通用预览程序使用 [MIT](./LICENSE)。造型参考了 KCFindstr 的 Hagemi Pet 收录的 CrossPet 原画，© lokicorvus 与 CrossPet 贡献者，猫耳社区形象与 ZipZipPipe 有关。详见[署名、改动及第三方许可](./NOTICE.md)。本项目为非官方改编。

