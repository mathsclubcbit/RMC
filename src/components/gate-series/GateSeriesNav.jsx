"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Award, CalendarDays, Home, Swords, Trophy } from "lucide-react";

const NAV_ITEMS = [
  { href: "/gate-series", label: "Daily", icon: CalendarDays },
  { href: "/gate-series/mocks", label: "Mocks", icon: Swords },
  { href: "/gate-series/scorecard", label: "Scorecard", icon: Award },
  { href: "/gate-series/leaderboard", label: "Ranks", icon: Trophy },
];

export default function GateSeriesNav() {
  const pathname = usePathname();

  return (
    <>
      {/* Desktop Nav */}
      <nav className="hidden md:flex fixed top-0 left-0 right-0 z-50 bg-[#090d16]/90 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-6xl mx-auto w-full px-6 py-3 flex items-center justify-between">
          <Link href="/gate-series" className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-teal-400" />
            <span className="text-sm font-bold text-white tracking-wider uppercase">
              GATE Series
            </span>
          </Link>

          <div className="flex items-center gap-1.5">
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === "/gate-series"
                  ? pathname === "/gate-series"
                  : pathname?.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                    isActive
                      ? "bg-teal-500/20 text-teal-300 border border-teal-500/40"
                      : "text-white/60 hover:text-white hover:bg-white/10 border border-transparent"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </Link>
              );
            })}

            <div className="w-px h-5 bg-white/10 mx-2" />

            <Link
              href="/"
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-white/60 hover:text-white hover:bg-white/10 transition"
            >
              <Home className="w-4 h-4" />
              Site
            </Link>
          </div>
        </div>
      </nav>

      {/* Mobile Nav */}
      <nav className="md:hidden fixed top-0 left-0 right-0 z-50 bg-[#090d16]/95 backdrop-blur-xl border-b border-white/10">
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/5">
          <Link href="/gate-series" className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-teal-400" />
            <span className="text-xs font-bold text-white tracking-wider uppercase">
              GATE Series
            </span>
          </Link>
          <Link
            href="/"
            className="text-[11px] font-mono text-white/60 hover:text-white flex items-center gap-1"
          >
            <Home className="w-3.5 h-3.5" />
            Site
          </Link>
        </div>

        <div className="flex items-center gap-1.5 px-3 py-2 overflow-x-auto [&::-webkit-scrollbar]:hidden">
          {NAV_ITEMS.map((item) => {
            const isActive =
              item.href === "/gate-series"
                ? pathname === "/gate-series"
                : pathname?.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  isActive
                    ? "bg-teal-500/20 text-teal-300 border border-teal-500/40"
                    : "text-white/60 bg-white/[0.03] border border-white/5"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
