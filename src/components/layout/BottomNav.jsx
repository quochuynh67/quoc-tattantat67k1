// Thanh điều hướng dưới cho điện thoại (< 769px, #38): Trang chủ · Hôm nay · Tin tức · Vlog · Thêm.
// "Thêm" mở bảng <dialog> gốc của trình duyệt: có sẵn bẫy focus, Esc để đóng, trả focus về nút.
// HTML + CSS thuần (không MUI) vì nằm trong JS khởi động của mọi trang (#20).
import React, { useEffect, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useSiteSettings } from "../../contexts/SiteSettingsContext";
import { bottomNavItems, isInMoreMenu, visibleSections } from "../../lib/navigation";
import { openTool, toolSectionsFor } from "../../lib/tools";
import ToolGroupList from "./ToolGroupList";
import DisplaySettings from "./DisplaySettings";

export default function BottomNav() {
  const { visibleSectionSlugs, canExplore, showOtherTab } = useSiteSettings();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const dialogRef = useRef(null);
  const [open, setOpen] = useState(false);

  const items = bottomNavItems({ visibleSectionSlugs, canExplore });
  const moreActive = isInMoreMenu(pathname, items);
  const sections = visibleSections(visibleSectionSlugs).filter((s) => !items.some((it) => it.to === s.to));

  const close = () => dialogRef.current?.close();
  const openMore = () => {
    const d = dialogRef.current;
    if (!d) return;
    if (typeof d.showModal === "function") d.showModal(); else d.setAttribute("open", "");
    setOpen(true);
  };

  // Đổi trang (bấm một link trong bảng) thì đóng bảng
  useEffect(() => { if (dialogRef.current?.open) dialogRef.current.close(); }, [pathname]);

  const pick = (url) => { close(); openTool(url, navigate); };

  return (
    <>
      <nav className="bottom-nav" aria-label="Điều hướng nhanh">
        <ul>
          {items.map((it) => (
            <li key={it.key}>
              {it.to ? (
                <NavLink to={it.to} end={it.end} className={({ isActive }) => `bottom-nav-item${isActive ? " active" : ""}`}>
                  <span className="bottom-nav-icon" aria-hidden="true">{it.icon}</span>
                  <span className="bottom-nav-label">{it.label}</span>
                </NavLink>
              ) : (
                <button type="button" className={`bottom-nav-item${moreActive || open ? " active" : ""}`}
                  onClick={openMore} aria-haspopup="dialog" aria-expanded={open} aria-controls="bottom-nav-more">
                  <span className="bottom-nav-icon" aria-hidden="true">{it.icon}</span>
                  <span className="bottom-nav-label">{it.label}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      </nav>

      <dialog id="bottom-nav-more" ref={dialogRef} className="bottom-sheet" aria-labelledby="bottom-sheet-title"
        onClose={() => setOpen(false)}
        onClick={(e) => { if (e.target === dialogRef.current) close(); /* bấm vào nền mờ */ }}>
        <div className="bottom-sheet-inner">
          <div className="tools-popover-head">
            <div><strong id="bottom-sheet-title">Tất cả mục</strong><small>Chuyên mục, tiện ích và giải trí</small></div>
            <button type="button" onClick={close} aria-label="Đóng">✕</button>
          </div>

          <section className="tools-group">
              <h2>📚 Chuyên mục & gửi bài</h2>
              <ul className="bottom-sheet-links">
                {sections.map((s) => (
                  <li key={s.slug}>
                    <NavLink to={s.to} onClick={close} className={({ isActive }) => (isActive ? "active" : "")}>
                      <span aria-hidden="true">{s.icon}</span> {s.label}
                    </NavLink>
                  </li>
                ))}
                <li>
                  <NavLink to="/submit" onClick={close} className={({ isActive }) => (isActive ? "active" : "")}>
                    <span aria-hidden="true">✍️</span> Gửi bài / video
                  </NavLink>
                </li>
              </ul>
            </section>

          {showOtherTab && (
            <>
              <ToolGroupList sections={toolSectionsFor("tienich")} onPick={pick} headingLevel="h2" />
              <h2 className="bottom-sheet-group-title">Giải trí</h2>
              <ToolGroupList sections={toolSectionsFor("giaitri")} onPick={pick} headingLevel="h3" />
            </>
          )}

          <DisplaySettings headingLevel="h2" />
        </div>
      </dialog>
    </>
  );
}
