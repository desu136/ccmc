"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingState, NetworkErrorState } from "@/components/ui/feedback-states";
import { FormField } from "@/components/ui/form-field";
import { ChevronRightIcon } from "@/components/ui/icons";
import { StatusBadge } from "@/components/ui/status-badge";
import type { StudentStatus } from "@cafeteria/contracts";
import { formatMoney } from "@/lib/money";

export interface StudentSearchResultItem {
  id: string;
  studentNumber: string;
  fullName: string;
  phone: string | null;
  balance: string;
  currencyCode: string;
  status: StudentStatus;
}

interface SearchResponsePayload {
  items: StudentSearchResultItem[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface StudentBalanceUpdate {
  studentId: string;
  balance: string;
  seq: number;
}

export interface StudentSearchProps {
  mode: "select" | "navigate";
  onSelectStudent?: (student: StudentSearchResultItem) => void;
  statusFilter?: "ALL" | "ACTIVE" | "INACTIVE";
  label?: string;
  autoFocus?: boolean;
  resetSignal?: number;
  balanceUpdate?: StudentBalanceUpdate | null;
}

const DEBOUNCE_MS = 250;

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return (parts[0]?.slice(0, 2) ?? "?").toUpperCase();
  return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase();
}

export function StudentSearch({
  mode,
  onSelectStudent,
  statusFilter = "ALL",
  label = "Find student by ID or name",
  autoFocus = false,
  resetSignal = 0,
  balanceUpdate = null,
}: StudentSearchProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<StudentSearchResultItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [retryTick, setRetryTick] = useState(0);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const requestCounterRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const prevResetSignalRef = useRef(resetSignal);
  const prevBalanceUpdateSeqRef = useRef<number | null>(null);

  useEffect(() => {
    if (!balanceUpdate || balanceUpdate.seq === prevBalanceUpdateSeqRef.current) {
      return;
    }
    prevBalanceUpdateSeqRef.current = balanceUpdate.seq;
    setResults((prev) =>
      prev.map((student) =>
        student.id === balanceUpdate.studentId
          ? { ...student, balance: balanceUpdate.balance }
          : student,
      ),
    );
  }, [balanceUpdate]);

  function resetSearchState() {
    abortControllerRef.current?.abort();
    requestCounterRef.current += 1;
    setQuery("");
    setResults([]);
    setTotal(0);
    setPage(1);
    setHasMore(false);
    setIsLoading(false);
    setError(null);
    setHasSearched(false);
  }

  useEffect(() => {
    if (resetSignal !== prevResetSignalRef.current) {
      prevResetSignalRef.current = resetSignal;
      const id = setTimeout(() => {
        resetSearchState();
        inputRef.current?.focus();
      }, 0);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [resetSignal]);

  function handleQueryChange(nextQuery: string) {
    setQuery(nextQuery);
    if (!nextQuery.trim()) {
      abortControllerRef.current?.abort();
      requestCounterRef.current += 1;
      setResults([]);
      setTotal(0);
      setPage(1);
      setHasMore(false);
      setIsLoading(false);
      setError(null);
      setHasSearched(false);
    }
  }

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      return;
    }

    const timeoutId = setTimeout(async () => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const requestId = ++requestCounterRef.current;

      setIsLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams({
          q: trimmed,
          status: statusFilter,
          page: "1",
          pageSize: "10",
        });
        const response = await fetch(`/api/students/search?${params.toString()}`, {
          signal: controller.signal,
        });

        if (requestId !== requestCounterRef.current) return;

        if (!response.ok) {
          setError("Unable to search students right now. Please try again.");
          return;
        }

        const payload = (await response.json()) as SearchResponsePayload;
        if (requestId !== requestCounterRef.current) return;

        setResults(payload.items);
        setTotal(payload.total);
        setPage(payload.page);
        setHasMore(payload.hasMore);
        setHasSearched(true);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (requestId !== requestCounterRef.current) return;
        setError("Network error while searching. Check your connection and try again.");
      } finally {
        if (requestId === requestCounterRef.current) {
          setIsLoading(false);
        }
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timeoutId);
    };
  }, [query, retryTick, statusFilter]);

  async function handleLoadMore() {
    const trimmed = query.trim();
    if (!trimmed || isLoadingMore || !hasMore) return;

    const nextPage = page + 1;
    const requestId = requestCounterRef.current;
    setIsLoadingMore(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        q: trimmed,
        status: statusFilter,
        page: String(nextPage),
        pageSize: "10",
      });
      const response = await fetch(`/api/students/search?${params.toString()}`);

      if (requestId !== requestCounterRef.current) return;
      if (!response.ok) {
        setError("Unable to load more students. Please try again.");
        return;
      }

      const payload = (await response.json()) as SearchResponsePayload;
      if (requestId !== requestCounterRef.current) return;

      setResults((prev) => [...prev, ...payload.items]);
      setTotal(payload.total);
      setPage(payload.page);
      setHasMore(payload.hasMore);
    } catch {
      if (requestId !== requestCounterRef.current) return;
      setError("Network error while loading more results.");
    } finally {
      if (requestId === requestCounterRef.current) {
        setIsLoadingMore(false);
      }
    }
  }

  return (
    <div className="space-y-3.5">
      <FormField
        ref={inputRef}
        id="student-search"
        name="student-search"
        type="search"
        label={label}
        placeholder="e.g. CAF-000125, 125, or Abebe"
        hint="Accepts full ID (CAF-000125), numeric ID (125), or partial name."
        value={query}
        onChange={(event) => handleQueryChange(event.target.value)}
        autoFocus={autoFocus}
        autoComplete="off"
      />

      {error ? (
        <NetworkErrorState message={error} onRetry={() => setRetryTick((t) => t + 1)} />
      ) : null}

      {isLoading ? <LoadingState label="Searching students..." /> : null}

      {!isLoading && !error && hasSearched && results.length === 0 ? (
        <EmptyState
          title="No student found"
          description="Check the student ID (e.g. CAF-000125) or try a different part of their name."
        />
      ) : null}

      {!isLoading && results.length > 0 ? (
        <div className="space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
            Showing {results.length} of {total} matching student{total === 1 ? "" : "s"}
          </p>

          <ul className="space-y-2">
            {results.map((student) => {
              const cardContent = (
                <>
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-xs font-bold text-emerald-900"
                    >
                      {getInitials(student.fullName)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-stone-900 sm:text-base">
                        {student.fullName}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs font-medium text-stone-600">
                        <span className="font-mono font-semibold text-stone-700 tabular-nums">
                          {student.studentNumber}
                        </span>
                        <span className="font-semibold text-emerald-900 tabular-nums">
                          {formatMoney(student.balance, student.currencyCode)}
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <StatusBadge status={student.status} />
                    <ChevronRightIcon className="h-4 w-4 text-stone-400" />
                  </div>
                </>
              );

              return (
                <li key={student.id}>
                  {mode === "navigate" ? (
                    <Link
                      href={`/students/${student.id}`}
                      className="flex min-h-16 items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-white p-3.5 shadow-2xs transition hover:border-emerald-700/50 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
                    >
                      {cardContent}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelectStudent?.(student)}
                      className="flex min-h-16 w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-white p-3.5 text-left shadow-2xs transition hover:border-emerald-700/50 hover:shadow-sm active:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
                    >
                      {cardContent}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>

          {hasMore ? (
            <Button variant="secondary" onClick={handleLoadMore} disabled={isLoadingMore} fullWidth>
              {isLoadingMore ? "Loading more..." : "Load more results"}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
