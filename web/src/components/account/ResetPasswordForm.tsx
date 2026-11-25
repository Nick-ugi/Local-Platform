"use client";

import { ApiError } from "@queenstown/shared";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";
import { confirmPasswordReset } from "@/lib/auth/account";

const inputClass = "h-11 rounded-lg border border-neutral-400 px-3 aria-[invalid=true]:border-red-700";

type State = "form" | "done" | "badLink";

/**
 * Sets a new password with the token from the email's link. Afterwards every device is logged out,
 * this browser included, so the visitor logs in again with the new password.
 */
export function ResetPasswordForm({ token }: { token: string | null }) {
  const t = useTranslations("Account");
  const [password, setPassword] = useState("");
  const [state, setState] = useState<State>(token ? "form" : "badLink");
  const [error, setError] = useState<{ invalid: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;
    setBusy(true);
    setError(null);
    try {
      await confirmPasswordReset(token, password);
      setState("done");
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === "INVALID_RESET_TOKEN") {
        setState("badLink");
      } else if (cause instanceof ApiError && cause.code === "VALIDATION_FAILED") {
        setError({ invalid: true, text: t("shortPassword") });
      } else {
        setError({ invalid: false, text: t("resetFailed") });
      }
    } finally {
      setBusy(false);
    }
  }

  if (state === "done") {
    return (
      <div role="status" className="flex flex-col items-start gap-4">
        <p>{t("passwordSet")}</p>
        <Link href="/login" className="rounded-lg bg-brand px-4 py-2 font-semibold text-white">
          {t("login")}
        </Link>
      </div>
    );
  }
  if (state === "badLink") {
    return (
      <div role="alert" className="flex flex-col items-start gap-4">
        <p>{token ? t("badLink") : t("noLink")}</p>
        <Link href="/forgot-password" className="rounded-lg border border-neutral-950 px-4 py-2 font-semibold">
          {t("askAgain")}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label htmlFor="new-password" className="font-semibold">
          {t("newPassword")}
        </label>
        <input
          id="new-password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-invalid={error?.invalid ? true : undefined}
          aria-describedby="new-password-hint"
          className={inputClass}
          required
        />
        <span id="new-password-hint" className="text-sm text-neutral-600">
          {t("passwordHint")}
        </span>
      </div>
      <p role="alert" className="text-sm text-red-700 empty:hidden">
        {error?.text}
      </p>
      <button type="submit" disabled={busy} className="h-12 rounded-lg bg-brand font-semibold text-white disabled:opacity-60">
        {t("setPassword")}
      </button>
    </form>
  );
}
