export type { AgentConfig } from "./promptBuilder";
import { buildChatAgentPrompt, buildProcedurePrompt, buildWishPrompt, buildNewspaperPrompt, buildKidsExercisePrompt } from "./promptBuilder";
import type { AgentConfig } from "./promptBuilder";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabaseClient";
// Re-exported for any existing consumers: import { AgentConfig } from "./agentApi"

export const DEFAULT_AGENTS: Record<string, AgentConfig> = {
  news: { name: "Cậu Út Tin Tức", greeting: "Ê cưng! Có gì muốn biết về tin tức Phú Tân thì hỏi Cậu Út nha~", color: "#1565c0", emoji: "📰" },
  places: { name: "Út Miền Tây", greeting: "Chào cưng! Muốn khám phá đâu ở Phú Tân thì hỏi Út nha~", color: "#2e7d32", emoji: "🗺️" },
  food: { name: "Cô Út Bếp Núc", greeting: "Ê cưng ơi! Hỏi Cô Út món ăn gì ngon ở Phú Tân nha, Cô biết hết á~", color: "#a85800", emoji: "🍜" },
  beautyHealth: { name: "Chị Út Spa", greeting: "Hi cưng! Cần tư vấn làm đẹp hay sức khỏe thì cứ hỏi Chị Út nha~", color: "#c2185b", emoji: "💆" },
  agriculture: { name: "Chú Út Nông Dân", greeting: "Chào bà con! Có gì về nông nghiệp, mùa vụ Phú Tân thì hỏi Chú Út nha~", color: "#5d4037", emoji: "🌾" },
  thuTuc: { name: "Út Một Cửa", greeting: "Chào bà con! Hỏi Út về giấy tờ, thủ tục ở xã nha. Út chỉ trả lời theo hướng dẫn đã được cán bộ xác nhận.", color: "#0d47a1", emoji: "🏛️" },
  health: { name: "Bác Út Y Tế", greeting: "Xin chào cưng! Có gì liên quan sức khỏe, dịch bệnh thì hỏi Bác Út nha~", color: "#b71c1c", emoji: "🏥" },
};

const GEMINI_MODELS = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-pro"];
let _currentGeminiModelIdx = 0;
let _geminiFailureCount = 0;
const FAILURE_THRESHOLD = 5;

export interface Message {
  role: "user" | "assistant";
  content: string;
}

const RATE_LIMIT_MS = 60_000;
let _blockedUntil = 0;

// ── Proxy: khóa Gemini chỉ nằm ở Edge Function (supabase/functions/gemini-proxy) ──

export type AiTask = "chat" | "wish" | "newspaper" | "kids" | "menu" | "agri";

export interface GeminiContent {
  role: string;
  parts: { text: string }[];
}

export function callAiProxy(task: AiTask, model: string, contents: GeminiContent[]): Promise<Response> {
  const endpoint = import.meta.env.VITE_AI_PROXY_URL
    || (SUPABASE_URL ? `${SUPABASE_URL}/functions/v1/gemini-proxy` : "");
  if (!endpoint) throw new Error("Trợ lý AI chưa được cấu hình");
  return fetch(endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      apikey: SUPABASE_ANON_KEY,
      authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    },
    body: JSON.stringify({ task, model, contents }),
  });
}

/** Hết hạn mức trong ngày hoặc input quá dài: đổi model cũng vô ích. */
class AiLimitError extends Error {}

const CHAT_HISTORY_MESSAGES = 20;
const CHAT_HISTORY_CHARS = 20_000;
const MAX_MESSAGE_CHARS = 6_000;

// Proxy giới hạn độ dài input → chỉ gửi phần hội thoại gần nhất
function recentMessages(messages: Message[]): Message[] {
  const kept: Message[] = [];
  let total = 0;
  for (const m of messages.slice(-CHAT_HISTORY_MESSAGES).reverse()) {
    if (!m.content.trim()) continue;
    // Tin cũ quá dài đã bị proxy từ chối: bỏ qua để hội thoại không kẹt mãi
    if (kept.length > 0 && m.content.length > MAX_MESSAGE_CHARS) continue;
    total += m.content.length;
    if (kept.length > 0 && total > CHAT_HISTORY_CHARS) break;
    kept.unshift(m);
  }
  return kept;
}

function buildGeminiContents(messages: Message[], section: string, agent: AgentConfig, knowledge?: string): GeminiContent[] {
  const system = knowledge === undefined ? buildChatAgentPrompt(section, agent) : buildProcedurePrompt(agent, knowledge);
  return [
    { role: "user", parts: [{ text: system }] },
    ...recentMessages(messages).map((m) => ({
      role: m.role === "user" ? "user" : "model",
      parts: [{ text: m.content }],
    })),
  ];
}

