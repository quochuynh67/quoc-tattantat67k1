// Banner "Thêm vào màn hình chính" (#22).
//  - Android/Chrome: nút "Cài đặt" gọi hộp cài của trình duyệt (beforeinstallprompt).
//  - iPhone/iPad (Safari): hướng dẫn bấm Chia sẻ → "Thêm vào MH chính".
//  - Trong Zalo / Facebook: không cài được, hướng dẫn mở bằng trình duyệt.
// Hiện từ phiên mở thứ 2, ẩn 30 ngày khi bấm "Để sau", không hiện khi đã cài (standalone).
import React, { useEffect, useState } from "react";
import { inAppBrowser, isIos, isStandalone, onInstallAvailable, promptInstall } from "../../lib/pwa";

const KEY = "phutan_install_v1";
const SNOOZE_MS = 30 * 24 * 60 * 60 * 1000;

function readState() {
  try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; }
}
function writeState(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* bỏ qua */ }
}

export default function InstallBanner() {
  const [mode, setMode] = useState(null); // "prompt" | "ios" | "inapp" | null
  const [canPrompt, setCanPrompt] = useState(false);

  useEffect(() => onInstallAvailable(setCanPrompt), []);

  useEffect(() => {
    if (isStandalone()) return;
    const s = readState();
    // Đếm theo phiên (mở lại trình duyệt/tab), không theo mỗi lần tải lại trang
    let visits = s.visits || 0;
    try {
      if (!sessionStorage.getItem(KEY)) { sessionStorage.setItem(KEY, "1"); visits += 1; writeState({ ...s, visits }); }
    } catch { visits += 1; }
    if (visits < 2 || (s.snoozedAt && Date.now() - s.snoozedAt < SNOOZE_MS)) return;
    const app = inAppBrowser();
    if (app) setMode("inapp");
    else if (isIos()) setMode("ios");
    else setMode("prompt"); // chỉ hiện khi trình duyệt báo cài được (canPrompt)
  }, []);

  const snooze = () => { writeState({ ...readState(), snoozedAt: Date.now() }); setMode(null); };
  const install = async () => { const r = await promptInstall(); if (r === "accepted") setMode(null); };

  if (!mode || (mode === "prompt" && !canPrompt)) return null;

  return (
    <div className="install-banner" role="region" aria-label="Cài ứng dụng Phú Tân">
      <img src="/icons/icon-192.png" width="44" height="44" alt="" />
      <div className="install-banner-copy">
        <strong>Thêm “Phú Tân” vào màn hình chính</strong>
        {mode === "prompt" && <span>Mở nhanh như ứng dụng, xem danh bạ cả khi mất mạng.</span>}
        {mode === "ios" && <span>Bấm nút <b>Chia sẻ</b> <span aria-hidden="true">⬆️</span> ở dưới, rồi chọn <b>“Thêm vào MH chính”</b>.</span>}
        {mode === "inapp" && <span>Bấm <b>⋯</b> ở góc trên, chọn <b>“Mở bằng trình duyệt”</b>, rồi cài từ đó.</span>}
      </div>
      <div className="install-banner-actions">
        {mode === "prompt" && <button type="button" className="install-primary" onClick={install}>Cài đặt</button>}
        <button type="button" className="install-later" onClick={snooze}>{mode === "prompt" ? "Để sau" : "Đã hiểu"}</button>
      </div>
    </div>
  );
}
