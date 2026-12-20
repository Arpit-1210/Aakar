"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { createSupabaseBrowser } from "@/lib/supabase/browser";
import { supabaseConfigured } from "@/lib/supabase/config";
import { Logo } from "@/components/SiteHeader";

function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next") || "/admin";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!supabaseConfigured) {
    return (
      <div className="text-sm">
        <p>Supabase isn&apos;t connected yet, so the panel opens in preview mode.</p>
        <Link href="/admin" className="btn btn-sign mt-4 w-full">Open preview</Link>
      </div>
    );
  }

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr(null);
        const { error } = await createSupabaseBrowser().auth.signInWithPassword({ email, password });
        setBusy(false);
        if (error) setErr(error.message);
        else {
          router.replace(next);
          router.refresh();
        }
      }}
    >
      <label className="block text-sm font-semibold">
        Email
        <input className="field mt-1" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </label>
      <label className="block text-sm font-semibold">
        Password
        <input className="field mt-1" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      </label>
      {err && <p className="text-sm font-semibold text-rose">{err}</p>}
      <button className="btn btn-sign w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <div className="grid min-h-dvh place-items-center p-4">
      <div className="sign w-full max-w-sm p-6">
        <Logo />
        <h1 className="display mt-6 text-3xl">Organiser login</h1>
        <p className="mt-1 text-sm text-mute">Manage exhibitors, stalls, QR codes and analytics.</p>
        <div className="mt-6">
          <Suspense>
            <LoginForm />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
