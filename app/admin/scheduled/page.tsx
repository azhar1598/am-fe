import type { Metadata } from "next";

import { AdminScheduledSection } from "@/components/podverdict/admin/AdminScheduledSection";

export const metadata: Metadata = {
  title: "Admin · Scheduled",
  robots: { index: false, follow: false },
};

export default function AdminScheduledPage() {
  return <AdminScheduledSection />;
}