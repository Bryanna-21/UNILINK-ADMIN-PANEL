// Run with:  npm test
import test from "node:test";
import assert from "node:assert/strict";
import { readLoginResponse, isAdminRole, cleanCode, isCode, messageFromError } from "../src/lib/login-flow.ts";

const ID = "64b0000000000000000000c1";

test("a token and a user means signed in", () => {
  const r = readLoginResponse({ status: "success", token: "abc", user: { role: "admin", name: "A" } });
  assert.equal(r.kind, "signed-in");
  assert.equal(r.token, "abc");
  assert.equal(r.user.role, "admin");
});

test("requiresTwoFactor with a real id means ask for the code; without a usable id it is an error", () => {
  assert.deepEqual(readLoginResponse({ requiresTwoFactor: true, userId: ID }), { kind: "code", userId: ID });
  for (const bad of [{ requiresTwoFactor: true }, { requiresTwoFactor: true, userId: "x" }, { requiresTwoFactor: true, userId: { $ne: 1 } }, { requiresTwoFactor: true, userId: 5 }]) {
    assert.equal(readLoginResponse(bad).kind, "invalid", JSON.stringify(bad));
  }
});

test("a code request is never mistaken for a sign-in, even if a token is also present", () => {
  assert.equal(readLoginResponse({ requiresTwoFactor: true, userId: ID, token: "abc", user: { role: "admin" } }).kind, "code");
});

test("anything else is an error that shows the server's own words when there are some", () => {
  assert.deepEqual(readLoginResponse({ status: "error", message: "Invalid email or password" }), { kind: "invalid", message: "Invalid email or password" });
  assert.equal(readLoginResponse({}).kind, "invalid");
  assert.equal(readLoginResponse({}).message, "Invalid email or password.");
  for (const raw of [null, undefined, "x", 5, [], [1]]) assert.equal(readLoginResponse(raw).kind, "invalid");
  assert.equal(readLoginResponse({ token: "abc" }).kind, "invalid", "a token with no user is not a sign-in");
  assert.equal(readLoginResponse({ token: "abc", user: { name: "x" } }).kind, "invalid", "a user with no role is not a sign-in");
  assert.equal(readLoginResponse({ token: "", user: { role: "admin" } }).kind, "invalid");
});

test("only administrators and superadmins may enter the panel", () => {
  assert.equal(isAdminRole("admin"), true);
  assert.equal(isAdminRole("superadmin"), true);
  for (const r of ["student", "lecturer", "", undefined, null, "ADMIN", { role: "admin" }]) assert.equal(isAdminRole(r), false);
});

test("the code field keeps digits only, at most six", () => {
  assert.equal(cleanCode("123 456"), "123456");
  assert.equal(cleanCode("123-456"), "123456");
  assert.equal(cleanCode("12a3b4c5d6e7f8"), "123456");
  assert.equal(cleanCode(""), "");
  assert.equal(isCode("123456"), true);
  for (const c of ["12345", "1234567", "12345a", "", " 123456"]) assert.equal(isCode(c), false, c);
});

test("an error message is read from the server's answer, with a fallback", () => {
  assert.equal(messageFromError({ response: { data: { message: "Too many attempts" } } }, "fallback"), "Too many attempts");
  for (const e of [null, undefined, {}, { response: {} }, { response: { data: {} } }, { response: { data: { message: "" } } }, { response: { data: { message: 5 } } }, new Error("x")]) {
    assert.equal(messageFromError(e, "fallback"), "fallback");
  }
});
