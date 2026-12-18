"use server";

import { redirect } from "next/navigation";
import { ADMIN_LOGIN_PATH, getAdminSession } from "@/lib/server/admin-auth";
import { sendTestOrderMail } from "@/lib/server/order-mail";

/** Chặn bấm liên tục (mỗi máy chủ): tối đa 1 email thử / 20 giây. */
let lastTestAt = 0;

/** Nút “Gửi email thử” (Quản trị → Cài đặt website → Thông báo đơn hàng qua email). */
export async function sendTestOrderMailAction(): Promise<{ ok: boolean; message: string }> {
  const session = await getAdminSession();
  if (!session) redirect(`${ADMIN_LOGIN_PATH}?het-han=1&tiep=${encodeURIComponent("/admin/cai-dat")}`);
  const wait = Math.ceil((lastTestAt + 20_000 - Date.now()) / 1000);
  if (wait > 0) return { ok: false, message: `Vừa gửi thử. Chờ ${wait} giây rồi thử lại.` };
  lastTestAt = Date.now();
  return sendTestOrderMail();
}
