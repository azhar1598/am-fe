import type { Metadata } from "next";

import { AdminDiscoverSection } from "@/components/podverdict/admin/AdminDiscoverSection";

export const metadata: Metadata = {
  title: "Admin · Discover",
  robots: { index: false, follow: false },
};

export default function AdminDiscoverPage() {
  return <AdminDiscoverSection />;
}