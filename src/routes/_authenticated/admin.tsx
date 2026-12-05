import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Search } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { meQuery, type Profile } from "@/lib/lumi";
import { UserAvatar } from "@/components/lumi/UserAvatar";
import { UserBadges } from "@/components/lumi/Badges";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Admin — Lumi Chat" }, { name: "robots", content: "noindex" }] }),
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery);
    if (!me.isAdmin) throw redirect({ to: "/chats" });
  },
  component: AdminPage,
});

type Flag = "is_verified" | "is_premium" | "is_suspended";

function AdminPage() {
  const qc = useQueryClient();
  const [term, setTerm] = useState("");
  const { data: stats } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: async () => {
      const [u, c, m] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }),
        supabase.from("conversations").select("id", { count: "exact", head: true }),
        supabase.from("messages").select("id", { count: "exact", head: true }),
      ]);
      return { users: u.count ?? 0, conversations: c.count ?? 0, messages: m.count ?? 0 };
    },
  });
  const { data: users = [] } = useQuery({
    queryKey: ["admin-users", term],
    queryFn: async () => {
      let q = supabase.from("profiles").select("*").order("created_at", { ascending: false }).limit(50);
      const t = term.trim().replace(/^@/, "");
      if (t) {
        const isUuid = /^[0-9a-f-]{36}$/i.test(t);
        q = isUuid ? q.eq("id", t) : q.ilike("username", `%${t.replace(/[^a-zA-Z0-9_]/g, "")}%`);
      }
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });

  async function toggle(u: Profile, flag: Flag, value: boolean) {
    const { error } = await supabase.from("profiles").update(flag === "is_verified" ? { is_verified: value } : flag === "is_premium" ? { is_premium: value } : { is_suspended: value }).eq("id", u.id);
    if (error) toast.error("Change wasn't saved."); else void qc.invalidateQueries({ queryKey: ["admin-users"] });
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-6">
      <div className="flex items-center justify-between">
        <Link to="/chats" className="glass-btn inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm"><ArrowLeft className="size-4" /> Chats</Link>
        <h1 className="font-display text-2xl font-semibold">Admin control panel</h1>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {[["Users", stats?.users], ["Conversations", stats?.conversations], ["Messages", stats?.messages]].map(([label, n]) => (
          <div key={String(label)} className="glass rounded-3xl p-5">
            <div className="text-sm text-muted-foreground">{label}</div>
            <div className="font-display text-3xl font-semibold">{n ?? "—"}</div>
          </div>
        ))}
      </div>
      <div className="glass mt-5 rounded-[2rem] p-4">
        <label className="glass flex items-center gap-2 rounded-full px-4 py-2">
          <Search className="size-4 text-muted-foreground" />
          <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search by username or user ID" aria-label="Search users"
            className="w-full bg-transparent text-sm outline-hidden placeholder:text-muted-foreground" />
        </label>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground">
              <tr><th className="p-2">User</th><th className="p-2">Verified</th><th className="p-2">Premium</th><th className="p-2">Suspended</th></tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-t border-border">
                  <td className="p-2">
                    <div className="flex items-center gap-2">
                      <UserAvatar name={u.display_name || u.username} url={u.avatar_url} className="size-8" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 font-semibold">{u.display_name}<UserBadges verified={u.is_verified} premium={u.is_premium} /></div>
                        <div className="text-xs text-muted-foreground">@{u.username} · {u.id.slice(0, 8)}</div>
                      </div>
                    </div>
                  </td>
                  {(["is_verified", "is_premium", "is_suspended"] as const).map((f) => (
                    <td key={f} className="p-2">
                      <Switch checked={u[f]} onCheckedChange={(v) => toggle(u, f, v)} aria-label={`${f.replace("is_", "")} @${u.username}`} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
