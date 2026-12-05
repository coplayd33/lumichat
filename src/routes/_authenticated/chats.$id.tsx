import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, Check, CheckCheck, Info, Pencil, Reply, Send, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { fetchConversations, formatTime, meQuery, type Message } from "@/lib/lumi";
import { UserAvatar } from "@/components/lumi/UserAvatar";
import { UserBadges } from "@/components/lumi/Badges";
import { useOnline } from "@/components/lumi/presence";
import { GroupInfoDialog } from "@/components/lumi/GroupInfoDialog";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/chats/$id")({
  component: Conversation,
});

function Conversation() {
  const { id } = Route.useParams();
  const { data: me } = useSuspenseQuery(meQuery);
  const meId = me.profile.id;
  const qc = useQueryClient();
  const online = useOnline();
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editing, setEditing] = useState<Message | null>(null);
  const [typers, setTypers] = useState<Record<string, number>>({});
  const [infoOpen, setInfoOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const typingChannel = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const lastTypingSent = useRef(0);

  const { data: convs = [] } = useQuery({ queryKey: ["conversations", meId], queryFn: () => fetchConversations(meId) });
  const conv = convs.find((c) => c.id === id);

  const { data: messages = [] } = useQuery({
    queryKey: ["messages", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("messages").select("*").eq("conversation_id", id)
        .order("created_at", { ascending: true }).limit(300);
      if (error) throw error;
      return data;
    },
  });

  // realtime messages + read markers
  useEffect(() => {
    const ch = supabase.channel(`conv-${id}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${id}` },
        () => qc.invalidateQueries({ queryKey: ["messages", id] }))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter: `conversation_id=eq.${id}` },
        () => qc.invalidateQueries({ queryKey: ["messages", id] }))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "conversation_members", filter: `conversation_id=eq.${id}` },
        () => qc.invalidateQueries({ queryKey: ["conversations"] }))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [id, qc]);

  // typing indicator
  useEffect(() => {
    const ch = supabase.channel(`typing-${id}`);
    ch.on("broadcast", { event: "typing" }, ({ payload }) => {
      const uid = (payload as { uid?: string }).uid;
      if (uid && uid !== meId) setTypers((t) => ({ ...t, [uid]: Date.now() }));
    }).subscribe();
    typingChannel.current = ch;
    const t = window.setInterval(() => setTypers((cur) => {
      const now = Date.now();
      const next = Object.fromEntries(Object.entries(cur).filter(([, at]) => now - at < 3500));
      return Object.keys(next).length === Object.keys(cur).length ? cur : next;
    }), 1000);
    return () => { window.clearInterval(t); supabase.removeChannel(ch); typingChannel.current = null; };
  }, [id, meId]);

  // mark read
  const lastId = messages[messages.length - 1]?.id;
  useEffect(() => {
    if (!lastId) return;
    void supabase.from("conversation_members").update({ last_read_at: new Date().toISOString() })
      .eq("conversation_id", id).eq("user_id", meId)
      .then(() => qc.invalidateQueries({ queryKey: ["conversations"] }));
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [lastId, id, meId, qc]);

  const send = useMutation({
    mutationFn: async (content: string) => {
      if (editing) {
        const { error } = await supabase.from("messages").update({ content, edited_at: new Date().toISOString() }).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("messages").insert({ conversation_id: id, sender_id: meId, content, ...(replyTo ? { reply_to: replyTo.id } : {}) });
        if (error) throw error;
      }
    },
    onSuccess: () => { setText(""); setReplyTo(null); setEditing(null); void qc.invalidateQueries({ queryKey: ["messages", id] }); },
    onError: () => toast.error("Message couldn't be sent."),
  });

  async function remove(m: Message) {
    const { error } = await supabase.from("messages").update({ is_deleted: true, content: "·" }).eq("id", m.id);
    if (error) toast.error("Couldn't delete the message.");
    else void qc.invalidateQueries({ queryKey: ["messages", id] });
  }

  function onType(v: string) {
    setText(v);
    const now = Date.now();
    if (now - lastTypingSent.current > 2000 && typingChannel.current) {
      lastTypingSent.current = now;
      void typingChannel.current.send({ type: "broadcast", event: "typing", payload: { uid: meId } });
    }
  }

  const memberMap = useMemo(() => new Map((conv?.members ?? []).map((m) => [m.user_id, m])), [conv]);
  const byId = useMemo(() => new Map(messages.map((m) => [m.id, m])), [messages]);
  const othersRead = (conv?.members ?? []).filter((m) => m.user_id !== meId).map((m) => m.last_read_at);
  const typingNames = Object.keys(typers).map((uid) => memberMap.get(uid)?.profile?.display_name || "Someone");

  if (!conv) {
    return <div className="flex flex-1 items-center justify-center text-muted-foreground">Loading conversation…</div>;
  }

  const isOnline = conv.other ? online.has(conv.other.id) : false;
  const subtitle = typingNames.length
    ? `${typingNames.join(", ")} typing…`
    : conv.is_group
      ? `${conv.members.length} members`
      : isOnline ? "online" : conv.other ? `last seen ${formatTime(conv.other.last_seen_at)}` : "";

  return (
    <>
      <header className="grid grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-3 border-b border-border px-4 py-3">
        <Link to="/chats" aria-label="Back to chats" className="glass-btn rounded-full p-2 md:hidden"><ArrowLeft className="size-4" /></Link>
        <UserAvatar name={conv.title} url={conv.avatar_url} online={isOnline} className="size-10" />
        <div className="min-w-0">
          <div className="flex items-center gap-1 font-display text-lg font-semibold">
            <span className="truncate">{conv.title}</span>
            {conv.other && <UserBadges verified={conv.other.is_verified} premium={conv.other.is_premium} />}
          </div>
          <div className={cn("truncate text-xs", typingNames.length || isOnline ? "text-accent" : "text-muted-foreground")}>{subtitle}</div>
        </div>
        {conv.is_group && (
          <button type="button" onClick={() => setInfoOpen(true)} aria-label="Group info" className="glass-btn rounded-full p-2"><Info className="size-4" /></button>
        )}
      </header>

      <div className="flex-1 space-y-2 overflow-y-auto px-4 py-4">
        {messages.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Say hi 👋</p>}
        {messages.map((m) => {
          const mine = m.sender_id === meId;
          const sender = memberMap.get(m.sender_id)?.profile;
          const parent = m.reply_to ? byId.get(m.reply_to) : undefined;
          const read = othersRead.length > 0 && othersRead.every((r) => r >= m.created_at);
          return (
            <div key={m.id} className={cn("group flex animate-fade-up", mine ? "justify-end" : "justify-start")}>
              <div className={cn("max-w-[78%] rounded-3xl px-4 py-2 shadow-md", mine ? "bubble-mine rounded-br-md" : "glass rounded-bl-md")}>
                {conv.is_group && !mine && <div className="mb-0.5 text-xs font-bold text-accent">{sender?.display_name || sender?.username}</div>}
                {parent && (
                  <div className="mb-1 rounded-xl border-l-2 border-accent bg-background/20 px-2 py-1 text-xs opacity-90">
                    {parent.is_deleted ? "Deleted message" : parent.content.slice(0, 80)}
                  </div>
                )}
                <p className={cn("whitespace-pre-wrap break-words", m.is_deleted && "italic opacity-70")}>
                  {m.is_deleted ? "Message deleted" : m.content}
                </p>
                <div className="mt-0.5 flex items-center justify-end gap-1 text-[11px] opacity-75">
                  {m.edited_at && !m.is_deleted && <span>edited</span>}
                  <span>{formatTime(m.created_at)}</span>
                  {mine && (read ? <CheckCheck aria-label="Read" className="size-3.5" /> : <Check aria-label="Sent" className="size-3.5" />)}
                </div>
                {!m.is_deleted && (
                  <div className="mt-1 flex justify-end gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100">
                    <button type="button" aria-label="Reply" onClick={() => { setReplyTo(m); setEditing(null); }} className="rounded-full p-1 hover:bg-background/20"><Reply className="size-3.5" /></button>
                    {mine && <>
                      <button type="button" aria-label="Edit" onClick={() => { setEditing(m); setReplyTo(null); setText(m.content); }} className="rounded-full p-1 hover:bg-background/20"><Pencil className="size-3.5" /></button>
                      <button type="button" aria-label="Delete" onClick={() => remove(m)} className="rounded-full p-1 hover:bg-background/20"><Trash2 className="size-3.5" /></button>
                    </>}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={(e) => { e.preventDefault(); const v = text.trim(); if (v) send.mutate(v); }}
        className="border-t border-border p-3"
      >
        {(replyTo || editing) && (
          <div className="mb-2 flex items-center justify-between rounded-2xl bg-secondary px-3 py-1.5 text-sm">
            <span className="truncate">{editing ? "Editing message" : `Replying: ${replyTo?.content.slice(0, 60)}`}</span>
            <button type="button" aria-label="Cancel" onClick={() => { setReplyTo(null); if (editing) setText(""); setEditing(null); }}><X className="size-4" /></button>
          </div>
        )}
        <div className="flex items-end gap-2">
          <textarea
            value={text} onChange={(e) => onType(e.target.value)} rows={1} maxLength={4000} placeholder="Write a message…" aria-label="Message"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); const v = text.trim(); if (v) send.mutate(v); } }}
            className="glass max-h-40 min-h-11 flex-1 resize-none rounded-3xl px-4 py-2.5 outline-hidden placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
          />
          <button type="submit" disabled={send.isPending || !text.trim()} aria-label="Send" className="glow-primary rounded-full p-3 disabled:opacity-50">
            <Send className="size-4" />
          </button>
        </div>
      </form>
      {conv.is_group && <GroupInfoDialog open={infoOpen} onOpenChange={setInfoOpen} conv={conv} meId={meId} />}
    </>
  );
}
