import { requirePageSession } from "@/lib/guard";
import { getConversationsBoard } from "@/lib/queries";
import { AppShell } from "@/components/AppShell";
import { Card, PageHeading, StatusBadge } from "@/components/ui";

const COLUMNS: { key: string; label: string }[] = [
  { key: "new", label: "Novo" },
  { key: "negotiating", label: "Em negociação" },
  { key: "confirmed", label: "Confirmado" },
  { key: "canceled", label: "Cancelado" },
];

const ORIGIN_LABEL: Record<string, string> = {
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  google_business: "Google Business",
  manual: "Manual",
};

export default async function ConversationsPage() {
  const { session, company } = await requirePageSession();
  const board = await getConversationsBoard(company.id);

  return (
    <AppShell active="/conversations" companyName={company.name} userName={session.name}>
      <PageHeading
        eyebrow="Tela 2"
        title="Conversas"
        description="Estilo CRM — cada lead avança da primeira mensagem até a confirmação, com a IA registrando tudo."
      />

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {COLUMNS.map((col) => {
          const items = board.filter((c) => c.status === col.key);
          return (
            <div key={col.key} className="flex flex-col gap-3">
              <div className="flex items-center justify-between px-1">
                <p className="text-xs uppercase tracking-widest" style={{ color: "var(--ink-soft)" }}>
                  {col.label}
                </p>
                <span className="font-mono-tab text-xs" style={{ color: "var(--ink-soft)" }}>
                  {items.length}
                </span>
              </div>
              <div className="flex flex-col gap-3">
                {items.length === 0 && (
                  <Card className="p-4">
                    <p className="text-xs" style={{ color: "var(--ink-soft)" }}>
                      Nenhuma conversa aqui.
                    </p>
                  </Card>
                )}
                {items.map((c) => (
                  <Card key={c.conversationId} className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium">{c.leadName}</p>
                      <StatusBadge status={c.status} />
                    </div>
                    <p className="text-xs mt-1 font-mono-tab" style={{ color: "var(--ink-soft)" }}>
                      {c.phone}
                    </p>
                    <p className="text-xs mt-2 inline-block rounded px-2 py-0.5" style={{ background: "var(--dune-soft)", color: "var(--ink)" }}>
                      {ORIGIN_LABEL[c.origin] ?? c.origin}
                    </p>
                    {c.lastMessage && (
                      <p className="text-xs mt-3 line-clamp-2" style={{ color: "var(--ink-soft)" }}>
                        "{c.lastMessage}"
                      </p>
                    )}
                  </Card>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </AppShell>
  );
}
