import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Bot, Clock, Video } from "lucide-react";
import { api } from "@/lib/api";
import {
  bestTime,
  hourLabel,
  LONG_DAYS,
  slotsText,
  todayIndex,
  type Slot,
} from "@/lib/availability";
import { roleName } from "@/lib/journey";
import { memberName, type TeamMember } from "@/lib/team";
import { Card } from "./ui";
import { CallButton } from "./VoiceCall";

type Checkin = {
  id: string;
  user_id: string;
  checkin_date: string;
  blockers: string | null;
  availability: Slot[] | null;
};

const initials = (n: string) =>
  n
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

/** Who's on the squad, when they're free this week, and the best time for a call. */
export function SquadPanel({
  members,
  myId,
  readOnly,
}: {
  members: TeamMember[];
  myId: string;
  readOnly: boolean;
}) {
  const { data } = useQuery({
    queryKey: ["team", "checkins"],
    queryFn: () => api<Checkin[]>("/team/checkins"),
  });
  // Newest first, so the first match is the latest.
  const latest = (userId: string | null) => data?.find((c) => c.user_id === userId);
  const hoursOf = (userId: string | null) =>
    data?.find((c) => c.user_id === userId && c.availability)?.availability ?? null;
  const real = members.filter((m) => m.user_id);
  const best = bestTime(real.map((m) => hoursOf(m.user_id) ?? []));
  const sorted = [...members].sort(
    (a, b) =>
      Number(b.user_id === myId) - Number(a.user_id === myId) ||
      Number(a.is_standin) - Number(b.is_standin),
  );
  return (
    <div className="flex flex-col gap-5">
      <Card>
        <h2 className="font-display text-lg font-bold">Best time for a call</h2>
        <p className="mt-1 text-base">
          {best ? (
            <>
              <b>
                {best.day === todayIndex() ? "Today" : LONG_DAYS[best.day]}, {hourLabel(best.start)}{" "}
                to {hourLabel(best.end)}
              </b>
              <span className="text-muted-foreground">
                {" "}
                ({best.free} of {real.length} free)
              </span>
            </>
          ) : real.length < 2 ? (
            <span className="text-muted-foreground">
              Your teammates are AI for now, so call or message them any time.
            </span>
          ) : (
            <span className="text-muted-foreground">
              We'll suggest one when two of you have picked hours that match.
            </span>
          )}
        </p>
        {real.length > 1 && (
          <a
            href="https://meet.google.com/new"
            target="_blank"
            rel="noreferrer"
            className="btn-duo-outline mt-4 w-full !py-2.5"
          >
            <Video className="h-5 w-5" /> Start a call
          </a>
        )}
      </Card>
      <Card>
        <h2 className="font-display text-lg font-bold">Your squad</h2>
        <ul className="mt-3 flex flex-col divide-y divide-border">
          {sorted.map((m) => {
            const me = m.user_id === myId;
            const name = me ? "You" : m.is_standin ? "AI teammate" : memberName(m);
            const hours = hoursOf(m.user_id);
            const blocker = latest(m.user_id)?.blockers;
            return (
              <li key={m.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                <span
                  className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-sm font-bold ${me ? "bg-primary text-primary-foreground" : m.is_standin ? "bg-muted" : "bg-primary/15 text-primary"}`}
                >
                  {m.is_standin ? <Bot className="h-5 w-5" /> : initials(memberName(m))}
                </span>
                <div className="min-w-0">
                  <div className="text-base font-bold leading-snug">{roleName(m.role_id)}</div>
                  <div className="text-sm text-muted-foreground">{name}</div>
                  {!m.is_standin && (
                    <div className="mt-1 flex items-start gap-1.5 text-sm">
                      <Clock className="mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                      {hours
                        ? hours.length
                          ? slotsText(hours)
                          : "Not free this week"
                        : "No hours picked yet"}
                    </div>
                  )}
                  {blocker && (
                    <div className="mt-1 flex items-start gap-1.5 text-sm font-semibold text-[color:var(--fire-ink)]">
                      <AlertTriangle className="mt-1 h-3.5 w-3.5 shrink-0" /> Needs help: {blocker}
                    </div>
                  )}
                </div>
                {m.is_standin && !readOnly && (
                  <span className="ml-auto self-center">
                    <CallButton roleId={m.role_id} />
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
