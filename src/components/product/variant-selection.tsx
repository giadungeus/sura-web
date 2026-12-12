"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import type { ProductVariant } from "@/types";

/**
 * Biến thể đang chọn ở khung mua, chia sẻ cho khung ảnh. `id` null = tổ hợp lựa chọn không có phiên bản.
 * `seq` tăng sau mỗi lần khách bấm chọn phiên bản → khung ảnh quay về ảnh của SKU (bỏ ảnh khách vừa bấm tay).
 */
export type VariantSelection = { id: number | null; imageUrl?: string; seq: number };

type Ctx = { selection: VariantSelection; select: (v: ProductVariant | null) => void };

const VariantSelectionContext = createContext<Ctx | null>(null);

/** Phiên bản chọn sẵn khi mở trang: phiên bản còn hàng đầu tiên, nếu không có thì phiên bản đầu. */
export function defaultVariant<T extends { stock: number }>(variants: T[]): T | undefined {
  return variants.find((v) => v.stock > 0) ?? variants[0];
}

const toSelection = (v: ProductVariant | null | undefined, seq: number): VariantSelection => ({
  id: v?.id ?? null,
  imageUrl: v?.imageUrl,
  seq,
});

/** Bọc khung ảnh và khung mua của một trang sản phẩm để ảnh chính đổi theo SKU đang chọn. */
export function VariantSelectionProvider({ variants, children }: { variants: ProductVariant[]; children: ReactNode }) {
  const [selection, setSelection] = useState<VariantSelection>(() => toSelection(defaultVariant(variants), 0));
  const select = (v: ProductVariant | null) => setSelection((prev) => toSelection(v, prev.seq + 1));
  return <VariantSelectionContext.Provider value={{ selection, select }}>{children}</VariantSelectionContext.Provider>;
}

/** null khi không nằm trong VariantSelectionProvider (khung ảnh/khung mua vẫn chạy độc lập như cũ). */
export function useVariantSelection(): Ctx | null {
  return useContext(VariantSelectionContext);
}
