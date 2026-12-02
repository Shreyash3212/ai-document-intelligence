import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";

export const metadata: Metadata = {
  title: "Create account | DocIntelAI",
};

export default function RegisterPage() {
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold text-slate-900">
        Create your account
      </h1>
      <AuthForm mode="register" />
    </>
  );
}