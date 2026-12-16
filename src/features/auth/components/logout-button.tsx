"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { UI_STRINGS } from "@/lib/strings";

export function LogoutButton() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleLogout() {
    setIsSubmitting(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Button
      variant="secondary"
      onClick={handleLogout}
      disabled={isSubmitting}
      className="min-h-11 shrink-0 px-3 py-2 text-sm"
    >
      {isSubmitting ? UI_STRINGS.auth.signingOutButton : UI_STRINGS.auth.signOutButton}
    </Button>
  );
}
