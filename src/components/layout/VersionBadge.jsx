import React, { useState } from "react";

// "2026-12-02T17:30:00+07:00" -> "02/12/2026 17:30" (đã là giờ Việt Nam lúc build)
const formatBuildTime = (iso) => {
  const [date, time] = iso.split("T");
  const [y, m, d] = date.split("-");
  return `${d}/${m}/${y} ${time.slice(0, 5)}`;
};

// Màu kế thừa từ nơi đặt badge nên chạy được cả sáng/tối
export default function VersionBadge() {
  const [open, setOpen] = useState(false);
  const builtAt = formatBuildTime(__BUILD_TIME__);

  return (
    <div style={{ fontSize: "0.75rem", lineHeight: 1.6, color: "inherit" }}>
      <button className="version-badge-button"
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title="Thông tin phiên bản"
        style={{
          font: "inherit",
          color: "inherit",
          background: "transparent",
          border: "1px solid currentColor",
          borderRadius: "999px",
          padding: "4px 10px",
          opacity: 0.75,
          cursor: "pointer",
        }}
      >
        v{__APP_VERSION__} · {__APP_COMMIT__} · {builtAt}
      </button>
      {open && (
        <div style={{ marginTop: "6px", overflowWrap: "anywhere" }}>
          <div>Phiên bản: v{__APP_VERSION__}</div>
          <div>Mã commit: {__APP_COMMIT__}</div>
          <div>Thời điểm build: {builtAt} (giờ Việt Nam)</div>
          <div>Môi trường: {import.meta.env.MODE} · {window.location.hostname}</div>
        </div>
      )}
    </div>
  );
}
