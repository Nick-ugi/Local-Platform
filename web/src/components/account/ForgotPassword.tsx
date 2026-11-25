import Link from "next/link";
import { useTranslations } from "next-intl";

/** Under Log in: the way to set a new password by email (/forgot-password). */
export function ForgotPassword() {
  const t = useTranslations("Account");

  return (
    <p className="text-center">
      <Link href="/forgot-password" className="font-semibold text-brand">
        {t("forgotPassword")}
      </Link>
    </p>
  );
}
