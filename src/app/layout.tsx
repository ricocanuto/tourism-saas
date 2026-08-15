import type { Metadata } from "next";
import "./globals.css";

// NOTE: this sandbox has no network access to Google Fonts, so the type
// system is wired via plain CSS variables with system fallbacks. In a real
// deployment, swap these for `next/font/google` (Fraunces, Public Sans,
// IBM Plex Mono) or self-hosted font files — the --font-display /
// --font-body / --font-mono variable names are already threaded through
// globals.css and every component, so it's a one-line change per font.
export const metadata: Metadata = {
  title: "Duna Tour — Painel Operacional",
  description: "SaaS de atendimento e reservas para operadores de turismo",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <head>
        <style>{`:root{
          --font-fraunces: Fraunces, Georgia, 'Times New Roman', serif;
          --font-public-sans: 'Public Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;
          --font-plex-mono: 'IBM Plex Mono', 'SFMono-Regular', Menlo, monospace;
        }`}</style>
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
