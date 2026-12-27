# speaking-app

A speaking-practice website. Speech is turned into text on your own device, and recordings never leave it.

- `index.html`, `app.css`, `app.js`: the pages
- `core/`: recording, pauses, words and ums
- `vendor/moonshine`: [Moonshine](https://github.com/moonshine-ai/moonshine-js) (MIT), `vendor/ort`: [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) (MIT)
- `get-uhm.sh`: downloads the [Uhm](https://huggingface.co/desert-ant-labs/uhm) um catcher, which has its own license and isn't stored here

To run it on a computer: `sh get-uhm.sh`, then `npx serve`.
