import { BriefcaseBusiness, Building2 } from "lucide-react";

export const roles = {
  "job-seeker": { label: "Job Seeker", icon: BriefcaseBusiness, gmail: true },
  "hiring-manager": { label: "Hiring Manager", icon: Building2, gmail: false },
};

export type Role = keyof typeof roles;
export type AuthMode = "login" | "register";

export function authPath(mode: AuthMode, role: Role) {
  return `/${mode}?role=${role}`;
}

export type AuthPageProps = {
  searchParams: Promise<{ role?: string | string[] }>;
};

export function resolveRole(value: string | string[] | undefined): Role {
  return value === "hiring-manager" ? value : "job-seeker";
}
