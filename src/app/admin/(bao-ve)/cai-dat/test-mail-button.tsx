"use client";

import { useState, useTransition } from "react";
import { Loader2, Send } from "lucide-react";
import { Notice } from "@/components/admin/form-ui";
import { sendTestOrderMailAction } from "../../mail-actions";

export function TestMailButton() {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          setResult(null);
          startTransition(async () => setResult(await sendTestOrderMailAction()));
        }}
        className="inline-flex h-10 items-center gap-1.5 rounded-full border border-neutral-900 px-4 text-sm font-semibold hover:bg-neutral-50 disabled:opacity-40"
      >
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
        {pending ? "Đang gửi…" : "Gửi email thử"}
      </button>
      {result && <Notice tone={result.ok ? "success" : "error"}>{result.message}</Notice>}
    </div>
  );
}
