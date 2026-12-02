import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";

export const metadata: Metadata = {
  title: "Log in | DocIntelAI",
};

export default function LoginPage() {
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold text-slate-900">Welcome back</h1>
      <AuthForm mode="login" />
    </>
  );
}