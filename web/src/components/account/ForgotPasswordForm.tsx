"use client";

import { ApiError } from "@queenstown/shared";
import { useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";
import { requestPasswordReset } from "@/lib/auth/account";

const inputClass = "h-11 rounded-lg border border-neutral-400 px-3 aria-[invalid=true]:border-red-700";

/**
 * Asks for a link to set a new password. The answer reads the same whether or not the email has an
 * account, as the API's does, so the page does not tell who is signed up.
 */
export function ForgotPasswordForm() {
  const t = useTranslations("Account");
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<{ invalid: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const address = email.trim();
    setBusy(true);
    setError(null);
    try {
      await requestPasswordReset(address);
      setSentTo(address);
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === "VALIDATION_FAILED") {
        setError({ invalid: true, text: t("invalidEmail") });
      } else if (cause instanceof ApiError && cause.code === "TOO_MANY_REQUESTS") {
        setError({ invalid: false, text: t("tooMany") });
      } else {
        setError({ invalid: false, text: t("sendFailed") });
      }
    } finally {
      setBusy(false);
    }
  }

  if (sentTo !== null) {
    return (
      <p role="status" className="rounded-lg bg-neutral-100 p-4">
        {t("linkSent", { email: sentTo })}
      </p>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <p className="text-neutral-600">{t("forgotIntro")}</p>
      <label className="flex flex-col gap-1 font-semibold">
        {t("email")}
        <input
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={error?.invalid ? true : undefined}
          className={`${inputClass} font-normal`}
          required
        />
      </label>
      <p role="alert" className="text-sm text-red-700 empty:hidden">
        {error?.text}
      </p>
      <button type="submit" disabled={busy} className="h-12 rounded-lg bg-brand font-semibold text-white disabled:opacity-60">
        {t("sendLink")}
      </button>
    </form>
  );
}
