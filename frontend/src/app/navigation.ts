import {
  Bell,
  BriefcaseBusiness,
  CalendarClock,
  ClipboardList,
  FileText,
  LayoutDashboard,
  MessageSquareText,
  UserRound,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { UserRole } from "@/lib/api/types";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

export const navByRole: Record<UserRole, NavItem[]> = {
  student: [
    { to: "/student", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/student/jobs", label: "Find jobs", icon: BriefcaseBusiness },
    { to: "/student/applications", label: "Applications", icon: ClipboardList },
    { to: "/student/interviews", label: "Interview practice", icon: MessageSquareText },
    { to: "/student/resumes", label: "Resumes", icon: FileText },
    { to: "/student/profile", label: "Profile", icon: UserRound },
    { to: "/student/notifications", label: "Notifications", icon: Bell },
  ],
  recruiter: [
    { to: "/recruiter", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/recruiter/jobs", label: "Jobs", icon: BriefcaseBusiness },
    { to: "/recruiter/applicants", label: "Applicants", icon: Users },
    { to: "/recruiter/interviews", label: "Interviews", icon: CalendarClock },
    { to: "/recruiter/notifications", label: "Notifications", icon: Bell },
    { to: "/recruiter/profile", label: "Profile", icon: UserRound },
  ],
  admin: [{ to: "/admin", label: "Overview", icon: LayoutDashboard, end: true }],
};

export function navForRole(role: UserRole): NavItem[] {
  return navByRole[role] ?? [];
}
