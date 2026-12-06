import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Profile = Tables<"profiles">;
export type Message = Tables<"messages">;

export const meQuery = queryOptions({
  queryKey: ["me"],
  queryFn: async () => {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) throw new Error("Not signed in");
    const [{ data: profile, error }, { data: roles }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", auth.user.id).single(),
      supabase.from("user_roles").select("role").eq("user_id", auth.user.id),
    ]);
    if (error) {
      if (error.code === "PGRST116") {
        const uid = auth.user.id;
        const base =
          (auth.user.email?.split("@")[0] || "lumiuser")
            .toLowerCase()
            .replace(/[^a-z0-9_]/g, "")
            .slice(0, 18) || "lumiuser";
        await supabase.from("profiles").upsert({
          id: uid,
          username: base.length >= 3 ? base : `${base}user`,
          display_name: auth.user.user_metadata?.full_name || auth.user.user_metadata?.name || base,
          avatar_url: auth.user.user_metadata?.avatar_url || null,
        });
        const retry = await supabase.from("profiles").select("*").eq("id", uid).single();
        if (retry.error) throw retry.error;
        if (retry.data) {
          const roles = await supabase.from("user_roles").select("role").eq("user_id", uid);
          return {
            profile: retry.data,
            email: auth.user.email ?? "",
            isAdmin: (roles.data ?? []).some((r) => r.role === "admin"),
          };
        }
      }
      throw error;
    }
    return {
      profile,
      email: auth.user.email ?? "",
      isAdmin: (roles ?? []).some((r) => r.role === "admin"),
    };
  },
});

export type ConversationSummary = {
  id: string;
  is_group: boolean;
  title: string;
  avatar_url: string | null;
  other: Profile | null;
  last_message_at: string;
  last_text: string;
  unread: number;
  members: { user_id: string; role: string; last_read_at: string; profile: Profile | null }[];
};

export async function fetchConversations(meId: string): Promise<ConversationSummary[]> {
  const { data: mine, error } = await supabase
    .from("conversation_members")
    .select("conversation_id, last_read_at")
    .eq("user_id", meId);
  if (error) throw error;
  const ids = (mine ?? []).map((m) => m.conversation_id);
  if (!ids.length) return [];
  const [conversationsResult, membersResult, messagesResult] = await Promise.all([
    supabase
      .from("conversations")
      .select("*")
      .in("id", ids)
      .order("last_message_at", { ascending: false }),
    supabase
      .from("conversation_members")
      .select("conversation_id, user_id, role, last_read_at, profile:profiles(*)")
      .in("conversation_id", ids),
    supabase
      .from("messages")
      .select("conversation_id, content, sender_id, created_at, is_deleted")
      .in("conversation_id", ids)
      .order("created_at", { ascending: false })
      .limit(500),
  ]);
  if (conversationsResult.error) throw conversationsResult.error;
  if (membersResult.error) throw membersResult.error;
  if (messagesResult.error) throw messagesResult.error;
  const { data: convs } = conversationsResult;
  const { data: members } = membersResult;
  const { data: msgs } = messagesResult;
  return (convs ?? []).map((c) => {
    const mem = (members ?? []).filter((m) => m.conversation_id === c.id);
    const other = c.is_group ? null : (mem.find((m) => m.user_id !== meId)?.profile ?? null);
    const readAt = mine?.find((m) => m.conversation_id === c.id)?.last_read_at ?? c.created_at;
    const cm = (msgs ?? []).filter((m) => m.conversation_id === c.id);
    const last = cm[0];
    return {
      id: c.id,
      is_group: c.is_group,
      title: c.is_group ? (c.name ?? "Group") : other?.display_name || other?.username || "Chat",
      avatar_url: c.is_group ? c.avatar_url : (other?.avatar_url ?? null),
      other,
      last_message_at: c.last_message_at,
      last_text: last ? (last.is_deleted ? "Message deleted" : last.content) : "No messages yet",
      unread: cm.filter((m) => m.sender_id !== meId && m.created_at > readAt).length,
      members: mem.map((m) => ({
        user_id: m.user_id,
        role: m.role,
        last_read_at: m.last_read_at,
        profile: m.profile,
      })),
    };
  });
}

export function formatTime(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString())
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}
