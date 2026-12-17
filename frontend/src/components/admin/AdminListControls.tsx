"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { Category } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/** Rows per page in back-office lists. */
export const ADMIN_PAGE_SIZE = 25;

const ALL = "all";

/**
 * Search, category filter and paging for a back-office list that is already
 * fully loaded in the browser. `searchText` is the text a row is matched on
 * (for example name and SKU); `categorySlug` is the row's category.
 */
export function useAdminList<T>(
  rows: T[] | null,
  searchText: (row: T) => string,
  categorySlug: (row: T) => string,
) {
  const [query, setQueryState] = useState("");
  const [category, setCategoryState] = useState(ALL);
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    if (!rows) return null;
    const q = query.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (category === ALL || categorySlug(r) === category) &&
        (q === "" || searchText(r).toLowerCase().includes(q)),
    );
  }, [rows, query, category, searchText, categorySlug]);

  const lastPage = Math.max(1, Math.ceil((filtered?.length ?? 0) / ADMIN_PAGE_SIZE));
  // Editing or deleting can shrink the list under the current page.
  const current = Math.min(page, lastPage);
  const pageRows =
    filtered?.slice((current - 1) * ADMIN_PAGE_SIZE, current * ADMIN_PAGE_SIZE) ?? null;

  return {
    pageRows,
    total: filtered?.length ?? 0,
    page: current,
    /** Row number of the first row on this page, counting across pages. */
    firstNumber: (current - 1) * ADMIN_PAGE_SIZE + 1,
    lastPage,
    setPage,
    query,
    // A new search or filter always starts from the first page.
    setQuery: (q: string) => {
      setQueryState(q);
      setPage(1);
    },
    category,
    setCategory: (c: string) => {
      setCategoryState(c);
      setPage(1);
    },
  };
}

export function AdminListFilters({
  query,
  onQueryChange,
  category,
  onCategoryChange,
  categories,
  placeholder,
}: {
  query: string;
  onQueryChange: (q: string) => void;
  category: string;
  onCategoryChange: (c: string) => void;
  categories: Category[];
  placeholder: string;
}) {
  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row">
      <div className="relative flex-1">
        <Search
          className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
          aria-hidden="true"
        />
        <Input
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="pl-9"
        />
      </div>
      <Select value={category} onValueChange={onCategoryChange}>
        <SelectTrigger className="w-full sm:w-56" aria-label="Filter by category">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>All categories</SelectItem>
          {categories.map((c) => (
            <SelectItem key={c.slug} value={c.slug}>
              {c.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function AdminPager({
  page,
  lastPage,
  total,
  noun,
  onPageChange,
}: {
  page: number;
  lastPage: number;
  total: number;
  noun: string;
  onPageChange: (page: number) => void;
}) {
  return (
    <div className="mt-4 flex flex-col items-center justify-between gap-3 sm:flex-row">
      <p className="text-muted-foreground text-xs" aria-live="polite">
        {total} {noun}
      </p>
      {lastPage > 1 && (
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            Previous
          </Button>
          <span className="text-muted-foreground text-xs tabular-nums">
            Page {page} of {lastPage}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= lastPage}
            onClick={() => onPageChange(page + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
