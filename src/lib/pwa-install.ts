export type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export const INSTALL_PROMPT_AVAILABLE = "lumi:install-prompt-available";

let deferredInstallPrompt: InstallPromptEvent | null = null;

export function captureInstallPrompt(event: Event) {
  event.preventDefault();
  deferredInstallPrompt = event as InstallPromptEvent;
  window.dispatchEvent(new Event(INSTALL_PROMPT_AVAILABLE));
}

export function getDeferredInstallPrompt() {
  return deferredInstallPrompt;
}

export function clearDeferredInstallPrompt() {
  deferredInstallPrompt = null;
}
