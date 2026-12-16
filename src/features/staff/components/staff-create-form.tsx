"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { createStaffAction } from "@/features/staff/actions";

/** Owner-only form to create a new STAFF account in the current cafeteria. */
export function StaffCreateForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    startTransition(async () => {
      const result = await createStaffAction({
        fullName,
        email,
        password,
      });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      const createdName = fullName.trim();
      setFullName("");
      setEmail("");
      setPassword("");
      setNotice(`Staff account created for ${createdName}.`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
        >
          {error}
        </div>
      ) : null}

      {notice ? (
        <div
          role="status"
          className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-950"
        >
          {notice}
        </div>
      ) : null}

      <FormField
        id="staff-full-name"
        label="Full name"
        name="fullName"
        value={fullName}
        onChange={(e) => setFullName(e.target.value)}
        placeholder="e.g. Tigist Haile"
        required
        disabled={isPending}
      />

      <FormField
        id="staff-email"
        label="Email"
        name="email"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="tigist@cafeteria.local"
        required
        disabled={isPending}
      />

      <FormField
        id="staff-password"
        label="Temporary password"
        name="password"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="At least 8 characters"
        required
        minLength={8}
        disabled={isPending}
        hint="Staff use this password to sign in on /login."
      />

      <Button type="submit" disabled={isPending} className="w-full sm:w-auto">
        {isPending ? "Creating staff account..." : "Create staff account"}
      </Button>
    </form>
  );
}
