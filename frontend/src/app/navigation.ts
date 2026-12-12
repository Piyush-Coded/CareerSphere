import { LayoutDashboard } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { UserRole } from "@/lib/api/types";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const common: NavItem[] = [];

export const navByRole: Record<UserRole, NavItem[]> = {
  student: [
    { to: "/student", label: "Dashboard", icon: LayoutDashboard, end: true },
    ...common,
  ],
  recruiter: [
    { to: "/recruiter", label: "Dashboard", icon: LayoutDashboard, end: true },
    ...common,
  ],
  admin: [
    { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
    ...common,
  ],
};

export function navForRole(role: UserRole): NavItem[] {
  return navByRole[role] ?? [];
}
