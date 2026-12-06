import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Search, ShieldCheck, UserMinus } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import type { ConversationSummary } from "@/lib/lumi";
import { UserAvatar } from "./UserAvatar";
import { useUserSearch } from "./NewChatDialog";

export function GroupInfoDialog({
  open,
  onOpenChange,
  conv,
  meId,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  conv: ConversationSummary;
  meId: string;
}) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const amAdmin = conv.members.some((m) => m.user_id === meId && m.role === "admin");
  const [term, setTerm] = useState("");
  const { data: results } = useUserSearch(term, meId);
  const refresh = () => qc.invalidateQueries({ queryKey: ["conversations"] });

  async function add(uid: string) {
    const { error } = await supabase
      .from("conversation_members")
      .insert({ conversation_id: conv.id, user_id: uid });
    if (error) toast.error("Couldn't add that person.");
    else {
      setTerm("");
      void refresh();
    }
  }
  async function removeMember(uid: string) {
    const { error } = await supabase
      .from("conversation_members")
      .delete()
      .eq("conversation_id", conv.id)
      .eq("user_id", uid);
    if (error) {
      toast.error("Couldn't remove them.");
      return;
    }
    if (uid === meId) {
      onOpenChange(false);
      await refresh();
      navigate({ to: "/chats" });
    } else void refresh();
  }
  async function makeAdmin(uid: string) {
    const { error } = await supabase
      .from("conversation_members")
      .update({ role: "admin" })
      .eq("conversation_id", conv.id)
      .eq("user_id", uid);
    if (error) toast.error("Couldn't make them admin.");
    else void refresh();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass-strong border-border sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">{conv.title}</DialogTitle>
        </DialogHeader>
        {amAdmin && (
          <div>
            <label className="glass flex items-center gap-2 rounded-2xl px-4 py-2.5">
              <Search className="size-4 text-muted-foreground" />
              <input
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Add by username, name, or email"
                aria-label="Add by username, name, or email"
                className="w-full bg-transparent outline-hidden placeholder:text-muted-foreground"
              />
            </label>
            <ul className="mt-1 max-h-40 overflow-y-auto">
              {(results ?? [])
                .filter((p) => !conv.members.some((m) => m.user_id === p.id))
                .map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => add(p.id)}
                      className="w-full rounded-xl px-3 py-1.5 text-left text-sm hover:bg-secondary"
                    >
                      + {p.display_name}{" "}
                      <span className="text-muted-foreground">@{p.username}</span>
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        )}
        <h3 className="text-sm font-semibold text-muted-foreground">
          {conv.members.length} members
        </h3>
        <ul className="max-h-72 space-y-1 overflow-y-auto">
          {conv.members.map((m) => (
            <li
              key={m.user_id}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl px-2 py-1.5"
            >
              <UserAvatar
                name={m.profile?.display_name || "?"}
                url={m.profile?.avatar_url}
                className="size-9"
              />
              <span className="min-w-0">
                <span className="block truncate font-semibold">
                  {m.profile?.display_name}
                  {m.user_id === meId && " (you)"}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  @{m.profile?.username}
                  {m.role === "admin" && " · admin"}
                </span>
              </span>
              <span className="flex gap-1">
                {amAdmin && m.role !== "admin" && (
                  <>
                    <button
                      type="button"
                      aria-label="Make admin"
                      onClick={() => makeAdmin(m.user_id)}
                      className="glass-btn rounded-full p-1.5"
                    >
                      <ShieldCheck className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Remove member"
                      onClick={() => removeMember(m.user_id)}
                      className="glass-btn rounded-full p-1.5"
                    >
                      <UserMinus className="size-3.5" />
                    </button>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => removeMember(meId)}
          className="glass-btn rounded-full px-4 py-2 text-sm font-semibold text-destructive"
        >
          Leave group
        </button>
      </DialogContent>
    </Dialog>
  );
}
