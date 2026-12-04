"use client";

import type { ReactNode } from "react";

import { AdminProvider } from "./AdminProvider";
import { AdminShell } from "./AdminShell";

export function AdminLayoutClient({ children }: { children: ReactNode }) {
  return (
    <AdminProvider>
      <AdminShell>{children}</AdminShell>
    </AdminProvider>
  );
}