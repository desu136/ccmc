"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { StatusBanner } from "@/components/ui/feedback-states";
import { FormField } from "@/components/ui/form-field";
import { updateProfileApi as updateProfileAction } from "@/features/account/api";

export interface ProfileFormProps {
  initialFullName: string;
  initialEmail: string;
  initialPhone: string | null;
}

export function ProfileForm({ initialFullName, initialEmail, initialPhone }: ProfileFormProps) {
  const router = useRouter();
  const [fullName, setFullName] = useState(initialFullName);
  const [email, setEmail] = useState(initialEmail);
  const [phone, setPhone] = useState(initialPhone ?? "");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!fullName.trim()) {
      setError("Full name is required.");
      return;
    }
    if (!email.trim()) {
      setError("Email address is required.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await updateProfileAction({
        fullName,
        email,
        phone,
      });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      setSuccess(result.message);
      router.refresh();
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {error ? <StatusBanner tone="validation-error" message={error} /> : null}
      {success ? <StatusBanner tone="success" message={success} /> : null}

      <FormField
        id="profile-full-name"
        name="fullName"
        type="text"
        label="Full name"
        required
        maxLength={160}
        value={fullName}
        onChange={(event) => setFullName(event.target.value)}
        disabled={isSubmitting}
      />

      <FormField
        id="profile-email"
        name="email"
        type="email"
        label="Email address"
        autoComplete="email"
        required
        maxLength={255}
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        disabled={isSubmitting}
      />

      <FormField
        id="profile-phone"
        name="phone"
        type="tel"
        label="Phone number (optional)"
        maxLength={32}
        placeholder="e.g. 0911000000"
        value={phone}
        onChange={(event) => setPhone(event.target.value)}
        disabled={isSubmitting}
      />

      <div className="pt-1">
        <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
          {isSubmitting ? "Saving..." : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
