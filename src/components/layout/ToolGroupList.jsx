// Danh sách tiện ích theo nhóm, dùng chung cho popover "Tiện ích"/"Giải trí" (desktop) và bảng "Thêm" (điện thoại).
// HTML + CSS thuần, không MUI: nằm trong JS khởi động của mọi trang (#20).
import React from "react";

export default function ToolGroupList({ sections, onPick, headingLevel = "h3" }) {
  const H = headingLevel;
  return (
    <div className="tools-groups">
      {sections.map((group) => (
        <section key={group.section} className="tools-group">
          <H>{group.section}</H>
          <div className="tools-list">
            {group.tools.map((tool) => {
              const comingSoon = !tool.url || tool.url === "#";
              return (
                <button key={tool.id} type="button" onClick={() => onPick(tool.url)} disabled={comingSoon} className="tool-item">
                  <span className="tool-item-icon" style={{ background: tool.gradient }} aria-hidden="true">{tool.icon}</span>
                  <span className="tool-item-copy">
                    <strong>{tool.label}</strong>
                    <small>{comingSoon ? "Sắp ra mắt" : tool.tagline}</small>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
