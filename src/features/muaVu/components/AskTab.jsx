// Hỏi đáp AI nông nghiệp. Gửi ảnh cây bệnh: giai đoạn 2 (proxy hiện chỉ nhận chữ).
import React, { useEffect, useRef, useState } from "react";
import { Box, Paper, Typography, Stack, TextField, IconButton, Chip, Tooltip, Alert } from "@mui/material";
import SendIcon from "@mui/icons-material/Send";
import AddPhotoAlternateIcon from "@mui/icons-material/AddPhotoAlternate";
import { askAgri, MAX_QUESTION_CHARS } from "../agriAdvisor.js";

const SUGGESTIONS = [
  "Lúa 25 ngày sau sạ bị vàng lá, nên làm gì?",
  "Cách phòng rầy nâu vụ Đông Xuân?",
  "Xoài bị thán thư mùa mưa xử lý sao?",
  "Cá tra bỏ ăn, nổi đầu buổi sáng là bị gì?",
  "Bưởi Năm Roi xử lý ra hoa bán Tết thế nào?",
];

export default function AskTab({ seasons, alerts }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [messages]);

  const send = async (text) => {
    const q = (text ?? input).trim();
    if (!q || busy) return;
    if (q.length > MAX_QUESTION_CHARS) { setError(`Câu hỏi dài quá (tối đa ${MAX_QUESTION_CHARS} ký tự).`); return; }
    setError("");
    setInput("");
    const history = [...messages, { role: "user", content: q }];
    setMessages([...history, { role: "assistant", content: "" }]);
    setBusy(true);
    try {
      let answer = "";
      await askAgri(history, { seasons, alerts }, (chunk) => {
        answer += chunk;
        setMessages([...history, { role: "assistant", content: answer }]);
      });
      if (!answer) throw new Error("Trợ lý AI chưa trả lời được, hỏi lại nha.");
    } catch (err) {
      setMessages(history.slice(0, -1));
      setInput(q);
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Paper variant="outlined" sx={{ borderRadius: 3, overflow: "hidden", bgcolor: "var(--color-surface)" }}>
      <Box sx={{ p: { xs: 2, sm: 3 }, minHeight: 320, maxHeight: "60vh", overflowY: "auto" }}>
        {messages.length === 0 && (
          <Box sx={{ textAlign: "center", py: 2 }}>
            <Typography sx={{ fontSize: 44 }}>👨‍🌾</Typography>
            <Typography sx={{ fontWeight: 700 }}>Chú Út Khuyến Nông</Typography>
            <Typography variant="body2" sx={{ color: "var(--color-text-subtle)", mb: 2 }}>
              Hỏi về sâu bệnh, phân bón, lịch thời vụ, nuôi cá… Câu trả lời do AI soạn, chỉ mang tính tham khảo.
            </Typography>
            <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1, justifyContent: "center" }}>
              {SUGGESTIONS.map((s) => <Chip key={s} label={s} onClick={() => send(s)} variant="outlined" />)}
            </Stack>
          </Box>
        )}
        <Stack spacing={1.5}>
          {messages.map((m, i) => (
            <Box key={i} sx={{
              alignSelf: m.role === "user" ? "flex-end" : "flex-start", maxWidth: "88%",
              px: 1.75, py: 1.25, borderRadius: 2.5, whiteSpace: "pre-wrap", wordBreak: "break-word",
              bgcolor: m.role === "user" ? "var(--color-primary)" : "var(--color-background-alt)",
              color: m.role === "user" ? "var(--color-on-primary)" : "inherit",
            }}>
              <Typography variant="body2">{m.content || (busy && i === messages.length - 1 ? "Chú Út đang soạn…" : "")}</Typography>
            </Box>
          ))}
        </Stack>
        <div ref={endRef} />
      </Box>
      {error && <Alert severity="error" sx={{ mx: 2, mb: 1 }}>{error}</Alert>}
      <Box component="form" onSubmit={(e) => { e.preventDefault(); send(); }}
        sx={{ display: "flex", gap: 1, p: 1.5, borderTop: "1px solid var(--color-border)", alignItems: "flex-end" }}>
        <Tooltip title="Gửi ảnh cây bệnh: sắp có (giai đoạn 2)">
          <span><IconButton disabled aria-label="Gửi ảnh cây bệnh (sắp có)"><AddPhotoAlternateIcon /></IconButton></span>
        </Tooltip>
        <TextField value={input} onChange={(e) => setInput(e.target.value)} placeholder="Nhập câu hỏi…" fullWidth size="small" multiline maxRows={4}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
          slotProps={{ htmlInput: { maxLength: MAX_QUESTION_CHARS, "aria-label": "Câu hỏi" } }} />
        <IconButton type="submit" color="primary" disabled={busy || !input.trim()} aria-label="Gửi"><SendIcon /></IconButton>
      </Box>
    </Paper>
  );
}