function parseGeminiError(body: any, status: number, agent: AgentConfig): string {
  const errorCode = body?.error?.code;
  if (errorCode === 429) {
    const retryInfo = (body?.error?.details as any[])?.find(
      (d) => d["@type"] === "type.googleapis.com/google.rpc.RetryInfo"
    );
    const delaySecs = retryInfo?.retryDelay ? parseInt(retryInfo.retryDelay) : 60;
    _blockedUntil = Date.now() + delaySecs * 1000;
    return `[ERROR_429] ${agent.name} đang bận, cưng đợi xíu ${delaySecs} giây rồi nhắn lại nha~`;
  }
  if (body?.error?.status === "UNAVAILABLE" || status === 503) {
    return `[ERROR_503] ${agent.name} đang bận lắm, cưng đợi xíu rồi nhắn lại nha~`;
  }
  if (errorCode === 401) return `[ERROR_401] Không có quyền sử dụng trợ lý AI`;
  if (errorCode === 403) return `[ERROR_403] Không có quyền sử dụng trợ lý AI`;
  return `[ERROR_${errorCode ?? status}] ${body?.error?.message ?? `HTTP ${status}`}`;
}

// ── Streaming (SSE) ───────────────────────────────────────────────────────────

async function streamGeminiAgent(
  messages: Message[],
  section: string,
  agent: AgentConfig,
  onChunk: (text: string) => void,
  modelIdx: number = 0
): Promise<void> {
  const model = GEMINI_MODELS[modelIdx] || GEMINI_MODELS[GEMINI_MODELS.length - 1];
  // Trợ lý thủ tục (#13): RAG đơn giản — chỉ đưa vào prompt các thủ tục đã được cán bộ xác nhận khớp câu hỏi
  let knowledge: string | undefined;
  if (section === "thuTuc") {
    const [{ loadPublicProcedures }, { knowledgeFor, isPublic }] = await Promise.all([
      import("../features/thuTuc/procedureApi.js"), import("../features/thuTuc/procedureLogic.js"),
    ]);
    const list = (await loadPublicProcedures().catch(() => [])).filter(isPublic);
    const question = [...messages].reverse().find((m) => m.role === "user")?.content || "";
    knowledge = knowledgeFor(list, question);
  }
  const contents = buildGeminiContents(messages, section, agent, knowledge);

  let res: Response;
  try {
    res = await callAiProxy("chat", model, contents);
  } catch {
    throw new Error("Hỏng kết nối được, thử lại sau nha cưng~");
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    console.error(`[Gemini:${model}] Error:`, res.status, body);
    if (body?.error?.status === "DAILY_LIMIT" || body?.error?.status === "INPUT_TOO_LONG") {
      _blockedUntil = 0;
      throw new AiLimitError(body.error.message);
    }
    throw new Error(parseGeminiError(body, res.status, agent));
  }

  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  _geminiFailureCount = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      const jsonStr = line.slice(6).trim();
      if (!jsonStr || jsonStr === "[DONE]") continue;
      try {
        const data = JSON.parse(jsonStr);
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) onChunk(text);
      } catch {
        // malformed SSE chunk — skip
      }
    }
  }
}

export async function streamAgent(
  messages: Message[],
  section: string,
  agent: AgentConfig,
  onChunk: (text: string) => void
): Promise<void> {
  const now = Date.now();
  if (now < _blockedUntil) {
    const wait = Math.ceil((_blockedUntil - now) / 1000);
    throw new Error(`Chờ ${wait} giây nữa mới nhắn được nha cưng~`);
  }
  _blockedUntil = now + RATE_LIMIT_MS;

  // Trợ lý thủ tục: câu trả lời luôn kết bằng lời nhắc xác nhận tại UBND (không phụ thuộc model có nghe lời)
  if (section === "thuTuc") {
    const { withDisclaimer } = await import("../features/thuTuc/procedureLogic.js");
    let full = "";
    const inner = onChunk;
    onChunk = (t) => { full += t; inner(t); };
    const finish = () => { const tail = withDisclaimer(full).slice(full.trimEnd().length); if (full && tail) inner(tail); };
    const run = async (idx: number) => { full = ""; await streamGeminiAgent(messages, section, agent, onChunk, idx); finish(); };
    return runWithFallback(run);
  }
  return runWithFallback((idx) => streamGeminiAgent(messages, section, agent, onChunk, idx));
}

