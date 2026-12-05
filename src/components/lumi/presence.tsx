import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";

const PresenceCtx = createContext<Set<string>>(new Set());
export const useOnline = () => useContext(PresenceCtx);

export function PresenceProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [online, setOnline] = useState<Set<string>>(new Set());
  useEffect(() => {
    const channel = supabase.channel("lumi-online", { config: { presence: { key: userId } } });
    channel
      .on("presence", { event: "sync" }, () => setOnline(new Set(Object.keys(channel.presenceState()))))
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void channel.track({ at: Date.now() });
      });
    const touch = () => void supabase.from("profiles").update({ last_seen_at: new Date().toISOString() }).eq("id", userId);
    touch();
    const t = window.setInterval(touch, 60_000);
    return () => { window.clearInterval(t); touch(); supabase.removeChannel(channel); };
  }, [userId]);
  return <PresenceCtx.Provider value={online}>{children}</PresenceCtx.Provider>;
}
