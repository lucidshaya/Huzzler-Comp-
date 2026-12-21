import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarCheck, Check, CheckCircle2, Clock } from "lucide-react";
import { api } from "@/lib/api";
import {
  DAYS,
  hourLabel,
  isFree,
  setThisWeek,
  todayIndex,
  totalHours,
  type Slot,
} from "@/lib/availability";
import { Card, ErrorNote, inputCls } from "@/components/app/ui";
import { ButtonSpinner } from "./Loader";
import { Modal } from "./Modal";
import { hzToast } from "./Toast";

export type Availability = { slots: Slot[]; set_on: string } | null;

const BLOCKS = [8, 10, 12, 14, 16, 18, 20];
const key = (day: number, start: number) => `${day}-${start}`;
const PRESETS: Array<{ label: string; on: (day: number, start: number) => boolean }> = [
  { label: "Weekday evenings", on: (d, h) => d < 5 && h >= 18 },
  { label: "Weekday daytime", on: (d, h) => d < 5 && h >= 8 && h < 16 },
  { label: "Weekends", on: (d) => d >= 5 },
];

/**
 * Daily check-in. One tap when this week's hours are already picked; the first one of the week
 * opens the hours picker. Counts toward reliability and shows the squad when you're around.
 */
export function CheckIn({
  checkedIn,
  availability,
}: {
  checkedIn: boolean;
  availability: Availability;
}) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const current = availability && setThisWeek(availability.set_on) ? availability.slots : null;
  const send = useMutation({
    mutationFn: (v: { hours: Slot[]; blockers?: string }) => api("/checkins", { body: v }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["workspace"] });
      void qc.invalidateQueries({ queryKey: ["team", "checkins"] });
      setOpen(false);
      hzToast.success("You're checked in", "Your squad can see when you're free.");
    },
  });

  return (
    <Card>
      <div className="flex items-center gap-3">
        <span
          className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${checkedIn ? "bg-[#15803d] text-white" : "bg-primary text-primary-foreground"}`}
        >
          {checkedIn ? <CheckCircle2 className="h-6 w-6" /> : <CalendarCheck className="h-6 w-6" />}
        </span>
        <div>
          <h2 className="font-display text-lg font-bold">
            {checkedIn ? "You're checked in" : "Check in for today"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {current
              ? `${totalHours(current)} hours free this week`
              : "Tap, then pick the hours you're free"}
          </p>
        </div>
      </div>
      {!checkedIn && (
        <button
          type="button"
          disabled={send.isPending}
          onClick={() => (current ? send.mutate({ hours: current }) : setOpen(true))}
          className="btn-duo mt-4 w-full"
        >
          {send.isPending && !open ? <ButtonSpinner /> : <Check className="h-5 w-5" />} Check in
        </button>
      )}
      {(checkedIn || current) && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline"
        >
          <Clock className="h-4 w-4" /> {current ? "Change my hours" : "Pick my hours"}
        </button>
      )}
      {!open && <ErrorNote error={send.error} />}
      {open && (
        <HoursPicker
          initial={availability?.slots ?? []}
          pending={send.isPending}
          error={send.error}
          onClose={() => setOpen(false)}
          onSave={(hours, blockers) => send.mutate({ hours, blockers })}
        />
      )}
    </Card>
  );
}

function HoursPicker({
  initial,
  pending,
  error,
  onClose,
  onSave,
}: {
  initial: Slot[];
  pending: boolean;
  error: unknown;
  onClose: () => void;
  onSave: (hours: Slot[], blockers?: string) => void;
}) {
  const [on, setOn] = useState<Set<string>>(
    () =>
      new Set(
        DAYS.flatMap((_, d) => BLOCKS.filter((h) => isFree(initial, d, h)).map((h) => key(d, h))),
      ),
  );
  const [stuck, setStuck] = useState(false);
  const [note, setNote] = useState("");
  const order = DAYS.map((_, i) => (todayIndex() + i) % 7);
  const toggle = (keys: string[]) =>
    setOn((s) => {
      const next = new Set(s);
      const all = keys.every((k) => next.has(k));
      for (const k of keys)
        if (all) next.delete(k);
        else next.add(k);
      return next;
    });
  const hours = on.size * 2;
  const save = () =>
    onSave(
      [...on].map((k) => {
        const [day, start] = k.split("-").map(Number);
        return { day, start, end: start + 2 };
      }),
      stuck && note.trim() ? note.trim() : undefined,
    );
  return (
    <Modal
      title="When are you free this week?"
      subtitle="Tap the times you can work. Your squad uses this to plan calls."
      onClose={onClose}
      footer={
        <>
          <ErrorNote error={error} />
          <button type="button" onClick={save} disabled={pending} className="btn-duo w-full">
            {pending ? <ButtonSpinner /> : <Check className="h-5 w-5" />}
            {hours ? `Check in · ${hours} hours` : "Check in · not free this week"}
          </button>
        </>
      }
    >
      <div className="mb-4 flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() =>
              toggle(DAYS.flatMap((_, d) => BLOCKS.filter((h) => p.on(d, h)).map((h) => key(d, h))))
            }
            className="rounded-full border-2 border-border px-3.5 py-1.5 text-sm font-semibold hover:border-primary"
          >
            {p.label}
          </button>
        ))}
        {on.size > 0 && (
          <button
            type="button"
            onClick={() => setOn(new Set())}
            className="px-2 py-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
          >
            Clear
          </button>
        )}
      </div>
      <div className="grid grid-cols-[3.25rem_repeat(7,minmax(0,1fr))] gap-1.5">
        <span />
        {BLOCKS.map((h) => (
          <span key={h} className="text-center text-xs font-semibold text-muted-foreground">
            {hourLabel(h)}
          </span>
        ))}
        {order.map((d, i) => (
          <div key={d} className="contents">
            <button
              type="button"
              onClick={() => toggle(BLOCKS.map((h) => key(d, h)))}
              title="Pick the whole day"
              className="rounded-lg text-left text-sm font-bold hover:text-primary"
            >
              {i === 0 ? "Today" : DAYS[d]}
            </button>
            {BLOCKS.map((h) => {
              const free = on.has(key(d, h));
              return (
                <button
                  key={h}
                  type="button"
                  aria-pressed={free}
                  aria-label={`${DAYS[d]} ${hourLabel(h)} to ${hourLabel(h + 2)}`}
                  onClick={() => toggle([key(d, h)])}
                  className={`grid h-11 place-items-center rounded-lg border-2 transition-colors ${free ? "border-primary bg-primary text-primary-foreground" : "border-border bg-muted/40 hover:border-primary"}`}
                >
                  {free && <Check className="h-5 w-5" strokeWidth={3} />}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Each box is 2 hours. Tap a day's name to pick the whole day.
      </p>
      <label className="mt-5 flex cursor-pointer items-center gap-2.5 text-sm font-semibold">
        <input
          type="checkbox"
          checked={stuck}
          onChange={(e) => setStuck(e.target.checked)}
          className="h-5 w-5 accent-[color:var(--primary)]"
        />
        I'm stuck on something
      </label>
      {stuck && (
        <input
          autoFocus
          value={note}
          maxLength={300}
          onChange={(e) => setNote(e.target.value)}
          aria-label="What are you stuck on?"
          placeholder="e.g. I need the designs"
          className={`${inputCls} mt-2 !py-2.5`}
        />
      )}
    </Modal>
  );
}
