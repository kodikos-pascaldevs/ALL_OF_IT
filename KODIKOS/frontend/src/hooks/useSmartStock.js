import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  acknowledgeAlert as apiAcknowledgeAlert,
  approveOrder as apiApproveOrder,
  checkHealth,
  createLot as apiCreateLot,
  createOrder as apiCreateOrder,
  extractApiError,
  fetchAlerts,
  fetchBenchmark,
  fetchCrops,
  fetchLots,
  fetchOrders,
  fetchRoomExcursions,
  fetchRoomReadings,
  fetchRooms,
  holdLot as apiHoldLot,
  releaseLot as apiReleaseLot,
  rejectOrder as apiRejectOrder,
  writeOffLot as apiWriteOffLot,
} from "../api/v1";
import {
  classifyStatus,
  computeBackendLifeComponents,
  computeLifeComponents,
} from "../domain/shelfLife";
import seedDataset from "../offline/dataset.json";

function formatReadingTs(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return ts;
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
}

function normalizeCropsMap(cropsMap) {
  if (!cropsMap || typeof cropsMap !== "object") return seedDataset.crop_profiles;
  return Object.entries(cropsMap).map(([key, c]) => ({
    key,
    name: key,
    optimal_temp_c: c.optimal_temp_c,
    t_min: null,
    t_max: null,
    base_days: c.base_shelf_life_days,
    temp_sensitivity: c.temp_sensitivity,
    price_per_kg_dzd: c.price_per_kg_dzd,
    kg_per_m3: c.kg_per_m3,
    source_note: c.source_note,
  }));
}

// Until hosted auth lands (TASK-37) the demo supplies a name. The backend still
// refuses an anonymous approval, so this is a deliberate demo identity, not a bypass.
const DEMO_MANAGER = "M. Manager (demo)";
const DEMO_CLERK = "Shift Clerk (demo)";

function actorForRole(role) {
  return role === "clerk" ? DEMO_CLERK : DEMO_MANAGER;
}

// Backend OrderRecord -> the shape the pages render. The backend id is the source
// of truth so approve/reject address the real order.
function mapOrder(o) {
  return {
    id: o.order_id,
    lot_ids: o.lot_ids,
    buyer_code: o.buyer_code,
    truck: o.truck,
    planned_date: o.planned_date,
    transit_h: o.transit_h,
    status: o.status,
    proposed_by: o.proposed_by,
    approved_by: o.approved_by,
    approved_at: o.approved_at,
    rejected_by: o.rejected_by,
    rejection_reason: o.rejection_reason,
  };
}

// The loading record. The SHA-256 + QR are TASK-41/42; until then the hash is an
// explicit placeholder so nobody mistakes it for a real integrity proof.
function buildCertificate(order) {
  return {
    id: `CERT-DZ-${order.order_id}`,
    order_id: order.order_id,
    lot_ids: order.lot_ids,
    sha256: `pending-sha256-${order.order_id}`,
    issued_at: order.approved_at || new Date().toISOString(),
    received_by: null,
    received_at: null,
    from_backend: true,
  };
}

// The timeline is derived from the lot record. It is NOT the tamper-evident event
// log (TASK-27/28, not built): `ref` is a human-readable reference, never a hash.
function buildLotEvents(lot) {
  const events = [];
  if (lot.received_at) {
    events.push({
      id: `${lot.lot_id}-received`,
      ts: lot.received_at,
      type: "LOT_RECEIVED",
      actor: lot.supplier || "intake",
      ref: `room ${lot.room_id}`,
    });
  }
  if (Number(lot.excursion_penalty_days) > 0) {
    events.push({
      id: `${lot.lot_id}-excursion`,
      ts: lot.received_at || "",
      type: "EXCURSION_PENALTY",
      actor: "system",
      ref: `-${lot.excursion_penalty_days} d penalty`,
    });
  }
  if (lot.status === "HELD" && lot.held_at) {
    events.push({
      id: `${lot.lot_id}-held`,
      ts: lot.held_at,
      type: "LOT_HELD",
      actor: "manager",
      ref: lot.hold_reason || "held for inspection",
    });
  }
  if (lot.status === "DISPATCHED" && lot.dispatched_at) {
    events.push({
      id: `${lot.lot_id}-dispatched`,
      ts: lot.dispatched_at,
      type: "DISPATCH_APPROVED",
      actor: "manager",
      ref: "approved dispatch order",
    });
  }
  return events;
}

