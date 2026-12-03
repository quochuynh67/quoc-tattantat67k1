// Ba nút của một mục danh bạ: Gọi, Zalo, Chỉ đường (chỉ hiện nút có dữ liệu).
import React from "react";
import { Stack } from "@mui/material";
import PhoneIcon from "@mui/icons-material/Phone";
import ChatIcon from "@mui/icons-material/Chat";
import DirectionsIcon from "@mui/icons-material/Directions";
import { AppButton } from "../../../components/ui";
import { telHref, zaloHref, directionsHref, formatPhone } from "../directoryLogic.js";

export default function EntryActions({ entry, compact = false }) {
  const tel = telHref(entry.phone);
  const zalo = zaloHref(entry);
  const dir = directionsHref(entry);
  const size = compact ? "small" : "medium";
  return (
    <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1 }}>
      {tel && (
        <AppButton size={size} variant="contained" startIcon={<PhoneIcon />} href={tel} aria-label={`Gọi ${entry.name}: ${formatPhone(entry.phone)}`}>
          {formatPhone(entry.phone)}
        </AppButton>
      )}
      {zalo && (
        <AppButton size={size} variant="outlined" startIcon={<ChatIcon />} href={zalo} target="_blank" rel="noopener noreferrer" aria-label={`Nhắn Zalo ${entry.name}`}>
          Zalo
        </AppButton>
      )}
      {dir && (
        <AppButton size={size} variant="outlined" startIcon={<DirectionsIcon />} href={dir} target="_blank" rel="noopener noreferrer" aria-label={`Chỉ đường đến ${entry.name}`}>
          Chỉ đường
        </AppButton>
      )}
    </Stack>
  );
}
