"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";

import { ADMIN_ROUTES } from "@/lib/adminRoutes";

export default function AdminIndexPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const q = searchParams.toString();
    router.replace(
      `${ADMIN_ROUTES.scorecards}${q ? `?${q}` : ""}`,
    );
  }, [router, searchParams]);

  return null;
}