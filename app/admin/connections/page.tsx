import type { Metadata } from "next";

import { AdminConnectionsSection } from "@/components/podverdict/admin/AdminConnectionsSection";

export const metadata: Metadata = {
  title: "Admin · Connections",
  robots: { index: false, follow: false },
};

export default function AdminConnectionsPage() {
  return <AdminConnectionsSection />;
}