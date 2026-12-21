/* eslint-disable @typescript-eslint/no-explicit-any -- tool outputs are JSON */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  addEdge,
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { toPng } from "html-to-image";
import { Download, LayoutGrid, Sparkles, Trash2 } from "lucide-react";
import { useTheme } from "@/lib/theme";
import { ButtonSpinner } from "./Loader";
import { hzToast } from "./Toast";

export type Kind = "trigger" | "process" | "decision" | "database" | "output";
/** One saved step. Position and links are optional so boards saved before they existed still load. */
export type CanvasNode = {
  id: string;
  label: string;
  kind: Kind;
  x?: number;
  y?: number;
  next?: string[];
};

const MAX_NODES = 40;
const W = 190;
const H = 84;

const KINDS: Record<Kind, { name: string; color: string; hint: string }> = {
  trigger: { name: "Start", color: "#0ea5e9", hint: "What kicks the flow off" },
  process: { name: "Step", color: "#64748b", hint: "Something that happens" },
  decision: { name: "Decision", color: "#d97706", hint: "A yes / no question" },
  database: { name: "Data", color: "#16a34a", hint: "Read or save data" },
  output: { name: "Result", color: "#7c3aed", hint: "What the user gets" },
};

/** Standard flowchart outlines, drawn to the node's size. */
function Shape({ kind, color, selected }: { kind: Kind; color: string; selected: boolean }) {
  const common = {
    fill: "var(--card)",
    stroke: color,
    strokeWidth: selected ? 3.5 : 2,
    vectorEffect: "non-scaling-stroke" as const,
  };
  return (
    <svg
      className="absolute inset-0 h-full w-full overflow-visible drop-shadow-md"
      viewBox={`0 0 ${W} ${H}`}
      aria-hidden
    >
      {kind === "trigger" && (
        <rect x="1" y="1" width={W - 2} height={H - 2} rx={H / 2} {...common} />
      )}
      {kind === "process" && <rect x="1" y="1" width={W - 2} height={H - 2} rx="10" {...common} />}
      {kind === "decision" && (
        <polygon points={`${W / 2},1 ${W - 1},${H / 2} ${W / 2},${H - 1} 1,${H / 2}`} {...common} />
      )}
      {kind === "database" && (
        <>
          <path
            d={`M1 12 V${H - 12} C1 ${H + 3} ${W - 1} ${H + 3} ${W - 1} ${H - 12} V12`}
            {...common}
          />
          <ellipse cx={W / 2} cy="12" rx={W / 2 - 1} ry="11" {...common} />
        </>
      )}
      {kind === "output" && (
        <polygon points={`20,1 ${W - 1},1 ${W - 20},${H - 1} 1,${H - 1}`} {...common} />
      )}
    </svg>
  );
}

type Data = { label: string; kind: Kind };
type FlowNode = Node<Data, "step">;
const Rename = createContext<(id: string, label: string) => void>(() => {});

function StepNode({ id, data, selected }: NodeProps<FlowNode>) {
  const rename = useContext(Rename);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(data.label);
  const k = KINDS[data.kind];
  const done = () => {
    setEditing(false);
    if (text.trim() && text !== data.label) rename(id, text.trim().slice(0, 80));
    else setText(data.label);
  };
  return (
    <div
      className="group relative grid place-items-center"
      style={{ width: W, height: H }}
      onDoubleClick={() => {
        setText(data.label);
        setEditing(true);
      }}
    >
      <Shape kind={data.kind} color={k.color} selected={Boolean(selected)} />
      <Handle type="target" position={Position.Top} />
      <div
        className={`relative z-10 flex flex-col items-center text-center ${data.kind === "decision" ? "w-[62%]" : "w-[82%]"} ${data.kind === "database" ? "pt-3" : ""}`}
      >
        <span
          className="text-[10px] font-bold uppercase tracking-widest"
          style={{ color: k.color }}
        >
          {k.name}
        </span>
        {editing ? (
          <input
            autoFocus
            value={text}
            maxLength={80}
            aria-label="Step text"
            onChange={(e) => setText(e.target.value)}
            onBlur={done}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter") done();
              if (e.key === "Escape") {
                setText(data.label);
                setEditing(false);
              }
            }}
            className="nodrag w-full rounded border border-primary bg-background px-1 text-center !text-[13px] outline-none"
          />
        ) : (
          <span className="line-clamp-2 text-[13px] font-semibold leading-snug">{data.label}</span>
        )}
      </div>
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}

