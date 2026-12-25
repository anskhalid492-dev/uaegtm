// The Settings menu in one place: the side menu and each page header read it, so the icon beside a
// page title always matches its menu entry. Which links show is decided on the server (role checks
// in the layout); every page and action checks access again.
import { Activity, BookOpen, ChartColumn, Gauge, Building2, Coins, CreditCard, Database, Headset, KeyRound, Plug, ShieldCheck, SlidersHorizontal, UserRound, UsersRound, Bell, type LucideIcon } from "lucide-react";

export type SettingsKey =
  | "profile"
  | "security"
  | "preferences"
  | "notifications"
  | "general"
  | "team"
  | "credits"
  | "spending"
  | "usage"
  | "resources"
  | "integrations"
  | "policies"
  | "billing"
  | "activity"
  | "help"
  | "support";

export const SETTINGS_LINKS: Record<SettingsKey, { href: string; label: string; icon: LucideIcon }> = {
  profile: { href: "/app/settings/profile", label: "Profile", icon: UserRound },
  security: { href: "/app/settings/security", label: "Login & security", icon: KeyRound },
  preferences: { href: "/app/settings/preferences", label: "Preferences", icon: SlidersHorizontal },
  notifications: { href: "/app/settings/notifications", label: "Notifications", icon: Bell },
  general: { href: "/app/settings", label: "General", icon: Building2 },
  team: { href: "/app/settings/team", label: "Team & permissions", icon: UsersRound },
  credits: { href: "/app/settings/credits", label: "Credits", icon: Coins },
  spending: { href: "/app/settings/spending", label: "Spending limits", icon: Gauge },
  usage: { href: "/app/settings/usage", label: "Team usage", icon: ChartColumn },
  resources: { href: "/app/settings/resources", label: "Data & resources", icon: Database },
  integrations: { href: "/app/settings/integrations", label: "Integrations", icon: Plug },
  policies: { href: "/app/settings/policies", label: "Security policies", icon: ShieldCheck },
  billing: { href: "/app/settings/billing", label: "Billing", icon: CreditCard },
  activity: { href: "/app/settings/activity", label: "Activity log", icon: Activity },
  help: { href: "/app/help", label: "Documentation", icon: BookOpen },
  support: { href: "", label: "Support", icon: Headset },
};

export const iconForPath = (path: string): LucideIcon | null =>
  Object.values(SETTINGS_LINKS).find((l) => l.href && l.href === path)?.icon ?? null;
