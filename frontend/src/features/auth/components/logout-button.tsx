"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { LogOutIcon } from "@/components/ui/icons";
import { UI_STRINGS } from "@/lib/strings";

export function LogoutButton({ fullWidth = false }: { fullWidth?: boolean }) {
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
      size="sm"
      fullWidth={fullWidth}
      onClick={handleLogout}
      disabled={isSubmitting}
      className="shrink-0"
    >
      <LogOutIcon className="h-3.5 w-3.5" />
      <span>{isSubmitting ? UI_STRINGS.auth.signingOutButton : UI_STRINGS.auth.signOutButton}</span>
    </Button>
  );
}
