import { orderMailStatus } from "@/lib/server/order-mail";
import { TestMailButton } from "./test-mail-button";

/** Trạng thái gửi email báo đơn mới. Cấu hình nằm ở biến môi trường (Coolify), không bao giờ hiện mật khẩu. */
export function OrderMailSection() {
  const s = orderMailStatus();
  return (
    <section aria-labelledby="email-don-hang" className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4 text-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="email-don-hang" className="font-semibold">
          Thông báo đơn hàng qua email
        </h2>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
            s.enabled ? "bg-emerald-50 text-emerald-800" : s.problem ? "bg-amber-50 text-amber-900" : "bg-neutral-100 text-neutral-600"
          }`}
        >
          {s.enabled ? "Đang bật" : s.problem ? "Cấu hình chưa đúng" : "Chưa bật"}
        </span>
      </div>

      {s.enabled ? (
        <ul className="space-y-1 text-neutral-700">
          <li>
            Gửi từ: <b>{s.from}</b> <span className="text-neutral-500">({s.server})</span>
          </li>
          <li>
            Nhận tại: <b>{s.to.join(", ")}</b>
          </li>
          <li className="text-neutral-500">Mỗi đơn mới gửi một email gồm mã đơn, khách, sản phẩm, tổng tiền và nút mở đơn.</li>
        </ul>
      ) : (
        <div className="space-y-2 text-neutral-600">
          {s.problem && <p className="rounded-xl bg-amber-50 p-3 text-amber-900">{s.problem}</p>}
          <p>
            Đặt 3 biến môi trường trong Coolify (ứng dụng Sura → Environment Variables) rồi Redeploy:{" "}
            <code>SMTP_USER</code> (Gmail gửi), <code>SMTP_PASS</code> (mật khẩu ứng dụng 16 ký tự của Google),{" "}
            <code>ORDER_NOTIFY_TO</code> (email nhận, nhiều địa chỉ cách nhau bằng dấu phẩy).
          </p>
        </div>
      )}

      {(s.enabled || s.problem) && <TestMailButton />}
      <p className="text-xs text-neutral-500">
        Email gửi sau khi đơn đã lưu: gửi lỗi không ảnh hưởng đơn hàng; đơn luôn có trong mục Đơn hàng.
      </p>
    </section>
  );
}
