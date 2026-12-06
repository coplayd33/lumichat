import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, Calendar, Camera, Grid3X3, Hash, Settings, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { meQuery } from "@/lib/lumi";
import { UserAvatar } from "@/components/lumi/UserAvatar";
import { UserBadges } from "@/components/lumi/Badges";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [{ title: "My profile — Lumi Chat" }, { name: "robots", content: "noindex" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(meQuery),
  component: ProfilePage,
});

const USERNAME_RE = /^[a-zA-Z0-9_]{3,24}$/;

function ProfilePage() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  if (pathname.endsWith("/profile/settings")) return <Outlet />;

  const { data: me } = useSuspenseQuery(meQuery);
  const p = me.profile;
  const qc = useQueryClient();
  const avatarInput = useRef<HTMLInputElement>(null);
  const bannerInput = useRef<HTMLInputElement>(null);
  const [username, setUsername] = useState(p.username);
  const [displayName, setDisplayName] = useState(p.display_name);
  const [bio, setBio] = useState(p.bio);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [bannerUrl, setBannerUrl] = useState(() => localStorage.getItem(`lumi-banner-${p.id}`) || "");
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [coinBalance, setCoinBalance] = useState(0);

  const save = useMutation({
    mutationFn: async () => {
      const u = username.trim().toLowerCase();
      if (!USERNAME_RE.test(u)) throw new Error("Usernames are 3–24 letters, numbers or underscores.");
      const { error } = await supabase.from("profiles")
        .update({ username: u, display_name: displayName.trim().slice(0, 60), bio: bio.slice(0, 280) })
        .eq("id", p.id);
      if (error) throw new Error(error.code === "23505" ? "That username is already taken." : "Couldn't save your profile.");
    },
    onSuccess: () => { toast.success("Profile saved"); void qc.invalidateQueries({ queryKey: ["me"] }); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't save."),
  });

  async function uploadAvatar(file: File) {
    if (!file.type.startsWith("image/")) { toast.error("Choose an image file."); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error("Profile picture must be 5 MB or smaller."); return; }
    setUploadingAvatar(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${p.id}/avatar.${ext}`;
      const { error: uploadError } = await supabase.storage.from("avatars").upload(path, file, { upsert: true, contentType: file.type });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from("avatars").getPublicUrl(path);
      const { error } = await supabase.from("profiles").update({ avatar_url: data.publicUrl }).eq("id", p.id);
      if (error) throw error;
      void qc.invalidateQueries({ queryKey: ["me"] });
      toast.success("Profile picture updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't upload profile picture.");
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function uploadBanner(file: File) {
    if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
      toast.error("Choose an image or video banner.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Banner must be 10 MB or smaller.");
      return;
    }
    setUploadingBanner(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${p.id}/banner.${ext}`;
      const { error: uploadError } = await supabase.storage.from("avatars").upload(path, file, {
        upsert: true,
        contentType: file.type,
      });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from("avatars").getPublicUrl(path);
      localStorage.setItem(`lumi-banner-${p.id}`, data.publicUrl);
      setBannerUrl(data.publicUrl);
      toast.success("Profile banner updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't upload banner.");
    } finally {
      setUploadingBanner(false);
    }
  }

  const field = "glass w-full rounded-2xl px-4 py-3 outline-hidden placeholder:text-muted-foreground focus:ring-2 focus:ring-ring";

  return (
    <main className="mx-auto min-h-dvh max-w-5xl px-4 py-5 md:px-6">
      <div className="mb-4 flex items-center justify-between">
        <Link to="/chats" className="glass-btn inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm"><ArrowLeft className="size-4" /> Chats</Link>
        <Link to="/profile/settings" className="glass-btn inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm"><Settings className="size-4" /> Settings</Link>
      </div>

      <section className="glass-strong overflow-hidden rounded-[2rem]">
        <div className="relative h-44 overflow-hidden md:h-56">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,oklch(0.78_0.14_215/0.55),transparent_30%),radial-gradient(circle_at_75%_80%,oklch(0.68_0.19_250/0.55),transparent_34%),linear-gradient(135deg,#13284f,#173d72)]" />
          <div className="absolute inset-0 bg-[linear-gradient(110deg,transparent_20%,rgba(255,255,255,.12)_45%,transparent_70%)] opacity-60" />
          <div className="absolute inset-0">
            {bannerUrl
              ? <img src={bannerUrl} alt="Profile banner" className="h-full w-full object-cover" />
              : <div className="h-full w-full animate-pulse rounded-xl bg-muted" />}
          </div>
        </div>
        <div className="relative px-5 pb-6 md:px-8">
          <div className="-mt-14 flex flex-wrap items-end justify-between gap-4">
            <div className="relative">
              <UserAvatar name={p.display_name || p.username} url={p.avatar_url} className="size-28 rounded-full ring-4 ring-background md:size-32" />
              <button type="button" onClick={() => avatarInput.current?.click()} disabled={uploadingAvatar} aria-label="Change profile picture" className="glow-primary absolute bottom-0 right-0 rounded-full p-2.5 shadow-lg disabled:opacity-60">
                <Camera className="size-4" />
              </button>
              <input ref={avatarInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && void uploadAvatar(e.target.files[0])} />
            </div>
            <button type="button" onClick={() => document.querySelector<HTMLInputElement>("#profile-editor")?.scrollIntoView({ behavior: "smooth" })} className="glow-primary rounded-full px-5 py-2.5 text-sm font-semibold">Edit profile</button>
          </div>

          <div className="mt-4">
            <h1 className="flex items-center gap-2 font-display text-3xl font-semibold">{p.display_name || p.username}<UserBadges verified={p.is_verified} premium={p.is_premium} /></h1>
            <p className="mt-1 text-muted-foreground">@{p.username}</p>
            <p className="mt-3 max-w-xl text-sm leading-6">{p.bio || "No biography yet."}</p>
            <div className="mt-4 flex flex-wrap gap-4 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1"><Hash className="size-3.5" /> {p.id}</span>
              <span className="inline-flex items-center gap-1"><Calendar className="size-3.5" /> Joined {new Date(p.created_at).toLocaleDateString()}</span>
              {p.is_verified && <span className="inline-flex items-center gap-1 text-verified"><ShieldCheck className="size-3.5" /> Verified account</span>}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-4">
            <div className="glass flex-1 rounded-2xl p-4 text-center">
              <p className="text-3xl font-bold">{coinBalance}</p>
              <p className="mt-1 text-sm text-muted-foreground">Lumi Coins</p>
            </div>
          </div>
        </div>
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
        <aside id="profile-editor" className="glass h-fit rounded-[2rem] p-5">
          <h2 className="font-display text-xl font-semibold">Profile details</h2>
          <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="mt-4 space-y-3">
            <label className="block text-sm font-semibold">Username
              <input value={username} onChange={(e) => setUsername(e.target.value)} className={`${field} mt-1`} />
            </label>
            <label className="block text-sm font-semibold">Display name
              <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={60} className={`${field} mt-1`} />
            </label>
            <label className="block text-sm font-semibold">Bio
              <textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={280} rows={4} className={`${field} mt-1 resize-none`} />
            </label>
            <button type="submit" disabled={save.isPending} className="glow-primary w-full rounded-full px-5 py-2.5 font-semibold disabled:opacity-60">Save profile</button>
          </form>
        </aside>

        <section className="glass min-h-72 rounded-[2rem] p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-xl font-semibold"><Grid3X3 className="size-5 text-accent" /> Posts</h2>
          </div>
          <div className="mt-8 text-center">
            <Grid3X3 className="mx-auto size-10 text-muted-foreground" />
            <p className="mt-3 text-sm text-muted-foreground">Your photo and video posts will appear here.</p>
          </div>
        </section>
      </div>

      <div className="mt-8 grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
        <aside className="glass h-fit rounded-[2rem] p-5">
          <h2 className="font-display text-xl font-semibold">Lumi Gift Shop</h2>
          <div className="mt-4 space-y-3">
            <p className="text-sm text-muted-foreground">Purchase Lumi merchandise and gifts.</p>
          </div>
        </aside>
      </div>
    </main>
  );
}
