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

/** A duration in seconds, phrased the way an operator would say it. */
export function formatAge(seconds) {
  if (seconds === null || seconds === undefined) return "no reading yet";
  if (seconds < 60) return `${Math.round(seconds)} s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min`;
  return `${Math.floor(seconds / 3600)} h`;
}
