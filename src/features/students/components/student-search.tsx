"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingState, NetworkErrorState } from "@/components/ui/feedback-states";
import { FormField } from "@/components/ui/form-field";
import { StatusBadge } from "@/components/ui/status-badge";
import type { StudentStatus } from "@/generated/prisma/client";

export interface StudentSearchResultItem {
  id: string;
  studentNumber: string;
  fullName: string;
  phone: string | null;
  status: StudentStatus;
}

interface SearchResponsePayload {
  items: StudentSearchResultItem[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface StudentSearchProps {
  mode: "select" | "navigate";
  onSelectStudent?: (student: StudentSearchResultItem) => void;
  autoFocus?: boolean;
  resetSignal?: number;
}

const DEBOUNCE_MS = 250;

export function StudentSearch({
  mode,
  onSelectStudent,
  autoFocus = false,
  resetSignal = 0,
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
      // Defer reset to avoid synchronous setState-in-effect lint rule while focusing input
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
        const params = new URLSearchParams({ q: trimmed, page: "1", pageSize: "10" });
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
  }, [query, retryTick]);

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
    <div className="space-y-4">
      <FormField
        ref={inputRef}
        id="student-search"
        name="student-search"
        type="search"
        label="Find student by ID or name"
        placeholder="e.g. CAF-000125, 125, or Abebe"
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
        <div className="space-y-3">
          <p className="text-sm font-medium text-slate-600">
            Showing {results.length} of {total} matching student{total === 1 ? "" : "s"}
          </p>

          <ul className="space-y-2.5">
            {results.map((student) => (
              <li key={student.id}>
                {mode === "navigate" ? (
                  <Link
                    href={`/students/${student.id}`}
                    className="flex min-h-16 items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-base font-semibold text-slate-900">
                        {student.fullName}
                      </p>
                      <p className="text-sm font-medium text-slate-600">
                        {student.studentNumber}
                        {student.phone ? ` · ${student.phone}` : ""}
                      </p>
                    </div>
                    <StatusBadge status={student.status} />
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectStudent?.(student)}
                    className="flex min-h-16 w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-slate-400 active:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-base font-semibold text-slate-900">
                        {student.fullName}
                      </p>
                      <p className="text-sm font-medium text-slate-600">
                        {student.studentNumber}
                        {student.phone ? ` · ${student.phone}` : ""}
                      </p>
                    </div>
                    <StatusBadge status={student.status} />
                  </button>
                )}
              </li>
            ))}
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
