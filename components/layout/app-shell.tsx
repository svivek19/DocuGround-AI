"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton, useUser } from "@clerk/nextjs";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { WorkspaceSwitcher } from "@/components/workspace/workspace-switcher";
import {
  LayoutDashboard,
  Files,
  MessageSquare,
  Users,
  Settings,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navigationItems = [
  { name: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { name: "Document Library", href: "/documents", icon: Files },
  { name: "AI Assistant", href: "/chat", icon: MessageSquare },
  { name: "Team & Roles", href: "/settings/members", icon: Users },
  { name: "Audit Trail", href: "/settings/audit", icon: ShieldCheck },
  { name: "Workspace Settings", href: "/settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, isLoaded } = useUser();

  return (
    <div className="flex h-screen w-full bg-background antialiased text-foreground overflow-hidden">
      {/* Sidebar - Fixed Height and Pinned */}
      <aside className="w-64 border-r border-border bg-card flex flex-col shrink-0 h-full overflow-hidden select-none">
        {/* Brand Header */}
        <div className="h-14 border-b border-border flex items-center px-4 gap-2.5 shrink-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-sm shadow-sm">
            <Terminal className="h-4 w-4" />
          </div>
          <div>
            <span className="font-bold tracking-tight text-sm text-foreground">
              DocuGround <span className="text-primary font-mono text-xs">AI</span>
            </span>
            <div className="text-[10px] text-muted-foreground uppercase tracking-widest font-semibold">
              Engineering Knowledge
            </div>
          </div>
        </div>

        {/* Workspace Switcher */}
        <div className="p-3 border-b border-border bg-accent/30 shrink-0">
          <WorkspaceSwitcher />
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <div className="px-2 pb-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Workspace Navigation
          </div>
          {navigationItems.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-xs font-medium transition-colors",
                  isActive
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>

        {/* Security & Isolation Status Indicator */}
        <div className="px-4 py-3 border-t border-border bg-secondary/30 shrink-0">
          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
            <span className="font-medium">Tenant Isolated (RLS Active)</span>
          </div>
        </div>

        {/* User Profile */}
        <div className="h-16 border-t border-border px-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 truncate">
            <UserButton />
            {isLoaded && user && (
              <div className="truncate text-left">
                <div className="text-xs font-semibold truncate text-foreground">
                  {user.fullName || user.username || "Developer"}
                </div>
                <div className="text-[10px] text-muted-foreground truncate font-mono">
                  {user.primaryEmailAddress?.emailAddress}
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Main View Area: Fixed Navbar at Top, Only Center Content Scrolls */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Sticky Fixed Top Navbar */}
        <header className="h-14 border-b border-border bg-card/80 backdrop-blur-md px-6 flex items-center justify-between shrink-0 z-20">
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Environment
            </span>
            <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              Verified Tenancy
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Workspace Security Active</span>
            </div>
            <div className="h-4 w-px bg-border hidden sm:block" />
            <div className="flex items-center gap-2.5">
              <ThemeToggle />
              <div className="h-4 w-px bg-border hidden sm:block" />
              {isLoaded && user && (
                <div className="hidden md:flex flex-col text-right">
                  <span className="text-xs font-medium text-foreground leading-none">
                    {user.fullName || user.username || "Developer"}
                  </span>
                  <span className="text-[10px] text-muted-foreground font-mono mt-0.5">
                    {user.primaryEmailAddress?.emailAddress}
                  </span>
                </div>
              )}
              <UserButton />
            </div>
          </div>
        </header>

        {/* Center Content: ONLY THIS SCROLLS */}
        <main className="flex-1 overflow-y-auto bg-background min-w-0">
          <div className="p-8 max-w-6xl w-full mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
}

