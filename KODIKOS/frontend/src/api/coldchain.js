import client from "./client";
import { MOCK_BENCHMARK, MOCK_QUEUE, MOCK_ROOMS } from "../mocks/coldchainMock";

const USE_MOCK = false;

export async function fetchHealth() {
  if (USE_MOCK) return { status: "ok", mqtt_connected: false, wokwi_live: false };
  const { data } = await client.get("/api/health");
  return data;
}

export async function fetchRooms() {
  if (USE_MOCK) return MOCK_ROOMS;
  const { data } = await client.get("/api/rooms");
  return data;
}

export async function fetchRoomLots(roomId) {
  const { data } = await client.get(`/api/rooms/${roomId}/lots`);
  return data;
}

export async function fetchRoomReadings(roomId, { from, to, limit = 500 } = {}) {  const params = { limit };
  if (from) params.from = from;
  if (to) params.to = to;
  const { data } = await client.get(`/api/rooms/${roomId}/readings`, { params });
  return data;
}

export async function fetchRoomExcursions(roomId, { limit = 5 } = {}) {
  const { data } = await client.get(`/api/rooms/${roomId}/excursions`, { params: { limit } });
  return data;
}

export async function triggerRoomExcursion(roomId) {
  const { data } = await client.post(`/api/rooms/${roomId}/excursion`);
  return data;
}

export async function setFeedPaused(paused) {
  const { data } = await client.post("/api/demo/feed", { paused });
  return data;
}

export async function resetRoom(roomId) {
  const { data } = await client.post(`/api/rooms/${roomId}/reset`);
  return data;
}

export async function fetchDispatchQueue() {
  if (USE_MOCK) return MOCK_QUEUE;
  const { data } = await client.get("/api/dispatch-queue");
  return data;
}

export async function createLot(payload) {
  const { data } = await client.post("/api/lots", payload);
  return data;
}

export async function fetchOrders({ status = "all", limit = 50 } = {}) {
  const { data } = await client.get("/api/orders", { params: { status, limit } });
  return data;
}

export async function createOrder(payload) {
  const { data } = await client.post("/api/orders", payload);
  return data;
}

export async function approveOrder(orderId, actor) {
  const { data } = await client.post(`/api/orders/${orderId}/approve`, { actor });
  return data;
}

export async function rejectOrder(orderId, actor, reason) {
  const { data } = await client.post(`/api/orders/${orderId}/reject`, { actor, reason });
  return data;
}

export async function fetchBenchmark() {
  if (USE_MOCK) return MOCK_BENCHMARK;
  const { data } = await client.get("/api/benchmark");
  return data;
}

export async function fetchAlerts({ status = "open", limit = 50 } = {}) {
  const { data } = await client.get("/api/alerts", { params: { status, limit } });
  return data;
}

export async function acknowledgeAlert(alertId, actor) {
  const { data } = await client.post(`/api/alerts/${alertId}/ack`, { actor });
  return data;
}
