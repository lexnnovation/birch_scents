import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Products per page across the storefront grids. */
export const STORE_PAGE_SIZE = 16;

/**
 * Previous / "Page x of y" / Next for storefront grids. The page lives in the
 * URL (`?page=2`), so back, refresh and shared links all keep it. Every other
 * query value (search, size) is carried along.
 */
export function Pagination({
  page,
  lastPage,
  pathname,
  query = {},
}: {
  page: number;
  lastPage: number;
  pathname: string;
  query?: Record<string, string | undefined>;
}) {
  if (lastPage <= 1) return null;

  const href = (n: number) => {
    const params = Object.fromEntries(
      Object.entries({ ...query, page: n > 1 ? String(n) : undefined }).filter(
        (entry): entry is [string, string] => entry[1] !== undefined && entry[1] !== "",
      ),
    );
    return { pathname, query: params };
  };

  const linkClass =
    "border-border hover:bg-muted inline-flex items-center gap-1 rounded-full border px-4 py-2 text-sm font-medium transition-colors";
  const disabledClass = "pointer-events-none opacity-40";

  return (
    <nav aria-label="Pagination" className="mt-12 flex items-center justify-center gap-4">
      {page > 1 ? (
        <Link href={href(page - 1)} rel="prev" className={linkClass}>
          <ChevronLeft className="size-4" aria-hidden="true" /> Previous
        </Link>
      ) : (
        <span aria-hidden="true" className={cn(linkClass, disabledClass)}>
          <ChevronLeft className="size-4" /> Previous
        </span>
      )}
      <span className="text-muted-foreground text-sm tabular-nums" aria-current="page">
        Page {page} of {lastPage}
      </span>
      {page < lastPage ? (
        <Link href={href(page + 1)} rel="next" className={linkClass}>
          Next <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      ) : (
        <span aria-hidden="true" className={cn(linkClass, disabledClass)}>
          Next <ChevronRight className="size-4" />
        </span>
      )}
    </nav>
  );
}

/** Read `?page=` safely: anything that isn't a positive whole number is page 1. */
export function parsePage(value: string | string[] | undefined): number {
  const n = typeof value === "string" && /^\d{1,4}$/.test(value) ? parseInt(value, 10) : 1;
  return Math.max(1, n);
}
