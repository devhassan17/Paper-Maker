"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FileCheck2,
  GraduationCap,
  LayoutDashboard,
  Shield,
  Sparkles,
} from "lucide-react";

interface MobileBottomNavProps {
  isAdmin?: boolean;
  showAiServices?: boolean;
}

export default function MobileBottomNav({
  isAdmin = false,
  showAiServices = false,
}: MobileBottomNavProps) {
  const pathname = usePathname();

  const items = [
    {
      href: "/studio",
      label: "Studio",
      icon: GraduationCap,
      active: pathname.startsWith("/studio"),
    },
    {
      href: "/papers",
      label: "Papers",
      icon: FileCheck2,
      active: pathname.startsWith("/papers"),
    },
    ...(showAiServices || isAdmin
      ? [
          {
            href: "/services",
            label: "AI Hub",
            icon: Sparkles,
            active: pathname.startsWith("/services"),
          },
        ]
      : []),
    {
      href: "/dashboard",
      label: "Portal",
      icon: LayoutDashboard,
      active: pathname.startsWith("/dashboard"),
    },
    ...(isAdmin
      ? [
          {
            href: "/admin",
            label: "Admin",
            icon: Shield,
            active: pathname.startsWith("/admin"),
          },
        ]
      : []),
  ];

  return (
    <nav
      aria-label="Mobile Navigation"
      className="no-print lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md shadow-[0_-4px_20px_rgba(15,23,42,0.06)] pb-safe"
    >
      <div className="mx-auto flex items-center justify-around px-1 pt-1.5">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={
                item.active
                  ? "flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-extrabold text-emerald-700"
                  : "flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-semibold text-slate-500 hover:text-slate-800"
              }
            >
              <span
                className={
                  item.active
                    ? "flex h-7 w-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"
                    : "flex h-7 w-11 items-center justify-center rounded-full"
                }
              >
                <Icon className="h-4 w-4" />
              </span>
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

