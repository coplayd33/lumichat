import { cn } from "@/lib/utils";

export function UserAvatar({
  name, url, online, className = "size-11",
}: { name: string; url?: string | null | undefined; online?: boolean; className?: string }) {
  const initials = name.trim().slice(0, 2).toUpperCase() || "?";
  return (
    <span className={cn("relative inline-flex shrink-0", className)}>
      {url ? (
        <img src={url} alt="" className="size-full rounded-full object-cover ring-1 ring-border" referrerPolicy="no-referrer" />
      ) : (
        <span className="glow-primary flex size-full items-center justify-center rounded-full font-display text-sm font-semibold">
          {initials}
        </span>
      )}
      {online && <span className="absolute bottom-0 right-0 size-3 rounded-full bg-online ring-2 ring-background" />}
    </span>
  );
}