function assignSlotIndices(lots, rooms) {
  const byRoom = new Map();
  for (const l of lots) {
    if (l.state !== "IN_STORAGE" && l.state !== "HELD") continue;
    if (!byRoom.has(l.room_id)) byRoom.set(l.room_id, []);
    byRoom.get(l.room_id).push(l);
  }

  const slotMap = new Map();
  for (const [roomId, roomLots] of byRoom.entries()) {
    const room = rooms.find((r) => r.id === roomId);
    const cap = room?.capacity_m3 || 100;
    let cursor = 0;
    for (const l of roomLots) {
      if (Array.isArray(l.slot_indices) && l.slot_indices.length > 0) {
        slotMap.set(l.id, l.slot_indices);
        continue;
      }
      const count = Math.max(1, Math.min(24 - cursor, Math.round((l.volume_m3 / cap) * 24)));
      const indices = [];
      for (let i = 0; i < count && cursor < 24; i += 1) {
        indices.push(cursor);
        cursor += 1;
      }
      slotMap.set(l.id, indices);
    }
  }
  return slotMap;
}

export function useSmartStock({ enabled = true } = {}) {
  const [health, setHealth] = useState({ online: false, telemetry_source: "Offline dataset" });
  const [role, setRole] = useState("manager"); // manager | clerk | anonymous
  const [transitH, setTransitH] = useState(18);
  const [roomFilter, setRoomFilter] = useState("ALL");
  const [selectedRoomId, setSelectedRoomId] = useState("ROOM-1");
  const [readingsRange, setReadingsRange] = useState("24h");

  const [cropProfiles, setCropProfiles] = useState(seedDataset.crop_profiles);
  const [rawRooms, setRawRooms] = useState(seedDataset.rooms);
  const [readingsByRoom, setReadingsByRoom] = useState({});
  const [excursionsByRoom, setExcursionsByRoom] = useState({});
  const [lots, setLots] = useState(seedDataset.lots);
  const [alerts, setAlerts] = useState(seedDataset.alerts);
  const [orders, setOrders] = useState(seedDataset.orders);
  const [certificates, setCertificates] = useState(seedDataset.certificates);
  const [losses, setLosses] = useState(seedDataset.losses);
  const [benchmark, setBenchmark] = useState(seedDataset.benchmark);
  const [lastCheckedSec, setLastCheckedSec] = useState(0);

  const wasOnlineRef = useRef(false);

  const loadRoomHistory = useCallback(async (roomId, range = "24h") => {
    if (!roomId) return;
    const hours = range === "7d" ? 24 * 7 : 24;
    const fromIso = new Date(Date.now() - hours * 3600 * 1000)
      .toISOString()
      .replace(/Z$/, "+00:00");
    try {
      const [readings, excursions] = await Promise.all([
        fetchRoomReadings(roomId, { from: fromIso, limit: 200 }),
        fetchRoomExcursions(roomId, { limit: 20 }),
      ]);
      setReadingsByRoom((prev) => ({
        ...prev,
        [roomId]: readings.map((pt) => ({
          ...pt,
          ts_raw: pt.ts,
          ts: formatReadingTs(pt.ts),
        })),
      }));
      setExcursionsByRoom((prev) => ({
        ...prev,
        [roomId]: excursions.map((ex) => ({
          ...ex,
          id: ex.excursion_id,
        })),
      }));
    } catch {
      // Non-fatal: room view still renders current telemetry
    }
  }, []);

  const syncFromBackend = useCallback(
    async (activeRoomId, range) => {
      const [cropsMap, backendRooms, backendLots, backendAlerts, backendOrders] = await Promise.all([
        fetchCrops(),
        fetchRooms(),
        fetchLots(),
        fetchAlerts({ status: "open", limit: 50 }),
        fetchOrders({ status: "all", limit: 50 }),
      ]);

      setCropProfiles(normalizeCropsMap(cropsMap));

      const normalizedRooms = backendRooms.map((r) => ({
        ...r,
        id: r.room_id,
        crop_group: r.crop,
        rh: r.humidity_pct,
      }));
      setRawRooms(normalizedRooms);

      const normalizedLots = backendLots.map((l) => ({
        ...l,
        id: l.lot_id,
        crop_key: l.crop,
        supplier_code: l.supplier,
        quantity_kg: l.weight_kg,
        intake_score: l.intake_quality_score,
        delay_hours: l.pre_arrival_delay_hours,
        elapsed_days: l.days_in_storage,
        temp_loss_days: l.excursion_penalty_days,
        remaining_days: l.safe_days_remaining,
        state: l.status,
        unconfirmed: Boolean(l.estimate_unconfirmed),
        events: buildLotEvents(l),
      }));
      setLots(normalizedLots);

      setAlerts(
        backendAlerts.map((a) => ({
          ...a,
          id: a.alert_id,
        }))
      );

      // Orders come from the backend, which owns the lifecycle. A PENDING order
      // moves no lot; an APPROVED one already moved them. We never invent orders
      // from dispatched lots here - the order log is the record.
      setOrders(backendOrders.map(mapOrder));

      // Certificates are still a client-side view of approved orders. The real
      // SHA-256 + QR are TASK-41/42; keep any receipt a human already confirmed.
      setCertificates((prev) => {
        const receivedByOrder = new Map(
          prev.filter((c) => c.received_at).map((c) => [c.order_id, c])
        );
        return backendOrders
          .filter((o) => o.status === "APPROVED")
          .map((o) => {
            const cert = buildCertificate(o);
            const prior = receivedByOrder.get(o.order_id);
            return prior
              ? { ...cert, received_by: prior.received_by, received_at: prior.received_at }
              : cert;
          });
      });

      const targetRooms = activeRoomId
        ? [activeRoomId, ...normalizedRooms.map((r) => r.id).filter((id) => id !== activeRoomId)]
        : normalizedRooms.map((r) => r.id);

      await Promise.all(
        targetRooms.map((id) => loadRoomHistory(id, id === activeRoomId ? range : "24h"))
      );
    },
    [loadRoomHistory]
  );

  const refreshHealth = useCallback(async () => {
    const h = await checkHealth();
    setHealth(h);
    setLastCheckedSec(0);

    if (h.online) {
      try {
        if (!wasOnlineRef.current) {
          // Clear offline seed orders/certificates when transitioning to live backend
          setOrders([]);
          setCertificates([]);
          wasOnlineRef.current = true;
          fetchBenchmark()
            .then((b) => setBenchmark(b))
            .catch(() => {});
        }
        await syncFromBackend(selectedRoomId, readingsRange);
      } catch {
        // Keep last state if a single poll request failed
      }
    } else if (wasOnlineRef.current) {
      wasOnlineRef.current = false;
      setCropProfiles(seedDataset.crop_profiles);
      setRawRooms(seedDataset.rooms);
      setLots(seedDataset.lots);
      setAlerts(seedDataset.alerts);
      setOrders(seedDataset.orders);
      setCertificates(seedDataset.certificates);
      setLosses(seedDataset.losses);
      setBenchmark(seedDataset.benchmark);
    }
  }, [readingsRange, selectedRoomId, syncFromBackend]);

  useEffect(() => {
    if (!enabled) return;
    refreshHealth();
    const onFocus = () => refreshHealth();
    window.addEventListener("focus", onFocus);
    const timer = setInterval(() => setLastCheckedSec((s) => s + 2), 2000);
    return () => {
      window.removeEventListener("focus", onFocus);
      clearInterval(timer);
    };
  }, [enabled, refreshHealth]);

  // Poll live backend telemetry & alerts every 4s while online
  useEffect(() => {
    if (!enabled || !health.online) return;
    const poll = setInterval(() => {
      syncFromBackend(selectedRoomId, readingsRange).catch(() => {});
    }, 4000);
    return () => clearInterval(poll);
  }, [enabled, health.online, readingsRange, selectedRoomId, syncFromBackend]);

  // Reload room history immediately when selected room or range changes while online
  useEffect(() => {
    if (enabled && health.online && selectedRoomId) {
      loadRoomHistory(selectedRoomId, readingsRange);
    }
  }, [enabled, health.online, selectedRoomId, readingsRange, loadRoomHistory]);

  const offline = !health.online;

  // Derived or backend-provided room view
  const rooms = useMemo(() => {
    return rawRooms.map((r) => {
      const readings_24h = readingsByRoom[r.id] ?? r.readings_24h ?? [];
      const excursions = excursionsByRoom[r.id] ?? r.excursions ?? [];
      if (!offline && typeof r.used_m3 === "number") {
        return { ...r, readings_24h, excursions };
      }
      const activeLots = lots.filter(
        (l) => l.room_id === r.id && (l.state === "IN_STORAGE" || l.state === "HELD")
      );
      const used_m3 = Number(activeLots.reduce((sum, l) => sum + l.volume_m3, 0).toFixed(1));
      const available_m3 = Number(Math.max(0, r.capacity_m3 - used_m3).toFixed(1));
      const occupancy_pct = Number(((used_m3 / r.capacity_m3) * 100).toFixed(1));
      return {
        ...r,
        used_m3,
        available_m3,
        occupancy_pct,
        readings_24h,
        excursions,
      };
    });
  }, [rawRooms, lots, offline, readingsByRoom, excursionsByRoom]);

  // Enrich lots with 5-component breakdown, status_class, and heatmap slots
  const enrichedLots = useMemo(() => {
    const slotMap = assignSlotIndices(lots, rooms);
    return lots.map((lot) => {
      const profile = cropProfiles.find((c) => c.key === lot.crop_key) || cropProfiles[0];
      const room = rooms.find((r) => r.id === lot.room_id);
      const roomStatus = room ? room.status : "LIVE";
      const components = offline
        ? computeLifeComponents(lot, profile, roomStatus)
        : computeBackendLifeComponents(lot, profile);
      const status_class = classifyStatus(components.remaining_days, transitH);
      return {
        ...lot,
        components,
        remaining_days: components.remaining_days,
        status_class,
        unconfirmed: offline ? roomStatus === "STALE" : Boolean(lot.unconfirmed),
        slot_indices: slotMap.get(lot.id) || lot.slot_indices || [],
      };
    });
  }, [lots, cropProfiles, rooms, transitH, offline]);

  // Queue: IN_STORAGE lots sorted by remaining_days asc, value_dzd desc, id asc
  const queue = useMemo(() => {
    const candidates = enrichedLots
      .filter((l) => l.state === "IN_STORAGE")
      .sort(
        (a, b) =>
          a.remaining_days - b.remaining_days ||
          b.value_dzd - a.value_dzd ||
          a.id.localeCompare(b.id)
      );
    return candidates.map((l, idx) => ({
      ...l,
      rank: idx + 1,
      blocked: l.status_class === "EXPIRED",
      why: `base ${l.components.base_life} − quality ${l.components.quality_loss} − delay ${l.components.delay_loss} − storage ${l.components.storage_loss} − temperature ${l.components.temperature_loss}`,
    }));
  }, [enrichedLots]);

  const heldLots = useMemo(
    () => enrichedLots.filter((l) => l.state === "HELD"),
    [enrichedLots]
  );

  // Write handlers
  const acknowledgeAlert = async (alertId, actor = "M. Manager") => {
    if (offline || role !== "manager") return { ok: false, detail: "Unauthorized or offline" };
    try {
      await apiAcknowledgeAlert(alertId, actor);
      await syncFromBackend(selectedRoomId, readingsRange);
      return { ok: true };
    } catch (err) {
      const parsed = extractApiError(err, "Could not acknowledge alert");
      return { ok: false, detail: parsed.detail };
    }
  };

  const createLot = async (payload) => {
    if (offline) return { ok: false, detail: "Offline dataset — writes disabled" };
    if (role !== "clerk" && role !== "manager") return { ok: false, detail: "401 Unauthorized" };

    try {
      const created = await apiCreateLot({
        crop: payload.crop_key,
        room_id: payload.room_id,
        supplier: payload.supplier_code,
        weight_kg: Number(payload.quantity_kg),
        intake_quality_score: Number(payload.intake_score),
        pre_arrival_delay_hours: Number(payload.delay_hours),
      });
      await syncFromBackend(selectedRoomId, readingsRange);
      return { ok: true, lot: created };
    } catch (err) {
      const parsed = extractApiError(err, "Could not create lot");
      return { ok: false, detail: parsed.detail };
    }
  };

  const holdLot = async (lotId, reason) => {
    if (offline || role === "anonymous") return { ok: false, detail: "Unauthorized or offline" };
    if (!reason?.trim()) return { ok: false, detail: "A hold must include a reason." };
    try {
      await apiHoldLot(lotId, { reason, actor: actorForRole(role) });
      await syncFromBackend(selectedRoomId, readingsRange);
      return { ok: true };
    } catch (err) {
      return { ok: false, detail: extractApiError(err, "Could not hold the lot").detail };
    }
  };

  const releaseLot = async (lotId) => {
    if (offline || role !== "manager") return { ok: false, detail: "Unauthorized or offline" };
    try {
      await apiReleaseLot(lotId, { actor: actorForRole(role) });
      await syncFromBackend(selectedRoomId, readingsRange);
      return { ok: true };
    } catch (err) {
      return { ok: false, detail: extractApiError(err, "Could not release the lot").detail };
    }
  };

  const writeOffLot = async (lotId, kg, reason) => {
    if (offline || role !== "manager") return { ok: false, detail: "403 NOT_ALLOWED" };
    const amount = Number(kg);
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, detail: "Enter a write-off amount of at least 1 kg." };
    }
    try {
      await apiWriteOffLot(lotId, { kg: amount, reason, actor: actorForRole(role) });
      await syncFromBackend(selectedRoomId, readingsRange);
      return { ok: true };
    } catch (err) {
      return { ok: false, detail: extractApiError(err, "Could not record the write-off").detail };
    }
  };

  const proposeOrder = async ({ lot_ids, buyer_code, truck, planned_date, reason_if_out_of_order }) => {
    if (offline) return { ok: false, detail: "Offline dataset — writes disabled" };
    if (role !== "manager") return { ok: false, detail: "403 NOT_ALLOWED" };
    const selected = queue.filter((l) => lot_ids.includes(l.id));
    if (selected.length === 0) {
      return { ok: false, detail: "Select at least one lot in storage." };
    }
    if (selected.some((l) => l.blocked)) {
      return { ok: false, detail: "409 LOT_EXPIRED: expired lots cannot be proposed" };
    }
    const maxSelectedR = Math.max(...selected.map((l) => l.remaining_days));
    const skipped = queue.filter(
      (l) => !l.blocked && !lot_ids.includes(l.id) && l.remaining_days < maxSelectedR
    );
    if (skipped.length > 0 && !reason_if_out_of_order?.trim()) {
      return { ok: false, detail: `409 REASON_REQUIRED: skipped ${skipped.map((s) => s.id).join(", ")}` };
    }
    // The backend owns the order lifecycle: this creates a real PENDING order and
    // moves no lot (FR-17). reason_if_out_of_order stays a client-side justification.
    try {
      const created = await apiCreateOrder({
        lot_ids,
        buyer_code,
        truck,
        planned_date,
        transit_h: transitH,
        proposed_by: actorForRole(role),
      });
      await syncFromBackend(selectedRoomId, readingsRange);
      return { ok: true, order: mapOrder(created) };
    } catch (err) {
      const parsed = extractApiError(err, "Could not propose the order");
      return { ok: false, detail: parsed.detail };
    }
  };

  const approveOrder = async (orderId) => {
    if (offline) return { ok: false, detail: "Offline dataset" };
    if (role === "anonymous") return { ok: false, detail: "401 Unauthorized" };
    if (role !== "manager") return { ok: false, detail: "403 NOT_ALLOWED — managers only" };

    // The backend is the only path that dispatches: it re-checks every lot and
    // refuses an anonymous or stale approval (FR-18, FR-21).
    try {
      const approved = await apiApproveOrder(orderId, actorForRole(role));
      const cert = buildCertificate(approved);
      await syncFromBackend(selectedRoomId, readingsRange);
      return { ok: true, certificate: cert };
    } catch (err) {
      const parsed = extractApiError(err, "Dispatch failed");
      return { ok: false, detail: parsed.detail };
    }
  };

  const rejectOrder = async (orderId, reason) => {
    if (offline || role !== "manager" || !reason?.trim()) {
      return { ok: false, detail: "A named manager and a reason are required." };
    }
    try {
      await apiRejectOrder(orderId, actorForRole(role), reason.trim());
      await syncFromBackend(selectedRoomId, readingsRange);
      return { ok: true };
    } catch (err) {
      return { ok: false, detail: extractApiError(err, "Reject failed").detail };
    }
  };

  const confirmReceipt = (certId) => {
    if (offline) return;
    setCertificates((prev) =>
      prev.map((c) =>
        c.id === certId ? { ...c, received_by: "buyer@receiver", received_at: new Date().toISOString() } : c
      )
    );
  };

  return {
    health,
    offline,
    datasetName: seedDataset.dataset_name,
    seed: seedDataset.seed,
    role,
    setRole,
    transitH,
    setTransitH,
    roomFilter,
    setRoomFilter,
    selectedRoomId,
    setSelectedRoomId,
    readingsRange,
    setReadingsRange,
    loadRoomHistory,
    rooms,
    cropProfiles,
    lots: enrichedLots,
    queue,
    heldLots,
    alerts,
    orders,
    certificates,
    losses,
    benchmark,
    lastCheckedSec,
    refreshHealth,
    acknowledgeAlert,
    createLot,
    holdLot,
    releaseLot,
    writeOffLot,
    proposeOrder,
    approveOrder,
    rejectOrder,
    confirmReceipt,
  };
}
