/**
 * Gửi email báo đơn hàng mới cho chủ shop (Gmail hoặc SMTP khác).
 *
 * Cấu hình bằng biến môi trường (đặt trong Coolify, KHÔNG đưa vào Git):
 * - SMTP_USER        tài khoản gửi, vd. hộp Gmail riêng cho thông báo.
 * - SMTP_PASS        mật khẩu ứng dụng 16 ký tự của Google (không phải mật khẩu đăng nhập).
 * - ORDER_NOTIFY_TO  email nhận thông báo; nhiều địa chỉ cách nhau bằng dấu phẩy (tối đa 5).
 * - SMTP_HOST / SMTP_PORT (tuỳ chọn) mặc định smtp.gmail.com:465 (SSL). Cổng 587 dùng STARTTLS.
 *
 * Thiếu một trong ba biến chính → tắt, không gửi gì. Gửi lỗi không ảnh hưởng đơn hàng (đơn đã lưu trước khi gửi).
 * Nhật ký chỉ ghi mã đơn và lỗi kỹ thuật, không ghi thông tin khách hàng.
 */
import "server-only";
import nodemailer from "nodemailer";
import { formatDateTime } from "@/lib/format-date";
import { SITE_URL } from "@/lib/seo-text";
import { getOrderByCode, type StoredOrder } from "@/lib/server/orders";

const EMAIL = /^[^\s@,<>"]+@[^\s@,<>"]+\.[^\s@,<>"]{2,}$/;
const MAX_RECIPIENTS = 5;

type MailConfig = { host: string; port: number; user: string; pass: string; to: string[] };

function readConfig(): { config: MailConfig | null; problem: string | null } {
  const user = String(process.env.SMTP_USER ?? "").trim();
  const pass = String(process.env.SMTP_PASS ?? "").replace(/\s+/g, ""); // Google hiện mật khẩu ứng dụng có dấu cách
  const toRaw = String(process.env.ORDER_NOTIFY_TO ?? "").trim();
  const host = String(process.env.SMTP_HOST ?? "").trim() || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT ?? "") || 465;
  if (!user && !pass && !toRaw) return { config: null, problem: null };
  const missing = [!user && "SMTP_USER", !pass && "SMTP_PASS", !toRaw && "ORDER_NOTIFY_TO"].filter(Boolean);
  if (missing.length) return { config: null, problem: `Thiếu biến ${missing.join(", ")}.` };
  if (!EMAIL.test(user)) return { config: null, problem: "SMTP_USER không phải địa chỉ email." };
  const to = [...new Set(toRaw.split(",").map((s) => s.trim()).filter(Boolean))];
  if (to.length > MAX_RECIPIENTS) return { config: null, problem: `ORDER_NOTIFY_TO tối đa ${MAX_RECIPIENTS} địa chỉ.` };
  const bad = to.find((a) => !EMAIL.test(a));
  if (bad) return { config: null, problem: `ORDER_NOTIFY_TO có địa chỉ không hợp lệ: ${bad}` };
  if (!Number.isInteger(port) || port < 1 || port > 65535) return { config: null, problem: "SMTP_PORT không hợp lệ." };
  return { config: { host, port, user, pass, to }, problem: null };
}

/** Trạng thái cho trang Cài đặt (không bao giờ trả mật khẩu). */
export function orderMailStatus(): { enabled: boolean; problem: string | null; from: string | null; to: string[]; server: string | null } {
  const { config, problem } = readConfig();
  return {
    enabled: config !== null,
    problem,
    from: config?.user ?? null,
    to: config?.to ?? [],
    server: config ? `${config.host}:${config.port}` : null,
  };
}

