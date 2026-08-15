export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-lg border ${className}`}
      style={{ background: "var(--paper-raised)", borderColor: "var(--line)" }}
    >
      {children}
    </div>
  );
}

export function StatCard({
  eyebrow,
  value,
  detail,
  accent = false,
}: {
  eyebrow: string;
  value: string;
  detail?: string;
  accent?: boolean;
}) {
  return (
    <Card className="p-5">
      <p className="text-xs uppercase tracking-widest" style={{ color: "var(--ink-soft)" }}>
        {eyebrow}
      </p>
      <p
        className="font-mono-tab text-4xl mt-3"
        style={{ color: accent ? "var(--coral)" : "var(--lagoon)" }}
      >
        {value}
      </p>
      {detail && (
        <p className="text-sm mt-2" style={{ color: "var(--ink-soft)" }}>
          {detail}
        </p>
      )}
    </Card>
  );
}

const STATUS_STYLES: Record<string, { bg: string; fg: string; label: string }> = {
  new: { bg: "var(--dune-soft)", fg: "#8a6420", label: "Novo" },
  negotiating: { bg: "#e4f1ee", fg: "var(--lagoon)", label: "Em negociação" },
  confirmed: { bg: "#e2f4e8", fg: "#1f7a43", label: "Confirmado" },
  canceled: { bg: "var(--coral-soft)", fg: "var(--coral)", label: "Cancelado" },
  pending_deposit: { bg: "var(--dune-soft)", fg: "#8a6420", label: "Sinal pendente" },
  completed: { bg: "#e4f1ee", fg: "var(--lagoon)", label: "Concluído" },
};

export function StatusBadge({ status }: { status: string }) {
  const s = STATUS_STYLES[status] ?? { bg: "var(--line)", fg: "var(--ink-soft)", label: status };
  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium"
      style={{ background: s.bg, color: s.fg }}
    >
      {s.label}
    </span>
  );
}

export function PageHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description?: string }) {
  return (
    <div className="mb-8">
      <p className="text-xs uppercase tracking-widest" style={{ color: "var(--lagoon-bright)" }}>
        {eyebrow}
      </p>
      <h1 className="font-display text-3xl mt-1" style={{ color: "var(--ink)" }}>
        {title}
      </h1>
      {description && (
        <p className="text-sm mt-2 max-w-2xl" style={{ color: "var(--ink-soft)" }}>
          {description}
        </p>
      )}
    </div>
  );
}
