// Pure Shelf-Life Engine & FEFO Status Policy

export function fTemp(tempC, profile) {
  const { t_min, t_max, q10 } = profile;
  if (tempC > t_max) return Math.pow(q10, (tempC - t_max) / 10);
  if (tempC < t_min) return 1 + 0.15 * (t_min - tempC);
  return 1;
}

export function computeLifeComponents(lot, profile, roomStatus) {
  const B = profile.base_days;
  const s = lot.intake_score;
  const d = lot.delay_hours;

  const qualityLoss = (B * (1 - s)) / 2;
  const delayLoss = (d / 24) * fTemp(28, profile);
  const storageLoss = lot.elapsed_days;
  // Pessimistic adjustment when sensor is stale
  const tempLoss = roomStatus === "STALE" ? lot.temp_loss_days + 0.5 : lot.temp_loss_days;

  const rawR = Math.max(0, B - qualityLoss - delayLoss - storageLoss - tempLoss);
  const dispR = Number(rawR.toFixed(1));

  const parts = [
    { key: "quality_loss", val: Number(qualityLoss.toFixed(1)) },
    { key: "delay_loss", val: Number(delayLoss.toFixed(1)) },
    { key: "storage_loss", val: Number(storageLoss.toFixed(1)) },
    { key: "temperature_loss", val: Number(tempLoss.toFixed(1)) },
  ];
  const baseDisp = Number(B.toFixed(1));
  const sumLosses = parts.reduce((acc, p) => acc + p.val, 0);
  const expectedLosses = Number((baseDisp - dispR).toFixed(1));
  const residual = Number((expectedLosses - sumLosses).toFixed(1));

  if (Math.abs(residual) > 0 && rawR > 0) {
    let maxIdx = 0;
    for (let i = 1; i < parts.length; i++) {
      if (parts[i].val > parts[maxIdx].val) maxIdx = i;
    }
    parts[maxIdx].val = Number(Math.max(0, parts[maxIdx].val + residual).toFixed(1));
  }

  return {
    base_life: baseDisp,
    quality_loss: parts[0].val,
    delay_loss: parts[1].val,
    storage_loss: parts[2].val,
    temperature_loss: parts[3].val,
    remaining_days: dispR,
    source_note: profile.source_note,
  };
}

/**
 * Compute 5-component breakdown matching backend app/domain/shelf_life.py:
 * starting_life = max(2.0, B * s - 0.18 * delay_hours)
 * remaining = max(0, starting_life - days_in_storage - excursion_penalty_days)
 */
export function computeBackendLifeComponents(lot, profile) {
  const B = Number(profile?.base_days ?? 18.0);
  const s = Number(lot.intake_quality_score ?? lot.intake_score ?? 0.9);
  const d = Number(lot.pre_arrival_delay_hours ?? lot.delay_hours ?? 0);
  const storageLoss = Number(lot.days_in_storage ?? lot.elapsed_days ?? 0);
  const tempLoss = Number(lot.excursion_penalty_days ?? lot.temp_loss_days ?? 0);
  const remaining = Number(lot.safe_days_remaining ?? lot.remaining_days ?? 0);

  const qualityLoss = Number((B * (1 - s)).toFixed(1));
  const delayLoss = Number((d * 0.18).toFixed(1));

  return {
    base_life: Number(B.toFixed(1)),
    quality_loss: qualityLoss,
    delay_loss: delayLoss,
    storage_loss: Number(storageLoss.toFixed(1)),
    temperature_loss: Number(tempLoss.toFixed(1)),
    remaining_days: Number(remaining.toFixed(1)),
    source_note: profile?.source_note || "Demo estimate; not a published horticultural constant.",
  };
}

export function classifyStatus(remainingDays, transitHours = 18, marginDays = 1) {
  const need = transitHours / 24 + marginDays;
  if (remainingDays <= 0) return "EXPIRED";
  if (remainingDays <= Math.max(2.5, need)) return "CRITICAL";
  if (remainingDays <= Math.max(5.5, need + 3)) return "WARNING";
  return "OK";
}
