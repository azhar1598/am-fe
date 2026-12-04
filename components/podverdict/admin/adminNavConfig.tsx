import {
  CalendarClock,
  Clapperboard,
  LayoutList,
  Plug,
  Radar,
  ScrollText,
  type LucideIcon,
} from "lucide-react";

import { ADMIN_ROUTES } from "@/lib/adminRoutes";

import type { useAdmin } from "./AdminProvider";

export type AdminNavItem = {
  href: string;
  label: string;
  short: string;
  icon: LucideIcon;
  badge?: (ctx: ReturnType<typeof useAdmin>) => string | number | null;
};

export const ADMIN_NAV: AdminNavItem[] = [
  {
    href: ADMIN_ROUTES.scorecards,
    label: "Scorecards",
    short: "Cards",
    icon: LayoutList,
    badge: (c) => {
      const n = c.episodes.filter((ep) => !ep.archivedAt).length;
      return n > 0 ? n : null;
    },
  },
  {
    href: ADMIN_ROUTES.discover,
    label: "Discover",
    short: "Find",
    icon: Radar,
  },
  {
    href: ADMIN_ROUTES.clips,
    label: "Clip studio",
    short: "Clips",
    icon: Clapperboard,
  },
  {
    href: ADMIN_ROUTES.social,
    label: "Social log",
    short: "Log",
    icon: ScrollText,
    badge: (c) => (c.posts.length > 0 ? c.posts.length : null),
  },
  {
    href: ADMIN_ROUTES.scheduled,
    label: "Scheduled queue",
    short: "Queue",
    icon: CalendarClock,
    badge: (c) => (c.scheduled.length > 0 ? c.scheduled.length : null),
  },
  {
    href: ADMIN_ROUTES.connections,
    label: "Connections",
    short: "Connect",
    icon: Plug,
  },
];

export const ADMIN_PAGE_META: Record<
  string,
  { title: string; description: string }
> = {
  [ADMIN_ROUTES.scorecards]: {
    title: "Scorecards",
    description: "Browse, archive, publish, and clip your analyzed episodes.",
  },
  [ADMIN_ROUTES.discover]: {
    title: "Discover",
    description: "Search popular podcasters and analyze new YouTube episodes.",
  },
  [ADMIN_ROUTES.clips]: {
    title: "Clip studio",
    description: "Filmora-style templates, live preview, and MP4 export.",
  },
  [ADMIN_ROUTES.social]: {
    title: "Social log",
    description: "History of automated and manual social publishes.",
  },
  [ADMIN_ROUTES.scheduled]: {
    title: "Scheduled queue",
    description: "Upcoming posts and pending queue items.",
  },
  [ADMIN_ROUTES.connections]: {
    title: "Connections",
    description: "OAuth for Meta, LinkedIn, and platform notes.",
  },
};