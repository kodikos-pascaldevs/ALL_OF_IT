import { useCallback, useEffect, useState } from "react";
import { fetchAlerts } from "../api/coldchain";

/**
 * Fetch the open alert log and refresh it on a poll.
 *
 * A failed request is surfaced as an error, never as "no alerts": an empty alert
 * log and an unreachable alert log are different statements about a cold room.
 */
export function useAlerts(pollMs = 5000) {
  const [alerts, setAlerts] = useState([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await fetchAlerts({ status: "open" });
      setAlerts(data);
      setError("");
    } catch (err) {
      setError(err.message || "Alert log unavailable");
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, pollMs);
    return () => clearInterval(timer);
  }, [load, pollMs]);

  return { alerts, error, refresh: load };
}