function transport(c: MailConfig) {
  return nodemailer.createTransport({
    host: c.host,
    port: c.port,
    secure: c.port === 465,
    requireTLS: c.port !== 465,
    auth: { user: c.user, pass: c.pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
}

const vnd = (n: number) => `${n.toLocaleString("vi-VN")} ₫`;
const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
const optionText = (o: Record<string, string>) => Object.values(o).filter(Boolean).join(" / ");

export function buildOrderMail(order: StoredOrder): { subject: string; text: string; html: string } {
  const adminUrl = `${SITE_URL}/admin/don-hang/${order.code}`;
  const count = order.items.reduce((n, i) => n + i.quantity, 0);
  // Tiêu đề ngắn để đọc nhanh trên điện thoại; không đưa SĐT/địa chỉ vào tiêu đề.
  const subject = `Đơn mới ${order.code} · ${vnd(order.total)} · ${count} sản phẩm`;

  const lines = order.items.map((i) => {
    const opt = optionText(i.options);
    return {
      name: i.name + (opt ? ` (${opt})` : ""),
      sku: i.sku ?? "",
      qty: i.quantity,
      unit: i.unitPrice,
      total: i.lineTotal,
    };
  });

  const text = [
    `Đơn hàng mới ${order.code} — ${formatDateTime(order.createdAt)}`,
    "",
    `Khách: ${order.customerName}`,
    `Điện thoại: ${order.phone}`,
    `Địa chỉ: ${order.address}`,
    order.note ? `Ghi chú: ${order.note}` : null,
    "",
    ...lines.map((l) => `- ${l.name}${l.sku ? ` [${l.sku}]` : ""} × ${l.qty} = ${vnd(l.total)}`),
    "",
    `Tạm tính: ${vnd(order.subtotal)}`,
    `Phí giao hàng: ${vnd(order.shippingFee)}`,
    `Tổng cộng: ${vnd(order.total)}`,
    `Thanh toán: ${order.paymentMethod.toUpperCase() === "COD" ? "Thanh toán khi nhận hàng (COD)" : order.paymentMethod}`,
    "",
    `Xem và xử lý đơn: ${adminUrl}`,
  ]
    .filter((l) => l !== null)
    .join("\n");

  const td = 'style="padding:6px 8px;border-bottom:1px solid #e5e5e5;vertical-align:top"';
  const html = `<!doctype html><html><body style="margin:0;padding:16px;background:#f5f5f5;font-family:Arial,sans-serif;color:#171717">
<div style="max-width:560px;margin:0 auto;background:#fff;border-radius:12px;padding:20px">
<h1 style="font-size:18px;margin:0 0 4px">Đơn hàng mới ${esc(order.code)}</h1>
<p style="margin:0 0 16px;color:#737373;font-size:13px">${esc(formatDateTime(order.createdAt))}</p>
<table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:16px">
<tr><td ${td}><b>Khách</b></td><td ${td}>${esc(order.customerName)}</td></tr>
<tr><td ${td}><b>Điện thoại</b></td><td ${td}><a href="tel:${esc(order.phone)}">${esc(order.phone)}</a></td></tr>
<tr><td ${td}><b>Địa chỉ</b></td><td ${td}>${esc(order.address)}</td></tr>
${order.note ? `<tr><td ${td}><b>Ghi chú</b></td><td ${td}>${esc(order.note)}</td></tr>` : ""}
</table>
<table style="width:100%;border-collapse:collapse;font-size:14px">
<tr style="text-align:left;color:#737373;font-size:12px"><th ${td}>Sản phẩm</th><th ${td}>SL</th><th ${td} align="right">Thành tiền</th></tr>
${lines
  .map(
    (l) =>
      `<tr><td ${td}>${esc(l.name)}${l.sku ? `<br><span style="color:#737373;font-size:12px">${esc(l.sku)}</span>` : ""}</td><td ${td}>${l.qty}</td><td ${td} align="right">${esc(vnd(l.total))}</td></tr>`,
  )
  .join("\n")}
<tr><td ${td} colspan="2">Tạm tính</td><td ${td} align="right">${esc(vnd(order.subtotal))}</td></tr>
<tr><td ${td} colspan="2">Phí giao hàng</td><td ${td} align="right">${esc(vnd(order.shippingFee))}</td></tr>
<tr><td style="padding:8px" colspan="2"><b>Tổng cộng</b></td><td style="padding:8px" align="right"><b>${esc(vnd(order.total))}</b></td></tr>
</table>
<p style="margin:20px 0 0"><a href="${esc(adminUrl)}" style="display:inline-block;background:#171717;color:#fff;text-decoration:none;padding:10px 18px;border-radius:999px;font-weight:bold;font-size:14px">Xem đơn trong trang quản trị</a></p>
</div></body></html>`;

  return { subject, text, html };
}

/** Gửi email báo đơn mới. Không ném lỗi: trả false khi tắt/lỗi (ghi nhật ký không kèm thông tin khách). */
export async function sendOrderNotification(code: string): Promise<boolean> {
  const { config } = readConfig();
  if (!config) return false;
  try {
    const order = getOrderByCode(code);
    if (!order) return false;
    const mail = buildOrderMail(order);
    await transport(config).sendMail({ from: { name: "Sura – Đơn hàng", address: config.user }, to: config.to, ...mail });
    return true;
  } catch (error) {
    console.error(`[order-mail] Không gửi được email đơn ${code}:`, error instanceof Error ? error.message : error);
    return false;
  }
}

/** Nút “Gửi email thử” trong Cài đặt: gửi một email mẫu (không phải đơn thật). */
export async function sendTestOrderMail(): Promise<{ ok: boolean; message: string }> {
  const { config, problem } = readConfig();
  if (!config) return { ok: false, message: problem ?? "Chưa cấu hình gửi email (SMTP_USER, SMTP_PASS, ORDER_NOTIFY_TO)." };
  const sample: StoredOrder = {
    code: "THU-EMAIL",
    status: "cho_xac_nhan",
    isTest: true,
    customerName: "Khách thử (email mẫu)",
    phone: "0900000000",
    address: "Địa chỉ mẫu — đây không phải đơn thật",
    note: "Email thử từ trang Cài đặt.",
    paymentMethod: "COD",
    subtotal: 339000,
    shippingFee: 0,
    total: 339000,
    createdAt: new Date().toISOString(),
    stockApplied: false,
    stockRestoredAt: null,
    items: [
      {
        productId: "thu",
        variantId: null,
        sku: "SKU-MAU",
        slug: "thu",
        name: "Sản phẩm mẫu",
        brand: "Sura",
        options: { "Màu sắc": "Đen" },
        image: { tone: "slate", icon: "smartphone" },
        unitPrice: 339000,
        quantity: 1,
        lineTotal: 339000,
      },
    ],
  };
  try {
    const mail = buildOrderMail(sample);
    await transport(config).sendMail({
      from: { name: "Sura – Đơn hàng", address: config.user },
      to: config.to,
      ...mail,
      subject: `[Thử] ${mail.subject}`,
    });
    return { ok: true, message: `Đã gửi email thử tới ${config.to.join(", ")}. Kiểm tra hộp thư (cả mục Spam/Quảng cáo).` };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error("[order-mail] Gửi email thử lỗi:", msg);
    if (/Invalid login|Username and Password not accepted|535/i.test(msg))
      return { ok: false, message: "Gmail từ chối đăng nhập: kiểm tra SMTP_USER và mật khẩu ứng dụng 16 ký tự (SMTP_PASS)." };
    if (/ETIMEDOUT|ECONNREFUSED|ENOTFOUND|EHOSTUNREACH|timeout/i.test(msg))
      return { ok: false, message: `Không kết nối được máy chủ gửi thư ${config.host}:${config.port} (có thể cổng bị chặn).` };
    return { ok: false, message: `Gửi thất bại: ${msg.slice(0, 200)}` };
  }
}
