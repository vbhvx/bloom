"use client";

import React, { useCallback, useEffect, useState } from "react";
import { MessageSquare } from "lucide-react";
import { api } from "@/lib/api/client";
import { Button, Card, Field, Notice, PageHeader, formatDateTime, inputClass, useAsync } from "@/components/ui/kit";

interface Thread { id: string; subject: string; status: "OPEN" | "CLOSED"; updatedAt: string; preview: string }
interface Detail { id: string; subject: string; status: "OPEN" | "CLOSED"; messages: Array<{ id: string; fromTeam: boolean; body: string; createdAt: string }> }

function MessagesContent() {
  const [threads, setThreads] = useState<Thread[] | null>(null);
  const [open, setOpen] = useState<Detail | null>(null);
  const [composing, setComposing] = useState(false);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [reply, setReply] = useState("");
  const { busy, error, run } = useAsync();

  const loadThreads = useCallback(() => api<{ threads: Thread[] }>("/api/v1/support/threads").then((d) => setThreads(d.threads)).catch(() => setThreads([])), []);
  const loadThread = (id: string) => api<{ thread: Detail }>(`/api/v1/support/threads/${id}`).then((d) => setOpen(d.thread));
  useEffect(() => { loadThreads(); }, [loadThreads]);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("id");
    if (id) loadThread(id).catch(() => undefined);
  }, []);

  const create = () => run(async () => {
    const { id } = await api<{ id: string }>("/api/v1/support/threads", { body: { subject, body } });
    setComposing(false); setSubject(""); setBody("");
    await loadThreads();
    await loadThread(id);
  });
  const send = () => run(async () => {
    if (!open) return;
    await api(`/api/v1/support/threads/${open.id}`, { body: { body: reply } });
    setReply("");
    await loadThread(open.id); await loadThreads();
  });
  const setStatus = (status: "OPEN" | "CLOSED") => run(async () => {
    if (!open) return;
    await api(`/api/v1/support/threads/${open.id}`, { method: "PATCH", body: { status } });
    await loadThread(open.id); await loadThreads();
  });

  return (
    <>
      <PageHeader title="Messages" subtitle="Your conversations with the Bloom team." action={<Button onClick={() => { setComposing(true); setOpen(null); }}>New message</Button>} />
      {error && <div className="mb-4"><Notice kind="error">{error}</Notice></div>}
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Card>
          {threads === null ? <p className="text-sm text-gray-400">Loading...</p> : threads.length === 0 ? (
            <p className="text-sm text-gray-400">No conversations yet.</p>
          ) : (
            <ul className="-mx-2 space-y-1">
              {threads.map((t) => (
                <li key={t.id}>
                  <button type="button" onClick={() => { setComposing(false); loadThread(t.id); }} className={`w-full rounded-lg px-2 py-2 text-left hover:bg-gray-800/40 ${open?.id === t.id ? "bg-gray-800" : ""}`}>
                    <div className="flex items-center justify-between gap-2"><span className="truncate text-sm font-medium text-white">{t.subject}</span><span className={`text-[10px] font-semibold uppercase ${t.status === "OPEN" ? "text-emerald-300" : "text-gray-400"}`}>{t.status}</span></div>
                    <p className="truncate text-xs text-gray-400">{t.preview}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div>
          {composing && (
            <Card title="New message" description="Describe what you need. We reply in this thread.">
              <div className="space-y-4">
                <Field label="Subject"><input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={120} className={inputClass} /></Field>
                <Field label="Message"><textarea value={body} onChange={(e) => setBody(e.target.value)} rows={5} maxLength={4000} className={inputClass} /></Field>
                <Button onClick={create} busy={busy} disabled={subject.trim().length < 3 || body.trim().length < 5}>Send</Button>
              </div>
            </Card>
          )}
          {open && (
            <Card title={open.subject}>
              <ul className="space-y-3">
                {open.messages.map((m) => (
                  <li key={m.id} className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${m.fromTeam ? "bg-gray-800 text-gray-100" : "ml-auto bg-bloom-500 text-white"}`}>
                    <p className="whitespace-pre-wrap">{m.body}</p>
                    <p className={`mt-1 text-[10px] ${m.fromTeam ? "text-gray-400" : "text-bloom-200"}`}>{m.fromTeam ? "Bloom team" : "You"} · {formatDateTime(m.createdAt)}</p>
                  </li>
                ))}
              </ul>
              <div className="mt-4 space-y-3 border-t border-gray-800 pt-4">
                {open.status === "OPEN" ? (
                  <>
                    <textarea aria-label="Reply" value={reply} onChange={(e) => setReply(e.target.value)} rows={3} maxLength={4000} placeholder="Write a reply" className={inputClass} />
                    <div className="flex gap-2"><Button onClick={send} busy={busy} disabled={!reply.trim()}>Reply</Button><Button variant="secondary" onClick={() => setStatus("CLOSED")}>Close conversation</Button></div>
                  </>
                ) : (
                  <div className="flex items-center gap-3 text-sm text-gray-400">This conversation is closed. <Button variant="secondary" onClick={() => setStatus("OPEN")}>Reopen</Button></div>
                )}
              </div>
            </Card>
          )}
          {!composing && !open && (
            <Card><div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-gray-400"><MessageSquare className="h-6 w-6 text-gray-300" />Pick a conversation or start a new one.</div></Card>
          )}
        </div>
      </div>
    </>
  );
}

export default function MessagesPage() {
  return <MessagesContent />;
}