const nodeTypes = { step: StepNode };
const edgeStyle = {
  type: "smoothstep" as const,
  markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18 },
  style: { strokeWidth: 2 },
};
const link = (source: string, target: string): Edge => ({
  id: `${source}>${target}`,
  source,
  target,
  ...edgeStyle,
});

/** Saved steps to diagram. Older boards have no positions or links: show them as one chain. */
function toFlow(saved: CanvasNode[]) {
  const linked = saved.some((n) => n.next);
  const ids = new Set(saved.map((n) => n.id));
  const nodes: FlowNode[] = saved.map((n, i) => ({
    id: n.id,
    type: "step",
    position: { x: n.x ?? 0, y: n.y ?? i * 130 },
    data: { label: n.label, kind: n.kind },
  }));
  const edges = saved.flatMap((n, i) => {
    const targets = linked ? (n.next ?? []) : saved[i + 1] ? [saved[i + 1].id] : [];
    return targets.filter((t) => ids.has(t)).map((t) => link(n.id, t));
  });
  return { nodes, edges };
}

const fromFlow = (nodes: FlowNode[], edges: Edge[]): CanvasNode[] =>
  nodes.map((n) => ({
    id: n.id,
    label: n.data.label,
    kind: n.data.kind,
    x: Math.round(n.position.x),
    y: Math.round(n.position.y),
    next: edges.filter((e) => e.source === n.id).map((e) => e.target),
  }));

/** Top-to-bottom layers by link depth. */
function arrange(nodes: FlowNode[], edges: Edge[]) {
  const depth = new Map(nodes.map((n) => [n.id, 0]));
  for (let pass = 0; pass < nodes.length; pass++)
    for (const e of edges) {
      const d = (depth.get(e.source) ?? 0) + 1;
      if (d > (depth.get(e.target) ?? 0) && d < nodes.length) depth.set(e.target, d);
    }
  const rows = new Map<number, number>();
  const size = new Map<number, number>();
  for (const d of depth.values()) size.set(d, (size.get(d) ?? 0) + 1);
  return nodes.map((n) => {
    const d = depth.get(n.id)!;
    const col = rows.get(d) ?? 0;
    rows.set(d, col + 1);
    return { ...n, position: { x: (col - (size.get(d)! - 1) / 2) * (W + 50), y: d * (H + 56) } };
  });
}

type Props = {
  initial: CanvasNode[];
  price: number;
  onSave: (nodes: CanvasNode[]) => void;
  /** Asks the AI for one step; resolves to it, or null if the run failed. */
  onAsk: (prompt: string) => Promise<CanvasNode | null>;
  asking: boolean;
};

