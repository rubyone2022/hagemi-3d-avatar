# Hagemi 3D Avatar

[首页](./README.md) · [中文指南](./README.zh-CN.md) · [Voice example](./examples/README.md) · [Art credits](./NOTICE.md)

A cat-eared streamer built from Three.js geometry. Drag to inspect the model, scrub a reaction, or capture the avatar on a transparent background. The character and renders are **CC BY-NC-SA 4.0** for noncommercial use. The preview tools are **MIT**.

![Six-second glance and wink, rendered from the seated rig](./docs/glance.webp)

**[Watch the tea stall clip with sound · 9.64 s](./docs/second-sip.mp4)**
Watch the lower left as the cup comes back up. The streamer waits for the second sip before laughing. The clip includes Mandarin commentary, subtitles and game audio. [Direct MP4](https://raw.githubusercontent.com/rubyone2022/hagemi-3d-avatar/main/docs/second-sip.mp4) · [Usage and credits](./NOTICE.md#gameplay)

## Run locally

Use Node.js 20 or newer and a WebGL 2 browser with import map support. Download the repository, extract it and run the following from its root.

```sh
node serve.mjs
```

Open [the studio](http://127.0.0.1:4173/) on the same machine. The bundled Three.js modules let the preview work offline. There is no installation or build step. Stop the server with Ctrl+C. Set the `PORT` environment variable if 4173 is taken.

![Studio with seated avatar, view controls and a scrubber](./docs/studio.jpg)

- **Inspect** the seated pose, glance or standing model. Drag horizontally to turn, double-click to reset, or focus the canvas and press the arrow keys. Hold Shift for 15° steps.
- **Save PNG** exports the character with alpha at the canvas resolution. The background is for inspection only.
- **Overlay** opens a transparent page without controls. Use [this URL](http://127.0.0.1:4173/?overlay=1&motion=idle&size=720&paused=0) as a local browser source with a 720 × 720 viewport. Keep the server running. For noncommercial use, credit the art sources in your production.
- **Voice demo** opens [the example player](http://127.0.0.1:4173/examples/voice.html). Play a sample line, inspect its timing without sound, or load a local recording. The local file stays in your browser. Online speech voices may send the selected text to a speech provider. See [examples/voice.html](./examples/voice.html) and the [audio notes](./examples/README.md).

### URL controls

| Query parameter | Values |
| --- | --- |
| `motion` | `idle` (12 s), `glance` (6 s), `stand` (6 s) |
| `yaw` | Degrees added to the authored view |
| `t` / `paused` | Start time in seconds / `1` to freeze, `0` to play. The default respects reduced motion. |
| `size` | Square render size, 256–1536 px. Defaults to 900 in the studio and 720 in overlay mode. |
| `overlay` / `lang` | `1` for the clean canvas / `en` or `zh` for the studio |

## Use your own clock

Place an HTML file next to `index.html` and serve it from the same directory. Create one avatar per square canvas.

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

`actor.render(seconds, options)` samples one frame at an absolute time. For offline export, pass `frameNumber / fps`. For a voiced shot, use `audio.currentTime` and pass the desired expression for that frame.

```js
actor.render(2.8, { motion: 'idle', mouth: 0.46, round: 0.18, gaze: 0.24 })
```

`mouth`, `round`, `blink` and `wink` take values from 0 to 1. `gaze` ranges from −1 to 1. `headphones` takes a boolean. Omit a field to use that motion’s original value. In the built-in studio or overlay, call `window.avatarPreview.setVoice({ mouth: 0.4, round: 0.1 })` from the page and pass `null` to release control. The [voice player](./examples/voice.js) shows how to drive the mouth from sound.

## What to edit

| File | Role |
| --- | --- |
| [avatar/host.js](./avatar/host.js) | Procedural meshes, materials, eye projection, joints, hair and chair contact |
| [avatar/pose.js](./avatar/pose.js) · [avatar/reaction.js](./avatar/reaction.js) | Seated movement and the shorter glance |
| [src/avatar.js](./src/avatar.js) | Render adapter and expression controls |
| [src/studio.js](./src/studio.js) | Playback, orbit and transparent export |

Run `node --test test/preview.test.mjs` to check the local server, imports and example files.

## License

The character, motion studies, images and sample line data are licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). The preview code is [MIT](./LICENSE). The fan design draws on illustrations © lokicorvus and CrossPet contributors, via KCFindstr’s Hagemi Pet, with community design associated with ZipZipPipe. See [NOTICE.md](./NOTICE.md) for the required credits, changes and third-party licenses. This is an unofficial fan adaptation.
