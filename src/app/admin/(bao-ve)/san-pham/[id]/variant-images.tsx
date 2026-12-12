"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { Check, Loader2 } from "lucide-react";
import { Notice } from "@/components/admin/form-ui";
import type { AdminImage, AdminVariant } from "@/lib/server/admin-catalog";
import { saveVariantImagesAction } from "../../../catalog-actions";

const variantLabel = (v: AdminVariant) => Object.values(v.options).filter(Boolean).join(" / ") || "Mặc định";

/**
 * Mục “Ảnh biến thể”: chọn ảnh trong bộ ảnh ĐÃ LƯU của sản phẩm cho từng SKU. Khách chọn phiên bản nào thì ảnh chính
 * trên trang sản phẩm chuyển sang ảnh đó; SKU để “Ảnh đại diện” thì dùng ảnh đại diện. Chỉ ghi ảnh của SKU.
 */
export function VariantImages({
  productId,
  variants,
  images,
  primaryImageId,
}: {
  productId: string;
  variants: AdminVariant[];
  images: AdminImage[];
  primaryImageId: number | null;
}) {
  const initial = Object.fromEntries(variants.map((v) => [v.sku, v.imageId])) as Record<string, number | null>;
  const [chosen, setChosen] = useState(initial);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const dirty = variants.some((v) => chosen[v.sku] !== initial[v.sku]);

  const save = () => {
    setResult(null);
    startTransition(async () => {
      const r = await saveVariantImagesAction(
        productId,
        variants.map((v) => ({ sku: v.sku, imageId: chosen[v.sku] ?? null })),
      );
      setResult(r);
    });
  };

  return (
    <section aria-labelledby="anh-bien-the" className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5">
      <div>
        <h2 id="anh-bien-the" className="font-semibold">
          Ảnh biến thể
        </h2>
        <p className="text-xs text-neutral-500">
          Chọn ảnh hiện ở khung lớn khi khách chọn từng phiên bản. Để “Ảnh đại diện” nếu chưa có ảnh riêng. Chỉ chọn được ảnh đã lưu
          trong mục Ảnh sản phẩm (ảnh mới tải lên: bấm Lưu sản phẩm trước).
        </p>
      </div>

      {images.length === 0 ? (
        <p className="rounded-xl bg-neutral-50 p-3 text-sm text-neutral-600">Sản phẩm chưa có ảnh đã lưu.</p>
      ) : (
        <ul className="divide-y divide-neutral-200">
          {variants.map((v) => {
            const current = chosen[v.sku] ?? null;
            const name = `anh-sku-${v.id}`;
            return (
              <li key={v.id} className="py-3 first:pt-0 last:pb-0">
                {/* min-w-0: fieldset mặc định rộng theo nội dung → hàng ảnh không cuộn, trang điện thoại bị tràn ngang. */}
                <fieldset className="min-w-0">
                  <legend className="mb-2 text-sm">
                    <span className="font-medium">{variantLabel(v)}</span>{" "}
                    <span className="text-neutral-500">— {v.sku}</span>
                  </legend>
                  <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                    <label className="shrink-0 cursor-pointer">
                      <input
                        type="radio"
                        name={name}
                        checked={current === null}
                        onChange={() => setChosen((c) => ({ ...c, [v.sku]: null }))}
                        aria-label="Ảnh đại diện (không gắn ảnh riêng)"
                        className="peer sr-only"
                      />
                      <span className="flex size-16 items-center justify-center rounded-xl border-2 border-dashed border-neutral-300 px-1 text-center text-[11px] leading-tight text-neutral-600 peer-checked:border-solid peer-checked:border-neutral-900 peer-checked:bg-neutral-50 peer-checked:font-semibold peer-checked:text-neutral-900 peer-focus-visible:ring-2 peer-focus-visible:ring-neutral-900 peer-focus-visible:ring-offset-2 sm:size-20">
                        Ảnh đại diện
                      </span>
                    </label>
                    {images.map((img, i) => (
                      <label key={img.id} className="relative shrink-0 cursor-pointer">
                        <input
                          type="radio"
                          name={name}
                          checked={current === img.id}
                          onChange={() => setChosen((c) => ({ ...c, [v.sku]: img.id }))}
                          aria-label={`Ảnh ${i + 1}${img.id === primaryImageId ? " (ảnh đại diện)" : ""}`}
                          className="peer sr-only"
                        />
                        <span className="relative block size-16 overflow-hidden rounded-xl border-2 border-transparent bg-neutral-50 peer-checked:border-neutral-900 peer-focus-visible:ring-2 peer-focus-visible:ring-neutral-900 peer-focus-visible:ring-offset-2 hover:border-neutral-300 sm:size-20">
                          <Image src={img.url} alt="" fill unoptimized sizes="80px" className="object-cover" />
                        </span>
                        {current === img.id && (
                          <span className="absolute top-1 right-1 flex size-5 items-center justify-center rounded-full bg-neutral-900 text-white">
                            <Check className="size-3.5" aria-hidden />
                          </span>
                        )}
                        <span className="mt-0.5 block text-center text-[11px] text-neutral-500">
                          {i + 1}
                          {img.id === primaryImageId ? " · đại diện" : ""}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              </li>
            );
          })}
        </ul>
      )}

      {result && <Notice tone={result.ok ? "success" : "error"}>{result.message}</Notice>}
      {images.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={save}
            disabled={pending || !dirty}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-neutral-900 px-5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-40"
          >
            {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} Lưu ảnh biến thể
          </button>
          {dirty && !pending && <span className="text-xs text-amber-700">Có thay đổi chưa lưu</span>}
        </div>
      )}
    </section>
  );
}
