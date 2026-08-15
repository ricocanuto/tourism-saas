import { requirePageSession } from "@/lib/guard";
import { getCalendarData } from "@/lib/queries";
import { AppShell } from "@/components/AppShell";
import { Card, PageHeading } from "@/components/ui";

function TideDots({ booked, capacity }: { booked: number; capacity: number }) {
  const dots = Array.from({ length: capacity }, (_, i) => i < booked);
  const isFull = booked >= capacity;
  return (
    <span className="tide-dots">
      {dots.map((filled, i) => (
        <span key={i} className={`tide-dot ${filled ? (isFull ? "full" : "filled") : ""}`} />
      ))}
    </span>
  );
}

export default async function CalendarPage() {
  const { session, company } = await requirePageSession();
  const slots = await getCalendarData(company.id);

  const byDate = slots.reduce<Record<string, typeof slots>>((acc, s) => {
    (acc[s.date] ??= []).push(s);
    return acc;
  }, {});

  return (
    <AppShell active="/calendar" companyName={company.name} userName={session.name}>
      <PageHeading
        eyebrow="Tela 3"
        title="Calendário"
        description="Horários que o agente de IA enxerga em tempo real ao oferecer opções no WhatsApp — os pontos marcam vagas ocupadas."
      />

      <div className="flex flex-col gap-6">
        {Object.entries(byDate).map(([date, daySlots]) => (
          <div key={date}>
            <p className="font-display text-lg mb-3" style={{ color: "var(--lagoon)" }}>
              {new Date(date + "T12:00:00").toLocaleDateString("pt-BR", {
                weekday: "long",
                day: "2-digit",
                month: "long",
              })}
            </p>
            <Card className="overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--line)" }}>
                    <th className="text-left px-4 py-2.5 text-xs uppercase tracking-widest font-normal" style={{ color: "var(--ink-soft)" }}>Horário</th>
                    <th className="text-left px-4 py-2.5 text-xs uppercase tracking-widest font-normal" style={{ color: "var(--ink-soft)" }}>Passeio</th>
                    <th className="text-left px-4 py-2.5 text-xs uppercase tracking-widest font-normal" style={{ color: "var(--ink-soft)" }}>Vagas</th>
                    <th className="text-left px-4 py-2.5 text-xs uppercase tracking-widest font-normal" style={{ color: "var(--ink-soft)" }}>Motorista / Guia</th>
                  </tr>
                </thead>
                <tbody>
                  {daySlots.map((s) => (
                    <tr key={s.id} style={{ borderBottom: "1px solid var(--line)" }}>
                      <td className="px-4 py-3 font-mono-tab">{s.time}</td>
                      <td className="px-4 py-3">{s.service}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <TideDots booked={s.booked} capacity={s.capacity} />
                          <span className="font-mono-tab text-xs" style={{ color: s.full ? "var(--coral)" : "var(--ink-soft)" }}>
                            {s.booked}/{s.capacity} {s.full ? "· lotado" : ""}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">{s.driver}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </div>
        ))}
        {slots.length === 0 && (
          <Card className="p-6">
            <p className="text-sm" style={{ color: "var(--ink-soft)" }}>
              Nenhum horário cadastrado ainda. Cadastre disponibilidade em Serviços.
            </p>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
