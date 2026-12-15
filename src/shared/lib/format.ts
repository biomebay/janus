import { m } from "../../paraglide/messages"

export const formatBytes = (bytes?: number | null) => {
  if (bytes == null) return "—";
  if (bytes >= 1024 ** 3) return m.unit_gb({ value: (bytes / 1024 ** 3).toFixed(2) });
  if (bytes >= 1024 ** 2) return m.unit_mb({ value: (bytes / 1024 ** 2).toFixed(1) });
  if (bytes >= 1024) return m.unit_kb({ value: (bytes / 1024).toFixed(0) });
  return m.unit_b({ value: String(bytes) });
};

export const formatEta = (seconds?: number | null) => {
  if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) return null;
  const s = Math.ceil(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
