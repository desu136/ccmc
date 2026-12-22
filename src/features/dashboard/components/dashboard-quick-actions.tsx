"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { StatusBanner } from "@/components/ui/feedback-states";
import { MinusIcon, PlusIcon, StudentsIcon } from "@/components/ui/icons";
import { BalanceOperationModal } from "@/features/balance/components/balance-operation-modal";

export function DashboardQuickActions() {
  const [modalMode, setModalMode] = useState<"CREDIT" | "DEBIT" | null>(null);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:justify-end sm:gap-2.5">
        <Button
          type="button"
          variant="primary"
          size="md"
          onClick={() => {
            setBannerMessage(null);
            setModalMode("CREDIT");
          }}
        >
          <PlusIcon className="h-4 w-4" />
          <span>Add balance</span>
        </Button>

        <Button
          type="button"
          variant="danger"
          size="md"
          onClick={() => {
            setBannerMessage(null);
            setModalMode("DEBIT");
          }}
        >
          <MinusIcon className="h-4 w-4" />
          <span>Deduct balance</span>
        </Button>

        <Link
          href="/students/new"
          className="col-span-2 inline-flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm font-semibold text-stone-900 shadow-2xs transition hover:border-stone-400 hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 sm:col-span-1 sm:px-4"
        >
          <StudentsIcon className="h-4 w-4" />
          <span>Register student</span>
        </Link>
      </div>

      {bannerMessage ? <StatusBanner tone="success" message={bannerMessage} /> : null}

      <BalanceOperationModal
        open={modalMode !== null}
        mode={modalMode ?? "CREDIT"}
        onClose={() => setModalMode(null)}
        onCompleted={({ message }) => setBannerMessage(message)}
      />
    </div>
  );
}
