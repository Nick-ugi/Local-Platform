import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { renderWithMessages } from "@/test/render";
import { ForgotPasswordForm } from "./ForgotPasswordForm";
import { ResetPasswordForm } from "./ResetPasswordForm";

type Call = { url: string; body: unknown };

function site(answer: (call: Call) => { status: number; body?: unknown }) {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const call = { url, body: typeof init.body === "string" ? JSON.parse(init.body) : undefined };
      calls.push(call);
      const { status, body } = answer(call);
      return new Response(body === undefined ? null : JSON.stringify(body), { status });
    }),
  );
  return calls;
}

afterEach(() => vi.unstubAllGlobals());

test("asking for a link says the same whatever the email, and names where it went", async () => {
  const calls = site(() => ({ status: 204 }));
  renderWithMessages(<ForgotPasswordForm />);

  await userEvent.type(screen.getByLabelText("Email"), " kiri@example.com ");
  await userEvent.click(screen.getByRole("button", { name: "Send link" }));

  expect(calls[0]).toEqual({ url: "/api/auth/password-reset", body: { email: "kiri@example.com" } });
  expect(await screen.findByRole("status")).toHaveTextContent(
    "If an account uses kiri@example.com, we've emailed it a link. It works once, for 30 minutes.",
  );
});

test("too many requests says to wait", async () => {
  site(() => ({ status: 429, body: { code: "TOO_MANY_REQUESTS", status: 429, detail: "x" } }));
  renderWithMessages(<ForgotPasswordForm />);

  await userEvent.type(screen.getByLabelText("Email"), "kiri@example.com");
  await userEvent.click(screen.getByRole("button", { name: "Send link" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Too many tries.");
});

test("a new password from the link is set, and leads to Log in", async () => {
  const calls = site(() => ({ status: 204 }));
  renderWithMessages(<ResetPasswordForm token="abc_123" />);

  await userEvent.type(screen.getByLabelText("New password"), "a brand new password");
  await userEvent.click(screen.getByRole("button", { name: "Set new password" }));

  expect(calls[0]).toEqual({
    url: "/api/auth/password-reset/confirm",
    body: { token: "abc_123", password: "a brand new password" },
  });
  expect(await screen.findByRole("status")).toHaveTextContent("logged out everywhere");
  expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
});

test("a used or expired link offers a new one", async () => {
  site(() => ({ status: 400, body: { code: "INVALID_RESET_TOKEN", status: 400, detail: "x" } }));
  renderWithMessages(<ResetPasswordForm token="old" />);

  await userEvent.type(screen.getByLabelText("New password"), "a brand new password");
  await userEvent.click(screen.getByRole("button", { name: "Set new password" }));

  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("expired or was already used"));
  expect(screen.getByRole("link", { name: "Ask for a new link" })).toHaveAttribute("href", "/forgot-password");
});

test("a short password says how long it has to be", async () => {
  site(() => ({ status: 400, body: { code: "VALIDATION_FAILED", status: 400, detail: "x", errors: [{ field: "password", message: "size" }] } }));
  renderWithMessages(<ResetPasswordForm token="abc" />);

  await userEvent.type(screen.getByLabelText("New password"), "short");
  await userEvent.click(screen.getByRole("button", { name: "Set new password" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Use at least 8 characters.");
  expect(screen.getByLabelText("New password")).toHaveAttribute("aria-invalid", "true");
});

test("without a token the page points to asking for a link", () => {
  renderWithMessages(<ResetPasswordForm token={null} />);

  expect(screen.getByRole("alert")).toHaveTextContent("needs the link from the email");
});
