"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { StatusBanner } from "@/components/ui/feedback-states";
import { FormField } from "@/components/ui/form-field";
import { UI_STRINGS } from "@/lib/strings";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [errorTone, setErrorTone] = useState<"validation-error" | "network-error">(
    "validation-error",
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        redirectTo?: string;
      } | null;

      if (!response.ok) {
        setErrorTone("validation-error");
        setError(payload?.error ?? UI_STRINGS.auth.invalidCredentialsFallback);
        return;
      }

      router.push(payload?.redirectTo ?? "/meal-check");
      router.refresh();
    } catch {
      setErrorTone("network-error");
      setError(UI_STRINGS.auth.networkError);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      data-hydrated={hydrated ? "true" : "false"}
      className="mt-6 space-y-5"
      noValidate
    >
      {error ? <StatusBanner tone={errorTone} message={error} /> : null}

      <FormField
        id="email"
        name="email"
        type="email"
        label={UI_STRINGS.auth.emailLabel}
        autoComplete="email"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        disabled={isSubmitting}
        placeholder={UI_STRINGS.auth.emailPlaceholder}
      />

      <FormField
        id="password"
        name="password"
        type="password"
        label={UI_STRINGS.auth.passwordLabel}
        autoComplete="current-password"
        required
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        disabled={isSubmitting}
      />

      <Button type="submit" disabled={isSubmitting} fullWidth>
        {isSubmitting ? UI_STRINGS.auth.signingInButton : UI_STRINGS.auth.signInButton}
      </Button>
    </form>
  );
}
