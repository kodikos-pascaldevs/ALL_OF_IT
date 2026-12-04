export function formatDzd(value) {
  return `${Number(value || 0).toLocaleString("en-US")} DZD`;
}

export function formatKg(value) {
  return `${Number(value || 0).toLocaleString("en-US")} kg`;
}

export function formatTime(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}
