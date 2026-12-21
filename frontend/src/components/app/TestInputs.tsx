import {
  ArrowDown,
  ArrowUp,
  FileCode2,
  Flag,
  ImagePlus,
  Loader2,
  Play,
  RotateCcw,
} from "lucide-react";
import { hzConfirm } from "./Dialogs";
import { lazy, Suspense, useState } from "react";
import { Skeleton } from "./Skeleton";

const CodeEditor = lazy(() => import("./CodeEditor"));
import { uploadFile } from "@/lib/api";
import { inputCls } from "./ui";
import { HzSelect } from "@/components/app/HzSelect";

// Answer editors for each test kind. Each takes the test `content` and a draft value.

type Opt = { id: string; label: string };
type Question = { id: string; prompt: string; options: Opt[] };

export function ChoiceQuestions({
  content,
  value,
  onChange,
}: {
  content: { questions: Question[] };
  value: { answers?: Record<string, string> };
  onChange: (v: { answers: Record<string, string> }) => void;
}) {
  const answers = value.answers ?? {};
  return (
    <ol className="flex flex-col gap-5">
      {content.questions.map((q, i) => (
        <li key={q.id} className="card-duo p-5 sm:p-6">
          <fieldset>
            <legend className="mb-4 text-[17px] font-semibold leading-relaxed">
              <span className="mr-2 font-display font-bold text-primary">{i + 1}.</span>
              {q.prompt}
            </legend>
            <div className="grid gap-2.5">
              {q.options.map((o, n) => {
                const on = answers[q.id] === o.id;
                return (
                  <label
                    key={o.id}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 px-4 py-3.5 text-base leading-relaxed transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary ${on ? "border-primary bg-primary/10" : "border-border hover:border-primary/50 hover:bg-muted/50"}`}
                  >
                    <input
                      type="radio"
                      name={q.id}
                      className="sr-only"
                      checked={on}
                      onChange={() => onChange({ answers: { ...answers, [q.id]: o.id } })}
                    />
                    <span
                      aria-hidden
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg text-sm font-bold ${on ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                    >
                      {String.fromCharCode(65 + n)}
                    </span>
                    <span>{o.label}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        </li>
      ))}
    </ol>
  );
}

export function Ranking({
  content,
  value,
  onChange,
}: {
  content: { context?: string; items: Array<{ id: string; label: string; detail?: string }> };
  value: { order?: string[] };
  onChange: (v: { order: string[] }) => void;
}) {
  const order = value.order?.length ? value.order : content.items.map((i) => i.id);
  const byId = new Map(content.items.map((i) => [i.id, i]));
  const move = (idx: number, dir: -1 | 1) => {
    const next = [...order];
    const j = idx + dir;
    if (j < 0 || j >= next.length) return;
    [next[idx], next[j]] = [next[j], next[idx]];
    onChange({ order: next });
  };
  return (
    <div className="flex flex-col gap-3">
      {content.context && (
        <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm">
          {content.context}
        </div>
      )}
      <ol className="flex flex-col gap-2" aria-label="Your ranking, most important first">
        {order.map((id, idx) => {
          const it = byId.get(id)!;
          return (
            <li
              key={id}
              className="flex items-center gap-3 rounded-xl border-2 border-border bg-card p-3"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/10 font-display font-bold text-primary">
                {idx + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-display text-sm font-bold">{it.label}</div>
                {it.detail && <div className="text-xs text-muted-foreground">{it.detail}</div>}
              </div>
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => move(idx, -1)}
                  disabled={idx === 0}
                  aria-label={`Move ${it.label} up`}
                  className="grid h-8 w-8 place-items-center rounded-lg border border-border hover:border-primary disabled:opacity-30"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => move(idx, 1)}
                  disabled={idx === order.length - 1}
                  aria-label={`Move ${it.label} down`}
                  className="grid h-8 w-8 place-items-center rounded-lg border border-border hover:border-primary disabled:opacity-30"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function SeededIssues({
  content,
  value,
  onChange,
}: {
  content: {
    categories: string[];
    material: { type: string; items: Array<{ id: string; text: string }> };
  };
  value: { found?: Array<{ target: string; category: string }> };
  onChange: (v: { found: Array<{ target: string; category: string }> }) => void;
}) {
  const found = new Map((value.found ?? []).map((f) => [f.target, f.category]));
  const set = (target: string, category: string) => {
    const next = new Map(found);
    if (category) next.set(target, category);
    else next.delete(target);
    onChange({ found: [...next].map(([t, c]) => ({ target: t, category: c })) });
  };
  const mono = content.material.type === "lines";
  return (
    <ul className="flex flex-col gap-2">
      {content.material.items.map((it) => {
        const cat = found.get(it.id) ?? "";
        return (
          <li
            key={it.id}
            className={`flex flex-col gap-2 rounded-xl border-2 p-3 sm:flex-row sm:items-center ${cat ? "border-[color:var(--fire)]/60 bg-[color:var(--fire)]/5" : "border-border"}`}
          >
            <span className="w-10 shrink-0 font-mono text-xs font-bold text-muted-foreground">
              {it.id}
            </span>
            <span className={`min-w-0 flex-1 text-sm ${mono ? "break-all font-mono" : ""}`}>
              {it.text}
            </span>
            <label className="flex shrink-0 items-center gap-2">
              <Flag
                className={`h-4 w-4 ${cat ? "text-[color:var(--fire-ink)]" : "text-muted-foreground"}`}
              />
              <span className="sr-only">Problem category for {it.id}</span>
              <div className="w-48">
                <HzSelect
                  size="sm"
                  label={`Problem category for ${it.id}`}
                  value={cat}
                  onChange={(v) => set(it.id, v)}
                  options={[
                    { value: "", label: "No problem" },
                    ...content.categories.map((c) => ({ value: c, label: c.replace(/_/g, " ") })),
                  ]}
                />
              </div>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

function DataTable({ data }: { data: { columns: string[]; rows: string[][] } }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full text-left text-xs">
        <thead className="bg-muted">
          <tr>
            {data.columns.map((c) => (
              <th key={c} className="px-3 py-2 font-bold">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((r, i) => (
            <tr key={i} className="border-t border-border">
              {r.map((c, j) => (
                <td key={j} className="whitespace-nowrap px-3 py-2 font-mono">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function NumericAnswers({
  content,
  value,
  onChange,
}: {
  content: {
    data?: { columns: string[]; rows: string[][] };
    questions: Array<{ id: string; prompt: string; unit?: string }>;
  };
  value: { answers?: Record<string, string>; notes?: string };
  onChange: (v: { answers: Record<string, string>; notes?: string }) => void;
}) {
  const answers = value.answers ?? {};
  return (
    <div className="flex flex-col gap-4">
      {content.data && <DataTable data={content.data} />}
      {content.questions.map((q) => (
        <label key={q.id} className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">{q.prompt}</span>
          <div className="flex items-center gap-2">
            <input
              inputMode="decimal"
              className={`${inputCls} max-w-[220px]`}
              value={answers[q.id] ?? ""}
              onChange={(e) =>
                onChange({ ...value, answers: { ...answers, [q.id]: e.target.value } })
              }
            />
            {q.unit && <span className="text-sm text-muted-foreground">{q.unit}</span>}
          </div>
        </label>
      ))}
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Notes on your method (optional)</span>
        <textarea
          rows={3}
          className={inputCls}
          value={value.notes ?? ""}
          onChange={(e) => onChange({ answers, notes: e.target.value })}
        />
      </label>
    </div>
  );
}

export type RunResult =
  | { kind: "code"; ok: boolean; stdout: string; error: string | null; status: string }
  | { kind: "sql"; ok: true; rows: string[][]; total_rows: number }
  | { kind: "sql"; ok: false; error: string };

export function CodeAnswer({
  content,
  value,
  onChange,
  field = "code",
  onRun,
}: {
  content: {
    starter_code?: string;
    schema?: string;
    sample?: string;
    visible_tests?: string;
    language?: string;
  };
  value: Record<string, string>;
  onChange: (v: Record<string, string>) => void;
  field?: "code" | "sql";
  /** Runs the current code or query and shows the learner's own output (not the hidden tests). */
  onRun?: (source: string) => Promise<RunResult>;
}) {
  const code = value[field] ?? (field === "code" ? (content.starter_code ?? "") : "");
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<RunResult | { kind: "fail"; error: string } | null>(null);
  const run = async () => {
    if (!onRun || !code.trim()) return;
    setRunning(true);
    try {
      setResult(await onRun(code));
    } catch (e) {
      setResult({
        kind: "fail",
        error: e instanceof Error ? e.message : "Couldn't run your code.",
      });
    } finally {
      setRunning(false);
    }
  };
  const sqlMode = field === "sql";
  const language = sqlMode
    ? "sql"
    : content.language === "typescript"
      ? "typescript"
      : "javascript";
  const file = sqlMode ? "query.sql" : language === "typescript" ? "solution.ts" : "solution.js";
  const reset = async () => {
    if (
      await hzConfirm({
        title: "Start again?",
        body: "This replaces your code with the original starter code.",
        confirmLabel: "Start again",
        cancelLabel: "Keep my code",
      })
    )
      onChange({ ...value, [field]: content.starter_code ?? "" });
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="card-duo overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/60 px-3 py-2">
          <span className="flex items-center gap-2 font-mono text-[13px] font-semibold">
            <FileCode2 className="h-4 w-4 text-primary" /> {file}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void reset()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-[13px] font-semibold hover:border-primary"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Start again
            </button>
            {onRun && (
              <button
                type="button"
                onClick={() => void run()}
                disabled={running || !code.trim()}
                title="Ctrl/⌘ + Enter"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803d] px-4 py-1.5 text-[13px] font-bold text-white hover:bg-[#166534] disabled:opacity-50"
              >
                {running ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                {sqlMode ? "Run query" : "Run code"}
              </button>
            )}
          </div>
        </div>
        <div className="flex flex-col lg:flex-row">
          <aside className="flex shrink-0 flex-col gap-4 border-b border-border bg-muted/30 p-4 text-[14px] leading-relaxed lg:w-72 lg:border-b-0 lg:border-r">
            <div>
              <h3 className="mb-1.5 font-bold">How it works</h3>
              <ol className="flex list-decimal flex-col gap-1.5 pl-4">
                {(sqlMode
                  ? [
                      "Write one SQLite query.",
                      "Press Run query to see the rows. Run it as often as you like.",
                      "Submit when the rows look right.",
                    ]
                  : [
                      "Keep the function name from the starter code.",
                      "Add console.log(...) and press Run code to see what it returns.",
                      "Submit when it works. Hidden tests check normal and unusual cases.",
                    ]
                ).map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ol>
            </div>
            {content.visible_tests && (
              <div>
                <h3 className="mb-1.5 font-bold">Example</h3>
                <code className="block whitespace-pre-wrap break-words rounded-lg border border-border bg-background p-2.5 text-[13px]">
                  {content.visible_tests}
                </code>
              </div>
            )}
            {content.schema && (
              <div className="min-w-0">
                <h3 className="mb-1.5 font-bold">Tables</h3>
                <pre className="overflow-x-auto rounded-lg border border-border bg-background p-2.5 text-[13px] leading-relaxed">
                  {content.schema}
                  {content.sample ? `\n\n-- ${content.sample}` : ""}
                </pre>
              </div>
            )}
          </aside>
          <div className="min-w-0 flex-1">
            <Suspense fallback={<Skeleton className="h-[460px] w-full" />}>
              <CodeEditor
                bare
                value={code}
                onChange={(v) => onChange({ ...value, [field]: v })}
                language={language}
                minHeight="380px"
                onRun={onRun ? () => void run() : undefined}
              />
            </Suspense>
            {onRun && (
              <div className="border-t border-border bg-[#0f141a] text-[#e6edf3]">
                <div className="px-3 py-1.5 text-xs font-bold uppercase tracking-widest text-[#9da7b3]">
                  {sqlMode ? "Results" : "Console"}
                </div>
                <div
                  className="h-44 overflow-auto px-3 pb-3 font-mono text-[13px] leading-relaxed"
                  aria-live="polite"
                >
                  {running ? (
                    <span className="text-[#9da7b3]">Running…</span>
                  ) : result ? (
                    <RunOutput result={result} />
                  ) : (
                    <span className="text-[#9da7b3]">
                      Press Run (Ctrl/⌘ + Enter) to see what your {sqlMode ? "query" : "code"} does.
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      {!sqlMode && (
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">
            Notes: how did you solve it, and which unusual cases did you handle?
          </span>
          <textarea
            rows={3}
            className={inputCls}
            value={value.notes ?? ""}
            onChange={(e) => onChange({ ...value, [field]: code, notes: e.target.value })}
          />
        </label>
      )}
    </div>
  );
}

export function WrittenAnswer({
  content,
  value,
  onChange,
}: {
  content: { allow_image?: boolean };
  value: { text?: string; image_path?: string; links?: string[] };
  onChange: (v: { text: string; image_path?: string; links?: string[] }) => void;
}) {
  const text = value.text ?? "";
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState("");
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) return setErr("Images must be under 5 MB.");
    setErr("");
    setUploading(true);
    try {
      const path = await uploadFile(f);
      onChange({ ...value, text, image_path: path });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };
  return (
    <div className="flex flex-col gap-3">
      {content.allow_image && (
        <div className="rounded-xl border-2 border-dashed border-border p-4">
          <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold">
            {uploading ? (
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
            ) : (
              <ImagePlus className="h-5 w-5 text-primary" />
            )}
            {value.image_path
              ? "Design uploaded — replace it"
              : "Upload your design (PNG/JPG, max 5 MB)"}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={(e) => onFile(e.target.files?.[0])}
            />
          </label>
          {err && <p className="mt-2 text-xs font-semibold text-red-500">{err}</p>}
        </div>
      )}
      <label className="flex flex-col gap-1.5">
        <span className="flex items-center justify-between text-sm font-semibold">
          Your answer{" "}
          <span className="text-xs font-normal text-muted-foreground">{words} words</span>
        </span>
        <textarea
          rows={18}
          className={`${inputCls} leading-relaxed`}
          value={text}
          onChange={(e) => onChange({ ...value, text: e.target.value })}
          placeholder="Write your answer here. Markdown is fine."
        />
      </label>
    </div>
  );
}

/** Shown inside the dark console. */
function RunOutput({ result }: { result: RunResult | { kind: "fail"; error: string } }) {
  if (result.kind === "fail" || (result.kind === "sql" && !result.ok))
    return <pre className="whitespace-pre-wrap text-[#ff8a80]">{result.error}</pre>;
  if (result.kind === "sql")
    return (
      <>
        <div className="mb-2 text-[#7dd3fc]">
          {result.total_rows} row{result.total_rows === 1 ? "" : "s"}
          {result.total_rows > result.rows.length && ` (first ${result.rows.length} shown)`}
        </div>
        <table>
          <tbody>
            {result.rows.map((r, i) => (
              <tr key={i} className="border-t border-white/15 first:border-t-0">
                {r.map((c, j) => (
                  <td key={j} className="whitespace-nowrap py-1 pr-6">
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </>
    );
  return (
    <>
      <div className={result.status === "Accepted" ? "text-[#86efac]" : "text-[#ffd166]"}>
        {result.status === "Accepted" ? "Ran without errors" : result.status}
      </div>
      <pre className="whitespace-pre-wrap">
        {result.stdout ||
          (result.error ? "" : "Nothing printed. Add console.log(...) to see values.")}
      </pre>
      {result.error && <pre className="whitespace-pre-wrap text-[#ff8a80]">{result.error}</pre>}
    </>
  );
}
