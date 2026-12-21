import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { api } from "@/lib/api";
import { ErrorNote, Progress } from "@/components/app/ui";

export type Step = { id: string; text: string; detail?: string };
export type Checklist = {
  steps: Step[];
  checked: Record<string, string>;
  source: "ai" | "library";
};

/** Ticks kept in this browser, for tasks without a saved checklist. */
function useLocalTicks(taskId: string) {
  const key = `hz-steps:${taskId}`;
  const [ticks, setTicks] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? "{}");
    } catch {
      return {};
    }
  });
  const set = (id: string, on: boolean) =>
    setTicks((old) => {
      const next = { ...old };
      if (on) next[id] = new Date().toISOString();
      else delete next[id];
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        /* storage blocked: ticks last until the page closes */
      }
      return next;
    });
  return [ticks, set] as const;
}

/**
 * The task as small steps, inside its "What to do" box. The person doing the task ticks them off.
 * Ticks are saved with the task when it has a saved checklist, otherwise in this browser.
 */
export function TaskSteps({
  taskId,
  checklist,
  steps: written,
  editable,
  handedIn,
}: {
  taskId: string;
  checklist: Checklist | null;
  steps: Step[] | null;
  editable: boolean;
  /** The work is in, so every step counts as done. */
  handedIn: boolean;
}) {
  const qc = useQueryClient();
  const key = ["task", taskId];
  const [local, setLocal] = useLocalTicks(taskId);
  const toggle = useMutation({
    mutationFn: (v: { step_id: string; done: boolean }) =>
      api<Checklist>(`/tasks/${taskId}/checklist`, { body: v }),
    // Tick immediately; the server's copy replaces it when it answers.
    onMutate: (v) => {
      qc.setQueryData(key, (old: { checklist: Checklist | null } | undefined) => {
        if (!old?.checklist) return old;
        const checked = { ...old.checklist.checked };
        if (v.done) checked[v.step_id] = new Date().toISOString();
        else delete checked[v.step_id];
        return { ...old, checklist: { ...old.checklist, checked } };
      });
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: key });
      void qc.invalidateQueries({ queryKey: ["workspace"] });
    },
  });

  const steps = checklist?.steps ?? written ?? [];
  if (!steps.length) return null;
  const ticks = checklist?.checked ?? local;
  const isDone = (id: string) => handedIn || Boolean(ticks[id]);
  const done = steps.filter((s) => isDone(s.id)).length;
  const next = editable ? steps.find((s) => !isDone(s.id)) : undefined;
  const canTick = editable && !handedIn;

  return (
    <div className="mt-6 border-t border-border pt-5">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-bold">Step by step</h3>
          {canTick && (
            <p className="text-sm text-muted-foreground">
              Just do the next one. Tick it when it's done.
            </p>
          )}
        </div>
        <span className="text-base font-bold">
          {done} of {steps.length} done
        </span>
      </div>
      <Progress value={(done / steps.length) * 100} />
      <ol className="mt-4 flex flex-col gap-2.5">
        {steps.map((s, i) => {
          const on = isDone(s.id);
          const now = s.id === next?.id;
          return (
            <li key={s.id}>
              <label
                className={`flex gap-3.5 rounded-xl border-2 p-4 transition-colors ${now ? "border-primary bg-primary/10" : on ? "border-[#15803d]/40 bg-[#15803d]/5" : "border-border"} ${canTick ? "cursor-pointer hover:border-primary" : ""}`}
              >
                <input
                  type="checkbox"
                  className="peer sr-only"
                  checked={on}
                  disabled={!canTick || toggle.isPending}
                  onChange={(e) =>
                    checklist
                      ? toggle.mutate({ step_id: s.id, done: e.target.checked })
                      : setLocal(s.id, e.target.checked)
                  }
                />
                <span
                  aria-hidden
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 text-base font-bold peer-focus-visible:ring-2 peer-focus-visible:ring-primary ${on ? "border-[#15803d] bg-[#15803d] text-white" : now ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}
                >
                  {on ? <Check className="h-5 w-5" strokeWidth={3} /> : i + 1}
                </span>
                <span className="min-w-0">
                  {now && (
                    <span className="mb-1 block text-sm font-bold text-primary">
                      {i === 0 ? "Start here · about 15 minutes" : "Do this next"}
                    </span>
                  )}
                  <span
                    className={`block text-base font-bold leading-snug ${on ? "text-muted-foreground" : ""}`}
                  >
                    {s.text}
                  </span>
                  {s.detail && (
                    <span className="mt-1 block text-[15px] leading-relaxed text-muted-foreground">
                      {s.detail}
                    </span>
                  )}
                </span>
              </label>
            </li>
          );
        })}
      </ol>
      <ErrorNote error={toggle.error} />
    </div>
  );
}
