// Pure helpers for the sign-in page: what the server's answer means, and the emailed code. No React, no network, so they
// are unit-tested (tests/login-flow.test.mjs).
//
// The server's POST /auth/login answers one of three ways: a token (signed in), requiresTwoFactor with a userId (a code
// was emailed: administrators and superadmins always get this), or an error. POST /auth/verify-login-otp then returns the token.

export type LoginStep =
  | { kind: "signed-in"; token: string; user: { role: string; [key: string]: unknown } }
  | { kind: "code"; userId: string }
  | { kind: "invalid"; message: string };

const isObject = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);
const ID = /^[a-f0-9]{24}$/i;

export function readLoginResponse(data: unknown): LoginStep {
  if (!isObject(data)) return { kind: "invalid", message: "Unexpected answer from the server. Please try again." };

  if (data.requiresTwoFactor === true) {
    return typeof data.userId === "string" && ID.test(data.userId)
      ? { kind: "code", userId: data.userId }
      : { kind: "invalid", message: "Unexpected answer from the server. Please try again." };
  }

  if (typeof data.token === "string" && data.token && isObject(data.user) && typeof data.user.role === "string") {
    return { kind: "signed-in", token: data.token, user: data.user as { role: string } };
  }

  return { kind: "invalid", message: typeof data.message === "string" && data.message ? data.message : "Invalid email or password." };
}

export function isAdminRole(role: unknown): boolean {
  return role === "admin" || role === "superadmin";
}

// The code field accepts digits only, at most six, so a pasted "123 456" or "123-456" still works.
export function cleanCode(input: string): string {
  return String(input).replace(/\D/g, "").slice(0, 6);
}

export function isCode(input: string): boolean {
  return /^\d{6}$/.test(input);
}

export function messageFromError(err: unknown, fallback: string): string {
  const message = (err as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
  return typeof message === "string" && message ? message : fallback;
}
