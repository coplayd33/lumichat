import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { MessageCircle, ShieldCheck, Sparkles, Users } from "lucide-react";
import { toast } from "sonner";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { LumiMark, LumiWordmark } from "@/components/lumi/Logo";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Lumi Chat — Premium glass messenger" },
      { name: "description", content: "Chat privately or in groups in real time, with a premium glass design. Sign in with Google." },
      { property: "og:title", content: "Lumi Chat — Premium glass messenger" },
      { property: "og:description", content: "Chat privately or in groups in real time, with a premium glass design." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

function GoogleLogo() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
  );
}

function Landing() {
  const [signedIn, setSignedIn] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSignedIn(!!s));
    return () => data.subscription.unsubscribe();
  }, []);

  async function signIn() {
    setBusy(true);
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (result.error) { toast.error("Google sign-in didn't complete. Please try again."); setBusy(false); return; }
    if (result.redirected) return;
    setBusy(false);
  }

  const features = [
    { icon: MessageCircle, title: "Real-time chat", text: "Instant private messages with typing and read indicators." },
    { icon: Users, title: "Groups", text: "Create groups, add members and appoint admins." },
    { icon: ShieldCheck, title: "Private by design", text: "Only members can ever read a conversation." },
    { icon: Sparkles, title: "Premium soon", text: "Gifts, stories, stickers and Lumi Premium are coming." },
  ];

  return (
    <main className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-5 py-6">
      <header className="flex items-center justify-between">
        <LumiWordmark />
        {signedIn && (
          <Link to="/chats" className="glass-btn rounded-full px-5 py-2 text-sm font-semibold">Open chats</Link>
        )}
      </header>

      <section className="grid flex-1 items-center gap-12 py-12 md:grid-cols-2">
        <div className="animate-fade-up">
          <p className="glass mb-6 inline-flex rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-accent">
            Premium messaging
          </p>
          <h1 className="font-display text-5xl font-semibold leading-[1.05] md:text-6xl">
            Conversations that <span className="bg-linear-to-r from-accent to-primary-glow bg-clip-text text-transparent">glow</span>.
          </h1>
          <p className="mt-5 max-w-md text-lg text-muted-foreground">
            Lumi Chat brings your friends and groups together in a calm, frosted-glass space. Fast, private and beautiful.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            {signedIn ? (
              <Link to="/chats" className="glow-primary rounded-full px-7 py-3 font-semibold">Go to my chats</Link>
            ) : (
              <button
                type="button" onClick={signIn} disabled={busy}
                className="inline-flex items-center gap-[10px] rounded-full border border-[#747775] bg-white py-3 pl-3 pr-5 text-[14px] font-medium leading-5 text-[#1F1F1F] shadow-lg transition hover:shadow-xl disabled:opacity-70"
              >
                <GoogleLogo />
                {busy ? "Connecting…" : "Continue with Google"}
              </button>
            )}
          </div>
        </div>
        <div className="relative flex justify-center">
          <div className="glass-strong animate-float flex size-72 items-center justify-center rounded-[3rem] md:size-80">
            <LumiMark className="size-40 drop-shadow-[0_20px_40px_var(--primary-glow)]" />
          </div>
        </div>
      </section>

      <section className="grid gap-4 pb-10 sm:grid-cols-2 lg:grid-cols-4">
        {features.map((f) => (
          <div key={f.title} className="glass rounded-3xl p-5">
            <f.icon className="size-6 text-accent" />
            <h2 className="mt-3 font-display text-lg font-semibold">{f.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
