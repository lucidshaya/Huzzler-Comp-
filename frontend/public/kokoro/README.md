Kokoro text-to-speech for AI teammate calls, run in the learner's browser.

- `kokoro.web.js`: kokoro-js 1.2.1 from npm, unmodified (Apache-2.0, see LICENSE). It bundles
  phonemizer 1.2.1, which contains eSpeak NG compiled to WebAssembly (eSpeak NG is GPL-3.0).
- `worker.js`: ours. Runs it off the main thread; used by `src/lib/voice.ts`.
- The voice model (Kokoro-82M v1.0 ONNX, Apache-2.0) is downloaded from Hugging Face by the browser.
