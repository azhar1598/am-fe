export const ADMIN_ROUTES = {
  scorecards: "/admin/scorecards",
  discover: "/admin/discover",
  clips: "/admin/clips",
  social: "/admin/social",
  scheduled: "/admin/scheduled",
  connections: "/admin/connections",
} as const;

export type AdminSection = keyof typeof ADMIN_ROUTES;