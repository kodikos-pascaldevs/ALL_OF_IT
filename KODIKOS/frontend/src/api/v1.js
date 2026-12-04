import axios from "axios";

function normalizeBaseUrl(rawUrl) {
  const base = (rawUrl || "http://localhost:8000").trim().replace(/\/+$/, "");
  return base.replace(/\/api(?:\/v1)?$/i, "");
}

const api = axios.create({
  baseURL: normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL),
  timeout: 5000,
  headers: { "Content-Type": "application/json" },
});

export function extractApiError(err, fallback = "Request failed") {
  if (!err?.response) {
    return {
      isNetworkError: true,
      status: 0,
      detail: err?.message || "Unable to reach SmartStock backend",
    };
  }
  const { status, data } = err.response;
  const detail =
    typeof data?.detail === "string"
      ? data.detail
      : data?.code
      ? `${status} ${data.code}`
      : `${status} ${fallback}`;
  return { isNetworkError: false, status, detail };
}

export async function checkHealth() {
  try {
    const { data } = await api.get("/api/health", { timeout: 3000 });
    return {
      online: true,
      ...data,
      telemetry_source:
        data.telemetry_source || (data.wokwi_live ? "Wokwi MQTT" : "Simulator"),
    };
  } catch {
    return {
      online: false,
      telemetry_source: "Offline dataset",
    };
  }
}

export async function fetchCrops() {
  const { data } = await api.get("/api/crops");
  return data;
}

export async function fetchRooms() {
  const { data } = await api.get("/api/rooms");
  return data;
}

function toPythonIso(ts) {
  if (!ts) return ts;
  return String(ts).replace(/Z$/i, "+00:00");
}

export async function fetchRoomReadings(roomId, { from, to, limit = 200 } = {}) {
  const params = { limit };
  if (from) params.from = toPythonIso(from);
  if (to) params.to = toPythonIso(to);
  const { data } = await api.get(`/api/rooms/${encodeURIComponent(roomId)}/readings`, { params });
  return data;
}

export async function fetchRoomExcursions(roomId, { limit = 20 } = {}) {
  const { data } = await api.get(`/api/rooms/${encodeURIComponent(roomId)}/excursions`, {
    params: { limit },
  });
  return data;
}

export async function fetchAlerts({ status = "open", limit = 50 } = {}) {
  const { data } = await api.get("/api/alerts", { params: { status, limit } });
  return data;
}

export async function acknowledgeAlert(alertId, actor) {
  const { data } = await api.post(`/api/alerts/${alertId}/ack`, { actor });
  return data;
}

export async function fetchDispatchQueue() {
  const { data } = await api.get("/api/dispatch-queue");
  return data;
}

export async function fetchLots() {
  const { data } = await api.get("/api/lots");
  return data;
}

export async function createLot(payload) {
  const { data } = await api.post("/api/lots", payload);
  return data;
}

export async function holdLot(lotId, payload) {
  const { data } = await api.post(`/api/lots/${encodeURIComponent(lotId)}/hold`, payload);
  return data;
}

export async function releaseLot(lotId, payload) {
  const { data } = await api.post(`/api/lots/${encodeURIComponent(lotId)}/release`, payload);
  return data;
}

export async function writeOffLot(lotId, payload) {
  const { data } = await api.post(`/api/lots/${encodeURIComponent(lotId)}/write-off`, payload);
  return data;
}

export async function fetchOrders({ status = "all", limit = 50 } = {}) {
  const { data } = await api.get("/api/orders", { params: { status, limit } });
  return data;
}

export async function createOrder(payload) {
  const { data } = await api.post("/api/orders", payload);
  return data;
}

export async function approveOrder(orderId, actor) {
  const { data } = await api.post(`/api/orders/${orderId}/approve`, { actor });
  return data;
}

export async function rejectOrder(orderId, actor, reason) {
  const { data } = await api.post(`/api/orders/${orderId}/reject`, { actor, reason });
  return data;
}

export async function fetchBenchmark() {
  const { data } = await api.get("/api/benchmark");
  return data;
}

export default api;
