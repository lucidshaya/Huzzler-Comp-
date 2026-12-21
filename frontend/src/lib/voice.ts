// Voices for AI teammate calls, both free. "Natural" is Kokoro running on the learner's own graphics
// chip (a one-time download); "basic" is the voice built into their device.

export type VoiceKind = "natural" | "basic";
export const NATURAL_MB = 163;

/** A different Kokoro voice for each teammate, from the better-rated English ones. */
const NATURAL: Record<string, string> = {
  product_manager: "bf_emma",
  uiux_designer: "af_heart",
  software_engineer: "am_michael",
  qa_engineer: "am_puck",
  devops_engineer: "am_fenrir",
  technical_writer: "af_bella",
  data_analyst: "bm_george",
  growth_marketer: "af_aoede",
};
const naturalVoice = (role: string) => NATURAL[role] ?? "af_heart";

const READY_KEY = "hz-natural-voice";
/** Downloaded before on this device (the browser keeps it). */
export const naturalDownloaded = () => {
  try {
    return localStorage.getItem(READY_KEY) === "1";
  } catch {
    return false;
  }
};

export const isPhone = () => /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);

/** Kokoro only keeps up with a conversation on a graphics chip the browser can use. */
export async function naturalSupported(): Promise<boolean> {
  try {
    const gpu = (
      navigator as {
        gpu?: { requestAdapter(): Promise<{ features: Set<string> } | null> };
      }
    ).gpu;
    const adapter = await gpu?.requestAdapter();
    return Boolean(adapter?.features.has("shader-f16"));
  } catch {
    return false;
  }
}

let worker: Worker | null = null;
let loading: Promise<void> | null = null;
let ctx: AudioContext | null = null;

/** Call from a click: browsers only allow sound after one. */
export function unlockAudio() {
  ctx ??= new AudioContext();
  void ctx.resume();
}

export function loadNatural(role: string, onProgress: (percent: number) => void): Promise<void> {
  if (loading) return loading;
  worker = new Worker("/kokoro/worker.js", { type: "module" });
  const w = worker;
  loading = new Promise<void>((resolve, reject) => {
    const fail = (message: string) => {
      w.terminate();
      worker = null;
      loading = null;
      reject(new Error(message));
    };
    w.onerror = (e) => fail(e.message || "The voice couldn't start");
    w.addEventListener("message", ({ data }) => {
      if (data.type === "progress" && data.total)
        onProgress(Math.min(100, Math.round((data.loaded / data.total) * 100)));
      if (data.type === "ready") {
        try {
          localStorage.setItem(READY_KEY, "1");
        } catch {
          /* private mode: it just downloads again next time */
        }
        resolve();
      }
      if (data.type === "error" && data.id === undefined) fail(data.message);
    });
    w.postMessage({ type: "load", voice: naturalVoice(role) });
  });
  return loading;
}

let speakId = 0;
let stopCurrent: (() => void) | null = null;

/** Stops whatever is being said. */
export function stopSpeaking() {
  stopCurrent?.();
  stopCurrent = null;
}

/** Says the text; resolves when it has finished or was stopped. */
export function speak(text: string, role: string, kind: VoiceKind): Promise<void> {
  stopSpeaking();
  return kind === "natural" && worker && ctx ? speakNatural(text, role) : speakBasic(text, role);
}

function speakNatural(text: string, role: string) {
  const w = worker!;
  const audio = ctx!;
  const id = ++speakId;
  return new Promise<void>((resolve) => {
    let at = audio.currentTime;
    let left = 0;
    let ended = false;
    const playing = new Set<AudioBufferSourceNode>();
    const finish = () => {
      w.removeEventListener("message", onMessage);
      if (stopCurrent === stop) stopCurrent = null;
      resolve();
    };
    const stop = () => {
      w.postMessage({ type: "stop" });
      for (const s of playing) {
        s.onended = null;
        s.stop();
      }
      finish();
    };
    const onMessage = ({ data }: MessageEvent) => {
      if (data.id !== id) return;
      if (data.type === "audio") {
        const buffer = audio.createBuffer(1, data.samples.length, data.rate);
        buffer.copyToChannel(data.samples, 0);
        const src = audio.createBufferSource();
        src.buffer = buffer;
        src.connect(audio.destination);
        at = Math.max(at, audio.currentTime + 0.03);
        src.start(at);
        at += buffer.duration;
        left++;
        playing.add(src);
        src.onended = () => {
          playing.delete(src);
          if (--left === 0 && ended) finish();
        };
      } else if (data.type === "end") {
        ended = true;
        if (left === 0) finish();
      } else if (data.type === "error") {
        // Never leave the caller in silence.
        w.removeEventListener("message", onMessage);
        void speakBasic(text, role).then(resolve);
      }
    };
    stopCurrent = stop;
    w.addEventListener("message", onMessage);
    w.postMessage({ type: "speak", id, text, voice: naturalVoice(role) });
  });
}

function speakBasic(text: string, role: string) {
  const synth = window.speechSynthesis;
  if (!synth) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    const voices = synth.getVoices().filter((v) => v.lang.startsWith("en"));
    // Nigerian English first where the device has it, then a steady pick per teammate.
    const local = voices.filter((v) => v.lang.replace("_", "-") === "en-NG");
    const pool = local.length ? local : voices;
    if (pool.length) u.voice = pool[Object.keys(NATURAL).indexOf(role) % pool.length] ?? pool[0];
    u.lang = u.voice?.lang ?? "en-GB";
    let over = false;
    const finish = () => {
      if (over) return;
      over = true;
      clearTimeout(guard);
      if (stopCurrent === stop) stopCurrent = null;
      resolve();
    };
    // Some browsers never report the end of speech.
    const guard = setTimeout(finish, 4000 + text.length * 110);
    const stop = () => {
      synth.cancel();
      finish();
    };
    stopCurrent = stop;
    u.onend = finish;
    u.onerror = finish;
    synth.cancel();
    synth.speak(u);
  });
}

// ---------------------------------------------------------------------------
// Listening: the browser's own speech recognition
// ---------------------------------------------------------------------------

type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: (e: {
    results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
  }) => void;
  onend: () => void;
  onerror: (e: { error: string }) => void;
  start(): void;
  abort(): void;
};

const recognitionClass = () => {
  const w = window as unknown as Record<string, (new () => Recognition) | undefined>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};
export const canListen = () => Boolean(recognitionClass());

/** Listens for one thing said. Returns a function that stops listening without a result. */
export function listen(on: {
  partial: (text: string) => void;
  said: (text: string) => void;
  silence: () => void;
  blocked: () => void;
}): () => void {
  const Rec = recognitionClass();
  if (!Rec) {
    on.blocked();
    return () => {};
  }
  const rec = new Rec();
  rec.lang = "en-NG";
  rec.interimResults = true;
  rec.continuous = false;
  let text = "";
  let over = false;
  rec.onresult = (e) => {
    text = Array.from(e.results)
      .map((r) => r[0].transcript)
      .join(" ")
      .trim();
    if (!over) on.partial(text);
  };
  rec.onerror = (e) => {
    if (over || e.error === "no-speech" || e.error === "aborted") return;
    over = true;
    on.blocked();
  };
  rec.onend = () => {
    if (over) return;
    over = true;
    if (text) on.said(text);
    else on.silence();
  };
  try {
    rec.start();
  } catch {
    over = true;
    on.blocked();
  }
  return () => {
    over = true;
    rec.abort();
  };
}
