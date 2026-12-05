import { BadgeCheck, Crown } from "lucide-react";

export function UserBadges({ verified, premium }: { verified?: boolean; premium?: boolean }) {
  return (
    <>
      {verified && <BadgeCheck aria-label="Verified" className="size-4 shrink-0 text-verified" />}
      {premium && <Crown aria-label="Premium" className="size-4 shrink-0 text-premium" />}
    </>
  );
}
