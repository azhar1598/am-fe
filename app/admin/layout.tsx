import { Suspense, type ReactNode } from "react";

import { AdminLayoutClient } from "@/components/podverdict/admin/AdminLayoutClient";

export default function AdminLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <Suspense fallback={null}>
      <AdminLayoutClient>{children}</AdminLayoutClient>
    </Suspense>
  );
}