// Nút chia sẻ bài: "Gửi qua Zalo" và "Sao chép link".
// Zalo không có link chia sẻ công khai không cần SDK, nên:
//  - điện thoại có Web Share (Android/iOS): mở bảng chia sẻ của máy, người dùng chọn Zalo;
//  - còn lại: sao chép link và nhắc dán vào Zalo.
import React, { useState } from "react";
import { Alert, Snackbar, Stack } from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import ChatIcon from "@mui/icons-material/Chat";
import { AppButton } from "../ui";
import { shareUrlFrom } from "../../features/posts/postLogic";

async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* thử cách cũ bên dưới */ }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

/**
 * @param {object} props
 * @param {string} props.title   Tiêu đề bài, gửi kèm khi chia sẻ
 * @param {string} [props.url]   Mặc định: địa chỉ trang hiện tại (bỏ #, utm_*)
 */
export default function ShareButtons({ title, url, sx }) {
  const [toast, setToast] = useState(null);
  const link = shareUrlFrom(url || window.location.href);

  const copy = async (zaloHint) => {
    const ok = await copyText(link);
    setToast(ok
      ? { severity: "success", text: zaloHint ? "Đã sao chép link. Mở Zalo và dán vào khung chat để gửi." : "Đã sao chép link bài viết." }
      : { severity: "error", text: `Không sao chép được. Bạn hãy chép tay link: ${link}` });
  };

  const shareZalo = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title, text: title, url: link });
        return;
      } catch (err) {
        if (err?.name === "AbortError") return; // người dùng tự đóng bảng chia sẻ
      }
    }
    copy(true);
  };

  return (
    <>
      <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 1, ...sx }}>
        <AppButton variant="contained" startIcon={<ChatIcon />} onClick={shareZalo}
          sx={{ bgcolor: "#0068FF", color: "#fff", "&:hover": { bgcolor: "#0052cc" } }}>
          Gửi qua Zalo
        </AppButton>
        <AppButton variant="outlined" startIcon={<ContentCopyIcon />} onClick={() => copy(false)}>
          Sao chép link
        </AppButton>
      </Stack>
      <Snackbar open={!!toast} autoHideDuration={4000} onClose={() => setToast(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
        {toast ? (
          <Alert severity={toast.severity} onClose={() => setToast(null)} sx={{ width: "100%", fontSize: "var(--text-body)" }}>
            {toast.text}
          </Alert>
        ) : undefined}
      </Snackbar>
    </>
  );
}
