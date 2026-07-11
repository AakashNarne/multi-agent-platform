"use client";

import { create } from "zustand";

/**
 * Tiny global UI state. Anything server-cached lives in TanStack Query —
 * this is purely "the sidebar is collapsed", "the last run the user looked
 * at", etc.
 */
interface UIState {
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  setSidebarCollapsed: (v: boolean) => void;
}

export const useUIStore = create<UIState>((set) => ({
  sidebarCollapsed: false,
  toggleSidebar: () =>
    set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setSidebarCollapsed: (v) => set({ sidebarCollapsed: v }),
}));
