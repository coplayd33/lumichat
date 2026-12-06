import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Chrome, Eye, EyeOff, LockKeyhole, Mail, MessageCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { LumiWordmark } from "@/components/lumi/Logo";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>) => ({
    flow: search["flow"] === "recovery" ? "recovery" : "login",
    redirectTo:
      typeof search["redirectTo"] === "string" &&
      search["redirectTo"].startsWith("/") &&
      !search["redirectTo"].startsWith("//")
        ? search["redirectTo"]
        : "/chats",
  }),
  head: () => ({
    meta: [
      { title: "Sign in — Lumi Chat" },
      { name: "description", content: "Sign in or create your Lumi Chat account." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { flow, redirectTo } = Route.useSearch();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [recovering, setRecovering] = useState(flow === "recovery");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const redirected = useRef(false);
  const normalizedEmail = email.trim().toLowerCase();
  const passwordRequirements = [
    { label: "យ៉ាងតិច 8 តួអក្សរ", valid: password.length >= 8 },
    { label: "មានអក្សរធំ (A–Z)", valid: /[A-Z]/.test(password) },
    { label: "មានអក្សរតូច (a–z)", valid: /[a-z]/.test(password) },
    { label: "មានលេខ (0–9)", valid: /\d/.test(password) },
  ];
  const passwordIsStrong = passwordRequirements.filter((item) => item.valid).length >= 3;

  function isGmailAddress(value: string) {
    return /^[a-z0-9._%+-]+@gmail\.com$/i.test(value.trim());
  }

  useEffect(() => {
    const finishSignIn = (hasSession: boolean) => {
      if (!hasSession || redirected.current) return;
      redirected.current = true;
      window.location.replace(redirectTo);
    };
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        setRecovering(true);
        return;
      }
      if (flow !== "recovery") finishSignIn(!!session);
    });
    if (flow !== "recovery") {
      void supabase.auth.getSession().then(({ data: sessionData }) => {
        finishSignIn(!!sessionData.session);
      });
    }
    return () => data.subscription.unsubscribe();
  }, [flow, redirectTo]);

  async function submitEmail(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!recovering && !isGmailAddress(email)) {
      setError("សូមប្រើអាសយដ្ឋាន Gmail ត្រឹមត្រូវ ដែលអ្នកអាចបើកទទួលអ៊ីមែលបាន។");
      return;
    }
    if ((mode === "register" || recovering) && !passwordIsStrong) {
      setError("ពាក្យសម្ងាត់ត្រូវបំពេញយ៉ាងតិច 3 លក្ខខណ្ឌ៖ 8 តួអក្សរ, អក្សរធំ, អក្សរតូច និងលេខ។");
      return;
    }
    if ((mode === "register" || recovering) && password !== confirmPassword) {
      setError("ពាក្យសម្ងាត់ និងពាក្យសម្ងាត់បញ្ជាក់ត្រូវតែដូចគ្នា។");
      return;
    }

    setBusy(true);
    try {
      if (recovering) {
        const { error: updateError } = await supabase.auth.updateUser({ password });
        if (updateError) throw updateError;
        setMessage("បានកំណត់ពាក្យសម្ងាត់ថ្មីរួចហើយ។");
        window.location.replace(redirectTo);
      } else if (mode === "register") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
        });
        if (signUpError) throw signUpError;
        if (!data.session) {
          setMessage("សូមពិនិត្យអ៊ីមែលរបស់អ្នក ដើម្បីបញ្ជាក់គណនី។");
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (signInError) throw signInError;
      }
    } catch (authError) {
      const authMessage = authError instanceof Error ? authError.message : "";
      if (/Email signups are disabled/i.test(authMessage)) {
        setError("ការចុះឈ្មោះត្រូវបានបិទនៅ Supabase Project ដែលទំព័រនេះភ្ជាប់។ សូមបើក 'Allow new users to sign up' នៅ Authentication → Providers → Email របស់ Project នេះ។");
      } else if (/Email logins are disabled/i.test(authMessage)) {
        setError("ការចូលដោយ Email/Password ត្រូវបានបិទនៅ Supabase Project ដែលទំព័រនេះភ្ជាប់។ សូមបើក Email provider ហើយ Save។");
      } else if (/Invalid login credentials/i.test(authMessage)) {
        setError("អ៊ីមែល ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ។");
      } else if (/User already registered|already been registered/i.test(authMessage)) {
        setError("អ៊ីមែលនេះបានចុះឈ្មោះរួចហើយ។ សូមចូលគណនី ឬភ្លេចពាក្យសម្ងាត់។");
      } else {
        setError(authMessage || "មិនអាចចូលគណនីបានទេ។");
      }
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword() {
    setError("");
    setMessage("");
    if (!isGmailAddress(email)) {
      setError("សូមបញ្ចូលអាសយដ្ឋាន Gmail ត្រឹមត្រូវជាមុនសិន។");
      return;
    }
    setBusy(true);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
      redirectTo: `${window.location.origin}/login?flow=recovery&redirectTo=${encodeURIComponent(redirectTo)}`,
    });
    setBusy(false);
    if (resetError) setError(resetError.message);
    else setMessage("បើមានគណនីជាមួយអ៊ីមែលនេះ អ្នកនឹងទទួលបានតំណកំណត់ពាក្យសម្ងាត់ថ្មី។");
  }

  async function signInWithGoogle() {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/login?redirectTo=${encodeURIComponent(redirectTo)}`,
        },
      });
      if (oauthError) throw oauthError;
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : "មិនអាចចូលដោយ Google បានទេ។");
      setBusy(false);
    }
  }

  const inputClass =
    "glass w-full rounded-2xl py-3 pl-11 pr-4 text-sm outline-hidden placeholder:text-muted-foreground focus:ring-2 focus:ring-ring";

  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden px-4 py-8">
      <section className="glass-strong relative w-full max-w-md rounded-3xl p-6 sm:p-8">
        <header className="flex items-center justify-between">
          <LumiWordmark />
          <Link
            to="/"
            aria-label="Back to home"
            className="glass-btn rounded-full p-2.5 text-muted-foreground"
          >
            <ArrowLeft className="size-4" />
          </Link>
        </header>

        <div className="mt-8 text-center">
          <div className="glow-primary mx-auto grid size-14 place-items-center rounded-2xl">
            <MessageCircle className="size-7" />
          </div>
          <h1 className="mt-4 font-display text-3xl font-semibold">
            {recovering ? "កំណត់ពាក្យសម្ងាត់ថ្មី" : mode === "login" ? "ស្វាគមន៍មកវិញ" : "បង្កើតគណនី Lumi"}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {recovering
              ? "បញ្ចូលពាក្យសម្ងាត់ថ្មីសម្រាប់គណនីរបស់អ្នក។"
              : mode === "login"
                ? "ចូលគណនី ដើម្បីបន្តការជជែក។"
                : "ចុះឈ្មោះ ដើម្បីចាប់ផ្ដើមជជែកជាមួយមិត្តភក្តិ។"}
          </p>
        </div>

        {!recovering && (
          <div
            className="mt-6 grid grid-cols-2 rounded-full bg-background/40 p-1"
            role="tablist"
            aria-label="Account access"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              onClick={() => {
                setMode("login");
                setError("");
                setMessage("");
              }}
              className={`rounded-full px-3 py-2.5 text-sm font-semibold transition ${mode === "login" ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"}`}
            >
              ចូលគណនី
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "register"}
              onClick={() => {
                setMode("register");
                setError("");
                setMessage("");
              }}
              className={`rounded-full px-3 py-2.5 text-sm font-semibold transition ${mode === "register" ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"}`}
            >
              ចុះឈ្មោះ
            </button>
          </div>
        )}

        <form onSubmit={submitEmail} className="space-y-4">
          {!recovering && (
            <label className="block text-sm font-semibold">
              អ៊ីមែល
              <span className="relative mt-1.5 block">
                <Mail className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  onBlur={() => setEmail(normalizedEmail)}
                  placeholder="name@example.com"
                  className={inputClass}
                />
              </span>
            </label>
          )}
          <label className="block text-sm font-semibold">
            ពាក្យសម្ងាត់
            <span className="relative mt-1.5 block">
              <LockKeyhole className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type={showPassword ? "text" : "password"}
                autoComplete={mode === "login" && !recovering ? "current-password" : "new-password"}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={recovering ? "ពាក្យសម្ងាត់ថ្មី" : "បញ្ចូលពាក្យសម្ងាត់"}
                className={`${inputClass} pr-12`}
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((visible) => !visible)}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </span>
          </label>
          {(mode === "register" || recovering) && (
            <label className="block text-sm font-semibold">
              ការបញ្ជាក់ពាក្យសម្ងាត់
              <span className="relative mt-1.5 block">
                <LockKeyhole className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  placeholder="បញ្ជាក់ពាក្យសម្ងាត់"
                  className={`${inputClass} pr-12`}
                />
              </span>
            </label>
          )}

          {(mode === "register" || recovering) && (
            <ul className="grid grid-cols-2 gap-1 text-xs" aria-label="Password requirements">
              {passwordRequirements.map(({ label, valid }) => (
                <li key={label} className={valid ? "text-online" : "text-muted-foreground"}>
                  <span aria-hidden="true">{valid ? "✓" : "○"}</span> {label}
                </li>
              ))}
              <li className="col-span-2 text-muted-foreground">ត្រូវបំពេញយ៉ាងតិច 3 លក្ខខណ្ឌ។ មានលេខ 0–9 គឺមិនចាំបាច់ទេ។</li>
            </ul>
          )}

          {mode === "login" && !recovering && (
            <div className="text-right">
              <button
                type="button"
                onClick={() => void resetPassword()}
                disabled={busy}
                className="text-xs font-semibold text-accent hover:underline"
              >
                ភ្លេចពាក្យសម្ងាត់?
              </button>
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          )}
          {message && (
            <p
              role="status"
              className="rounded-xl border border-online/30 bg-online/10 px-3 py-2 text-sm text-foreground"
            >
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="glow-primary w-full rounded-full px-5 py-3 font-semibold disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy
              ? "កំពុងដំណើរការ…"
              : recovering
                ? "រក្សាទុកពាក្យសម្ងាត់ថ្មី"
                : mode === "login"
                  ? "ចូលគណនី"
                  : "បង្កើតគណនី"}
          </button>
        </form>

        {!recovering && (
          <>
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              disabled={busy}
              className="glass-btn mt-4 flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 font-semibold disabled:opacity-60"
            >
              <Chrome className="size-5" />
              បន្តដោយ Google
            </button>
            <div className="my-4 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="flex-1 border-t border-border" />
              <span>ឬប្រើអ៊ីមែល</span>
              <span className="flex-1 border-t border-border" />
            </div>
          </>
        )}

        <p className="mt-6 text-center text-xs text-muted-foreground">
          ដោយបន្ត អ្នកយល់ព្រមប្រើ LUMI CHAT ដោយគោរពឯកជនភាព និងសុវត្ថិភាព។
        </p>
      </section>
    </main>
  );
}
