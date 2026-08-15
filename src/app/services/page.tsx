import { requirePageSession } from "@/lib/guard";
import { getServices } from "@/lib/queries";
import { AppShell } from "@/components/AppShell";
import { Card, PageHeading } from "@/components/ui";

function centsToBRL(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default async function ServicesPage() {
  const { session, company } = await requirePageSession();
  const services = await getServices(company.id);

  return (
    <AppShell active="/services" companyName={company.name} userName={session.name}>
      <PageHeading
        eyebrow="Tela 4"
        title="Serviços"
        description="Cada passeio tem seu próprio agente de IA no WhatsApp — persona, tom de voz e roteiro configurados aqui, mas todas as regras de preço e disponibilidade continuam no motor de reservas."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {services.map((s) => (
          <Card key={s.id} className="p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-display text-xl" style={{ color: "var(--lagoon)" }}>
                  {s.name}
                </p>
                <p className="text-sm mt-1" style={{ color: "var(--ink-soft)" }}>
                  {s.description}
                </p>
              </div>
              <span
                className="rounded-full px-2.5 py-1 text-xs shrink-0"
                style={{ background: s.active ? "#e2f4e8" : "var(--line)", color: s.active ? "#1f7a43" : "var(--ink-soft)" }}
              >
                {s.active ? "Ativo" : "Pausado"}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 mt-4">
              <div>
                <p className="text-xs uppercase tracking-widest" style={{ color: "var(--ink-soft)" }}>Preço</p>
                <p className="font-mono-tab text-sm mt-1">{centsToBRL(s.priceCents)}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-widest" style={{ color: "var(--ink-soft)" }}>Duração</p>
                <p className="font-mono-tab text-sm mt-1">{s.durationMinutes} min</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-widest" style={{ color: "var(--ink-soft)" }}>Sinal</p>
                <p className="font-mono-tab text-sm mt-1">{s.depositPercent}%</p>
              </div>
            </div>

            <div className="mt-4 rounded-md p-3" style={{ background: "var(--dune-soft)" }}>
              <p className="text-xs uppercase tracking-widest mb-1" style={{ color: "#8a6420" }}>
                Persona do agente de IA
              </p>
              <p className="text-sm" style={{ color: "var(--ink)" }}>
                {s.aiPersona || "Nenhuma persona configurada — usando tom padrão da empresa."}
              </p>
            </div>

            <div className="flex gap-4 mt-4 text-xs" style={{ color: "var(--ink-soft)" }}>
              <span>📍 {s.meetingPoint || "Ponto de encontro não definido"}</span>
              {s.pdfUrl && <span>📄 PDF do passeio anexado</span>}
              <span>🖼 {JSON.parse(s.photos || "[]").length} fotos</span>
            </div>
          </Card>
        ))}
      </div>
    </AppShell>
  );
}
