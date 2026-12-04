import { useCallback, useEffect, useState } from "react";
import {
  approveOrder,
  createLot,
  createOrder,
  fetchBenchmark,
  fetchDispatchQueue,
  fetchHealth,
  fetchOrders,
  fetchRooms,
  rejectOrder,
  resetRoom,
  setFeedPaused,
  triggerRoomExcursion,
} from "../api/coldchain";

export function useColdChain(pollMs = 2500) {
  const [health, setHealth] = useState({ status: "connecting", mqtt_connected: false, wokwi_live: false });
  const [rooms, setRooms] = useState([]);
  const [queue, setQueue] = useState([]);
  const [orders, setOrders] = useState([]);
  const [benchmark, setBenchmark] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refreshAll = useCallback(async () => {
    try {
      const [h, r, q, o] = await Promise.all([
        fetchHealth(),
        fetchRooms(),
        fetchDispatchQueue(),
        fetchOrders(),
      ]);
      setHealth(h);
      setRooms(r);
      setQueue(q);
      setOrders(o);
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

  const handleExcursion = async (roomId) => {
    await triggerRoomExcursion(roomId);
    await refreshAll();
  };

  const handleReset = async (roomId) => {
    await resetRoom(roomId);
    await refreshAll();
  };

  const handleFeed = async (paused) => {
    await setFeedPaused(paused);
    await refreshAll();
  };

  const handleCreateLot = async (payload) => {
    const lot = await createLot(payload);
    await refreshAll();
    return lot;
  };

  const handleProposeOrder = async (payload) => {
    const order = await createOrder(payload);
    await refreshAll();
    return order;
  };

  const handleApproveOrder = async (orderId, actor) => {
    const order = await approveOrder(orderId, actor);
    await refreshAll();
    return order;
  };

  const handleRejectOrder = async (orderId, actor, reason) => {
    const order = await rejectOrder(orderId, actor, reason);
    await refreshAll();
    return order;
  };

  return {
    health,
    rooms,
    queue,
    orders,
    benchmark,
    loading,
    error,
    refreshAll,
    handleExcursion,
    handleReset,
    handleFeed,
    handleCreateLot,
    handleProposeOrder,
    handleApproveOrder,
    handleRejectOrder,
  };
}
