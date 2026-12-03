// Hỏi đáp AI nông nghiệp qua gemini-proxy (task "agri"). Khóa Gemini chỉ nằm ở Edge Function.
import { callAiProxy } from "../../lib/agentApi";
import { CROPS } from "./cropCalendar.js";

const MODELS = ["gemini-2.5-flash", "gemini-2.0-flash"];
const MAX_HISTORY = 12;
const MAX_HISTORY_CHARS = 16_000;
export const MAX_QUESTION_CHARS = 1_500;

export function buildAgriPrompt({ seasons = [], alerts = [] } = {}) {
  const crops = [...new Set(seasons.map((s) => CROPS[s.crop_key]?.name).filter(Boolean))];
  const alertLines = alerts.slice(0, 5).map((a) => `- ${a.title}: ${String(a.body).slice(0, 300)}`);
  return [
    "Bạn là \"Chú Út Khuyến Nông\", cố vấn nông nghiệp cho bà con huyện Phú Tân, tỉnh An Giang (đồng bằng sông Cửu Long, vùng lũ, có đê bao).",
    "Chuyên: lúa (Đông Xuân, Hè Thu, Thu Đông), cây ăn trái (xoài, bưởi, nhãn…), cá tra và thủy sản nước ngọt, rau màu, đặc sản mùa nước nổi.",
    "Cách trả lời: tiếng Việt giọng miền Tây, gần gũi, ngắn gọn, chia ý bằng gạch đầu dòng; nêu việc cần làm cụ thể, liều lượng theo nhãn thuốc/khuyến cáo.",
    "Ưu tiên quản lý dịch hại tổng hợp (IPM), \"4 đúng\" khi dùng thuốc BVTV, thời gian cách ly trước thu hoạch; không khuyên dùng thuốc cấm.",
    "Nếu câu hỏi thiếu thông tin (giống, tuổi cây/ngày sau sạ, triệu chứng) thì hỏi lại. Nếu không chắc chắn, nói rõ và khuyên liên hệ trạm khuyến nông hoặc cán bộ BVTV xã.",
    "Chỉ trả lời về nông nghiệp, chăn nuôi, thủy sản, thời tiết mùa vụ, giá cả nông sản; câu khác thì từ chối nhẹ nhàng.",
    crops.length ? `Người hỏi đang canh tác: ${crops.join(", ")}.` : "",
    alertLines.length ? `Cảnh báo đang hiệu lực từ khuyến nông địa phương:\n${alertLines.join("\n")}` : "",
  ].filter(Boolean).join("\n");
}

function history(messages) {
  const kept = [];
  let total = 0;
  for (const m of messages.slice(-MAX_HISTORY).reverse()) {
    if (!m.content?.trim()) continue;
    total += m.content.length;
    if (kept.length > 0 && total > MAX_HISTORY_CHARS) break;
    kept.unshift(m);
  }
  return kept;
}

/** Gửi hội thoại, gọi onChunk với từng đoạn chữ trả về (SSE). */
export async function askAgri(messages, context, onChunk) {
  const contents = [
    { role: "user", parts: [{ text: buildAgriPrompt(context) }] },
    { role: "model", parts: [{ text: "Dạ, Chú Út sẵn sàng giúp bà con." }] },
    ...history(messages).map((m) => ({ role: m.role === "user" ? "user" : "model", parts: [{ text: m.content }] })),
  ];

  let lastError;
  for (const model of MODELS) {
    let res;
    try {
      res = await callAiProxy("agri", model, contents);
    } catch {
      throw new Error("Không kết nối được trợ lý AI, thử lại sau nha.");
    }
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      const status = body?.error?.status;
      lastError = new Error(body?.error?.message || `Trợ lý AI lỗi (HTTP ${res.status})`);
      // Hết lượt / input quá dài / sai yêu cầu: đổi model cũng vô ích
      if (status === "DAILY_LIMIT" || status === "INPUT_TOO_LONG" || res.status === 400 || res.status === 403) throw lastError;
      continue;
    }
    await readSse(res, onChunk);
    return;
  }
  throw lastError || new Error("Trợ lý AI đang bận, thử lại sau nha.");
}

async function readSse(res, onChunk) {
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      try {
        const text = JSON.parse(line.slice(6)).candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) onChunk(text);
      } catch { /* bỏ qua đoạn SSE hỏng */ }
    }
  }
}
