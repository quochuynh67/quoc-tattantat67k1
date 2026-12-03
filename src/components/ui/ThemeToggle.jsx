// src/components/ui/ThemeToggle.jsx – simple toggle button
import React from "react";
// IconButton only: MUI Tooltip pulls Popper + @popperjs/core into the startup bundle (#20); native title instead
import IconButton from "@mui/material/IconButton";
import DarkModeIcon from "@mui/icons-material/DarkMode";
import LightModeIcon from "@mui/icons-material/LightMode";
import { useTheme } from "../../hooks/useTheme";

const ThemeToggle = () => {
  const { isDark, toggleTheme } = useTheme();
  const label = isDark ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối";

  return (
    <IconButton
      className="theme-toggle-button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      size="small"
    >
      {isDark ? <LightModeIcon fontSize="small" /> : <DarkModeIcon fontSize="small" />}
    </IconButton>
  );
};

export default ThemeToggle;
