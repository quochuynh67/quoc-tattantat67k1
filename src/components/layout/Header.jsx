// src/components/layout/Header.jsx
// Desktop (≥ 769px): menu gọn một dòng – Trang chủ · Hôm nay · Tin tức · Chuyên mục ▾ · Tiện ích ▾ · Giải trí ▾ (#38).
// Điện thoại: điều hướng nằm ở BottomNav; nút ☰ trên header chỉ còn ở trang không có thanh dưới (admin…).
import React, { useState, useRef, useEffect, useCallback } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import ThemeToggle from "../ui/ThemeToggle";
import { useSiteSettings } from "../../contexts/SiteSettingsContext";
import { openTool, toolSectionsFor } from "../../lib/tools";
import { visibleSections } from "../../lib/navigation";
import ToolGroupList from "./ToolGroupList";
import logo96 from "../../assets/logo-67k1-96.webp";
import logo144 from "../../assets/logo-67k1-144.webp";

const linkClass = ({ isActive }) => (isActive ? "active" : "");

/** Nút mở bảng thả xuống: Esc / bấm ra ngoài để đóng, trả focus về nút. */
function NavDropdown({ id, label, active, wide = false, children, openId, setOpenId }) {
  const open = openId === id;
  const wrapRef = useRef(null);
  const triggerRef = useRef(null);
  const close = useCallback((returnFocus) => {
    setOpenId(null);
    if (returnFocus) triggerRef.current?.focus();
  }, [setOpenId]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) close(false); };
    const onKey = (e) => { if (e.key === "Escape") close(true); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open, close]);

  return (
    <div ref={wrapRef} className="tools-menu-wrap"
      onBlur={(e) => { if (open && wrapRef.current && !wrapRef.current.contains(e.relatedTarget) && e.relatedTarget) close(false); }}>
      <button ref={triggerRef} type="button" onClick={() => setOpenId(open ? null : id)}
        className={`tools-trigger ${open || active ? "active" : ""}`} aria-expanded={open} aria-controls={`${id}-panel`}>
        <span>{label}</span><span aria-hidden="true" className="tools-caret">▾</span>
      </button>
      {open && (
        <div id={`${id}-panel`} className={`tools-popover${wide ? "" : " tools-popover-narrow"}`} role="region" aria-label={label}>
          {children(() => close(false))}
        </div>
      )}
    </div>
  );
}

const Header = ({ showMobileMenu = true }) => {
  const [openId, setOpenId] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const { showOtherTab, visibleSectionSlugs } = useSiteSettings();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  // Đổi trang thì đóng mọi bảng
  useEffect(() => { setOpenId(null); setMobileMenuOpen(false); }, [pathname]);

  const submitSearch = (e) => {
    e.preventDefault();
    const q = searchText.trim();
    navigate(q ? `/tim-kiem?q=${encodeURIComponent(q)}` : "/tim-kiem");
    setSearchText("");
  };

  const sections = visibleSections(visibleSectionSlugs);
  const news = sections.find((s) => s.slug === "news");
  const otherSections = sections.filter((s) => s.slug !== "news");
  const pick = (url) => { setOpenId(null); setMobileMenuOpen(false); openTool(url, navigate); };
  const inSections = otherSections.some((s) => pathname === s.to);
  const toolUrls = (menu) => toolSectionsFor(menu).flatMap((g) => g.tools.map((t) => t.url));
  const inMenu = (menu) => toolUrls(menu).some((u) => u.startsWith("/") && u !== "/" && pathname.startsWith(u));

  return (
    <header className="site-header">
      <div className={`header container${showMobileMenu ? "" : " no-mobile-menu"}`}>
        <NavLink to="/" className="brand" aria-label="Về trang chủ">
          <span className="brand-mark" aria-hidden="true">
            <img src={logo96} srcSet={`${logo96} 2x, ${logo144} 3x`} width="48" height="48" alt="" />
          </span>
          <span className="brand-copy">
            <strong>Tất tần tật Phú Tân</strong>
            <small>An Giang · 67K1</small>
          </span>
        </NavLink>

        {showMobileMenu && (
          <button type="button" className="mobile-menu-button" onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen} aria-controls="site-nav" aria-label={mobileMenuOpen ? "Đóng menu" : "Mở menu"}>
            <span /> <span /> <span />
          </button>
        )}

        <nav id="site-nav" aria-label="Menu chính" className={`nav ${mobileMenuOpen ? "is-open" : ""}`}>
          <NavLink to="/" end className={linkClass}>Trang chủ</NavLink>
          <NavLink to="/phu-tan-hom-nay" className={linkClass}><span aria-hidden="true">☀️ </span>Hôm nay</NavLink>
          {news && <NavLink to={news.to} className={linkClass}>{news.label}</NavLink>}

          {/* Điện thoại (menu ☰ ở trang không có thanh dưới): liệt kê thẳng các mục */}
          {otherSections.map((s) => (
            <NavLink key={s.slug} to={s.to} className={`nav-mobile-only ${pathname === s.to ? "active" : ""}`}>{s.label}</NavLink>
          ))}

          {otherSections.length > 0 && (
            <div className="nav-desktop-only">
              <NavDropdown id="nav-sections" label="Chuyên mục" active={inSections} openId={openId} setOpenId={setOpenId}>
                {(close) => (
                  <ul className="nav-dropdown-list">
                    {otherSections.map((s) => (
                      <li key={s.slug}>
                        <NavLink to={s.to} onClick={close} className={linkClass}><span aria-hidden="true">{s.icon}</span> {s.label}</NavLink>
                      </li>
                    ))}
                  </ul>
                )}
              </NavDropdown>
            </div>
          )}

          {showOtherTab && (
            <>
              <NavDropdown id="nav-tools" label="Tiện ích" wide active={inMenu("tienich")} openId={openId} setOpenId={setOpenId}>
                {() => (
                  <>
                    <div className="tools-popover-head"><div><strong>Tiện ích</strong><small>Dịch vụ và công cụ cho bà con</small></div></div>
                    <ToolGroupList sections={toolSectionsFor("tienich")} onPick={pick} />
                  </>
                )}
              </NavDropdown>
              <NavDropdown id="nav-fun" label="Giải trí" wide active={inMenu("giaitri")} openId={openId} setOpenId={setOpenId}>
                {() => (
                  <>
                    <div className="tools-popover-head"><div><strong>Giải trí</strong><small>Trò chơi và công cụ sáng tạo</small></div></div>
                    <ToolGroupList sections={toolSectionsFor("giaitri")} onPick={pick} />
                  </>
                )}
              </NavDropdown>
            </>
          )}
        </nav>
        <form className="header-search" role="search" onSubmit={submitSearch}>
          <input type="search" name="q" value={searchText} onChange={(e) => setSearchText(e.target.value)}
            placeholder="Tìm: pho, cho noi…" aria-label="Tìm trên trang" enterKeyHint="search" maxLength={100} />
          <button type="submit" aria-label="Tìm">🔍</button>
        </form>
        <NavLink to="/tim-kiem" className="header-search-mobile" aria-label="Tìm kiếm"><span aria-hidden="true">🔍</span></NavLink>
        <ThemeToggle />
      </div>
    </header>
  );
};

export default Header;
