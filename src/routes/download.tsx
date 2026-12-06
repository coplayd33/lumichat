import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Download, Globe2, Monitor, Smartphone, Tablet } from "lucide-react";
import { useEffect, useState } from "react";
import {
  clearDeferredInstallPrompt,
  getDeferredInstallPrompt,
  INSTALL_PROMPT_AVAILABLE,
  type InstallPromptEvent,
} from "@/lib/pwa-install";

export const Route = createFileRoute("/download")({
  head: () => ({
    meta: [
      { title: "Download — Lumi Chat" },
      {
        name: "description",
        content: "Install Lumi Chat on web, Android, iPhone, iPad, Windows, macOS and Linux.",
      },
    ],
  }),
  component: DownloadPage,
});

function DownloadCard({
  icon: Icon,
  title,
  text,
  action,
}: {
  icon: typeof Globe2;
  title: string;
  text: string;
  action: React.ReactNode;
}) {
  return (
    <article className="glass rounded-[2rem] p-6">
      <div className="glow-primary inline-flex rounded-2xl p-3">
        <Icon className="size-6" />
      </div>
      <h2 className="mt-5 font-display text-xl font-semibold">{title}</h2>
      <p className="mt-2 min-h-12 text-sm leading-6 text-muted-foreground">{text}</p>
      <div className="mt-5">{action}</div>
    </article>
  );
}

const installSteps = {
  android:
    "Open this page in Chrome, tap the browser menu, then choose Install app or Add to Home screen.",
  ios: "Open this page in Safari, tap Share, then choose Add to Home Screen. Direct IPA installation is not available.",
  windows:
    "In Chrome or Edge, use the install icon in the address bar or choose Install Lumi Chat from the browser menu.",
  macos:
    "In Safari, choose File > Add to Dock. In Chrome, use the install icon in the address bar or the browser menu.",
  linux:
    "In Chromium or Chrome, use the install icon in the address bar or choose Install Lumi Chat from the browser menu.",
} as const;

type InstallPlatform = keyof typeof installSteps;
const INSTALLED_STORAGE_KEY = "lumi-pwa-installed";

function isAppInstalled() {
  return (
    localStorage.getItem(INSTALLED_STORAGE_KEY) === "true" ||
    window.matchMedia("(display-mode: standalone)").matches ||
    ("standalone" in navigator && navigator.standalone === true)
  );
}

