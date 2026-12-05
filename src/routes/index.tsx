import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Download, LockKeyhole, MessageCircle, ShieldCheck, Sparkles, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { LumiMark, LumiWordmark } from "@/components/lumi/Logo";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Lumi Chat — Official website" },
      { name: "description", content: "Download or open Lumi Chat, the premium real-time messaging platform for private and group conversations." },
      { property: "og:title", content: "Lumi Chat — Official website" },
      { property: "og:description", content: "Connect. Chat. Share. Together." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

function PhonePreview() {
  return (
    <div className="relative mx-auto h-[520px] w-[270px] animate-float">
      <div className="glass-strong absolute inset-0 overflow-hidden rounded-[3rem] border-[8px] border-[#091127] p-3 shadow-[0_35px_100px_rgba(25,137,255,.35)]">
        <div className="absolute left-1/2 top-2 h-5 w-20 -translate-x-1/2 rounded-full bg-[#081125]" />
        <div className="mt-7 flex items-center justify-between px-2">
          <LumiWordmark />
          <div className="size-8 rounded-full bg-linear-to-br from-cyan-300 to-blue-600" />
        </div>
        <div className="mt-4 flex gap-2 overflow-hidden px-1">
          {["SA", "MJ", "AK", "LO"].map((x, i) => <div key={x} className={`flex size-12 shrink-0 items-center justify-center rounded-full text-xs font-bold ${i === 0 ? "bg-cyan-300 text-blue-950" : "bg-blue-900 text-cyan-100"}`}>{x}</div>)}
        </div>
        <div className="mt-5 space-y-2 px-1">
          {[["Sarah", "Meet me there!"], ["Lumi Group", "New photo posted"], ["David", "Calling you now"]].map(([name, text], i) => (
            <div key={name} className="glass flex items-center gap-3 rounded-2xl p-2.5">
              <div className="size-9 rounded-full bg-linear-to-br from-blue-300 to-blue-700" />
              <div className="min-w-0 flex-1"><div className="text-xs font-bold">{name}</div><div className="truncate text-[10px] text-muted-foreground">{text}</div></div>
              <span className="text-[9px] text-muted-foreground">{i + 2}:0{i}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="glass-strong absolute -right-44 bottom-2 hidden h-[390px] w-[220px] rounded-[2.2rem] border-[7px] border-[#091127] p-3 shadow-2xl lg:block">
        <div className="mt-4 flex items-center justify-between"><span className="text-xs font-bold">David Williams</span><span className="size-2 rounded-full bg-emerald-400" /></div>
        <div className="mt-20 ml-auto max-w-[150px] rounded-2xl rounded-br-md bg-blue-600 px-3 py-2 text-xs">Hello! How are you?</div>
        <div className="mt-3 max-w-[150px] rounded-2xl rounded-bl-md border border-white/10 bg-white/5 px-3 py-2 text-xs">Amazing — see you soon!</div>
        <div className="absolute bottom-3 left-3 right-3 rounded-full border border-white/10 bg-white/5 px-3 py-2 text-[10px] text-muted-foreground">Type a message...</div>
      </div>
    </div>
  );
}

function Landing() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
  }, []);

  const features = [
    { icon: MessageCircle, title: "Real-time 1:1 & groups", text: "Fast private conversations, replies, typing and read indicators." },
    { icon: LockKeyhole, title: "Secure & private", text: "Authenticated access and Supabase row-level security protect your conversations." },
    { icon: Sparkles, title: "Premium experience", text: "A polished navy and cyan interface with animated glass effects." },
    { icon: Users, title: "Built for communities", text: "Create groups, manage members and keep every conversation organized." },
  ];

  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="mx-auto max-w-7xl px-5 py-5">
        <nav className="glass flex items-center justify-between rounded-2xl px-4 py-3 md:px-6">
          <LumiWordmark />
          <div className="hidden items-center gap-7 text-sm md:flex"><a href="#features" className="text-muted-foreground hover:text-foreground">Features</a><a href="#privacy" className="text-muted-foreground hover:text-foreground">Privacy</a><a href="#download" className="text-muted-foreground hover:text-foreground">Download</a></div>
          <Link to="/chats" className="glow-primary rounded-full px-4 py-2 text-sm font-semibold">Open web app</Link>
        </nav>

        <section className="grid min-h-[650px] items-center gap-10 py-12 md:grid-cols-[1fr_520px]">
          <div className="animate-fade-up">
            <div className="glass inline-flex rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-[0.22em] text-accent">The next generation messenger</div>
            <h1 className="mt-6 font-display text-5xl font-bold leading-[1.02] md:text-7xl">Conversations that <span className="bg-linear-to-r from-cyan-300 to-blue-500 bg-clip-text text-transparent">glow</span>.</h1>
            <p className="mt-5 max-w-xl text-lg text-muted-foreground">Connect, chat and share with the people who matter. Lumi Chat combines fast real-time messaging, beautiful glass design and a calm premium experience.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/chats" className="glow-primary inline-flex items-center gap-2 rounded-full px-7 py-3.5 font-semibold"><MessageCircle className="size-5" />{signedIn ? "Go to chats" : "Open web app"}</Link>
              <Link to="/download" className="glass-btn inline-flex items-center gap-2 rounded-full px-7 py-3.5 font-semibold"><Download className="size-5" />Download app</Link>
            </div>
          </div>
          <PhonePreview />
        </section>

        <section id="features" className="grid gap-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature) => <article key={feature.title} className="glass rounded-[2rem] p-6"><feature.icon className="size-7 text-accent" /><h2 className="mt-4 font-display text-xl font-semibold">{feature.title}</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">{feature.text}</p></article>)}
        </section>

        <section id="privacy" className="glass-strong my-10 grid gap-8 rounded-[2.5rem] p-8 md:grid-cols-2 md:p-12">
          <div><ShieldCheck className="size-10 text-accent" /><h2 className="mt-4 font-display text-3xl font-semibold">Private by design</h2><p className="mt-3 max-w-lg text-muted-foreground">Only authenticated conversation members can read messages. Profile flags and admin roles are protected with database authorization.</p></div>
          <div className="grid grid-cols-2 gap-3"><div className="glass rounded-2xl p-4"><div className="font-display text-2xl font-bold text-accent">RLS</div><div className="mt-1 text-xs text-muted-foreground">Database protection</div></div><div className="glass rounded-2xl p-4"><div className="font-display text-2xl font-bold text-accent">Realtime</div><div className="mt-1 text-xs text-muted-foreground">Instant updates</div></div></div>
        </section>

        <section id="download" className="py-12 text-center"><h2 className="font-display text-4xl font-semibold">One account. Every device.</h2><p className="mx-auto mt-3 max-w-xl text-muted-foreground">Use Lumi in your browser or install it as a PWA on supported devices.</p><Link to="/download" className="glow-primary mt-6 inline-flex items-center gap-2 rounded-full px-7 py-3.5 font-semibold"><Download className="size-5" />View download options</Link></section>
      </div>

      <footer className="border-t border-border px-5 py-8 text-center text-sm text-muted-foreground"><div className="mb-3"><LumiWordmark /></div>© {new Date().getFullYear()} Lumi Chat. Premium private messaging.</footer>
    </main>
  );
}
