"use client";

import { useState } from "react";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  StudentSearch,
  type StudentSearchResultItem,
} from "@/features/students/components/student-search";

export function MealCheckWorkspace() {
  const [selectedStudent, setSelectedStudent] = useState<StudentSearchResultItem | null>(null);

  return (
    <div className="space-y-5">
      <StudentSearch mode="select" onSelectStudent={setSelectedStudent} />

      {selectedStudent ? (
        <div className="rounded-xl border border-slate-300 bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-600">
                {selectedStudent.studentNumber}
              </p>
              <h2 className="truncate text-xl font-semibold text-slate-900">
                {selectedStudent.fullName}
              </h2>
            </div>
            <StatusBadge status={selectedStudent.status} />
          </div>
          <p className="mt-3 text-sm text-slate-600">
            Contract eligibility and meal recording buttons will be wired here in Tasks 11–13.
          </p>
        </div>
      ) : null}
    </div>
  );
}
