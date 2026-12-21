"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Briefcase,
  Send,
  Settings,
  LogOut,
  Sparkles,
  Menu,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useProfile, api, clearProfileCache } from "@/lib/client";
import { Avatar, FullscreenLoader } from "./ui";
import { APP_NAME } from "@/lib/utils";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/jobs", label: "Find jobs", icon: Briefcase },
  { href: "/applications", label: "Applications", icon: Send },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/dashboard" className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gold-400 text-lg font-black text-brand-950 shadow-soft">
        A
      </span>
      <span className="leading-tight">
        <span className={cn("block text-[15px] font-bold tracking-tight", light ? "text-white" : "text-ink")}>
          {APP_NAME}
        </span>
        <span className={cn("block text-[11px]", light ? "text-brand-200/70" : "text-ink-soft")}>
          work, found
        </span>
      </span>
    </Link>
  );
}

export function AppShell({
  children,
  active,
  title,
  subtitle,
  actions,
}: {
  children: React.ReactNode;
  active: string;
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  const { profile, settings, loading, error } = useProfile();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  useEffect(() => {
    if (!loading && (error || !profile)) {
      router.replace("/login");
    }
  }, [loading, error, profile, router]);

  if (loading) return <FullscreenLoader label="Opening your workspace…" />;
  if (!profile) return <FullscreenLoader label="Redirecting to sign in…" />;

  const signOut = async () => {
    try {
      await api("/api/auth/signout", { method: "POST" });
    } catch {
      /* ignore */
    }
    clearProfileCache();
    router.replace("/login");
  };

  const needsSetup = !profile.cv_text && !profile.headline;

  const nav = (
    <nav className="flex flex-1 flex-col gap-1">
      {NAV.map((item) => {
        const activePath = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            className={cn("nav-link", activePath && "nav-link-active")}
          >
            <item.icon className="h-[18px] w-[18px]" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  const userCard = (
    <div className="mt-4 rounded-xl bg-white/5 p-3.5">
      <div className="flex items-center gap-3">
        <Avatar name={profile.full_name} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white">{profile.full_name || profile.email}</p>
          <p className="truncate text-xs text-brand-200/70">
            {profile.headline || profile.location || "Profile"}
          </p>
        </div>
      </div>
      <button
        onClick={signOut}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-brand-100/80 transition-colors hover:bg-white/5 hover:text-white cursor-pointer"
      >
        <LogOut className="h-3.5 w-3.5" /> Sign out
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-paper">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-brand-950 px-4 py-5 lg:flex">
        <div className="px-1.5">
          <Logo light />
        </div>
        {needsSetup && (
          <div className="mx-1.5 mt-4 rounded-xl border border-gold-400/30 bg-gold-400/10 p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-gold-300">
              <Sparkles className="h-3.5 w-3.5" /> Finish your setup
            </p>
            <p className="mt-1 text-[11px] leading-snug text-brand-100/70">
              Add your CV so Adwuma can match and write for you.
            </p>
            <Link
              href="/onboarding"
              className="mt-2 inline-block rounded-lg bg-gold-400 px-2.5 py-1.5 text-[11px] font-bold text-brand-950 hover:bg-gold-300"
            >
              Add CV
            </Link>
          </div>
        )}
        <div className="mt-6 flex flex-1 flex-col">{nav}</div>
        {userCard}
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-line bg-cream px-4 py-3 lg:hidden">
        <Logo />
        <button
          onClick={() => setMobileOpen((v) => !v)}
          className="rounded-lg border border-line p-2 text-ink cursor-pointer"
          aria-label="Menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-30 bg-brand-950/40 lg:hidden" onClick={() => setMobileOpen(false)}>
          <div
            className="absolute inset-y-0 left-0 flex w-72 flex-col bg-brand-950 px-4 py-5"
            onClick={(e) => e.stopPropagation()}
          >
            <Logo light />
            <div className="mt-6 flex flex-1 flex-col">{nav}</div>
            {userCard}
          </div>
        </div>
      )}

      <main className="px-4 pb-24 pt-6 sm:px-6 lg:pb-12 lg:pl-72 lg:pr-10 lg:pt-8">
        <div className="mx-auto max-w-6xl">
          {(title || subtitle || actions) && (
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                {title && <h1 className="text-2xl font-bold tracking-tight text-ink">{title}</h1>}
                {subtitle && <p className="mt-1 text-sm text-ink-soft">{subtitle}</p>}
              </div>
              {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
            </div>
          )}
          {children}
        </div>
      </main>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-line bg-cream px-2 py-2 lg:hidden">
        {NAV.map((item) => {
          const activePath = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-medium",
                activePath ? "text-brand-700" : "text-ink-soft"
              )}
            >
              <item.icon className="h-5 w-5" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
