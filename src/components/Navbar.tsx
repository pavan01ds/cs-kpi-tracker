"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  GraduationCap,
  ShieldCheck,
  Upload,
} from "lucide-react";

const navLinks = [
  {
    href: "/",
    label: "Repository",
    icon: BookOpen,
  },
  {
    href: "/submit",
    label: "Submit Evidence",
    icon: Upload,
  },
  {
    href: "/admin",
    label: "Faculty Admin",
    icon: ShieldCheck,
  },
];

function NavLinksList({ pathname }: { pathname: string | null }) {
  return (
    <nav
      aria-label="Main navigation"
      className="flex items-center gap-1 sm:gap-2"
    >
      {navLinks.map(({ href, label, icon: Icon }) => {
        const isActive =
          pathname !== null &&
          (href === "/"
            ? pathname === "/"
            : pathname === href || pathname.startsWith(`${href}/`));

        return (
          <Link
            key={href}
            href={href}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              isActive
                ? "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function ActiveNavLinks() {
  const pathname = usePathname();
  return <NavLinksList pathname={pathname} />;
}

export default function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-slate-900 transition-opacity hover:opacity-90"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
            <GraduationCap className="h-5 w-5" />
          </span>
          <div className="flex flex-col">
            <span className="text-sm font-bold leading-tight tracking-tight sm:text-base">
              CS Dept KPI Tracker
            </span>
            <span className="text-xs text-slate-500">
              Best Practices Repository
            </span>
          </div>
        </Link>

        <Suspense fallback={<NavLinksList pathname={null} />}>
          <ActiveNavLinks />
        </Suspense>
      </div>
    </header>
  );
}
