"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import {
  PanelLeftClose,
  PanelLeft,
  LayoutDashboard,
  Bot,
  Boxes,
  Workflow as WorkflowIcon,
  Zap,
  PlayCircle,
  Wrench,
  BarChart3,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useUIStore } from "@/lib/store";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const NAV: readonly NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/agents", label: "Agents", icon: Bot },
  { href: "/my-agents", label: "My agents", icon: Boxes },
  { href: "/workflows", label: "Workflows", icon: WorkflowIcon },
  { href: "/triggers", label: "Triggers", icon: Zap },
  { href: "/runs", label: "Runs", icon: PlayCircle },
  { href: "/monitoring", label: "Monitoring", icon: BarChart3 },
  { href: "/tools", label: "Tools", icon: Wrench },
];

export function Sidebar(): React.ReactElement {
  const pathname = usePathname();
  const collapsed = useUIStore((s) => s.sidebarCollapsed);
  const toggle = useUIStore((s) => s.toggleSidebar);
  const reduce = useReducedMotion();

  return (
    <aside
      aria-label="Primary navigation"
      className={cn(
        "sticky top-0 z-20 flex h-[100dvh] shrink-0 flex-col border-r border-faint bg-panel/80 backdrop-blur-xl transition-[width] duration-300 ease-out",
        collapsed ? "w-[3.75rem]" : "w-60",
      )}
    >
      <div className="flex h-14 items-center justify-between gap-2 border-b border-faint px-3">
        <Link
          href="/"
          aria-label="Agent Platform home"
          tabIndex={collapsed ? -1 : undefined}
          className={cn(
            "flex min-w-0 items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-panel",
            collapsed && "pointer-events-none",
          )}
        >
          <span className="grid size-7 shrink-0 place-items-center rounded-md bg-accent text-accent-foreground shadow-glow">
            <span className="size-2.5 rotate-45 rounded-[2px] bg-accent-foreground" />
          </span>
          {!collapsed ? (
            <span className="flex min-w-0 flex-col leading-none">
              <span className="truncate text-[13px] font-semibold tracking-tight">
                Agent Platform
              </span>
              <span className="mt-0.5 truncate font-mono text-[10px] text-muted">
                control surface
              </span>
            </span>
          ) : null}
        </Link>
        <Button
          variant="ghost"
          size="icon"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={toggle}
          className={cn("size-8 shrink-0", collapsed && "mx-auto")}
        >
          {collapsed ? (
            <PanelLeft className="size-4" />
          ) : (
            <PanelLeftClose className="size-4" />
          )}
        </Button>
      </div>

      <nav aria-label="Main" className="flex-1 overflow-y-auto py-3">
        <ul className="flex flex-col gap-0.5 px-2">
          {NAV.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <li key={item.href} className="relative">
                {active ? (
                  <motion.span
                    layoutId={reduce ? undefined : "nav-active"}
                    transition={{
                      type: "spring",
                      stiffness: 380,
                      damping: 32,
                    }}
                    className="absolute inset-0 rounded-md border border-faint bg-elevated edge-highlight"
                  />
                ) : null}
                <Link
                  href={item.href}
                  title={collapsed ? item.label : undefined}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-md px-2.5 py-2 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-panel",
                    active
                      ? "text-foreground"
                      : "text-muted hover:text-foreground",
                    collapsed && "justify-center",
                  )}
                >
                  <span
                    className={cn(
                      "absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-accent transition-opacity",
                      active ? "opacity-100" : "opacity-0",
                    )}
                  />
                  <Icon
                    className={cn(
                      "size-[18px] shrink-0 transition-all duration-200 ease-out group-hover:scale-110 group-active:scale-90",
                      active
                        ? "text-accent"
                        : "text-muted group-hover:text-foreground",
                    )}
                    strokeWidth={1.75}
                  />
                  {!collapsed ? (
                    <span className="flex-1 truncate">{item.label}</span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div
        className={cn(
          "border-t border-faint px-3 py-3 font-mono text-[10px] text-muted",
          collapsed && "text-center",
        )}
      >
        {collapsed ? "v0.9" : "v0.9 · self-hosted"}
      </div>
    </aside>
  );
}
