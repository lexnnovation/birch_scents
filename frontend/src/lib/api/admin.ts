import type { Order, OrderStatus, Paginated, Product, ProductVariant, VariantLabel } from "@/types";
import { apiFetch } from "./client";

/**
 * Admin catalog + order writes. Unlike the public/customer modules, these
 * hit `/bo/*` (deliberately not `/admin/*` — a less guessable prefix) and
 * require an authenticated admin (Laravel `EnsureAdmin` middleware —
 * CLAUDE.md §6). A non-admin caller gets a 403 `ApiError`.
 */

/**
 * The whole catalog, inactive items included, fetched 100 at a time until the
 * last page. The back office searches, filters and pages it in the browser.
 */
export async function getAdminProducts(): Promise<Product[]> {
  const products: Product[] = [];
  for (let page = 1; ; page++) {
    const res = await apiFetch<Paginated<Product>>("/bo/products", {
      params: { page, perPage: 100 },
    });
    products.push(...res.data);
    if (page >= res.meta.lastPage) return products;
  }
}

export interface ProductInput {
  categorySlug: string;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  scentNotes: string;
  imageUrl?: string | null;
  gallery?: string[];
  isFeatured?: boolean;
  isActive?: boolean;
}

export function createProduct(input: ProductInput): Promise<Product> {
  return apiFetch<{ data: Product }>("/bo/products", { method: "POST", body: input }).then(
    (res) => res.data,
  );
}

/** Admin product routes are keyed by slug (`Product::getRouteKeyName`), never by id. */
export function updateProduct(productSlug: string, input: Partial<ProductInput>): Promise<Product> {
  return apiFetch<{ data: Product }>(`/bo/products/${productSlug}`, {
    method: "PATCH",
    body: input,
  }).then((res) => res.data);
}

export function deleteProduct(productSlug: string): Promise<void> {
  return apiFetch<void>(`/bo/products/${productSlug}`, { method: "DELETE" });
}

export interface VariantInput {
  label: VariantLabel;
  sku: string;
  pricePesewas: number;
  compareAtPesewas?: number | null;
  minOfferPesewas?: number | null;
  stock: number;
  isActive?: boolean;
}

export function createVariant(productSlug: string, input: VariantInput): Promise<ProductVariant> {
  return apiFetch<{ data: ProductVariant }>(`/bo/products/${productSlug}/variants`, {
    method: "POST",
    body: input,
  }).then((res) => res.data);
}

export function updateVariant(
  variantId: string,
  input: Partial<VariantInput>,
): Promise<ProductVariant> {
  return apiFetch<{ data: ProductVariant }>(`/bo/variants/${variantId}`, {
    method: "PATCH",
    body: input,
  }).then((res) => res.data);
}

export function deleteVariant(variantId: string): Promise<void> {
  return apiFetch<void>(`/bo/variants/${variantId}`, { method: "DELETE" });
}

export function updateVariantStock(variantId: string, stock: number): Promise<ProductVariant> {
  return apiFetch<{ data: ProductVariant }>(`/bo/variants/${variantId}/stock`, {
    method: "PATCH",
    body: { stock },
  }).then((res) => res.data);
}

export interface GetAdminOrdersParams {
  page?: number;
  perPage?: number;
}

export function getAdminOrders(params: GetAdminOrdersParams = {}): Promise<Paginated<Order>> {
  const { page = 1, perPage = 20 } = params;
  return apiFetch<Paginated<Order>>("/bo/orders", { params: { page, perPage } });
}

export function updateOrderStatus(orderId: string, status: OrderStatus): Promise<Order> {
  return apiFetch<{ data: Order }>(`/bo/orders/${orderId}`, {
    method: "PATCH",
    body: { status },
  }).then((res) => res.data);
}
