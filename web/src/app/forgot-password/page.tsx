import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { ForgotPasswordForm } from "@/components/account/ForgotPasswordForm";
import { BackLink } from "@/components/nav/BackLink";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Pages");
  return { title: t("forgotPassword"), robots: { index: false, follow: false } };
}

/** Forgot your password? Asks for a link by email (docs/plans/2026-11-25-week20-password-reset.md). */
export default function ForgotPasswordPage() {
  const t = useTranslations("Pages");

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-4 md:py-10">
      <div className="flex items-center gap-2">
        <BackLink fallbackHref="/login" />
      </div>
      <h1 className="text-2xl font-bold">{t("forgotPassword")}</h1>
      <ForgotPasswordForm />
    </div>
  );
}
