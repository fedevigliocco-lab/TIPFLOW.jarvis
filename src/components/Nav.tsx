"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/jarvis", label: "Oggi" },
  { href: "/clienti", label: "Clienti" },
  { href: "/test", label: "Test mercato" },
  { href: "/magazzino", label: "Magazzino" },
  { href: "/impostazioni", label: "Impostazioni" },
];

export function Nav({ pending }: { pending: number }) {
  const path = usePathname();
  return (
    <nav className="nav">
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} className={path === l.href ? "on" : undefined}>
          {l.label}
          {l.href === "/jarvis" && pending > 0 && <span className="badge">{pending}</span>}
        </Link>
      ))}
    </nav>
  );
}
