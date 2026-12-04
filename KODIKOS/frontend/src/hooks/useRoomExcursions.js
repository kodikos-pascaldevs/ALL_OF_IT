import { useEffect, useState } from "react";
import { fetchRoomExcursions } from "../api/coldchain";

/**
 * Fetch one room's excursion records and refresh them on a poll.
 *
 * Same rule as the readings hook: a failed request is surfaced as an error, never
 * rendered as "no excursions" — an empty log and an unreachable log are different
 * statements about a cold room.
 */
export function useRoomExcursions(roomId, pollMs = 5000) {
  const [excursions, setExcursions] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const data = await fetchRoomExcursions(roomId, { limit: 5 });
        if (!cancelled) {
          setExcursions(data);
          setError("");
        }
      } catch (err) {
        if (!cancelled) setError(err.message || "Excursion log unavailable");
      }
    };

    load();
    const timer = setInterval(load, pollMs);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [roomId, pollMs]);

  return { excursions, error };
}
