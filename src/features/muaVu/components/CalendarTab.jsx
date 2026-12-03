// Lịch thời vụ theo cây/con + nhắc việc theo các vụ của người dùng.
import React, { useMemo, useState } from "react";
import { Box, Paper, Typography, Stack, Chip, Button, Checkbox, Alert } from "@mui/material";
import EventIcon from "@mui/icons-material/Event";
import { CROPS, CROP_KEYS, seasonTasks, upcomingTasks, tasksToIcs, todayIso } from "../cropCalendar.js";
import { downloadText } from "../ledger.js";
import { updateSeason, friendlyError } from "../farmApi";
import { useGlobalToast } from "../../../contexts/ToastContext";

const STATUS = {
  done: { label: "Đã làm", color: "#15803d" },
  overdue: { label: "Quá hạn", color: "#b91c1c" },
  today: { label: "Hôm nay", color: "#c2410c" },
  soon: { label: "Sắp tới", color: "#b45309" },
  later: { label: "", color: "#64748b" },
};

const fmt = (iso) => iso.split("-").reverse().join("/");
const leftText = (t) => (t.status === "done" ? "" : t.left === 0 ? "hôm nay" : t.left > 0 ? `còn ${t.left} ngày` : `trễ ${-t.left} ngày`);

function TaskRow({ task, onToggle }) {
  const st = STATUS[task.status];
  return (
    <Box sx={{ display: "flex", gap: 1, alignItems: "flex-start", py: 1, borderBottom: "1px solid var(--color-border)" }}>
      {onToggle && <Checkbox checked={task.status === "done"} onChange={() => onToggle(task)} sx={{ p: 0.5 }} slotProps={{ input: { "aria-label": `Đã làm: ${task.title}` } }} />}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
          <Typography sx={{ fontWeight: 700, textDecoration: task.status === "done" ? "line-through" : "none" }}>{task.title}</Typography>
          {st.label && <Chip size="small" label={st.label} sx={{ bgcolor: st.color, color: "#fff", height: 20 }} />}
        </Stack>
        <Typography variant="body2" sx={{ color: "var(--color-text-subtle)" }}>{task.detail}</Typography>
        {task.seasonName && <Typography variant="caption" sx={{ color: "var(--color-text-subtle)" }}>Vụ: {task.seasonName}</Typography>}
      </Box>
      <Box sx={{ textAlign: "right", minWidth: 78 }}>
        <Typography variant="body2" sx={{ fontWeight: 700 }}>{task.due ? fmt(task.due) : `Ngày ${task.day >= 0 ? "+" : ""}${task.day}`}</Typography>
        <Typography variant="caption" sx={{ color: st.color }}>{task.due ? leftText(task) : ""}</Typography>
      </Box>
    </Box>
  );
}

