// Turns text into speech off the main thread. See README.md.
import { KokoroTTS } from "./kokoro.web.js";

const MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";
let tts;
let current = 0;

const sentences = (text) => text.match(/[^.!?]+[.!?]*\s*/g) ?? [text];

/** Very short pieces sound rushed, so they're joined to the next one. */
function pieces(text) {
  const out = [];
  for (const s of sentences(text)) {
    if (out.length && out[out.length - 1].length < 25) out[out.length - 1] += s;
    else out.push(s);
  }
  return out.map((s) => s.trim()).filter(Boolean);
}

/**
 * This compact model sometimes returns broken (NaN, silent) sound for a sentence on a graphics chip.
 * A slightly different speed fixes it, so check every sentence and redo the bad ones.
 */
async function voiced(text, voice) {
  for (const speed of [1, 0.95, 1.06, 0.9]) {
    const audio = await tts.generate(text, { voice, speed });
    if (!audio.audio.some(Number.isNaN)) return audio;
  }
  throw new Error("The voice failed on this sentence");
}

let queue = Promise.resolve();
async function speak({ id, text, voice }) {
  for (const piece of pieces(text)) {
    if (current !== id) return;
    const { audio, sampling_rate: rate } = await voiced(piece, voice);
    if (current !== id) return;
    postMessage({ type: "audio", id, samples: audio, rate }, [audio.buffer]);
  }
  postMessage({ type: "end", id });
}

onmessage = async ({ data }) => {
  try {
    if (data.type === "load") {
      tts ??= await KokoroTTS.from_pretrained(MODEL, {
        dtype: "fp16",
        device: "webgpu",
        progress_callback: (p) => {
          if (p.status === "progress" && p.file?.endsWith(".onnx"))
            postMessage({ type: "progress", loaded: p.loaded, total: p.total });
        },
      });
      // The first sentence is slow while the graphics chip warms up: do it before the call starts.
      await tts.generate("Hello there, it's good to talk.", { voice: data.voice });
      postMessage({ type: "ready" });
    } else if (data.type === "stop") {
      current = 0;
    } else if (data.type === "speak") {
      current = data.id;
      // One at a time: the model can't run twice at once when a reply is cut short by the next.
      const run = queue.then(() => speak(data));
      queue = run.catch(() => {});
      await run;
    }
  } catch (err) {
    postMessage({ type: "error", id: data.id, message: String(err?.message ?? err) });
  }
};
