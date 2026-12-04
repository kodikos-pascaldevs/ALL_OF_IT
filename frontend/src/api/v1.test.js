// Tests for the API client: the contract between the UI and the backend.
//
// This is the layer that silently breaks when a route moves (it did: the UI used
// to call POST /lots/{id}/dispatch, which the P0 backend removed in favour of the
// orders flow). Pinning the exact URL and payload here means a future rename fails
// a test instead of failing a demo.

import { beforeEach, describe, expect, it, vi } from "vitest";

// Hoisted so the axios factory below can close over the same spies.
const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock("axios", () => ({
  default: {
    create: () => ({ get, post }),
  },
}));

import {
  approveOrder,
  createOrder,
  extractApiError,
  fetchLots,
  fetchOrders,
  holdLot,
  rejectOrder,
  releaseLot,
  writeOffLot,
} from "./v1";

beforeEach(() => {
  get.mockReset();
  post.mockReset();
});

describe("extractApiError", () => {
  it("flags a network error and keeps the message", () => {
    const parsed = extractApiError(new Error("Network Error"));

    expect(parsed.isNetworkError).toBe(true);
    expect(parsed.status).toBe(0);
    expect(parsed.detail).toBe("Network Error");
  });

  it("uses the backend's {detail} string when present", () => {
    const parsed = extractApiError({
      response: { status: 409, data: { code: "LOT_EXPIRED", detail: "Lot is expired." } },
    });

    expect(parsed.isNetworkError).toBe(false);
    expect(parsed.status).toBe(409);
    expect(parsed.detail).toBe("Lot is expired.");
  });

  it("falls back to the {code} when there is no detail", () => {
    const parsed = extractApiError({ response: { status: 409, data: { code: "ORDER_STALE" } } });

    expect(parsed.detail).toBe("409 ORDER_STALE");
  });

  it("falls back to status + caller message when the body is empty", () => {
    const parsed = extractApiError({ response: { status: 500, data: {} } }, "Dispatch failed");

    expect(parsed.detail).toBe("500 Dispatch failed");
  });
});

describe("order lifecycle endpoints", () => {
  it("lists orders with status and limit as query params", async () => {
    get.mockResolvedValue({ data: [] });

    await fetchOrders({ status: "all", limit: 50 });

    expect(get).toHaveBeenCalledWith("/api/orders", { params: { status: "all", limit: 50 } });
  });

  it("proposes an order with POST /api/orders", async () => {
    post.mockResolvedValue({ data: { order_id: 1, status: "PENDING" } });
    const payload = {
      lot_ids: ["LOT-101"],
      buyer_code: "B-03",
      truck: "T-01",
      planned_date: "2026-12-05",
      transit_h: 18,
      proposed_by: "M. Manager (demo)",
    };

    await createOrder(payload);

    expect(post).toHaveBeenCalledWith("/api/orders", payload);
  });

  it("approves by order id as a named actor", async () => {
    post.mockResolvedValue({ data: { order_id: 7, status: "APPROVED" } });

    await approveOrder(7, "M. Manager (demo)");

    expect(post).toHaveBeenCalledWith("/api/orders/7/approve", { actor: "M. Manager (demo)" });
  });

  it("rejects with a reason and an actor", async () => {
    post.mockResolvedValue({ data: { order_id: 7, status: "REJECTED" } });

    await rejectOrder(7, "M. Manager (demo)", "truck unavailable");

    expect(post).toHaveBeenCalledWith("/api/orders/7/reject", {
      actor: "M. Manager (demo)",
      reason: "truck unavailable",
    });
  });
});

describe("lot lifecycle endpoints", () => {
  it("URL-encodes the lot id so a stray character cannot break the path", async () => {
    post.mockResolvedValue({ data: {} });

    await holdLot("LOT 1/2", { reason: "inspection" });

    expect(post).toHaveBeenCalledWith("/api/lots/LOT%201%2F2/hold", { reason: "inspection" });
  });

  it("releases and writes off against the same encoded lot path", async () => {
    post.mockResolvedValue({ data: {} });

    await releaseLot("LOT-101", {});
    await writeOffLot("LOT-101", { kg: 10, reason: "spoiled", actor: "Amina" });

    expect(post).toHaveBeenNthCalledWith(1, "/api/lots/LOT-101/release", {});
    expect(post).toHaveBeenNthCalledWith(2, "/api/lots/LOT-101/write-off", {
      kg: 10,
      reason: "spoiled",
      actor: "Amina",
    });
  });

  it("reads lots from GET /api/lots", async () => {
    get.mockResolvedValue({ data: [] });

    await fetchLots();

    expect(get).toHaveBeenCalledWith("/api/lots");
  });
});