export default function CalendarTab({ user, seasons, setSeasons, onGoToBook }) {
  const toast = useGlobalToast();
  const [cropKey, setCropKey] = useState("lua");
  const [seasonId, setSeasonId] = useState(null);
  const today = todayIso();
  const upcoming = useMemo(() => upcomingTasks(seasons, today, 14), [seasons, today]);
  const activeSeasons = seasons.filter((s) => !s.end_date || s.end_date >= today);
  const selectedSeason = activeSeasons.find((s) => s.id === seasonId) || null;
  const crop = CROPS[selectedSeason?.crop_key ?? cropKey];
  const month = Number(today.slice(5, 7));

  const toggle = async (task) => {
    const season = seasons.find((s) => s.id === task.seasonId);
    if (!season) return;
    const done = new Set(season.done_tasks || []);
    done.has(task.key) ? done.delete(task.key) : done.add(task.key);
    const next = [...done];
    setSeasons((list) => list.map((s) => (s.id === season.id ? { ...s, done_tasks: next } : s)));
    try {
      await updateSeason(season.id, { done_tasks: next });
    } catch (err) {
      setSeasons((list) => list.map((s) => (s.id === season.id ? season : s)));
      toast.show(friendlyError(err), "error");
    }
  };

  const exportIcs = (tasks, name) => {
    const pending = tasks.filter((t) => t.status !== "done" && t.left >= 0);
    if (!pending.length) { toast.show("Không còn việc nào sắp tới để thêm vào lịch", "info"); return; }
    downloadText(`nhac-viec-${name}.ics`, tasksToIcs(pending), "text/calendar;charset=utf-8");
  };

  return (
    <Box>
      {user && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3, mb: 3, bgcolor: "var(--color-surface)" }}>
          <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 1, flexWrap: "wrap", gap: 1 }}>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>🔔 Việc cần làm 2 tuần tới</Typography>
            {upcoming.length > 0 && <Button size="small" startIcon={<EventIcon />} onClick={() => exportIcs(upcoming, "2-tuan")}>Thêm vào lịch điện thoại</Button>}
          </Stack>
          {activeSeasons.length === 0 ? (
            <Alert severity="info" action={<Button size="small" onClick={onGoToBook}>Thêm vụ</Button>}>
              Thêm vụ trong Sổ mùa vụ để nhận lịch nhắc việc theo ngày sạ / ngày thả giống.
            </Alert>
          ) : upcoming.length === 0 ? (
            <Typography variant="body2" sx={{ color: "var(--color-text-subtle)" }}>Không có việc nào trong 2 tuần tới. 👍</Typography>
          ) : (
            upcoming.map((t) => <TaskRow key={`${t.seasonId}-${t.key}`} task={t} onToggle={toggle} />)
          )}
        </Paper>
      )}

      <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>📅 Lịch thời vụ</Typography>
      <Stack direction="row" spacing={1} sx={{ mb: 2, overflowX: "auto", pb: 0.5 }}>
        {CROP_KEYS.map((k) => (
          <Chip key={k} label={`${CROPS[k].emoji} ${CROPS[k].name}`} onClick={() => { setCropKey(k); setSeasonId(null); }}
            color={!selectedSeason && cropKey === k ? "primary" : "default"} sx={{ flexShrink: 0 }} />
        ))}
        {activeSeasons.map((s) => (
          <Chip key={s.id} variant="outlined" label={`📒 ${s.name}`} onClick={() => setSeasonId(s.id)}
            color={selectedSeason?.id === s.id ? "primary" : "default"} sx={{ flexShrink: 0 }} />
        ))}
      </Stack>

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3, bgcolor: "var(--color-surface)" }}>
        <Typography sx={{ fontWeight: 700 }}>{crop.emoji} {crop.name}</Typography>
        <Typography variant="body2" sx={{ color: "var(--color-text-subtle)", mb: 2 }}>{crop.seasons}</Typography>

        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(4, 1fr)", sm: "repeat(6, 1fr)", md: "repeat(12, 1fr)" }, gap: 0.75, mb: 2.5 }}>
          {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
            <Box key={m} sx={{
              p: 0.75, borderRadius: 1.5, minHeight: 58,
              bgcolor: m === month ? "var(--color-primary)" : "var(--color-background-alt)",
              color: m === month ? "var(--color-on-primary)" : "inherit",
            }}>
              <Typography variant="caption" sx={{ fontWeight: 800, display: "block" }}>Th {m}</Typography>
              <Typography sx={{ fontSize: 11, lineHeight: 1.25 }}>{crop.months[m]}</Typography>
            </Box>
          ))}
        </Box>

        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 1 }}>
          <Typography sx={{ fontWeight: 700 }}>
            {selectedSeason ? `Lịch của vụ "${selectedSeason.name}"` : `Các việc chính (tính từ ${crop.anchor.toLowerCase()})`}
          </Typography>
          {selectedSeason && (
            <Button size="small" startIcon={<EventIcon />} onClick={() => exportIcs(seasonTasks(selectedSeason, today), selectedSeason.name.replace(/[^\p{L}\p{N}]+/gu, "-"))}>
              Thêm cả vụ vào lịch
            </Button>
          )}
        </Stack>
        {(selectedSeason ? seasonTasks(selectedSeason, today) : crop.tasks).map((t) => (
          <TaskRow key={t.key} task={selectedSeason ? t : { ...t, status: "later" }} onToggle={selectedSeason ? toggle : null} />
        ))}
        <Typography variant="caption" sx={{ display: "block", mt: 1.5, color: "var(--color-text-subtle)" }}>
          Lịch mang tính tham khảo cho vùng Phú Tân; điều chỉnh theo giống, thời tiết và thông báo của trạm khuyến nông.
          {!user && " Đăng nhập và thêm vụ để có ngày cụ thể và nhắc việc."}
        </Typography>
      </Paper>
    </Box>
  );
}
