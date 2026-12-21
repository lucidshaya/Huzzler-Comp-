import { useEffect, useRef, useState } from "react";
import { transform } from "sucrase";
import {
  Download,
  FileCode2,
  FilePlus2,
  Pencil,
  Play,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import CodeEditor, { type Lang } from "./CodeEditor";
import { hzConfirm } from "./Dialogs";
import { ButtonSpinner } from "./Loader";
import { hzToast } from "./Toast";

type Files = Record<string, string>;
type Line = { level: "log" | "warn" | "error" | "info"; text: string };

const TIMEOUT_MS = 4000;
const NAME_OK = /^[\w-]+(\/[\w-]+)*\.[a-z]+$/i;

const langOf = (name: string): Lang =>
  /\.tsx?$/.test(name)
    ? "typescript"
    : /\.[mc]?jsx?$/.test(name)
      ? "javascript"
      : /\.sql$/.test(name)
        ? "sql"
        : "text";
const runnable = (name: string) => /\.([mc]?js|ts)$/.test(name);

const starter = (task: string): Files => ({
  "src/main.ts": `// ${task}\nimport { total } from "./cart";\n\nconst items = [\n  { name: "Plan", price: 2500, qty: 2 },\n  { name: "Tokens", price: 500, qty: 3 },\n];\n\nconsole.log("Total:", total(items));\n`,
  "src/cart.ts": `export type Item = { name: string; price: number; qty: number };\n\nexport function total(items: Item[]): number {\n  return items.reduce((sum, i) => sum + i.price * i.qty, 0);\n}\n`,
  "notes.md": `# Notes\n\nWhat are you building, and how will you know it works?\n`,
});

/**
 * Runs inside a Web Worker: a tiny module loader over the open files, with console output sent back.
 * Kept as source text so it has no access to the page.
 */
const WORKER = `
const show = (v) => {
  if (typeof v === "string") return v;
  if (v instanceof Error) return v.name + ": " + v.message;
  if (typeof v === "function") return "[function " + (v.name || "anonymous") + "]";
  try { return JSON.stringify(v, null, 2) ?? String(v); } catch { return String(v); }
};
const send = (level, args) => postMessage({ level, text: args.map(show).join(" ") });
for (const level of ["log", "warn", "error", "info"]) console[level] = (...a) => send(level, a);
console.table = (v) => send("log", [v]);
addEventListener("unhandledrejection", (e) => send("error", [e.reason]));
onmessage = ({ data: { files, entry } }) => {
  const cache = {};
  const load = (path) => {
    if (cache[path]) return cache[path].exports;
    const module = (cache[path] = { exports: {} });
    const require = (spec) => {
      if (!spec.startsWith(".")) throw new Error("Only your own files can be imported, not \\"" + spec + "\\".");
      const parts = path.split("/").slice(0, -1);
      for (const p of spec.split("/")) p === ".." ? parts.pop() : p !== "." && parts.push(p);
      const base = parts.join("/");
      const found = [base, base + ".ts", base + ".js", base + "/index.ts", base + "/index.js"].find((f) => f in files);
      if (!found) throw new Error("Cannot find \\"" + spec + "\\" from " + path);
      return load(found);
    };
    new Function("module", "exports", "require", files[path] + "\\n//# sourceURL=" + path)(module, module.exports, require);
    return module.exports;
  };
  try { load(entry); } catch (e) { send("error", [e.message ? e.name + ": " + e.message : e]); }
  postMessage({ done: true });
};
`;

function compile(files: Files): Files {
  const out: Files = {};
  for (const [name, code] of Object.entries(files)) {
    if (!runnable(name)) continue;
    try {
      out[name] = transform(code, {
        transforms: ["typescript", "imports"],
        filePath: name,
        preserveDynamicImport: true,
      }).code;
    } catch (e) {
      // Only matters if this file is actually imported.
      out[name] = `throw new SyntaxError(${JSON.stringify((e as Error).message)})`;
    }
  }
  return out;
}

function load(key: string, task: string): Files {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null") as Files | null;
    if (saved && Object.keys(saved).length) return saved;
  } catch {
    /* fall back to the starter */
  }
  return starter(task);
}

