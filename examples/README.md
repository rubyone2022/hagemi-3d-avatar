# Voice and lip sync · 声音与口型

Run `node serve.mjs` from the repository root, then open [the example](http://127.0.0.1:4173/examples/voice.html). Choose a line and press play. A Mandarin voice, if available, is selected from the browser. Xiaoyi is preferred. Device voices and their timing vary. Online voices may send the selected example text to their provider. The last option silently replays the original mouth movements.

To test a recording, choose an audio file. Web Audio reads its volume and zero crossings for a live, approximate jaw and lip shape. No microphone or upload is used. Choose a line again to release the file. Serve over loopback to use the modules.

在仓库根目录运行 `node serve.mjs`，打开「声音与口型」。浏览器有晓伊时会优先选择它。无中文音色时也可看无声试演，或选择自己的干声。现场朗读的时长有差异，使用原节奏作近似表演。本地录音直接按声音驱动口型，文件留在本机。

`lines.json` contains four short Chinese lines and timing data. Each 60 Hz pair is jaw opening and rounding in the range 0–255. No model weights or provider recordings are included. The timing data and sample text accompany the character under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). The example player code is MIT. See [credits](../NOTICE.md).
