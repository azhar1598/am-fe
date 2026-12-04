import type { Metadata } from "next";

import { AdminSocialSection } from "@/components/podverdict/admin/AdminSocialSection";

export const metadata: Metadata = {
  title: "Admin · Social log",
  robots: { index: false, follow: false },
};

export default function AdminSocialPage() {
  return <AdminSocialSection />;
}