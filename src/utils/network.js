// src/utils/network.js – detect a constrained connection (Data Saver or 2G/3G) to avoid prefetching media.

/** @param {{ saveData?: boolean, effectiveType?: string } | undefined} connection */
export function isConstrainedConnection(connection) {
  if (!connection) return false;
  if (connection.saveData) return true;
  return ["slow-2g", "2g", "3g"].includes(connection.effectiveType);
}

export function isSlowNetwork() {
  return typeof navigator !== "undefined" && isConstrainedConnection(navigator.connection);
}
