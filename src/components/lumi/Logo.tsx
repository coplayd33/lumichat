export function LumiMark({ className = "size-10" }: { className?: string }) {
  return <img src="/favicon.svg" alt="" aria-hidden="true" className={className} />;
}

export function LumiWordmark() {
  return (
    <span className="flex items-center gap-2">
      <LumiMark className="size-8 drop-shadow-[0_6px_16px_var(--primary-glow)]" />
      <span className="font-display text-xl font-semibold tracking-wide">
        LUMI <span className="text-primary">CHAT</span>
      </span>
    </span>
  );
}
