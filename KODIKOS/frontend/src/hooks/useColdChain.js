import { useCallback, useEffect, useState } from "react";
import {
  createLot,
  dispatchLot,
  fetchBenchmark,
  fetchDispatchQueue,
  fetchHealth,
  fetchRooms,
  resetRoom,
  sendRoomCommand,
  triggerRoomExcursion,
} from "../api/coldchain";

export function useColdChain(pollMs = 2500) {
  const [health, setHealth] = useState({ status: "connecting", mqtt_connected: false, wokwi_live: false });
  const [rooms, setRooms] = useState([]);
  const [queue, setQueue] = useState([]);
  const [benchmark, setBenchmark] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refreshAll = useCallback(async () => {
    try {
      const [h, r, q] = await Promise.all([
        fetchHealth(),
        fetchRooms(),
        fetchDispatchQueue(),
      ]);
      setHealth(h);
      setRooms(r);
      setQueue(q);
      setError("");
    } catch (err) {
      setError(err.message || "Backend connection failed");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadBenchmark = useCallback(async () => {
    try {
      const data = await fetchBenchmark();
      setBenchmark(data);
    } catch {
      // Handled via error banner if backend is unreachable
    }
  }, []);

  useEffect(() => {
    refreshAll();
    loadBenchmark();
    const timer = setInterval(refreshAll, pollMs);
    return () => clearInterval(timer);
  }, [refreshAll, loadBenchmark, pollMs]);

  const handleCommand = async (roomId, payload) => {
    await sendRoomCommand(roomId, payload);
    await refreshAll();
  };

  const handleExcursion = async (roomId) => {
    await triggerRoomExcursion(roomId);
    await refreshAll();
  };

  const handleReset = async (roomId) => {
    await resetRoom(roomId);
    await refreshAll();
  };

  const handleCreateLot = async (payload) => {
    const lot = await createLot(payload);
    await refreshAll();
    return lot;
  };

  const handleDispatchLot = async (lotId) => {
    const res = await dispatchLot(lotId);
    await refreshAll();
    return res;
  };

  return {
    health,
    rooms,
    queue,
    benchmark,
    loading,
    error,
    refreshAll,
    handleCommand,
    handleExcursion,
    handleReset,
    handleCreateLot,
    handleDispatchLot,
  };
}
