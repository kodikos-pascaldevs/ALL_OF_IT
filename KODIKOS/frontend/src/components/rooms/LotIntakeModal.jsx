import { useEffect, useState } from "react";
import { X } from "lucide-react";

export default function LotIntakeModal({
  open,
  onClose,
  cropProfiles,
  rooms,
  defaultRoomId,
  offline,
  onCreateLot,
}) {
  const [cropKey, setCropKey] = useState(cropProfiles[0]?.key || "");
  const [roomId, setRoomId] = useState(defaultRoomId || rooms[0]?.id || "ROOM-1");
  const [supplierCode, setSupplierCode] = useState("Coopérative Mitidja");
  const [quantityKg, setQuantityKg] = useState(1800);
  const [valueDzd, setValueDzd] = useState(198000);
  const [harvestDate, setHarvestDate] = useState("2026-12-01");
  const [delayHours, setDelayHours] = useState(6);
  const [intakeScore, setIntakeScore] = useState(0.86);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (open) {
      setErrorMsg("");
      if (defaultRoomId && rooms.some((r) => r.id === defaultRoomId)) {
        setRoomId(defaultRoomId);
      }
    }
  }, [open, defaultRoomId, rooms]);

  useEffect(() => {
    if (cropProfiles.length > 0 && !cropProfiles.some((c) => c.key === cropKey)) {
      setCropKey(cropProfiles[0].key);
    }
  }, [cropProfiles, cropKey]);

  useEffect(() => {
    if (rooms.length > 0 && !rooms.some((r) => r.id === roomId)) {
      setRoomId(rooms[0].id);
    }
  }, [rooms, roomId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const selectedProfile = cropProfiles.find((c) => c.key === cropKey) || cropProfiles[0];
  const computedValueDzd = selectedProfile?.price_per_kg_dzd
    ? Number(quantityKg || 0) * selectedProfile.price_per_kg_dzd
    : valueDzd;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (quantityKg <= 0) {
      setErrorMsg("422: quantity_kg must be > 0");
      return;
    }
    setSubmitting(true);
    setErrorMsg("");
    try {
      const res = await onCreateLot({
        crop_key: cropKey,
        room_id: roomId,
        supplier_code: supplierCode,
        quantity_kg: quantityKg,
        value_dzd: computedValueDzd,
        harvest_date: harvestDate,
        delay_hours: delayHours,
        intake_score: intakeScore,
      });
      if (!res.ok) {
        setErrorMsg(res.detail);
        return;
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2942]/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lot-intake-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#0F2942]/15 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#0F2942]/10 pb-4">
          <div>
            <h2
              id="lot-intake-dialog-title"
              className="font-display text-2xl font-bold text-[#0F2942]"
            >
              Lot intake
            </h2>
            <p className="mt-0.5 text-sm text-[#0F2942]/75">
              Register an incoming lot. Volume is computed from the crop profile and checked against free capacity.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close lot intake dialog"
            className="btn btn-ghost btn-sm h-9 w-9 p-0 text-[#0F2942]/70 hover:text-[#0F2942]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {errorMsg && (
            <div className="rounded-lg border-2 border-[#0F2942] bg-[#F3F6FA] p-3.5 text-sm font-semibold text-[#0F2942]">
              {errorMsg}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="form-control">
              <span className="label-text mb-1 text-sm font-semibold text-[#0F2942]">
                Crop profile
              </span>
              <select
                value={cropKey}
                onChange={(e) => setCropKey(e.target.value)}
                className="select select-bordered h-11 w-full truncate border-[#0F2942]/25 bg-[#F3F6FA] pr-9"
              >
                {cropProfiles.map((c) => {
                  const tempLabel =
                    c.t_min != null && c.t_max != null
                      ? `${c.t_min}–${c.t_max} °C`
                      : `optimal ${c.optimal_temp_c} °C`;
                  return (
                    <option key={c.key} value={c.key}>
                      {c.name} ({tempLabel})
                    </option>
                  );
                })}
              </select>
            </label>

            <label className="form-control">
              <span className="label-text mb-1 text-sm font-semibold text-[#0F2942]">Room</span>
              <select
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                className="select select-bordered h-11 w-full truncate border-[#0F2942]/25 bg-[#F3F6FA] pr-9"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.available_m3} m³ free)
                  </option>
                ))}
              </select>
            </label>

            <label className="form-control">
              <span className="label-text mb-1 text-sm font-semibold text-[#0F2942]">
                Supplier code
              </span>
              <input
                type="text"
                maxLength={120}
                required
                value={supplierCode}
                onChange={(e) => setSupplierCode(e.target.value)}
                className="input input-bordered h-11 w-full border-[#0F2942]/25 bg-[#F3F6FA]"
              />
            </label>

            <label className="form-control">
              <span className="label-text mb-1 text-sm font-semibold text-[#0F2942]">
                Quantity (kg)
              </span>
              <input
                type="number"
                min={1}
                required
                value={quantityKg}
                onChange={(e) => setQuantityKg(Number(e.target.value))}
                className="input input-bordered h-11 w-full border-[#0F2942]/25 bg-[#F3F6FA] tabular-nums"
              />
            </label>

            <label className="form-control">
              <span className="label-text mb-1 text-sm font-semibold text-[#0F2942]">
                {selectedProfile?.price_per_kg_dzd
                  ? "Est. Value (DZD, server-computed)"
                  : "Value (DZD)"}
              </span>
              <input
                type="number"
                min={0}
                required
                readOnly={Boolean(selectedProfile?.price_per_kg_dzd)}
                value={computedValueDzd}
                onChange={(e) => setValueDzd(Number(e.target.value))}
                className="input input-bordered h-11 w-full border-[#0F2942]/25 bg-[#F3F6FA] tabular-nums"
              />
            </label>

            <label className="form-control">
              <span className="label-text mb-1 text-sm font-semibold text-[#0F2942]">
                Harvest date
              </span>
              <input
                type="date"
                required
                value={harvestDate}
                onChange={(e) => setHarvestDate(e.target.value)}
                className="input input-bordered h-11 w-full border-[#0F2942]/25 bg-[#F3F6FA]"
              />
            </label>

            <label className="form-control">
              <span className="label-text mb-1 text-sm font-semibold text-[#0F2942]">
                Delay (0–72 h)
              </span>
              <input
                type="number"
                min={0}
                max={72}
                required
                value={delayHours}
                onChange={(e) => setDelayHours(Number(e.target.value))}
                className="input input-bordered h-11 w-full border-[#0F2942]/25 bg-[#F3F6FA] tabular-nums"
              />
            </label>

            <label className="form-control">
              <span className="label-text mb-1 text-sm font-semibold text-[#0F2942]">
                Intake score ({intakeScore})
              </span>
              <input
                type="range"
                min={0.5}
                max={1.0}
                step={0.02}
                value={intakeScore}
                onChange={(e) => setIntakeScore(Number(e.target.value))}
                className="range range-primary mt-2.5 w-full"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[#0F2942]/10 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="btn btn-outline h-11 border-[#0F2942]/25 text-[#0F2942]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={offline || submitting}
              className="btn btn-primary h-11 px-7 text-sm font-semibold"
            >
              {submitting ? "Creating lot..." : "Create lot"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
