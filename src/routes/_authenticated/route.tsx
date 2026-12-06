import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) {
      throw redirect({
        to: "/login",
        search: { redirectTo: location.href },
      });
    }
    const { data: profile } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", auth.user.id)
      .maybeSingle();
    if (!profile) {
      const base =
        (auth.user.email?.split("@")[0] || "lumiuser")
          .toLowerCase()
          .replace(/[^a-z0-9_]/g, "")
          .slice(0, 18) || "lumiuser";
      await supabase.from("profiles").upsert({
        id: auth.user.id,
        username: base.length >= 3 ? base : `${base}user`,
        display_name:
          auth.user.user_metadata?.full_name ||
          auth.user.user_metadata?.name ||
          base,
        avatar_url: auth.user.user_metadata?.avatar_url || null,
      });
    }
  },
  component: () => <Outlet />,
});
