import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Bell, Eye, Languages, LogOut, MonitorCog, Shield, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { meQuery } from "@/lib/lumi";

export const Route = createFileRoute("/_authenticated/profile/settings")({
  head: () => ({ meta: [{ title: "Account settings — Lumi Chat" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(meQuery),
  component: SettingsPage,
});

function SettingToggle({ label, description, storageKey, defaultValue = true }: {
  label: string; description?: string; storageKey: string; defaultValue?: boolean;
}) {
  const [enabled, setEnabled] = useState(() => {
    if (typeof window === "undefined") return defaultValue;
    const saved = localStorage.getItem(storageKey);
    return saved === null ? defaultValue : saved === "true";
  });

  function toggle() {
    const next = !enabled;
    setEnabled(next);
    localStorage.setItem(storageKey, String(next));
    toast.success(`${label} ${next ? "enabled" : "disabled"}.`);
  }

  return (
    <button type="button" onClick={toggle} className="flex w-full items-center justify-between gap-4 py-3 text-left">
      <span><span className="block font-semibold">{label}</span>{description && <span className="block text-sm text-muted-foreground">{description}</span>}</span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${enabled ? "glow-primary" : "bg-muted"}`}>
        <span className={`absolute top-1 size-5 rounded-full bg-white shadow transition ${enabled ? "left-6" : "left-1"}`} />
      </span>
    </button>
  );
}

function SettingsPage() {
  const qc = useQueryClient();
  const { data: me } = useSuspenseQuery(meQuery);
  const [language, setLanguage] = useState(() => localStorage.getItem("lumi-language") || "English");
  const [theme, setTheme] = useState(() => localStorage.getItem("lumi-theme") || "Midnight black");

  async function logout() {
    await qc.cancelQueries(); qc.clear();
    const { error } = await supabase.auth.signOut({ scope: "global" });
    if (error) { toast.error("Couldn't log out. Please try again."); return; }
    window.location.replace("/");
  }

  async function deleteAccount() {
    if (!window.confirm("Delete your LUMI CHAT account? This action cannot be undone.")) return;
    toast.error("Secure account deletion requires a server-side deletion function.");
  }

  function applyTheme(next: string) {
    setTheme(next);
    localStorage.setItem("lumi-theme", next);
    document.documentElement.dataset.lumiTheme = next;
    toast.success("Theme updated.");
  }

  function applyLanguage(next: string) {
    setLanguage(next);
    localStorage.setItem("lumi-language", next);
    document.documentElement.lang = next === "ភាសាខ្មែរ" ? "km" : next === "Chinese" ? "zh" : "en";
    toast.success("Language preference saved.");
  }

  return (
    <main className="mx-auto min-h-dvh max-w-3xl px-4 py-5">
      <div className="mb-4 flex items-center gap-3">
        <Link to="/profile" className="glass-btn rounded-full p-2.5"><ArrowLeft className="size-4" /></Link>
        <h1 className="font-display text-3xl font-semibold">Settings</h1>
      </div>

      <section className="glass overflow-hidden rounded-[2rem]">
        <Link to="/profile" className="flex items-center gap-3 border-b border-border px-5 py-4 hover:bg-secondary"><UserRound className="size-5 text-accent" /><span className="flex-1 font-semibold">Edit profile</span><span className="text-muted-foreground">›</span></Link>
        <div className="divide-y divide-border px-5">
          <div className="py-2"><div className="flex items-center gap-2 py-2 text-sm font-semibold text-muted-foreground"><Eye className="size-4" /> Privacy</div>
            <SettingToggle label="Private account" description="Only approved users can see your profile activity." storageKey="lumi-private" defaultValue={false} />
            <SettingToggle label="Appear in chat search" description="Allow users to find you when starting a conversation." storageKey="lumi-searchable" />
          </div>
          <div className="py-2"><div className="flex items-center gap-2 py-2 text-sm font-semibold text-muted-foreground"><Shield className="size-4" /> Security</div>
            <SettingToggle label="Login alerts" description="Notify this account about new sign-ins." storageKey="lumi-login-alerts" />
            <SettingToggle label="Secure transfers" description="Require confirmation for sensitive account actions." storageKey="lumi-secure-transfers" />
          </div>
          <div className="py-2"><div className="flex items-center gap-2 py-2 text-sm font-semibold text-muted-foreground"><Bell className="size-4" /> Notifications</div>
            <SettingToggle label="Push notifications" storageKey="lumi-push" />
            <SettingToggle label="Message sounds" storageKey="lumi-message-sounds" />
          </div>
        </div>
      </section>

      <section className="glass mt-4 grid gap-4 rounded-[2rem] p-5 sm:grid-cols-2">
        <label className="block text-sm font-semibold"><span className="mb-2 flex items-center gap-2"><Languages className="size-4 text-accent" /> Language</span>
          <select value={language} onChange={(e) => applyLanguage(e.target.value)} className="glass w-full rounded-2xl px-4 py-3">
            <option>English</option><option>ភាសាខ្មែរ</option><option>Chinese</option>
          </select>
        </label>
        <label className="block text-sm font-semibold"><span className="mb-2 flex items-center gap-2"><MonitorCog className="size-4 text-accent" /> Background theme</span>
          <select value={theme} onChange={(e) => applyTheme(e.target.value)} className="glass w-full rounded-2xl px-4 py-3">
            <option>Midnight black</option><option>Pure white</option><option>Cherry red</option><option>Blue glass</option><option>Pink flower</option><option>Khmer blue flower</option>
          </select>
        </label>
      </section>

      <section className="glass mt-4 rounded-[2rem] p-5">
        <p className="text-sm text-muted-foreground">Signed in as <strong className="text-foreground">{me.email}</strong></p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <button type="button" onClick={logout} className="glass-btn inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 font-semibold"><LogOut className="size-4" /> Logout</button>
          <button type="button" onClick={deleteAccount} className="inline-flex items-center justify-center gap-2 rounded-full border border-destructive/40 px-5 py-2.5 font-semibold text-destructive"><Trash2 className="size-4" /> Delete account</button>
        </div>
      </section>
    </main>
  );
}
