// Privacy-safe monitoring adapter. It is intentionally inert until an approved
// provider/DSN is configured; errors never leave the browser by default.
export const monitoringEnabled = Boolean((import.meta.env.VITE_SENTRY_DSN || "").trim());

export function initMonitoring() {
  return monitoringEnabled;
}

export function captureMonitoringError(_error: unknown, _context: Record<string, unknown> = {}) {
  // Provider integration is opt-in and must be added without personal payloads.
  return false;
}