export function DownloadPage() {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(
    getDeferredInstallPrompt,
  );
  const [activeInstructions, setActiveInstructions] = useState<InstallPlatform | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const alreadyInstalled = isAppInstalled();
    setInstalled(alreadyInstalled);
    if (alreadyInstalled) {
      clearDeferredInstallPrompt();
      setInstallPrompt(null);
    }

    const onInstallPromptAvailable = () => setInstallPrompt(getDeferredInstallPrompt());
    const onAppInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
      setActiveInstructions(null);
      localStorage.setItem(INSTALLED_STORAGE_KEY, "true");
      clearDeferredInstallPrompt();
    };

    window.addEventListener(INSTALL_PROMPT_AVAILABLE, onInstallPromptAvailable);
    window.addEventListener("appinstalled", onAppInstalled);
    const onDisplayModeChange = (event: MediaQueryListEvent) => {
      if (!event.matches) return;
      setInstalled(true);
      setActiveInstructions(null);
      localStorage.setItem(INSTALLED_STORAGE_KEY, "true");
      clearDeferredInstallPrompt();
      setInstallPrompt(null);
    };
    const displayMode = window.matchMedia("(display-mode: standalone)");
    displayMode.addEventListener("change", onDisplayModeChange);
    return () => {
      window.removeEventListener(INSTALL_PROMPT_AVAILABLE, onInstallPromptAvailable);
      window.removeEventListener("appinstalled", onAppInstalled);
      displayMode.removeEventListener("change", onDisplayModeChange);
    };
  }, []);

  const installOrShowSteps = async (platform: InstallPlatform) => {
    if (installed) return;
    setActiveInstructions(platform);
    if (!installPrompt) return;

    const prompt = getDeferredInstallPrompt();
    if (!prompt) return;

    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === "accepted") {
      setInstalled(true);
      setActiveInstructions(null);
      localStorage.setItem(INSTALLED_STORAGE_KEY, "true");
    }
    clearDeferredInstallPrompt();
    setInstallPrompt(null);
  };

  const confirmInstalled = () => {
    localStorage.setItem(INSTALLED_STORAGE_KEY, "true");
    clearDeferredInstallPrompt();
    setInstallPrompt(null);
    setInstalled(true);
    setActiveInstructions(null);
  };

  const installAction = (platform: InstallPlatform) => (
    <button
      type="button"
      onClick={() => void installOrShowSteps(platform)}
      className="glass-btn inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 font-semibold"
    >
      <Download className="size-4" />
      {installed ? "App installed" : installPrompt ? "Install Lumi Chat" : "How to install"}
    </button>
  );

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-5 py-6">
      <header className="flex items-center justify-between">
        <Link
          to="/"
          className="glass-btn inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm"
        >
          <ArrowLeft className="size-4" /> Home
        </Link>
        <Link to="/chats" className="glow-primary rounded-full px-5 py-2 text-sm font-semibold">
          Open web app
        </Link>
      </header>

      <section className="py-14 text-center">
        <p className="glass inline-flex rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-accent">
          {installed ? "Ready to chat" : "Browser install"}
        </p>
        <h1 className="mt-5 font-display text-5xl font-semibold">
          {installed ? (
            "Lumi Chat is installed"
          ) : (
            <>
              Install <span className="text-accent">Lumi Chat</span>
            </>
          )}
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
          {installed
            ? "Open Lumi Chat from your Home Screen or app launcher. You can also keep chatting in your browser."
            : "There is no separate APK, app-store app, or desktop installer yet. Open Lumi in your browser, or install this PWA on supported devices without downloading a separate file."}
        </p>
      </section>

      <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <DownloadCard
          icon={Globe2}
          title="Web browser"
          text="Use Lumi immediately without installation. Works in Chrome, Edge, Firefox and Safari."
          action={
            <Link
              to="/chats"
              className="glow-primary inline-flex w-full justify-center rounded-full px-5 py-3 font-semibold"
            >
              Open web app
            </Link>
          }
        />
        {!installed && (
          <>
            <DownloadCard
              icon={Smartphone}
              title="Android phones & tablets"
              text="Install Lumi from a supported browser. APK and Google Play options will appear when officially published."
              action={installAction("android")}
            />
            <DownloadCard
              icon={Tablet}
              title="iPhone & iPad"
              text="Add Lumi to your Home Screen from Safari. App Store distribution will be linked after publication."
              action={installAction("ios")}
            />
            <DownloadCard
              icon={Monitor}
              title="Windows"
              text="Install the PWA in Chrome or Edge. Signed desktop installers are not available yet."
              action={installAction("windows")}
            />
            <DownloadCard
              icon={Monitor}
              title="macOS"
              text="Add the PWA to your Dock in Safari or install it in Chrome. Signed desktop apps are not available yet."
              action={installAction("macos")}
            />
            <DownloadCard
              icon={Monitor}
              title="Linux"
              text="Install the PWA in a supported Chromium-based browser. Native Linux packages are not available yet."
              action={installAction("linux")}
            />
          </>
        )}
      </section>

      {activeInstructions && (
        <section aria-live="polite" className="glass-strong mt-6 rounded-2xl p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold">
                Install on{" "}
                {activeInstructions === "ios"
                  ? "iPhone or iPad"
                  : activeInstructions === "macos"
                    ? "macOS"
                    : activeInstructions === "windows"
                      ? "Windows"
                      : activeInstructions === "linux"
                        ? "Linux"
                        : "Android"}
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {installSteps[activeInstructions]}
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setActiveInstructions(null)}
              className="glass-btn rounded-full px-4 py-2 text-sm"
            >
              Close
            </button>
            <button
              type="button"
              onClick={confirmInstalled}
              className="glow-primary rounded-full px-4 py-2 text-sm font-semibold"
            >
              I have installed it
            </button>
          </div>
        </section>
      )}

      <footer className="py-10 text-center text-sm text-muted-foreground">
        Web installation is available where supported. Native packages will be listed only after
        they are published.
      </footer>
    </main>
  );
}
