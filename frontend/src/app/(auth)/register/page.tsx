import AuthForm from "@/components/auth-form";
import { resolveRole, type AuthPageProps } from "@/components/auth-roles";

export default async function Page({ searchParams }: AuthPageProps) {
  const role = resolveRole((await searchParams).role);
  return <AuthForm key={role} mode="register" role={role} />;
}
