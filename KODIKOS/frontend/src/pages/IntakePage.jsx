import { useState } from "react";
import { PackagePlus } from "lucide-react";
import Card from "../components/ui/Card";

const CROPS = [
  "Citrus (Washington Navel)",
  "Tomatoes / Greenhouse",
  "Potato (Early Harvest)",
];

export default function IntakePage({ rooms, onCreateLot, onCreated }) {
  const [form, setForm] = useState({
    crop: CROPS[0],
    room_id: rooms[0]?.room_id || "ROOM-1",
    supplier: "Coopérative Mitidja",
    weight_kg: 2200,
    intake_quality_score: 0.85,
    pre_arrival_delay_hours: 4,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await onCreateLot({
        ...form,
        weight_kg: Number(form.weight_kg),
        intake_quality_score: Number(form.intake_quality_score),
        pre_arrival_delay_hours: Number(form.pre_arrival_delay_hours),
      });
      onCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <Card>
        <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <PackagePlus className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">60-Second Lot Intake</h2>
            <p className="text-xs text-slate-400">
              Log incoming produce condition & pre-arrival heat delay to compute initial shelf life.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Crop Variety
              </label>
              <select
                value={form.crop}
                onChange={(e) => setForm({ ...form, crop: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
              >
                {CROPS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Assign Cold Room
              </label>
              <select
                value={form.room_id}
                onChange={(e) => setForm({ ...form, room_id: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
              >
                {rooms.map((r) => (
                  <option key={r.room_id} value={r.room_id}>
                    {r.room_id} — {r.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Supplier / Cooperative
              </label>
              <input
                type="text"
                required
                value={form.supplier}
                onChange={(e) => setForm({ ...form, supplier: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Weight (kg)
              </label>
              <input
                type="number"
                min={100}
                step={100}
                required
                value={form.weight_kg}
                onChange={(e) => setForm({ ...form, weight_kg: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Intake Condition Score ({Math.round(form.intake_quality_score * 100)}%)
              </label>
              <input
                type="range"
                min="0.55"
                max="1.0"
                step="0.05"
                value={form.intake_quality_score}
                onChange={(e) =>
                  setForm({ ...form, intake_quality_score: e.target.value })
                }
                className="w-full accent-emerald-500"
              />
              <p className="text-[11px] text-slate-500">
                55% = bruised/soft, 100% = pristine harvest
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Pre-Arrival Heat Delay (Hours)
              </label>
              <input
                type="number"
                min={0}
                max={48}
                value={form.pre_arrival_delay_hours}
                onChange={(e) =>
                  setForm({ ...form, pre_arrival_delay_hours: e.target.value })
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-emerald-500 py-3 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
          >
            {submitting ? "Scoring & Adding Lot..." : "Add Lot to Cold Room & FEFO Queue"}
          </button>
        </form>
      </Card>
    </div>
  );
}
