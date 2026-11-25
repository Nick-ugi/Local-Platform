import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ResetPasswordForm } from "@/components/account/ResetPasswordForm";

type Props = { searchParams: Promise<{ token?: string | string[] }> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Pages");
  // The address holds the token: no search engine, and no Referer to the sites linked from here.
  return { title: t("resetPassword"), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

/** Set a new password, from the link in the email. */
export default async function ResetPasswordPage({ searchParams }: Props) {
  const t = await getTranslations("Pages");
  const { token } = await searchParams;

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-4 md:py-10">
      <h1 className="text-2xl font-bold">{t("resetPassword")}</h1>
      <ResetPasswordForm token={typeof token === "string" && token !== "" ? token : null} />
    </div>
  );
}
