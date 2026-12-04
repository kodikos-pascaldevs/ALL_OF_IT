import { useEffect, useState } from "react";
import { fetchRoomReadings } from "../api/coldchain";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Fetch the last 24 h of readings for one room and refresh them on a poll.
 *
 * The chart is decorative but the data is not: if the request fails, the caller
 * gets an error string and must show "history unavailable" rather than a flat line
 * that looks like a healthy room.
 */
export function useRoomReadings(roomId, pollMs = 5000) {
  const [readings, setReadings] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const from = new Date(Date.now() - DAY_MS).toISOString();
        const data = await fetchRoomReadings(roomId, { from, limit: 1000 });
        if (!cancelled) {
          setReadings(data);
          setError("");
        }
      } catch (err) {
        if (!cancelled) setError(err.message || "History unavailable");
      }
    };

    load();
    const timer = setInterval(load, pollMs);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [roomId, pollMs]);

  return { readings, error };
}
