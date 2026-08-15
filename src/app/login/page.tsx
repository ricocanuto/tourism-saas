import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    <div
      className="min-h-screen flex items-center justify-center px-4"
      style={{ background: "var(--lagoon-deep)" }}
    >
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <p className="text-xs uppercase tracking-widest" style={{ color: "var(--lagoon-bright)" }}>
            Duna Tour · Painel de Operação
          </p>
          <h1 className="font-display text-3xl mt-2" style={{ color: "var(--paper)" }}>
            Bem-vindo de volta
          </h1>
        </div>
        <div className="rounded-lg p-6" style={{ background: "var(--paper)" }}>
          <LoginForm />
        </div>
      </div>
    </div>
  );
}
