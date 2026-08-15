import { requirePageSession } from "@/lib/guard";
import { getDashboardStats } from "@/lib/queries";
import { AppShell } from "@/components/AppShell";
import { PageHeading, StatCard } from "@/components/ui";

function centsToBRL(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default async function DashboardPage() {
  const { session, company } = await requirePageSession();
  const stats = await getDashboardStats(company.id);

  return (
    <AppShell active="/dashboard" companyName={company.name} userName={session.name}>
      <PageHeading
        eyebrow="Tela 1"
        title="Painel"
        description="Visão geral do dia: quem chegou, quem confirmou, quem ainda precisa pagar o sinal."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard eyebrow="Leads hoje" value={String(stats.leadsToday)} detail="Novas conversas iniciadas hoje" />
        <StatCard
          eyebrow="Reservas confirmadas"
          value={String(stats.confirmedBookings)}
          detail={`${stats.conversionRate}% dos leads convertidos`}
        />
        <StatCard
          eyebrow="Sinal pendente"
          value={String(stats.depositPending)}
          detail="Aguardando pagamento via Pix"
          accent={stats.depositPending > 0}
        />
        <StatCard
          eyebrow="Receita do dia"
          value={centsToBRL(stats.dailyRevenueCents)}
          detail={`${centsToBRL(stats.totalRevenueCents)} confirmados no total`}
        />
      </div>

      <p className="text-xs mt-8" style={{ color: "var(--ink-soft)" }}>
        Multi-empresa por padrão — estes números pertencem apenas a {company.name}. Nenhuma consulta neste
        sistema lê dados fora de <code className="font-mono-tab">company_id = {company.id.slice(0, 8)}…</code>
      </p>
    </AppShell>
  );
}