async function runWithFallback(run: (modelIdx: number) => Promise<void>): Promise<void> {
  try {
    await run(_currentGeminiModelIdx);
  } catch (err) {
    if (err instanceof AiLimitError) throw err;
    _geminiFailureCount++;
    console.warn(`[Gemini] Failure #${_geminiFailureCount} with model ${GEMINI_MODELS[_currentGeminiModelIdx]}:`, err);

    if (_geminiFailureCount >= FAILURE_THRESHOLD && _currentGeminiModelIdx < GEMINI_MODELS.length - 1) {
      _currentGeminiModelIdx++;
      _geminiFailureCount = 0;
      console.log(`[Gemini] Switched to model: ${GEMINI_MODELS[_currentGeminiModelIdx]}`);
    }

    if (_currentGeminiModelIdx < GEMINI_MODELS.length - 1) {
      try {
        console.log(`[Gemini] Retrying with fallback model: ${GEMINI_MODELS[_currentGeminiModelIdx + 1]}`);
        await run(_currentGeminiModelIdx + 1);
        return;
      } catch (fallbackErr) {
        console.error("[Gemini] Fallback model also failed:", fallbackErr);
      }
    }

    throw err;
  }
}

// Non-streaming wrapper (kept for any non-chat callers)
export async function callAgent(messages: Message[], section: string, agent: AgentConfig): Promise<string> {
  let result = "";
  await streamAgent(messages, section, agent, (chunk) => { result += chunk; });
  return result;
}

// ── Wish Generator ───────────────────────────────────────────────────────────

export interface WishResult {
  text: string;
}

export async function generateWishes(
  occasion: string,
  description: string,
  count: number,
  onChunk?: (partial: string) => void
): Promise<WishResult[]> {
  const model = GEMINI_MODELS[_currentGeminiModelIdx] ?? GEMINI_MODELS[0];
  const prompt = buildWishPrompt(occasion, description, count);

  const res = await callAiProxy("wish", model, [{ role: "user", parts: [{ text: prompt }] }]);

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(`Lỗi tạo lời chúc: ${body?.error?.message ?? `HTTP ${res.status}`}`);
  }

  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let full = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      const jsonStr = line.slice(6).trim();
      if (!jsonStr || jsonStr === "[DONE]") continue;
      try {
        const data = JSON.parse(jsonStr);
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) { full += text; onChunk?.(full); }
      } catch { /* skip malformed */ }
    }
  }

  const wishes = full
    .split("---WISH---")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, count)
    .map((text) => ({ text }));

  return wishes.length > 0 ? wishes : [{ text: full.trim() }];
}

// ── Newspaper Generator ──────────────────────────────────────────────────────

export interface NewspaperContent {
  newspaperName: string;
  headline: string;
  date: string;
  price: string;
  subHeading1: string;
  text1: string;
  subHeading2: string;
  text2: string;
  sidebarTitle?: string;
  sidebarText?: string;
  quote?: string;
  photoCaption?: string;
}

export async function generateNewspaperContent(
  topic: string,
  language: string,
  templateStyle: string,
  layoutName?: string
): Promise<NewspaperContent> {
  const model = GEMINI_MODELS[_currentGeminiModelIdx] ?? GEMINI_MODELS[0];
  const prompt = buildNewspaperPrompt(topic, language, templateStyle, layoutName);

  const res = await callAiProxy("newspaper", model, [{ role: "user", parts: [{ text: prompt }] }]);

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(`Lỗi tạo báo: ${body?.error?.message ?? ("HTTP " + res.status)}`);
  }

  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
  
  // Extract JSON from response (in case Gemini wraps it in markdown)
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error("Không thể trích xuất JSON từ phản hồi của AI.");
  }

  try {
    const parsed = JSON.parse(jsonMatch[0]);
    return parsed as NewspaperContent;
  } catch (err) {
    throw new Error("AI trả về định dạng JSON không hợp lệ.");
  }
}

// ── Kids Brain Lab AI Exercise Generator ─────────────────────────────────────

export interface KidsExerciseOption {
  id: string;
  label: string;
  isCorrect: boolean;
}

export interface KidsExerciseData {
  title: string;
  question: string;
  hint: string;
  explanation: string;
  audioText: string;
  options: KidsExerciseOption[];
}

export async function generateKidsExercise(
  category: "logic" | "emotion" | "pattern" | "counting",
  ageGroup: string = "3-5",
  difficulty: string = "Dễ"
): Promise<KidsExerciseData> {
  const model = GEMINI_MODELS[_currentGeminiModelIdx] ?? GEMINI_MODELS[0];
  const prompt = buildKidsExercisePrompt(category, ageGroup, difficulty);

  const res = await callAiProxy("kids", model, [{ role: "user", parts: [{ text: prompt }] }]);

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(`Lỗi sinh bài tập AI: ${body?.error?.message ?? ("HTTP " + res.status)}`);
  }

  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "";

  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error("Không thể trích xuất định dạng JSON từ phản hồi AI.");
  }

  try {
    const parsed = JSON.parse(jsonMatch[0]);
    return parsed as KidsExerciseData;
  } catch (err) {
    throw new Error("Dữ liệu bài tập AI không đúng định dạng JSON.");
  }
}

