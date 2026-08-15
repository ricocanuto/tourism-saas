"use client";

import { useRouter } from "next/navigation";

export function LogoutButton() {
  const router = useRouter();
  return (
    <button
      onClick={async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        router.push("/login");
        router.refresh();
      }}
      className="text-xs mt-1 underline underline-offset-2"
      style={{ color: "rgba(250,247,241,0.6)" }}
    >
      Sair
    </button>
  );
}
