import type { Metadata } from "next";

import { AdminClipsSection } from "@/components/podverdict/admin/AdminClipsSection";

export const metadata: Metadata = {
  title: "Admin · Clips",
  robots: { index: false, follow: false },
};

export default function AdminClipsPage() {
  return <AdminClipsSection />;
}