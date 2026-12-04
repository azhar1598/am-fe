import type { Metadata } from "next";

import { AdminScorecardsSection } from "@/components/podverdict/admin/AdminScorecardsSection";

export const metadata: Metadata = {
  title: "Admin · Scorecards",
  robots: { index: false, follow: false },
};

export default function AdminScorecardsPage() {
  return <AdminScorecardsSection />;
}