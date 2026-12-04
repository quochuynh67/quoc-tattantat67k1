// Danh bạ xã cho người dân: tìm không dấu, lọc nhóm/ấp, gọi – Zalo – chỉ đường, bản đồ, in/xuất PDF.
// Dùng ở /danh-ba và tab "Danh bạ" của /phu-tan-hom-nay.
import React, { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  Box, Chip, InputAdornment, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import PrintIcon from "@mui/icons-material/Print";
import ViewListIcon from "@mui/icons-material/ViewList";
import MapIcon from "@mui/icons-material/Map";
import { AppButton, ContentCard, EmptyState, ErrorState, LoadingSkeleton } from "../../../components/ui";
import { CATEGORIES, CATEGORY_BY_KEY, FALLBACK_ENTRIES, filterEntries, groupEntries, listHamlets, formatPhone, friendlyDirectoryError } from "../directoryLogic.js";
import { getCachedDirectory, loadPublicDirectory } from "../directoryApi";
import EntryActions from "./EntryActions";
import "./directoryPrint.css";

const DirectoryMap = lazy(() => import("./DirectoryMap"));

function useDirectory() {
  const [state, setState] = useState(() => ({ items: getCachedDirectory(), error: "" }));
  const load = useCallback(() => {
    let alive = true;
    setState({ items: null, error: "" });
    loadPublicDirectory()
      .then((items) => { if (alive) setState({ items, error: "" }); })
      .catch((e) => { if (alive) setState({ items: null, error: friendlyDirectoryError(e) }); });
    return () => { alive = false; };
  }, []);
  useEffect(() => (getCachedDirectory() ? undefined : load()), [load]);
  return { ...state, reload: load };
}

function EntryCard({ e }) {
  const cat = CATEGORY_BY_KEY[e.category] || CATEGORY_BY_KEY.other;
  return (
    <ContentCard title={e.name} icon={cat.icon} headingLevel="h4"
      action={e.is_sample ? <Chip size="small" color="warning" variant="outlined" label="Chưa xác nhận" /> : null}>
      <Stack spacing={0.5} sx={{ mb: 1.5, fontSize: "var(--text-body)", color: "var(--color-text)" }}>
        {e.contact_person && <span>👤 {e.contact_person}</span>}
        {e.address && <span>📍 {e.address}{e.hamlet && !e.address.includes(e.hamlet) ? ` (${e.hamlet})` : ""}</span>}
        {!e.address && e.hamlet && <span>📍 {e.hamlet}</span>}
        {e.working_hours && <span>🕘 {e.working_hours}</span>}
        {e.note && <span style={{ color: "var(--color-text-subtle)" }}>{e.note}</span>}
      </Stack>
      <EntryActions entry={e} />
    </ContentCard>
  );
}

/** Bảng in (A4) gắn thẳng vào <body>: chỉ hiện khi in. */
function PrintSheet({ groups, filterLabel }) {
  const stamp = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
  return createPortal(
    <div id="directory-print-root">
      <h1>Danh bạ xã Phú Tân</h1>
      <p className="dp-meta">{filterLabel} · In lúc {stamp} · tattantat67k1.web.app/danh-ba</p>
      {groups.map((g) => (
        <section key={g.key}>
          <h2>{g.label}</h2>
          <table>
            <thead><tr><th style={{ width: "34%" }}>Tên</th><th style={{ width: "18%" }}>Điện thoại</th><th>Địa chỉ · Giờ làm việc · Ghi chú</th></tr></thead>
            <tbody>
              {g.items.map((e) => (
                <tr key={e.id}>
                  <td>{e.name}{e.contact_person ? ` – ${e.contact_person}` : ""}</td>
                  <td className="dp-phone">{formatPhone(e.phone)}{e.zalo && e.zalo !== e.phone ? <div>Zalo {formatPhone(e.zalo)}</div> : null}</td>
                  <td>{[e.address || e.hamlet, e.working_hours, e.note].filter(Boolean).join(" · ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>,
    document.body,
  );
}

export default function DirectoryPanel({ initialQuery = "" }) {
  const { items: loaded, error, reload } = useDirectory();
  // Lỗi tải: vẫn hiện các số khẩn cấp/tổng đài để bà con gọi được
  const items = error ? FALLBACK_ENTRIES : loaded;
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState("");
  const [hamlet, setHamlet] = useState("");
  const [view, setView] = useState("list");

  const hamlets = useMemo(() => listHamlets(items || []), [items]);
  const shown = useMemo(() => filterEntries(items || [], { query, category, hamlet }), [items, query, category, hamlet]);
  const groups = useMemo(() => groupEntries(shown), [shown]);
  const counts = useMemo(() => Object.fromEntries(CATEGORIES.map((c) => [c.key, (items || []).filter((e) => e.category === c.key).length])), [items]);
  const filterLabel = [category && CATEGORY_BY_KEY[category]?.label, hamlet && `Ấp/khóm ${hamlet}`, query && `Tìm "${query}"`].filter(Boolean).join(" · ") || "Tất cả";

  const print = () => {
    const done = () => { document.body.classList.remove("printing-directory"); window.removeEventListener("afterprint", done); };
    document.body.classList.add("printing-directory");
    window.addEventListener("afterprint", done);
    window.print();
  };

  if (!items) return <LoadingSkeleton rows={4} height={96} />;

  return (
    <Box>
      {error && <ErrorState sx={{ mb: 2 }} onRetry={reload}
        message="Chưa tải được danh bạ đầy đủ của xã, đang hiện các số khẩn cấp và tổng đài. Bấm thử lại sau ít phút." />}
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mb: 1.5 }}>
        <TextField fullWidth value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm: tram y te, truong, ap Phu Huu, 0912…"
          slotProps={{
            htmlInput: { "aria-label": "Tìm trong danh bạ (gõ có dấu hay không dấu đều được)", type: "search", style: { fontSize: 16 } },
            input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> },
          }} />
        {hamlets.length > 0 && (
          <TextField select value={hamlet} onChange={(e) => setHamlet(e.target.value)} label="Ấp / khóm" sx={{ minWidth: 180 }}>
            <MenuItem value="">Tất cả ấp</MenuItem>
            {hamlets.map((h) => <MenuItem key={h} value={h}>{h}</MenuItem>)}
          </TextField>
        )}
      </Stack>

      <Stack direction="row" role="group" aria-label="Lọc theo nhóm" sx={{ flexWrap: "wrap", gap: 1, mb: 1.5 }}>
        <Chip label={`Tất cả (${items.length})`} color={!category ? "primary" : "default"} onClick={() => setCategory("")} aria-pressed={!category} sx={{ minHeight: 36, fontSize: 15 }} />
        {CATEGORIES.filter((c) => counts[c.key]).map((c) => (
          <Chip key={c.key} label={`${c.icon} ${c.label} (${counts[c.key]})`} color={category === c.key ? "primary" : "default"}
            onClick={() => setCategory(category === c.key ? "" : c.key)} aria-pressed={category === c.key} sx={{ minHeight: 36, fontSize: 15 }} />
        ))}
      </Stack>

      <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 1, mb: 2 }}>
        <ToggleButtonGroup exclusive size="small" value={view} onChange={(_, v) => v && setView(v)} aria-label="Cách xem">
          <ToggleButton value="list" sx={{ minHeight: 44, px: 2 }}><ViewListIcon sx={{ mr: 0.5 }} />Danh sách</ToggleButton>
          <ToggleButton value="map" sx={{ minHeight: 44, px: 2 }}><MapIcon sx={{ mr: 0.5 }} />Bản đồ</ToggleButton>
        </ToggleButtonGroup>
        <AppButton variant="outlined" startIcon={<PrintIcon />} onClick={print} disabled={!shown.length}>In / lưu PDF</AppButton>
      </Stack>

      {shown.length === 0 ? (
        <EmptyState compact={false} icon="🔎" title={items.length ? "Không tìm thấy" : "Danh bạ đang được cập nhật"}
          description={items.length ? "Thử gõ ít chữ hơn hoặc bỏ bớt bộ lọc." : "UBND xã đang cung cấp số điện thoại các cơ quan, trường học và ấp. Trường hợp khẩn cấp gọi 113, 114, 115."}
          action={items.length ? <AppButton onClick={() => { setQuery(""); setCategory(""); setHamlet(""); }}>Xem tất cả</AppButton> : null} />
      ) : view === "map" ? (
        <Suspense fallback={<LoadingSkeleton rows={1} height={400} />}><DirectoryMap entries={shown} /></Suspense>
      ) : (
        <Stack spacing={3}>
          {groups.map((g) => (
            <Box key={g.key} component="section" aria-labelledby={`dir-${g.key}`}>
              <Typography id={`dir-${g.key}`} component="h3" sx={{ fontWeight: 800, fontSize: "var(--text-title)", color: "var(--color-primary)", mb: 1 }}>
                {g.icon} {g.label}
              </Typography>
              <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
                {g.items.map((e) => <EntryCard key={e.id} e={e} />)}
              </Box>
            </Box>
          ))}
        </Stack>
      )}
      <PrintSheet groups={groups} filterLabel={filterLabel} />
    </Box>
  );
}
