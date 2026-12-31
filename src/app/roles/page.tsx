"use client";

import { useState } from "react";
import DashboardLayout from "@/components/layout/dashboard-layout";
import api from "@/lib/axios";

type Person = { id: string; name: string; email: string; role: string };

// Change a person's role without touching the database. The backend decides who may do what.
export default function RolesPage() {
  const [q, setQ] = useState("");
  const [people, setPeople] = useState<Person[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState("");

  const fail = (e: any) => setMessage(e?.response?.data?.message || "Something went wrong.");

  const search = async () => {
    setMessage("");
    try {
      const res = await api.get("/admin/roles/users", { params: { q: q.trim() } });
      setPeople(res.data.data || []);
      if (!res.data.data?.length) setMessage("Nobody matched.");
    } catch (e) {
      fail(e);
    }
  };

  const change = async (p: Person, role: string) => {
    if (role === p.role || !window.confirm(`Make ${p.name} a ${role}? They will be signed out.`)) return;
    setBusy(p.id);
    try {
      await api.patch(`/admin/roles/${p.id}`, { role });
      setPeople((list) => list.map((x) => (x.id === p.id ? { ...x, role } : x)));
      setMessage(`${p.name} is now a ${role}.`);
    } catch (e) {
      fail(e);
    } finally {
      setBusy("");
    }
  };

  return (
    <DashboardLayout>
      <h1 className="text-3xl font-display font-semibold text-ink">Roles</h1>
      <p className="text-ink-muted mt-2 mb-6 text-sm">Search by name, email or username, then choose a role.</p>
      <div className="flex gap-2 mb-4">
        <input className="border rounded-lg px-3 py-2 flex-1 bg-transparent" aria-label="Search people" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && search()} />
        <button className="border rounded-lg px-4 py-2" onClick={search} disabled={q.trim().length < 2}>Search</button>
      </div>
      {message && <p role="status" className="mb-4 text-sm">{message}</p>}
      <ul className="divide-y">
        {people.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="font-medium text-ink truncate">{p.name}</p>
              <p className="text-ink-muted text-sm truncate">{p.email}</p>
            </div>
            <select className="border rounded-lg px-2 py-1 bg-transparent" aria-label={`Role for ${p.name}`} value={p.role} disabled={busy === p.id} onChange={(e) => change(p, e.target.value)}>
              <option value="student">Student</option>
              <option value="lecturer">Lecturer</option>
              <option value="admin">Admin (superadmin only)</option>
            </select>
          </li>
        ))}
      </ul>
    </DashboardLayout>
  );
}
