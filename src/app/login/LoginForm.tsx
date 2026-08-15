"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("demo@dunatour.com.br");
  const [password, setPassword] = useState("demo1234");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Não foi possível entrar.");
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div>
        <label className="text-xs uppercase tracking-widest" style={{ color: "var(--ink-soft)" }}>
          E-mail
        </label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1 w-full rounded-md border px-3 py-2.5 text-sm outline-none focus:ring-2"
          style={{ borderColor: "var(--line)", background: "var(--paper-raised)" }}
          required
        />
      </div>
      <div>
        <label className="text-xs uppercase tracking-widest" style={{ color: "var(--ink-soft)" }}>
          Senha
        </label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1 w-full rounded-md border px-3 py-2.5 text-sm outline-none focus:ring-2"
          style={{ borderColor: "var(--line)", background: "var(--paper-raised)" }}
          required
        />
      </div>
      {error && (
        <p className="text-sm rounded-md px-3 py-2" style={{ background: "var(--coral-soft)", color: "var(--coral)" }}>
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={loading}
        className="mt-2 rounded-md py-2.5 text-sm font-medium transition-opacity disabled:opacity-60"
        style={{ background: "var(--lagoon)", color: "var(--paper)" }}
      >
        {loading ? "Entrando…" : "Entrar no painel"}
      </button>
      <p className="text-xs text-center" style={{ color: "var(--ink-soft)" }}>
        Login de demonstração já preenchido — é só entrar.
      </p>
    </form>
  );
}
