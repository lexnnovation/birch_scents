import type { ApiError, Order, Paginated } from "@/types";
import { apiFetch } from "./client";

/**
 * Order reads. An account sees only its own orders, and a guest only the order
 * whose secret key they hold (both enforced server-side).
 */

export function getOrders(): Promise<Paginated<Order>> {
  return apiFetch<Paginated<Order>>("/orders");
}

/**
 * One order: with its secret key for anyone, or without it for the signed-in
 * customer who placed it. Null when it doesn't exist or isn't theirs.
 */
export function getOrderByNumber(
  orderNumber: string,
  orderKey?: string | null,
): Promise<Order | null> {
  const path = `/orders/${encodeURIComponent(orderNumber)}`;
  return apiFetch<{ data: Order }>(
    orderKey ? `${path}/confirmation` : path,
    orderKey ? { headers: { "X-Order-Key": orderKey } } : {},
  )
    .then((res) => res.data)
    .catch((error: ApiError) => {
      if (error.status === 404 || error.status === 401) return null;
      throw error;
    });
}
