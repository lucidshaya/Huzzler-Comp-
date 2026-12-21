import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bot,
  CheckCircle2,
  Construction,
  Download,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Send,
  Volume2,
  X,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { roleName } from "@/lib/journey";
import {
  canListen,
  isPhone,
  listen,
  loadNatural,
  NATURAL_MB,
  naturalDownloaded,
  naturalSupported,
  speak,
  stopSpeaking,
  unlockAudio,
  type VoiceKind,
} from "@/lib/voice";
import { ErrorNote, inputCls } from "./ui";
import { ButtonSpinner } from "./Loader";

type Terms = {
  cost_per_minute: number;
  free_minutes_left: number;
  free_minutes_week: number;
  max_minutes: number;
  balance: number;
  available: boolean;
};
type Phase = "setup" | "loading" | "speaking" | "listening" | "thinking" | "ended";
type Line = { who: "you" | "ai"; text: string };

const PHASE_TEXT: Partial<Record<Phase, string>> = {
  speaking: "Speaking",
  listening: "Listening to you",
  thinking: "Thinking",
};
const QUIET_LIMIT_MS = 90_000;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** "Call" button for one AI teammate. */
export function CallButton({
  roleId,
  label = "Call",
  className = "btn-duo-outline !px-4 !py-2 text-sm",
}: {
  roleId: string;
  label?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Call the ${roleName(roleId)}`}
        className={className}
      >
        <Phone className="h-4 w-4" /> {label}
      </button>
      {open && <CallScreen roleId={roleId} onClose={close} />}
    </>
  );
}

function CallScreen({ roleId, onClose }: { roleId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const role = roleName(roleId);
  const terms = useQuery({
    queryKey: ["call-terms"],
    queryFn: () => api<Terms>("/calls/terms"),
    staleTime: 0,
  });
  const [phase, setPhase] = useState<Phase>("setup");
  const [natural, setNatural] = useState(false); // this device can run it
  const [kind, setKind] = useState<VoiceKind>("basic");
  const [share, setShare] = useState(true);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<unknown>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [partial, setPartial] = useState("");
  const [muted, setMuted] = useState(false);
  const [canHear, setCanHear] = useState(true);
  const [typed, setTyped] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [result, setResult] = useState<
    { minutes: number; tokens: number; notes: boolean } | "unknown" | null
  >(null);
  const [why, setWhy] = useState("");

  // The call outlives renders: these always hold the current values.
  const call = useRef<{ id: string; kind: VoiceKind; startedAt: number } | null>(null);
  const live = useRef(false);
  const stopListening = useRef<() => void>(() => {});
  const lastHeard = useRef(0);
  const mutedRef = useRef(false);
  const hearRef = useRef(true);
  const shareRef = useRef(true);
  shareRef.current = share;
  const feed = useRef<HTMLDivElement>(null);

  useEffect(() => {
    hearRef.current = canListen();
    setCanHear(hearRef.current);
    void naturalSupported().then((ok) => {
      const use = ok && !isPhone();
      setNatural(use);
      if (use) setKind("natural");
    });
  }, []);
  useEffect(() => {
    feed.current?.scrollTo({ top: feed.current.scrollHeight });
  }, [lines, partial]);

  const hangUp = useCallback(
    async (reason = "") => {
      const c = call.current;
      call.current = null;
      live.current = false;
      stopListening.current();
      stopSpeaking();
      setPartial("");
      if (!c) return;
      setWhy(reason);
      setPhase("ended");
      try {
        setResult(await api(`/calls/${c.id}/end`, { body: { share_notes: shareRef.current } }));
      } catch {
        setResult("unknown");
      }
      for (const key of [["wallet"], ["call-terms"], ["team", "meetings"], ["workstation"]])
        void qc.invalidateQueries({ queryKey: key });
    },
    [qc],
  );
  // Leaving the page or closing the screen ends the call.
  useEffect(() => () => void hangUp(), [hangUp]);

  const hear = useCallback(() => {
    if (!live.current) return;
    setPhase("listening");
    if (mutedRef.current || !hearRef.current) return;
    stopListening.current = listen({
      partial: (t) => {
        lastHeard.current = Date.now();
        setPartial(t);
      },
      said: (t) => void sendRef.current(t),
      silence: () => {
        if (live.current) setTimeout(() => live.current && !mutedRef.current && hear(), 150);
      },
      blocked: () => {
        hearRef.current = false;
        setCanHear(false);
      },
    });
  }, []);

  const say = useCallback(
    async (text: string, last: boolean) => {
      const c = call.current;
      if (!c) return;
      setLines((l) => [...l, { who: "ai", text }]);
      setPhase("speaking");
      await speak(text, roleId, c.kind);
      if (!live.current) return;
      lastHeard.current = Date.now();
      if (last) void hangUp();
      else hear();
    },
    [hangUp, hear, roleId],
  );

  const send = async (text: string) => {
    const c = call.current;
    if (!c || !live.current || !text.trim()) return;
    stopListening.current();
    stopSpeaking();
    setPartial("");
    lastHeard.current = Date.now();
    setLines((l) => [...l, { who: "you", text: text.trim() }]);
    setPhase("thinking");
    try {
      const r = await api<{ say: string; end: boolean }>(`/calls/${c.id}/turns`, {
        body: { text: text.trim().slice(0, 1500) },
      });
      if (live.current) await say(r.say, r.end);
    } catch (err) {
      if (!live.current) return;
      if (err instanceof ApiError && err.code === "INSUFFICIENT_TOKENS")
        return void hangUp("You've run out of tokens, so the call ended.");
      if (err instanceof ApiError && (err.code === "CALL_ENDED" || err.status === 404))
        return void hangUp("The call ended.");
      setLines((l) => [
        ...l,
        { who: "ai", text: "The line dropped for a second. Please say that again." },
      ]);
      hear();
    }
  };
  const sendRef = useRef(send);
  sendRef.current = send;

  const start = async (use: VoiceKind) => {
    unlockAudio();
    setError(null);
    let voice = use;
    if (use === "natural") {
      skipped.current = false;
      setPhase("loading");
      try {
        await loadNatural(roleId, setProgress);
      } catch {
        voice = "basic";
      }
      if (skipped.current) return;
    }
    try {
      setPhase("loading");
      const r = await api<Terms & { id: string; hello: string }>("/calls", {
        body: { role_id: roleId },
      });
      call.current = { id: r.id, kind: voice, startedAt: Date.now() };
      live.current = true;
      lastHeard.current = Date.now();
      setSeconds(0);
      await say(r.hello, false);
    } catch (err) {
      setError(err);
      setPhase("setup");
    }
  };
  const skipped = useRef(false);

  const inCall = phase === "speaking" || phase === "listening" || phase === "thinking";
  useEffect(() => {
    if (!inCall) return;
    const t = setInterval(() => {
      const c = call.current;
      if (!c) return;
      setSeconds(Math.floor((Date.now() - c.startedAt) / 1000));
      if (Date.now() - lastHeard.current > QUIET_LIMIT_MS && live.current)
        void hangUp("It went quiet, so we ended the call to save your tokens.");
    }, 1000);
    return () => clearInterval(t);
  }, [inCall, hangUp]);

  const toggleMute = () => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    if (next) {
      stopListening.current();
      setPartial("");
    } else if (phase === "listening") hear();
  };

  const t = terms.data;
  const poor = Boolean(t && t.free_minutes_left <= 0 && t.balance < t.cost_per_minute);
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Call with the ${role}`}
      className="readable fixed inset-0 z-[70] flex flex-col overflow-y-auto bg-background text-foreground"
    >
      <div className="flex items-center justify-between gap-3 px-5 py-4">
        <div className="text-base font-bold">
          {inCall ? (
            <span className="tabular-nums">
              {clock(seconds)}{" "}
              <span className="font-normal text-muted-foreground">
                of {t?.max_minutes ?? 15}:00
              </span>
            </span>
          ) : (
            "Call your AI teammate"
          )}
        </div>
        {!inCall && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid h-11 w-11 place-items-center rounded-full border border-border hover:border-primary"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center gap-6 px-5 pb-8">
        <Orb phase={phase} />
        <div className="text-center">
          <h2 className="font-display text-2xl font-bold">{role}</h2>
          <p className="text-base text-muted-foreground" aria-live="polite">
            {phase === "loading"
              ? kind === "natural" && progress < 100 && !naturalDownloaded()
                ? `Getting the natural voice… ${progress}%`
                : "Connecting…"
              : phase === "listening" && (muted || !canHear)
                ? muted
                  ? "You're muted"
                  : "Type what you want to say"
                : (PHASE_TEXT[phase] ?? "AI teammate")}
          </p>
        </div>

        {(phase === "setup" || inCall) && (
          <p className="flex w-full items-start gap-2.5 rounded-2xl border border-[color:var(--gold)] bg-[color:var(--gold)]/15 px-4 py-3 text-sm">
            <Construction className="mt-0.5 h-4 w-4 shrink-0" />
            Voice call is in development and is being improved. You can still make calls.
          </p>
        )}

        {phase === "setup" && (
          <div className="flex w-full flex-col gap-5">
            <ErrorNote error={error ?? terms.error} />
            {t && (
              <div className="rounded-2xl bg-primary/10 p-4 text-center text-base">
                {t.free_minutes_left > 0 ? (
                  <>
                    <b>
                      {t.free_minutes_left} free minute{t.free_minutes_left === 1 ? "" : "s"} left
                    </b>{" "}
                    this week, then {t.cost_per_minute} tokens a minute.
                  </>
                ) : (
                  <>
                    <b>{t.cost_per_minute} tokens a minute.</b> You have {t.balance}.
                  </>
                )}{" "}
                Up to {t.max_minutes} minutes a call.
              </div>
            )}
            {natural && (
              <fieldset className="grid gap-3 sm:grid-cols-2">
                <legend className="mb-2 text-sm font-semibold">Voice</legend>
                {(
                  [
                    [
                      "natural",
                      "Natural",
                      naturalDownloaded() ? "Ready on this device" : `${NATURAL_MB} MB, one time`,
                      Download,
                    ],
                    ["basic", "Basic", "No download", Volume2],
                  ] as const
                ).map(([k, title, sub, Icon]) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={kind === k}
                    onClick={() => setKind(k)}
                    className={`flex items-center gap-3 rounded-2xl border-2 p-4 text-left ${kind === k ? "border-primary bg-primary/10" : "border-border hover:border-primary"}`}
                  >
                    <Icon className="h-5 w-5 text-primary" />
                    <span>
                      <span className="block text-base font-bold">{title}</span>
                      <span className="block text-sm text-muted-foreground">{sub}</span>
                    </span>
                  </button>
                ))}
              </fieldset>
            )}
            <label className="flex cursor-pointer items-start gap-3 text-base">
              <input
                type="checkbox"
                checked={share}
                onChange={(e) => setShare(e.target.checked)}
                className="mt-1 h-5 w-5 accent-[color:var(--primary)]"
              />
              Share the call's text with my squad as meeting notes
            </label>
            {t && !t.available ? (
              <p className="text-center text-base font-semibold">
                Calls aren't available right now. Please try again later.
              </p>
            ) : poor ? (
              <Link to="/billing" hash="tokens" className="btn-duo w-full">
                Top up tokens to call
              </Link>
            ) : (
              <button
                type="button"
                disabled={!t}
                onClick={() => void start(kind)}
                className="btn-duo w-full disabled:opacity-60"
              >
                {t ? <Phone className="h-5 w-5" /> : <ButtonSpinner />} Start the call
              </button>
            )}
            <p className="text-center text-sm text-muted-foreground">
              {canHear
                ? "Your browser turns your speech into text. Some browsers send the sound to their own servers to do that. Huzzler keeps the text, never the sound."
                : "This browser can't listen, so you'll type and your teammate will talk. Chrome and Edge usually can."}
            </p>
          </div>
        )}

        {phase === "loading" && kind === "natural" && !naturalDownloaded() && (
          <div className="flex w-full max-w-sm flex-col items-center gap-4">
            <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-primary" style={{ width: `${progress}%` }} />
            </div>
            <p className="text-center text-sm text-muted-foreground">
              You only wait for this once. Minutes don't count until the call starts.
            </p>
            <button
              type="button"
              className="btn-duo-outline"
              onClick={() => {
                skipped.current = true;
                setKind("basic");
                void start("basic");
              }}
            >
              Use the basic voice for now
            </button>
          </div>
        )}

        {inCall && (
          <>
            <div
              ref={feed}
              className="flex max-h-[34vh] min-h-32 w-full flex-1 flex-col gap-3 overflow-y-auto rounded-2xl bg-muted/50 p-4"
              aria-live="polite"
            >
              {lines.map((l, i) => (
                <Caption key={i} line={l} role={role} />
              ))}
              {partial && <Caption line={{ who: "you", text: partial }} role={role} faint />}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const text = typed;
                setTyped("");
                void send(text);
              }}
              className="flex w-full gap-2"
            >
              <input
                value={typed}
                maxLength={1500}
                onChange={(e) => {
                  setTyped(e.target.value);
                  lastHeard.current = Date.now();
                }}
                aria-label="Type instead of talking"
                placeholder={canHear ? "Or type here…" : "Type here…"}
                className={`${inputCls} min-w-0 !py-2.5`}
              />
              <button
                aria-label="Send"
                disabled={!typed.trim() || phase === "thinking"}
                className="btn-duo-outline shrink-0 !px-4 !py-0 disabled:opacity-50"
              >
                <Send className="h-5 w-5" />
              </button>
            </form>
            <div className="flex items-center gap-4">
              {canHear && (
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-pressed={muted}
                  aria-label={muted ? "Unmute" : "Mute"}
                  className={`grid h-14 w-14 place-items-center rounded-full border-2 ${muted ? "border-foreground bg-foreground text-background" : "border-border hover:border-primary"}`}
                >
                  {muted ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
                </button>
              )}
              {phase === "speaking" && (
                <button type="button" onClick={stopSpeaking} className="btn-duo-outline !py-3">
                  Let me speak
                </button>
              )}
              <button
                type="button"
                onClick={() => void hangUp()}
                className="inline-flex h-14 items-center gap-2 rounded-full bg-[#c62828] px-6 text-base font-bold text-white hover:bg-[#a51f1f]"
              >
                <PhoneOff className="h-6 w-6" /> End call
              </button>
            </div>
          </>
        )}

        {phase === "ended" && (
          <div className="flex w-full flex-col items-center gap-4 text-center">
            <h3 className="font-display text-xl font-bold">Call ended</h3>
            {why && <p className="text-base">{why}</p>}
            {result === "unknown" ? (
              <p className="text-base">Your tokens are up to date in Billing.</p>
            ) : result ? (
              <ul className="flex flex-col gap-2 text-base">
                <li>
                  {result.minutes} minute{result.minutes === 1 ? "" : "s"} ·{" "}
                  {result.tokens ? `${result.tokens} tokens` : "no tokens used"}
                </li>
                {result.notes && (
                  <li className="flex items-center justify-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-[color:var(--brand-green-deep)] dark:text-[color:var(--brand-green)]" />
                    Shared in your squad's meeting notes
                  </li>
                )}
              </ul>
            ) : (
              <ButtonSpinner />
            )}
            <button type="button" onClick={onClose} className="btn-duo">
              Back to work
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

function Orb({ phase }: { phase: Phase }) {
  const busy = phase === "speaking" || phase === "listening";
  return (
    <div className="relative grid h-40 w-40 place-items-center" aria-hidden>
      {busy && (
        <span
          className={`absolute inset-8 rounded-full bg-primary/40 motion-safe:animate-ping ${phase === "listening" ? "[animation-duration:2.4s]" : "[animation-duration:1.2s]"}`}
        />
      )}
      <span
        className={`relative grid h-28 w-28 place-items-center rounded-full text-primary-foreground shadow-xl transition-transform duration-300 ${phase === "speaking" ? "scale-110 bg-primary" : phase === "thinking" ? "bg-primary/70 motion-safe:animate-pulse" : phase === "ended" ? "bg-muted text-muted-foreground" : "bg-primary"}`}
      >
        <Bot className="h-12 w-12" />
      </span>
    </div>
  );
}

function Caption({ line, role, faint }: { line: Line; role: string; faint?: boolean }) {
  return (
    <p className={`text-base leading-relaxed ${faint ? "text-muted-foreground" : ""}`}>
      <b className={line.who === "ai" ? "text-primary" : ""}>{line.who === "ai" ? role : "You"}:</b>{" "}
      {line.text}
    </p>
  );
}
