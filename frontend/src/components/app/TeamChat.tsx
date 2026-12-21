import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AtSign, Bot, MessageSquare, Send } from "lucide-react";
import { api } from "@/lib/api";
import { roleName } from "@/lib/journey";
import { supabase } from "@/lib/supabase";
import type { TeamMember } from "@/lib/team";
import { ErrorNote, fmtDateTime, inputCls } from "./ui";
import { ButtonSpinner } from "./Loader";

type Message = {
  id: string;
  user_id: string | null;
  kind: string;
  author_label: string | null;
  body: string;
  created_at: string;
};

/** What the @ menu types for each AI teammate (backend/src/domain/standins.ts, ROLE_HANDLES). */
const HANDLE: Record<string, string> = {
  product_manager: "pm",
  uiux_designer: "designer",
  software_engineer: "engineer",
  qa_engineer: "qa",
  devops_engineer: "devops",
  technical_writer: "writer",
  data_analyst: "analyst",
  growth_marketer: "marketer",
};

/** Squad chat. AI teammates read every message and answer when it's for them; @ picks one. */
export function TeamChat({
  teamId,
  members,
  myId,
  readOnly,
}: {
  teamId: string;
  members: TeamMember[];
  myId: string;
  readOnly: boolean;
}) {
  const qc = useQueryClient();
  const [waiting, setWaiting] = useState(false);
  const { data: messages } = useQuery({
    queryKey: ["messages", teamId],
    queryFn: () => api<Message[]>("/team/messages"),
    // Live updates arrive on their own; this covers a dropped connection while a reply is due.
    refetchInterval: waiting ? 4000 : 60_000,
  });
  const [body, setBody] = useState("");
  const [menu, setMenu] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const ai = members.filter((m) => m.is_standin);
  const people = useMemo(
    () =>
      new Map(
        members
          .filter((m) => m.user_id)
          .map((m) => [
            m.user_id!,
            {
              name: (m.profile?.full_name ?? "Teammate").split(" ")[0],
              role: roleName(m.role_id),
            },
          ]),
      ),
    [members],
  );

  useEffect(() => {
    const ch = supabase()
      .channel(`chat-${teamId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `team_id=eq.${teamId}` },
        (payload) => {
          qc.setQueryData<Message[]>(["messages", teamId], (old = []) =>
            old.some((m) => m.id === (payload.new as Message).id)
              ? old
              : [...old, payload.new as Message],
          );
        },
      )
      .subscribe();
    return () => void supabase().removeChannel(ch);
  }, [teamId, qc]);

  const last = messages?.[messages.length - 1];
  useEffect(() => {
    if (last?.kind === "standin") setWaiting(false);
  }, [last?.id, last?.kind]);
  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => setWaiting(false), 25_000);
    return () => clearTimeout(t);
  }, [waiting]);
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages?.length, waiting]);

  const send = useMutation({
    mutationFn: () => api<Message>("/team/messages", { body: { body } }),
    onSuccess: (m) => {
      setBody("");
      setMenu(false);
      if (ai.length) setWaiting(true);
      qc.setQueryData<Message[]>(["messages", teamId], (old = []) =>
        old.some((x) => x.id === m.id) ? old : [...old, m],
      );
    },
  });
  const tag = (roleId: string) => {
    setBody((b) => `${b.replace(/@\w*$/, "").trimEnd()} @${HANDLE[roleId] ?? "ai"} `.trimStart());
    setMenu(false);
    inputRef.current?.focus();
  };

  return (
    <section className="card-duo flex h-[min(680px,78vh)] flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">
          <MessageSquare className="h-5 w-5 text-primary" /> Squad chat
        </h2>
        {ai.length > 0 && (
          <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Bot className="h-4 w-4" /> {ai.length} AI teammate{ai.length === 1 ? "" : "s"}{" "}
            listening
          </span>
        )}
      </div>
      <div
        ref={listRef}
        className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-5"
        aria-live="polite"
      >
        {(messages ?? []).map((m) => {
          const mine = m.user_id === myId;
          const person = people.get(m.user_id ?? "");
          const standin = m.kind === "standin";
          const who = mine
            ? "You"
            : m.kind === "user"
              ? (person?.name ?? "Teammate")
              : standin
                ? (m.author_label?.match(/\((.+)\)/)?.[1] ?? "AI teammate")
                : (m.author_label ?? "Huzzler");
          return (
            <div key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
              <div className="mb-1 flex flex-wrap items-center gap-1.5 text-[13px]">
                <b>{who}</b>
                {standin ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-bold">
                    <Bot className="h-3 w-3" /> AI
                  </span>
                ) : (
                  m.kind === "user" &&
                  person && (
                    <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs font-bold text-primary">
                      {person.role}
                    </span>
                  )
                )}
                <span className="text-muted-foreground">{fmtDateTime(m.created_at)}</span>
              </div>
              <div
                className={`max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-base leading-relaxed ${mine ? "rounded-tr-md bg-primary text-primary-foreground" : m.kind === "system" ? "border border-border bg-background" : "rounded-tl-md bg-muted"}`}
              >
                {m.body}
              </div>
            </div>
          );
        })}
        {(messages ?? []).length === 0 && (
          <p className="py-10 text-center text-base text-muted-foreground">
            Say hello to your team 👋
          </p>
        )}
        {waiting && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Bot className="h-4 w-4 animate-pulse" /> Your AI teammates are reading…
          </div>
        )}
      </div>
      {!readOnly && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (body.trim() && !send.isPending) send.mutate();
          }}
          className="relative border-t border-border p-3"
        >
          {menu && ai.length > 0 && (
            <div className="absolute bottom-full left-3 mb-2 w-72 max-w-[calc(100%-1.5rem)] rounded-2xl border border-border bg-card p-2 shadow-xl">
              <div className="px-2 pb-1 text-xs font-semibold text-muted-foreground">
                Ask an AI teammate
              </div>
              {ai.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => tag(m.role_id)}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left text-[15px] font-semibold hover:bg-muted"
                >
                  <Bot className="h-4 w-4 text-primary" /> {roleName(m.role_id)}
                  <span className="ml-auto text-sm font-normal text-muted-foreground">
                    @{HANDLE[m.role_id] ?? "ai"}
                  </span>
                </button>
              ))}
            </div>
          )}
          <ErrorNote error={send.error} />
          <div className="flex gap-2">
            {ai.length > 0 && (
              <button
                type="button"
                onClick={() => setMenu((v) => !v)}
                aria-expanded={menu}
                aria-label="Tag an AI teammate"
                title="Tag an AI teammate"
                className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl border-2 ${menu ? "border-primary bg-primary/10" : "border-border hover:border-primary"}`}
              >
                <AtSign className="h-5 w-5" />
              </button>
            )}
            <input
              ref={inputRef}
              aria-label="Message"
              className={`${inputCls} min-w-0 !py-2.5`}
              value={body}
              maxLength={4000}
              onChange={(e) => {
                setBody(e.target.value);
                setMenu(/(^|\s)@$/.test(e.target.value));
              }}
              onKeyDown={(e) => e.key === "Escape" && setMenu(false)}
              placeholder="Write a message…"
            />
            <button
              disabled={send.isPending || !body.trim()}
              aria-label="Send"
              className="btn-duo h-12 shrink-0 !px-4 !py-0 disabled:opacity-50"
            >
              {send.isPending ? <ButtonSpinner /> : <Send className="h-5 w-5" />}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
