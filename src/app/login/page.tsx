"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";

import api from "@/lib/axios";
import { useAuthStore } from "@/store/auth.store";
import { cleanCode, isAdminRole, isCode, messageFromError, readLoginResponse } from "@/lib/login-flow";

// Only ever redirect to a path within this app after login — never an
// absolute/external URL, even if one somehow ends up in ?next=. This is
// what section 7 of the original brief means by "do not allow arbitrary
// external redirect URLs" (an open redirect is a real phishing vector).
function safeNextPath(raw: string | null): string {
  if (!raw) return "/dashboard";
  if (!raw.startsWith("/") || raw.startsWith("//")) return "/dashboard";
  return raw;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setAuth } = useAuthStore();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  // Administrators and superadmins always get a second step: a code sent to their email.
  const [codeUserId, setCodeUserId] = useState<string | null>(null);
  const [code, setCode] = useState("");

  function finish(user: { role: string }, token: string) {
    if (!isAdminRole(user.role)) {
      // Authentication succeeded, but this account has no admin access.
      // Do not sign them into the panel's auth store at all: send no session,
      // rather than create a token in localStorage for an account that can't use it.
      setError("This account doesn't have administrator access.");
      setCodeUserId(null);
      setCode("");
      return;
    }
    setAuth(user as any, token);
    router.push(safeNextPath(searchParams.get("next")));
  }

  async function handleLogin(e?: React.FormEvent) {
    e?.preventDefault();
    setLoading(true);
    setError("");
    setNotice("");

    try {
      // Real backend contract: POST /api/auth/login returns a token and user, or
      // { requiresTwoFactor: true, userId } when a code has been emailed.
      const response = await api.post("/auth/login", { email, password });
      const step = readLoginResponse(response.data);

      if (step.kind === "signed-in") return finish(step.user, step.token);
      if (step.kind === "code") {
        setCodeUserId(step.userId);
        setCode("");
        setNotice("We sent a 6-digit code to your email.");
        return;
      }
      setError(step.message);
    } catch (err) {
      setError(messageFromError(err, "Invalid email or password."));
    } finally {
      setLoading(false);
    }
  }

  async function handleCode(e: React.FormEvent) {
    e.preventDefault();
    if (!codeUserId || !isCode(code)) {
      setError("Enter the 6-digit code from your email.");
      return;
    }
    setLoading(true);
    setError("");
    setNotice("");

    try {
      const response = await api.post("/auth/verify-login-otp", { userId: codeUserId, code });
      const step = readLoginResponse(response.data);
      if (step.kind === "signed-in") return finish(step.user, step.token);
      setError(step.kind === "invalid" ? step.message : "Unexpected answer from the server. Please try again.");
    } catch (err) {
      setError(messageFromError(err, "That code is not valid. Please check it or ask for a new one."));
    } finally {
      setLoading(false);
    }
  }

  function startOver() {
    setCodeUserId(null);
    setCode("");
    setPassword("");
    setError("");
    setNotice("");
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-bg">
      <form onSubmit={codeUserId ? handleCode : handleLogin} className="card w-full max-w-[420px] p-8">
        <div className="mb-8">
          <h1 className="text-3xl font-display font-semibold text-ink">UniLink</h1>
          <p className="text-ink-muted mt-2 text-sm">{codeUserId ? "Enter your sign-in code" : "Admin authentication"}</p>
        </div>

        {error && (
          <div role="alert" className="bg-danger/10 border border-danger/25 text-danger p-4 rounded-lg mb-6 text-sm">
            {error}
          </div>
        )}
        {notice && !error && (
          <div role="status" className="bg-accent/10 border border-accent/25 text-ink p-4 rounded-lg mb-6 text-sm">
            {notice}
          </div>
        )}

        {codeUserId ? (
          <>
            <div className="mb-6">
              <label htmlFor="code" className="block mb-2 text-sm text-ink-muted">
                6-digit code
              </label>
              <input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                required
                maxLength={7}
                value={code}
                onChange={(e) => setCode(cleanCode(e.target.value))}
                className="input-field tracking-[0.4em] text-center text-lg"
                aria-describedby="code-help"
              />
              <p id="code-help" className="text-ink-muted text-xs mt-2">
                The code was sent to {email}. It expires after a few minutes.
              </p>
            </div>

            <button type="submit" disabled={loading || !isCode(code)} className="btn-primary w-full">
              {loading ? "Checking..." : "Verify and sign in"}
            </button>

            <div className="flex justify-between mt-5 text-sm">
              <button type="button" onClick={() => handleLogin()} disabled={loading} className="text-accent-bright hover:underline disabled:opacity-50">
                Send a new code
              </button>
              <button type="button" onClick={startOver} className="text-ink-muted hover:text-ink">
                Use a different account
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="mb-5">
              <label htmlFor="email" className="block mb-2 text-sm text-ink-muted">
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field"
              />
            </div>

            <div className="mb-6">
              <label htmlFor="password" className="block mb-2 text-sm text-ink-muted">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-field pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </>
        )}
      </form>
    </div>
  );
}

// useSearchParams requires a Suspense boundary in the App Router.
export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
