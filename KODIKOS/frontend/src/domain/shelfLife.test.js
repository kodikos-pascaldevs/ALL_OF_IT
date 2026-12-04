// Tests for the pure shelf-life engine the UI renders.
//
// The UI never recomputes the backend's number when online: it shows the
// backend's `safe_days_remaining` and derives the 5-part "why" breakdown around
// it. These tests pin that contract, plus the FEFO status policy, because a wrong
// status class silently changes which lot the queue tells a manager to ship.

import { describe, expect, it } from "vitest";

import {
  classifyStatus,
  computeBackendLifeComponents,
  fTemp,
} from "./shelfLife";

const PROFILE = { base_days: 18.0, source_note: "demo" };

describe("fTemp (offline Q10 temperature factor)", () => {
  it("is 1 inside the crop's safe band", () => {
    expect(fTemp(2, { t_min: 0, t_max: 4, q10: 2 })).toBe(1);
    expect(fTemp(0, { t_min: 0, t_max: 4, q10: 2 })).toBe(1);
    expect(fTemp(4, { t_min: 0, t_max: 4, q10: 2 })).toBe(1);
  });

  it("doubles per 10 C above the maximum when q10 is 2", () => {
    expect(fTemp(14, { t_min: 0, t_max: 4, q10: 2 })).toBeCloseTo(2, 5);
    expect(fTemp(24, { t_min: 0, t_max: 4, q10: 2 })).toBeCloseTo(4, 5);
  });

  it("adds a linear penalty below the minimum", () => {
    expect(fTemp(-2, { t_min: 0, t_max: 4, q10: 2 })).toBeCloseTo(1.3, 5);
  });
});

describe("computeBackendLifeComponents", () => {
  it("reproduces the backend 5-component breakdown from a lot record", () => {
    const lot = {
      intake_quality_score: 0.9,
      pre_arrival_delay_hours: 10,
      days_in_storage: 3,
      excursion_penalty_days: 1,
      safe_days_remaining: 10,
    };

    const c = computeBackendLifeComponents(lot, PROFILE);

    expect(c.base_life).toBe(18);
    // quality: B * (1 - s) = 18 * 0.1
    expect(c.quality_loss).toBe(1.8);
    // delay: hours * 0.18 = 10 * 0.18
    expect(c.delay_loss).toBe(1.8);
    expect(c.storage_loss).toBe(3);
    expect(c.temperature_loss).toBe(1);
    // The backend value is shown verbatim, never re-derived.
    expect(c.remaining_days).toBe(10);
    expect(c.source_note).toBe("demo");
  });

  it("trusts the backend remaining days over any local recomputation", () => {
    const lot = {
      intake_quality_score: 0.9,
      pre_arrival_delay_hours: 0,
      days_in_storage: 0,
      excursion_penalty_days: 0,
      safe_days_remaining: 2.4,
    };

    const c = computeBackendLifeComponents(lot, PROFILE);

    expect(c.remaining_days).toBe(2.4);
  });

  it("falls back to sane defaults when fields are missing", () => {
    const c = computeBackendLifeComponents({}, undefined);

    expect(c.base_life).toBe(18);
    expect(c.quality_loss).toBe(1.8); // 18 * (1 - 0.9)
    expect(c.remaining_days).toBe(0);
    expect(c.source_note).toContain("not a published");
  });
});

describe("classifyStatus (FEFO status policy)", () => {
  it("marks zero or negative remaining life as EXPIRED", () => {
    expect(classifyStatus(0)).toBe("EXPIRED");
    expect(classifyStatus(-1)).toBe("EXPIRED");
  });

  it("marks a lot that cannot survive transit plus margin as CRITICAL", () => {
    // default: transit 18 h -> 0.75 d, +1 d margin -> max(2.5, 1.75) = 2.5
    expect(classifyStatus(2.5)).toBe("CRITICAL");
    expect(classifyStatus(2.4)).toBe("CRITICAL");
  });

  it("marks a lot just above critical as WARNING, and comfortable lots OK", () => {
    expect(classifyStatus(2.6)).toBe("WARNING");
    expect(classifyStatus(5.5)).toBe("WARNING");
    expect(classifyStatus(5.6)).toBe("OK");
  });

  it("moves a lot between classes when the transit time changes (FR-15)", () => {
    // 2.9 d left: WARNING for a short trip, CRITICAL for a 48 h trip.
    expect(classifyStatus(2.9, 18)).toBe("WARNING");
    expect(classifyStatus(2.9, 48)).toBe("CRITICAL");
  });
});