function Flow({ initial, price, onSave, onAsk, asking }: Props) {
  const { theme } = useTheme();
  const flow = useReactFlow();
  const [start] = useState(() => toFlow(initial));
  const [nodes, setNodes, onNodesChange] = useNodesState<FlowNode>(start.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(start.edges);
  const [prompt, setPrompt] = useState("");
  const wrap = useRef<HTMLDivElement>(null);

  // Save shortly after any real change, and immediately if the tool is closed first.
  const snapshot = JSON.stringify(fromFlow(nodes, edges));
  const latest = useRef(snapshot);
  const saved = useRef(snapshot);
  const save = useRef(onSave);
  latest.current = snapshot;
  save.current = onSave;
  const flush = useCallback(() => {
    if (latest.current === saved.current) return;
    saved.current = latest.current;
    save.current(JSON.parse(latest.current));
  }, []);
  useEffect(() => {
    const t = setTimeout(flush, 700);
    return () => clearTimeout(t);
  }, [snapshot, flush]);
  useEffect(() => flush, [flush]);

  const rename = useCallback(
    (id: string, label: string) =>
      setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, data: { ...n.data, label } } : n))),
    [setNodes],
  );

  /** Adds a step under the selected one (or the last one) and links them. */
  const add = (step: { id?: string; kind: Kind; label: string }) => {
    if (nodes.length >= MAX_NODES) {
      hzToast.info("Canvas is full", `A board holds up to ${MAX_NODES} steps.`);
      return;
    }
    const from = nodes.find((n) => n.selected) ?? nodes[nodes.length - 1];
    const id = step.id ?? `n-${Math.random().toString(36).slice(2, 8)}`;
    const children = from ? edges.filter((e) => e.source === from.id).length : 0;
    const position = from
      ? { x: from.position.x + children * (W + 50), y: from.position.y + H + 56 }
      : { x: 0, y: 0 };
    setNodes((ns) => [
      ...ns.map((n) => ({ ...n, selected: false })),
      { id, type: "step", position, selected: true, data: { label: step.label, kind: step.kind } },
    ]);
    if (from) setEdges((es) => [...es, link(from.id, id)]);
    setTimeout(() => void flow.fitView({ duration: 300, maxZoom: 1, padding: 0.2 }), 200);
  };

  const selected = nodes.some((n) => n.selected) || edges.some((e) => e.selected);
  const remove = () =>
    void flow.deleteElements({
      nodes: nodes.filter((n) => n.selected),
      edges: edges.filter((e) => e.selected),
    });

  const download = async () => {
    const el = wrap.current?.querySelector<HTMLElement>(".react-flow");
    if (!el) return;
    await flow.fitView({ padding: 0.15 });
    try {
      const url = await toPng(el, {
        pixelRatio: 2,
        backgroundColor: theme === "dark" ? "#1c2026" : "#ffffff",
        filter: (n) =>
          !/react-flow__(controls|minimap|panel)/.test(
            (n as HTMLElement).className?.toString?.() ?? "",
          ),
      });
      const a = document.createElement("a");
      a.href = url;
      a.download = "flowchart.png";
      a.click();
    } catch {
      hzToast.info("Couldn't export the image", "Take a screenshot of the canvas instead.");
    }
  };

  const tool =
    "inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-[13px] font-semibold hover:border-primary disabled:opacity-40";

  return (
    <div className="card-duo flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-display text-base font-bold">Logic Canvas</div>
          <p className="text-[13px] text-muted-foreground">
            Drag to move. Pull from a dot to connect. Double-click to rename. Saves automatically.
          </p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (prompt.trim().length < 3 || asking) return;
            void onAsk(prompt).then((n) => {
              if (!n) return;
              add(n);
              setPrompt("");
            });
          }}
          className="flex w-full max-w-lg items-center gap-2"
        >
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            maxLength={200}
            aria-label="Describe a step for the AI to add"
            placeholder="If the payment webhook times out after 5s…"
            className="min-w-0 flex-1 rounded-xl border border-border bg-background px-3.5 py-2.5 outline-none focus:border-primary"
          />
          <button
            disabled={asking || prompt.trim().length < 3}
            className="btn-duo shrink-0 !px-4 !py-2.5 text-xs disabled:opacity-50"
          >
            {asking ? <ButtonSpinner /> : <Sparkles className="h-3.5 w-3.5" />} AI add ({price})
          </button>
        </form>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {(Object.keys(KINDS) as Kind[]).map((k) => (
          <button
            key={k}
            type="button"
            title={KINDS[k].hint}
            onClick={() => add({ kind: k, label: `New ${KINDS[k].name.toLowerCase()}` })}
            className={tool}
          >
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: KINDS[k].color }} />+{" "}
            {KINDS[k].name}
          </button>
        ))}
        <span className="flex-1" />
        <button type="button" onClick={remove} disabled={!selected} className={tool}>
          <Trash2 className="h-4 w-4" /> Delete
        </button>
        <button
          type="button"
          onClick={() => {
            setNodes((ns) => arrange(ns, edges));
            setTimeout(() => void flow.fitView({ duration: 300, maxZoom: 1, padding: 0.2 }), 200);
          }}
          className={tool}
        >
          <LayoutGrid className="h-4 w-4" /> Tidy up
        </button>
        <button type="button" onClick={() => void download()} className={tool}>
          <Download className="h-4 w-4" /> PNG
        </button>
      </div>
      <div
        ref={wrap}
        className="h-[560px] overflow-hidden rounded-xl border border-border bg-background"
      >
        <Rename.Provider value={rename}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={(c: Connection) => {
              if (c.source !== c.target) setEdges((es) => addEdge({ ...c, ...edgeStyle }, es));
            }}
            colorMode={theme === "dark" ? "dark" : "light"}
            deleteKeyCode={["Backspace", "Delete"]}
            snapToGrid
            snapGrid={[10, 10]}
            fitView
            fitViewOptions={{ maxZoom: 1, padding: 0.2 }}
            minZoom={0.3}
          >
            <Background variant={BackgroundVariant.Dots} gap={20} size={1.4} />
            <Controls showInteractive={false} />
            <MiniMap
              pannable
              zoomable
              className="!hidden sm:!block"
              nodeColor={(n: any) => KINDS[n.data.kind as Kind].color}
            />
          </ReactFlow>
        </Rename.Provider>
      </div>
    </div>
  );
}

export default function LogicCanvas(props: Props) {
  return (
    <ReactFlowProvider>
      <Flow {...props} />
    </ReactFlowProvider>
  );
}
