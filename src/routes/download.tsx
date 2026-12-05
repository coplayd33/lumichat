import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Globe2, Monitor, Smartphone, Tablet } from "lucide-react";

export const Route = createFileRoute("/download")({
  head: () => ({ meta: [{ title: "Download — Lumi Chat" }, { name: "description", content: "Install Lumi Chat on web, Android, iPhone, iPad, Windows, macOS and Linux." }] }),
  component: DownloadPage,
});

function DownloadCard({ icon: Icon, title, text, action }: {
  icon: typeof Globe2; title: string; text: string; action: React.ReactNode;
}) {
  return (
    <article className="glass rounded-[2rem] p-6">
      <div className="glow-primary inline-flex rounded-2xl p-3"><Icon className="size-6" /></div>
      <h2 className="mt-5 font-display text-xl font-semibold">{title}</h2>
      <p className="mt-2 min-h-12 text-sm leading-6 text-muted-foreground">{text}</p>
      <div className="mt-5">{action}</div>
    </article>
  );
}

export function DownloadPage() {
  return (
    <main className="mx-auto min-h-screen max-w-6xl px-5 py-6">
      <header className="flex items-center justify-between">
        <Link to="/" className="glass-btn inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm"><ArrowLeft className="size-4" /> Home</Link>
        <Link to="/chats" className="glow-primary rounded-full px-5 py-2 text-sm font-semibold">Open web app</Link>
      </header>

      <section className="py-14 text-center">
        <p className="glass inline-flex rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-accent">Choose your platform</p>
        <h1 className="mt-5 font-display text-5xl font-semibold">Download <span className="text-accent">Lumi Chat</span></h1>
        <p className="mx-auto mt-4 max-w-xl text-muted-foreground">Lumi works across browsers and devices. Download options appear only when a real package is published.</p>
      </section>

      <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <DownloadCard icon={Globe2} title="Web browser" text="Use Lumi immediately without installation. Works in Chrome, Edge, Firefox and Safari." action={<Link to="/chats" className="glow-primary inline-flex w-full justify-center rounded-full px-5 py-3 font-semibold">Open web app</Link>} />
        <DownloadCard icon={Smartphone} title="Android" text="Install from the browser with Add to Home Screen. APK and Play Store links appear when published." action={<button type="button" onClick={() => alert("Android PWA installation: open this page in Chrome, then choose Add to Home Screen.")} className="glass-btn w-full rounded-full px-5 py-3 font-semibold">PWA install instructions</button>} />
        <DownloadCard icon={Tablet} title="iPhone & iPad" text="In Safari, tap Share, then Add to Home Screen. IPA and App Store links are not shown until Apple publishes them." action={<button type="button" onClick={() => alert("On iPhone/iPad: open Lumi in Safari, tap Share, then tap Add to Home Screen.")} className="glass-btn w-full rounded-full px-5 py-3 font-semibold">iOS install instructions</button>} />
        <DownloadCard icon={Monitor} title="Windows" text="Install the browser app from Chrome or Edge. A signed Windows installer appears here after build signing." action={<button type="button" onClick={() => alert("In Chrome or Edge: open the browser menu and choose Install Lumi Chat.")} className="glass-btn w-full rounded-full px-5 py-3 font-semibold">Install PWA</button>} />
        <DownloadCard icon={Monitor} title="macOS" text="Use Safari or Chrome Add to Dock/Install. A signed macOS application appears only after Apple signing." action={<button type="button" onClick={() => alert("In Safari or Chrome: open the browser menu and choose Add to Dock or Install Lumi Chat.")} className="glass-btn w-full rounded-full px-5 py-3 font-semibold">Install PWA</button>} />
        <DownloadCard icon={Monitor} title="Linux" text="Supported browsers can install Lumi as a PWA. Native Linux packages will be linked after publication." action={<button type="button" onClick={() => alert("In Chromium or Chrome: open the browser menu and choose Install Lumi Chat.")} className="glass-btn w-full rounded-full px-5 py-3 font-semibold">Install PWA</button>} />
      </section>

      <footer className="py-10 text-center text-sm text-muted-foreground">No fake downloads. Native packages appear only after real builds are available.</footer>
    </main>
  );
}
