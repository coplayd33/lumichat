import { createFileRoute } from "@tanstack/react-router";
import { LumiMark } from "@/components/lumi/Logo";

export const Route = createFileRoute("/_authenticated/chats/")({
  component: () => (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <LumiMark className="animate-float size-24 drop-shadow-[0_20px_40px_var(--primary-glow)]" />
      <h2 className="font-display text-2xl font-semibold">Pick a conversation</h2>
      <p className="max-w-xs text-muted-foreground">Choose a chat on the left, or start a new message or group.</p>
    </div>
  ),
});