/** A small in-browser IDE: several files, tabs, syntax checks, and running JS/TS. */
export default function Ide({
  storageKey,
  task,
  price,
  completing,
  onAutocomplete,
}: {
  storageKey: string;
  task: string;
  price: number;
  completing: boolean;
  /** Asks the AI to continue the file; resolves to the text to append, or null. */
  onAutocomplete: (
    code: string,
    filename: string,
  ) => Promise<{ insert: string; note: string } | null>;
}) {
  const [files, setFiles] = useState<Files>(() => load(storageKey, task));
  const [active, setActive] = useState(() => Object.keys(files)[0]);
  const [open, setOpen] = useState(() => [Object.keys(files)[0]]);
  const [lines, setLines] = useState<Line[]>([]);
  const [running, setRunning] = useState(false);
  const [naming, setNaming] = useState<{ from: string | null; value: string } | null>(null);
  const worker = useRef<Worker | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const consoleEnd = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(files));
    } catch {
      /* storage full or blocked: the work stays in memory */
    }
  }, [files, storageKey]);
  useEffect(() => () => worker.current?.terminate(), []);
  useEffect(() => {
    // Scroll the console only, never the page.
    const box = consoleEnd.current?.parentElement;
    if (box) box.scrollTop = box.scrollHeight;
  }, [lines]);

  const code = files[active] ?? "";
  const say = (level: Line["level"], text: string) =>
    setLines((l) => [...l.slice(-300), { level, text }]);

  const stop = () => {
    clearTimeout(timer.current);
    worker.current?.terminate();
    worker.current = null;
    setRunning(false);
  };

  const run = () => {
    const entry = runnable(active) ? active : Object.keys(files).find(runnable);
    if (!entry) return say("info", "Add a .js or .ts file to run.");
    stop();
    setLines([{ level: "info", text: `$ run ${entry}` }]);
    const url = URL.createObjectURL(new Blob([WORKER], { type: "text/javascript" }));
    const w = new Worker(url);
    URL.revokeObjectURL(url);
    worker.current = w;
    setRunning(true);
    w.onmessage = ({ data }) => {
      if (!data.done) return say(data.level, data.text);
      clearTimeout(timer.current);
      setRunning(false);
      // Give promises and short timers a moment to print before shutting the worker down.
      timer.current = setTimeout(stop, TIMEOUT_MS);
    };
    timer.current = setTimeout(() => {
      say("error", `Stopped: still running after ${TIMEOUT_MS / 1000}s. Look for an endless loop.`);
      stop();
    }, TIMEOUT_MS);
    w.postMessage({ files: compile(files), entry });
  };

  const show = (name: string) => {
    setActive(name);
    setOpen((o) => (o.includes(name) ? o : [...o, name]));
  };
  const close = (name: string) => {
    if (open.length === 1) return;
    const next = open.filter((f) => f !== name);
    setOpen(next);
    if (active === name) setActive(next[next.length - 1]);
  };

  const commitName = () => {
    if (!naming) return;
    const name = naming.value.trim().replace(/^\/+/, "");
    const { from } = naming;
    setNaming(null);
    if (!name || name === from) return;
    if (!NAME_OK.test(name))
      return void hzToast.info("Use a file name like utils.ts", "Letters, numbers, - and _ only.");
    if (name in files) return void hzToast.info("That file already exists");
    if (from) {
      setFiles((f) =>
        Object.fromEntries(Object.entries(f).map(([k, v]) => [k === from ? name : k, v])),
      );
      setOpen((o) => o.map((f) => (f === from ? name : f)));
      if (active === from) setActive(name);
    } else {
      setFiles((f) => ({ ...f, [name]: "" }));
      show(name);
    }
  };

  const remove = async (name: string) => {
    if (Object.keys(files).length === 1) return;
    if (
      !(await hzConfirm({
        title: `Delete ${name}?`,
        body: "This can't be undone.",
        confirmLabel: "Delete",
        cancelLabel: "Keep",
      }))
    )
      return;
    const rest = Object.keys(files).filter((f) => f !== name);
    setFiles((f) => Object.fromEntries(Object.entries(f).filter(([k]) => k !== name)));
    const tabs = open.filter((f) => f !== name);
    setOpen(tabs.length ? tabs : [rest[0]]);
    if (active === name) setActive(tabs[tabs.length - 1] ?? rest[0]);
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([code], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = active.split("/").pop()!;
    a.click();
    URL.revokeObjectURL(url);
  };

  const autocomplete = () =>
    void onAutocomplete(code, active).then((r) => {
      if (!r) return;
      setFiles((f) => ({ ...f, [active]: (f[active] ?? "") + r.insert }));
      say("info", `AI: ${r.note}`);
    });

  const nameInput = naming && (
    <input
      autoFocus
      value={naming.value}
      aria-label="File name"
      onChange={(e) => setNaming({ ...naming, value: e.target.value })}
      onBlur={commitName}
      onKeyDown={(e) => {
        if (e.key === "Enter") commitName();
        if (e.key === "Escape") setNaming(null);
      }}
      className="w-full rounded border border-primary bg-background px-2 py-1 font-mono !text-[13px] outline-none"
    />
  );
  const icon = "rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground";
  const bar =
    "inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-[13px] font-semibold hover:border-primary disabled:opacity-50";

  return (
    <div className="card-duo overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/60 px-3 py-2">
        <span className="font-display text-sm font-bold">Code Sandbox</span>
        <div className="flex flex-wrap gap-2">
          {running ? (
            <button type="button" onClick={stop} className={bar}>
              <Square className="h-3.5 w-3.5" /> Stop
            </button>
          ) : (
            <button
              type="button"
              onClick={run}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803d] px-4 py-1.5 text-[13px] font-bold text-white hover:bg-[#166534]"
              title="Ctrl/⌘ + Enter"
            >
              <Play className="h-3.5 w-3.5" /> Run
            </button>
          )}
          <button type="button" onClick={autocomplete} disabled={completing} className={bar}>
            {completing ? <ButtonSpinner /> : <Sparkles className="h-3.5 w-3.5" />} AI complete (
            {price})
          </button>
          <button type="button" onClick={download} className={bar}>
            <Download className="h-3.5 w-3.5" /> Download
          </button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row">
        <nav
          className="shrink-0 border-b border-border bg-muted/30 p-2 md:w-52 md:border-b-0 md:border-r"
          aria-label="Files"
        >
          <div className="mb-1 flex items-center justify-between px-1">
            <span className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
              Explorer
            </span>
            <button
              type="button"
              aria-label="New file"
              onClick={() => setNaming({ from: null, value: "src/" })}
              className={icon}
            >
              <FilePlus2 className="h-4 w-4" />
            </button>
          </div>
          <ul className="flex max-h-40 flex-col gap-0.5 overflow-y-auto md:max-h-[520px]">
            {Object.keys(files)
              .sort()
              .map((name) => (
                <li key={name} className="group">
                  {naming?.from === name ? (
                    nameInput
                  ) : (
                    <div
                      className={`flex items-center rounded-md ${name === active ? "bg-primary/15" : "hover:bg-muted"}`}
                    >
                      <button
                        type="button"
                        onClick={() => show(name)}
                        className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left font-mono text-[13px]"
                      >
                        <FileCode2 className="h-3.5 w-3.5 shrink-0 text-primary" />
                        <span className="truncate">{name}</span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Rename ${name}`}
                        onClick={() => setNaming({ from: name, value: name })}
                        className={`${icon} md:opacity-0 md:focus:opacity-100 md:group-hover:opacity-100`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${name}`}
                        onClick={() => void remove(name)}
                        className={`${icon} md:opacity-0 md:focus:opacity-100 md:group-hover:opacity-100`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </li>
              ))}
            {naming && !naming.from && <li>{nameInput}</li>}
          </ul>
        </nav>

        <div className="min-w-0 flex-1">
          <div className="flex overflow-x-auto border-b border-border bg-muted/40" role="tablist">
            {open
              .filter((f) => f in files)
              .map((name) => (
                <div
                  key={name}
                  className={`flex shrink-0 items-center border-r border-border ${name === active ? "bg-background shadow-[inset_0_2px_0_var(--primary)]" : "text-muted-foreground"}`}
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={name === active}
                    onClick={() => setActive(name)}
                    className="px-3 py-2 font-mono text-[13px]"
                  >
                    {name.split("/").pop()}
                  </button>
                  {open.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Close ${name}`}
                      onClick={() => close(name)}
                      className={`${icon} mr-1 !p-0.5`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
          </div>
          <CodeEditor
            key={active}
            bare
            value={code}
            onChange={(v) => setFiles((f) => ({ ...f, [active]: v }))}
            language={langOf(active)}
            minHeight="360px"
            onRun={run}
          />
          <div className="border-t border-border bg-[#0f141a] text-[#e6edf3]">
            <div className="flex items-center justify-between px-3 py-1.5">
              <span className="text-[11px] font-bold uppercase tracking-widest text-[#9da7b3]">
                Console {running && "· running…"}
              </span>
              <button
                type="button"
                onClick={() => setLines([])}
                className="text-[12px] font-semibold text-[#9da7b3] hover:text-white"
              >
                Clear
              </button>
            </div>
            <div
              className="h-40 overflow-y-auto px-3 pb-2 font-mono text-[13px] leading-relaxed"
              aria-live="polite"
            >
              {lines.length === 0 && (
                <div className="text-[#9da7b3]">Press Run (Ctrl/⌘ + Enter) to see output here.</div>
              )}
              {lines.map((l, i) => (
                <pre
                  key={i}
                  className={`whitespace-pre-wrap break-words ${l.level === "error" ? "text-[#ff8a80]" : l.level === "warn" ? "text-[#ffd166]" : l.level === "info" ? "text-[#7dd3fc]" : ""}`}
                >
                  {l.text}
                </pre>
              ))}
              <div ref={consoleEnd} />
            </div>
          </div>
        </div>
      </div>
      <p className="border-t border-border px-3 py-2 text-[12px] text-muted-foreground">
        Files are saved in this browser only. Commit work you want to keep to your repository.
      </p>
    </div>
  );
}
