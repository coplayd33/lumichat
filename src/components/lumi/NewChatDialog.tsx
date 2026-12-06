import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, Users, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import type { Profile } from "@/lib/lumi";
import { UserAvatar } from "./UserAvatar";
import { UserBadges } from "./Badges";

export function useUserSearch(term: string, meId: string) {
  const searchTerm = term.trim();
  const emailLocalPart = searchTerm.includes("@") ? searchTerm.split("@")[0] : "";
  const usernameTerm = (emailLocalPart || searchTerm.replace(/^@/, ""))
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "");

  return useQuery({
    queryKey: ["user-search", meId, searchTerm],
    enabled: searchTerm.length >= 2,
    queryFn: async () => {
      const queries = [];
      if (usernameTerm.length >= 2) {
        queries.push(
          supabase
            .from("profiles")
            .select("*")
            .ilike("username", `${usernameTerm}%`)
            .neq("id", meId)
            .limit(12),
        );
      }
      if (!emailLocalPart) {
        queries.push(
          supabase
            .from("profiles")
            .select("*")
            .ilike("display_name", `%${searchTerm}%`)
            .neq("id", meId)
            .limit(12),
        );
      }

      const results = await Promise.all(queries);
      const failed = results.find((result) => result.error);
      if (failed?.error) throw failed.error;
      return [
        ...new Map(
          results.flatMap((result) => result.data ?? []).map((profile) => [profile.id, profile]),
        ).values(),
      ].slice(0, 12);
    },
  });
}

export function NewChatDialog({
  open,
  onOpenChange,
  meId,
  group,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  meId: string;
  group: boolean;
}) {
  const [term, setTerm] = useState("");
  const [picked, setPicked] = useState<Profile[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: results, isError: searchFailed } = useUserSearch(term, meId);

  function reset() {
    setTerm("");
    setPicked([]);
    setName("");
    setDescription("");
  }

  async function startDirect(p: Profile) {
    setBusy(true);
    const { data, error } = await supabase.rpc("start_direct_chat", { _other: p.id });
    setBusy(false);
    if (error || !data) {
      toast.error(error?.message ?? "Couldn't start that chat.");
      return;
    }
    await qc.invalidateQueries({ queryKey: ["conversations"] });
    onOpenChange(false);
    reset();
    navigate({ to: "/chats/$id", params: { id: data } });
  }

  async function createGroup() {
    if (!name.trim()) {
      toast.error("Give your group a name.");
      return;
    }
    setBusy(true);
    const { data, error } = await supabase.rpc("create_group", {
      _name: name.trim(),
      _description: description.trim(),
      _members: picked.map((p) => p.id),
    });
    setBusy(false);
    if (error || !data) {
      toast.error("Couldn't create the group.");
      return;
    }
    await qc.invalidateQueries({ queryKey: ["conversations"] });
    onOpenChange(false);
    reset();
    navigate({ to: "/chats/$id", params: { id: data } });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) reset();
      }}
    >
      <DialogContent className="glass-strong border-border sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">
            {group ? "New group" : "New message"}
          </DialogTitle>
        </DialogHeader>
        {group && (
          <div className="space-y-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={64}
              placeholder="Group name"
              className="glass w-full rounded-2xl px-4 py-2.5 outline-hidden placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
            />
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={200}
              placeholder="Description (optional)"
              className="glass w-full rounded-2xl px-4 py-2.5 outline-hidden placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
            />
            {picked.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {picked.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPicked(picked.filter((x) => x.id !== p.id))}
                    className="glass-btn inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs"
                  >
                    @{p.username} <X className="size-3" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        <label className="glass flex items-center gap-2 rounded-2xl px-4 py-2.5">
          <Search className="size-4 text-muted-foreground" />
          <input
            autoFocus
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search by username, name, or email"
            aria-label="Search by username, name, or email"
            className="w-full bg-transparent outline-hidden placeholder:text-muted-foreground"
          />
        </label>
        <ul className="max-h-72 space-y-1 overflow-y-auto">
          {searchFailed && (
            <li role="alert" className="px-3 py-4 text-center text-sm text-destructive">
              Search failed. Please try again.
            </li>
          )}
          {(results ?? []).map((p) => (
            <li key={p.id}>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  group
                    ? setPicked(picked.some((x) => x.id === p.id) ? picked : [...picked, p])
                    : startDirect(p)
                }
                className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left transition hover:bg-secondary"
              >
                <UserAvatar
                  name={p.display_name || p.username}
                  url={p.avatar_url}
                  className="size-10"
                />
                <span className="min-w-0">
                  <span className="flex items-center gap-1 truncate font-semibold">
                    {p.display_name || p.username}
                    <UserBadges verified={p.is_verified} premium={p.is_premium} />
                  </span>
                  <span className="block truncate text-sm text-muted-foreground">
                    @{p.username}
                  </span>
                </span>
              </button>
            </li>
          ))}
          {term.trim().length >= 2 && results?.length === 0 && (
            <li className="px-3 py-4 text-center text-sm text-muted-foreground">
              No member found. Ask them to create an account first, then search again.
            </li>
          )}
        </ul>
        {group && (
          <button
            type="button"
            onClick={createGroup}
            disabled={busy}
            className="glow-primary inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 font-semibold disabled:opacity-60"
          >
            <Users className="size-4" /> Create group{picked.length ? ` with ${picked.length}` : ""}
          </button>
        )}
      </DialogContent>
    </Dialog>
  );
}
