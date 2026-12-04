// Tùy chọn "Dễ đọc" (#22): chữ lớn, tương phản cao, nhận thông báo khẩn (chỉ khi người dùng tự bật).
// HTML thuần + công tắc role="switch" (không MUI) vì nằm trong bảng "Thêm" và chân trang.
import React, { useEffect, useId, useState } from "react";
import { readA11yPrefs, saveA11yPrefs } from "../../lib/a11yPrefs";
import { pushAvailable } from "../../lib/pushClient";

function Switch({ id, label, hint, checked, onChange, disabled }) {
  return (
    <div className="pref-row">
      <span className="pref-copy">
        <span id={`${id}-label`} className="pref-label">{label}</span>
        {hint && <span id={`${id}-hint`} className="pref-hint">{hint}</span>}
      </span>
      <button type="button" role="switch" aria-checked={checked} aria-labelledby={`${id}-label`}
        aria-describedby={hint ? `${id}-hint` : undefined} disabled={disabled}
        className={`pref-switch${checked ? " on" : ""}`} onClick={() => onChange(!checked)}>
        <span aria-hidden="true" />
      </button>
    </div>
  );
}

function PushSwitch({ idPrefix }) {
  const [state, setState] = useState("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    import("../../lib/pushClient").then((m) => m.pushState()).then((s) => { if (alive) setState(s); }).catch(() => alive && setState("off"));
    return () => { alive = false; };
  }, []);

  const toggle = async (next) => {
    setBusy(true); setError("");
    try {
      const m = await import("../../lib/pushClient");
      setState(next ? await m.enablePush() : await m.disablePush());
    } catch {
      setError("Chưa bật được. Bạn kiểm tra mạng rồi thử lại.");
    } finally { setBusy(false); }
  };

  const hint = state === "denied"
    ? "Bạn đã chặn thông báo. Mở cài đặt trình duyệt → Quyền → Thông báo để cho phép lại."
    : "Chỉ báo tin khẩn: bão, lũ, cắt điện. Tắt lúc nào cũng được.";
  return (
    <>
      <Switch id={`${idPrefix}-push`} label="Nhận thông báo khẩn" hint={hint} checked={state === "on"}
        disabled={busy || state === "loading" || state === "denied"} onChange={toggle} />
      {error && <p role="alert" className="pref-error">{error}</p>}
    </>
  );
}

export default function DisplaySettings({ headingLevel = "h2", title = "Dễ đọc, dễ dùng" }) {
  const [prefs, setPrefs] = useState(readA11yPrefs);
  // Khối này có ở cả bảng "Thêm" và chân trang: id phải riêng cho từng chỗ
  const uid = useId().replace(/:/g, "");
  const H = headingLevel;
  useEffect(() => {
    const sync = () => setPrefs(readA11yPrefs());
    window.addEventListener("phutan:a11y", sync);
    return () => window.removeEventListener("phutan:a11y", sync);
  }, []);
  const update = (patch) => {
    const next = { ...prefs, ...patch };
    setPrefs(next); saveA11yPrefs(next);
    window.dispatchEvent(new Event("phutan:a11y"));
  };
  return (
    <section className="display-settings" aria-labelledby={`${uid}-title`}>
      <H id={`${uid}-title`} className="display-settings-title">{title}</H>
      <Switch id={`${uid}-large`} label="Chữ lớn" hint="Phóng to chữ trên mọi trang." checked={prefs.largeText} onChange={(v) => update({ largeText: v })} />
      <Switch id={`${uid}-contrast`} label="Tương phản cao" hint="Chữ đậm màu hơn, viền rõ hơn." checked={prefs.highContrast} onChange={(v) => update({ highContrast: v })} />
      {pushAvailable() && <PushSwitch idPrefix={uid} />}
    </section>
  );
}
