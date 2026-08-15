import Link from "next/link";
import { LogoutButton } from "./LogoutButton";

const NAV = [
  { href: "/dashboard", label: "Painel", eyebrow: "01" },
  { href: "/conversations", label: "Conversas", eyebrow: "02" },
  { href: "/calendar", label: "Calendário", eyebrow: "03" },
  { href: "/services", label: "Serviços", eyebrow: "04" },
];

export function AppShell({
  active,
  companyName,
  userName,
  children,
}: {
  active: string;
  companyName: string;
  userName: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex" style={{ background: "var(--paper)" }}>
      <aside
        className="w-64 shrink-0 flex flex-col justify-between px-6 py-8"
        style={{ background: "var(--lagoon)", color: "var(--paper)" }}
      >
        <div>
          <div className="mb-10">
            <p className="font-display text-2xl leading-tight" style={{ color: "var(--paper)" }}>
              {companyName}
            </p>
            <p className="text-xs uppercase tracking-widest mt-1" style={{ color: "var(--lagoon-bright)" }}>
              Painel operacional
            </p>
          </div>
          <nav className="flex flex-col gap-1">
            {NAV.map((item) => {
              const isActive = active === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group flex items-center gap-3 rounded-md px-3 py-2.5 transition-colors"
                  style={{
                    background: isActive ? "rgba(250,247,241,0.1)" : "transparent",
                  }}
                >
                  <span
                    className="font-mono-tab text-xs"
                    style={{ color: isActive ? "var(--dune)" : "rgba(250,247,241,0.45)" }}
                  >
                    {item.eyebrow}
                  </span>
                  <span
                    className="text-sm"
                    style={{ color: isActive ? "var(--paper)" : "rgba(250,247,241,0.75)" }}
                  >
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="border-t pt-4" style={{ borderColor: "rgba(250,247,241,0.15)" }}>
          <p className="text-sm" style={{ color: "var(--paper)" }}>
            {userName}
          </p>
          <LogoutButton />
        </div>
      </aside>
      <main className="flex-1 px-10 py-8 overflow-y-auto">{children}</main>
    </div>
  );
}
