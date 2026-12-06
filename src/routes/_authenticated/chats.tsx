import { createFileRoute, Link, Outlet, useNavigate, useParams } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { LogOut, PenSquare, Search, Shield, UserRound, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { fetchConversations, formatTime, meQuery } from "@/lib/lumi";
import { LumiWordmark } from "@/components/lumi/Logo";
import { UserAvatar } from "@/components/lumi/UserAvatar";
import { UserBadges } from "@/components/lumi/Badges";
import { PresenceProvider, useOnline } from "@/components/lumi/presence";
import { NewChatDialog } from "@/components/lumi/NewChatDialog";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/chats")({
  head: () => ({ meta: [{ title: "Chats — Lumi Chat" }, { name: "robots", content: "noindex" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(meQuery),
  component: ChatsLayout,
});

function ChatsLayout() {
  const { data: me } = useSuspenseQuery(meQuery);
  return (
    <PresenceProvider userId={me.profile.id}>
      <Shell />
    </PresenceProvider>
  );
}

function Shell() {
  const { data: me } = useSuspenseQuery(meQuery);
  const meId = me.profile.id;
  const qc = useQueryClient();
  const navigate = useNavigate();
  const online = useOnline();
  const params = useParams({ strict: false });
  const activeId = (params as { id?: string }).id;
  const [filter, setFilter] = useState("");
  const [dialog, setDialog] = useState<null | "direct" | "group">(null);

  const { data: convs = [], error: conversationsError } = useQuery({
    queryKey: ["conversations", meId],
    queryFn: () => fetchConversations(meId),
  });

  useEffect(() => {
    let t: number | undefined;
    const bump = () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => qc.invalidateQueries({ queryKey: ["conversations"] }), 300);
    };
    const ch = supabase
      .channel(`inbox-${meId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, bump)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "conversation_members",
          filter: `user_id=eq.${meId}`,
        },
        bump,
      )
      .subscribe();
    return () => {
      window.clearTimeout(t);
      supabase.removeChannel(ch);
    };
  }, [qc, meId]);

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/", replace: true });
  }

  const shown = convs.filter((c) => c.title.toLowerCase().includes(filter.toLowerCase()));
  const active = convs.filter((c) => c.other && online.has(c.other.id)).slice(0, 8);

  return (
    <div className="mx-auto flex h-dvh max-w-7xl gap-3 p-0 md:p-4">
      <aside
        className={cn(
          "glass flex w-full flex-col md:flex md:w-[360px] md:rounded-[2rem]",
          activeId && "hidden",
        )}
      >
        <div className="flex items-center justify-between px-5 pb-3 pt-5">
          <LumiWordmark />
          <div className="flex gap-1">
            {me.isAdmin && (
              <Link to="/admin" aria-label="Admin panel" className="glass-btn rounded-full p-2">
                <Shield className="size-4" />
              </Link>
            )}
            <Link to="/profile" aria-label="My profile" className="glass-btn rounded-full p-2">
              <UserRound className="size-4" />
            </Link>
            <button
              type="button"
              onClick={signOut}
              aria-label="Sign out"
              className="glass-btn rounded-full p-2"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
        <div className="flex gap-2 px-4">
          <label className="glass flex flex-1 items-center gap-2 rounded-full px-4 py-2">
            <Search className="size-4 text-muted-foreground" />
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Search chats or users"
              aria-label="Search chats or users"
              className="w-full bg-transparent text-sm outline-hidden placeholder:text-muted-foreground"
            />
          </label>
          <button
            type="button"
            onClick={() => setDialog("direct")}
            aria-label="New message"
            className="glow-primary rounded-full p-2.5"
          >
            <PenSquare className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setDialog("group")}
            aria-label="New group"
            className="glass-btn rounded-full p-2.5"
          >
            <Users className="size-4" />
          </button>
        </div>
        {active.length > 0 && (
          <section className="px-4 pt-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-xs font-semibold text-muted-foreground">Active now</h2>
              <span className="text-xs text-online">{active.length} online</span>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {active.map((c) => (
                <Link
                  key={c.id}
                  to="/chats/$id"
                  params={{ id: c.id }}
                  aria-label={`Open chat with ${c.title}`}
                  className="flex w-14 shrink-0 flex-col items-center gap-1.5"
                >
                  <span className="rounded-full border border-online/60 p-0.5">
                    <UserAvatar name={c.title} url={c.avatar_url} online className="size-11" />
                  </span>
                  <span className="w-full truncate text-center text-[10px] text-muted-foreground">
                    {c.title}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}
        <nav className="mt-3 flex-1 space-y-1 overflow-y-auto px-2 pb-4">
          {conversationsError && (
            <div role="alert" className="px-5 py-8 text-center text-sm text-destructive">
              Could not load chats: {conversationsError.message}
            </div>
          )}
          {!conversationsError && shown.length === 0 && (
            <div className="px-6 py-10 text-center text-sm text-muted-foreground">
              No chats yet. Search for another registered member by username, name, or Gmail. Both
              people need an account to chat.
            </div>
          )}
          {shown.map((c) => (
            <Link
              key={c.id}
              to="/chats/$id"
              params={{ id: c.id }}
              className={cn(
                "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl px-3 py-2.5 transition hover:bg-secondary",
                activeId === c.id && "bg-secondary ring-1 ring-border",
              )}
            >
              <UserAvatar
                name={c.title}
                url={c.avatar_url}
                online={!!c.other && online.has(c.other.id)}
              />
              <span className="min-w-0">
                <span className="flex items-center gap-1 font-semibold">
                  <span className="truncate">{c.title}</span>
                  {c.other && (
                    <UserBadges verified={c.other.is_verified} premium={c.other.is_premium} />
                  )}
                  {c.is_group && <Users className="size-3.5 shrink-0 text-muted-foreground" />}
                </span>
                <span className="block truncate text-sm text-muted-foreground">{c.last_text}</span>
              </span>
              <span className="flex flex-col items-end gap-1">
                <span className="text-xs text-muted-foreground">
                  {formatTime(c.last_message_at)}
                </span>
                {c.unread > 0 && (
                  <span className="glow-primary min-w-5 rounded-full px-1.5 text-center text-xs font-bold">
                    {c.unread}
                  </span>
                )}
              </span>
            </Link>
          ))}
        </nav>
      </aside>
      <section
        className={cn(
          "glass min-w-0 flex-1 flex-col overflow-hidden md:flex md:rounded-[2rem]",
          activeId ? "flex" : "hidden",
        )}
      >
        <Outlet />
      </section>
      <NewChatDialog
        open={dialog !== null}
        onOpenChange={(o) => !o && setDialog(null)}
        meId={meId}
        group={dialog === "group"}
      />
    </div>
  );
}
