import { AlertTriangle, DoorOpen, Droplets, Fan, Flame, RotateCcw, Snowflake, Thermometer, Wind } from "lucide-react";
import Card from "../components/ui/Card";
import Badge from "../components/ui/Badge";
import { formatTime } from "../utils/formatters";

export default function RoomsPage({
  rooms,
  onCommand,
  onExcursion,
  onReset,
  onGoToDispatch,
}) {
  if (!rooms.length) {
    return (
      <Card className="text-center text-slate-400">
        No cold rooms configured yet.
      </Card>
    );
  }

  const alertedRooms = rooms.filter((r) => r.excursion_active);

  return (
    <div className="space-y-6">
      {alertedRooms.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
            <div>
              <h2 className="text-sm font-bold text-rose-200">
                Excursion Detected in {alertedRooms.map((r) => r.room_id).join(", ")}
              </h2>
              <p className="text-xs text-rose-300/90">
                Shelf-life risk has been recalculated automatically. Prioritize affected lots in the FEFO Dispatch Queue.
              </p>
            </div>
          </div>
          <button
            onClick={onGoToDispatch}
            className="rounded-xl bg-rose-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-400 cursor-pointer"
          >
            View Urgent Dispatch Queue
          </button>
        </div>
      )}

      <div
        className={
          rooms.length === 1
            ? "mx-auto max-w-xl"
            : "grid gap-5 md:grid-cols-3"
        }
      >
        {rooms.map((room) => {
          const isHot = room.temp_c > room.target_temp_c + 1.5;
          const isEthHigh = room.ethylene_ppm > room.max_ethylene_ppm;

          return (
            <Card
              key={room.room_id}
              className={room.excursion_active ? "border-rose-500/50" : ""}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                      {room.room_id}
                    </span>
                    <Badge variant={room.source === "WOKWI_MQTT" ? "info" : "neutral"}>
                      {room.source === "WOKWI_MQTT" ? "Wokwi MQTT" : "Simulated"}
                    </Badge>
                  </div>
                  <h3 className="mt-1 text-base font-bold text-white">{room.name}</h3>
                  <p className="text-xs text-slate-400">{room.crop}</p>
                </div>
                <Badge variant={room.excursion_active ? "critical" : "safe"}>
                  {room.excursion_active ? "EXCURSION" : "OPTIMAL"}
                </Badge>
              </div>

              {/* Telemetry Grid */}
              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Temp</span>
                    <Thermometer className={`h-4 w-4 ${isHot ? "text-rose-400" : "text-cyan-400"}`} />
                  </div>
                  <p className={`mt-1 text-xl font-bold ${isHot ? "text-rose-400" : "text-white"}`}>
                    {room.temp_c}°C
                  </p>
                  <p className="text-[11px] text-slate-500">Target: {room.target_temp_c}°C</p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Humidity</span>
                    <Droplets className="h-4 w-4 text-sky-400" />
                  </div>
                  <p className="mt-1 text-xl font-bold text-white">{room.humidity_pct}%</p>
                  <p className="text-[11px] text-slate-500">Max: {room.max_humidity_pct}%</p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Ethylene</span>
                    <Wind className={`h-4 w-4 ${isEthHigh ? "text-amber-400" : "text-emerald-400"}`} />
                  </div>
                  <p className={`mt-1 text-xl font-bold ${isEthHigh ? "text-amber-400" : "text-white"}`}>
                    {room.ethylene_ppm} ppm
                  </p>
                  <p className="text-[11px] text-slate-500">Limit: {room.max_ethylene_ppm} ppm</p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Door</span>
                    <DoorOpen className={`h-4 w-4 ${room.door_open ? "text-rose-400" : "text-slate-400"}`} />
                  </div>
                  <p className={`mt-1 text-lg font-bold ${room.door_open ? "text-rose-400" : "text-emerald-300"}`}>
                    {room.door_open ? "OPEN" : "CLOSED"}
                  </p>
                  <p className="text-[11px] text-slate-500">{formatTime(room.last_updated)}</p>
                </div>
              </div>

              {/* Relays & Remote Controls */}
              <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/50 p-3 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-300">Regulation Relays</span>
                  <button
                    onClick={() =>
                      onCommand(room.room_id, {
                        manual_override: !room.manual_override,
                        cooling: room.cooling_relay,
                        ventilation: room.vent_relay,
                      })
                    }
                    className={`rounded-lg px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                      room.manual_override
                        ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                        : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                    }`}
                  >
                    {room.manual_override ? "Manual Override ON" : "Auto Mode"}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    disabled={!room.manual_override}
                    onClick={() =>
                      onCommand(room.room_id, {
                        manual_override: true,
                        cooling: !room.cooling_relay,
                      })
                    }
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                      room.cooling_relay
                        ? "border-cyan-500/50 bg-cyan-500/20 text-cyan-300"
                        : "border-slate-800 bg-slate-900 text-slate-400"
                    } ${room.manual_override ? "cursor-pointer hover:opacity-90" : "opacity-80 cursor-not-allowed"}`}
                  >
                    <Snowflake className="h-3.5 w-3.5" />
                    Cooling {room.cooling_relay ? "ON" : "OFF"}
                  </button>

                  <button
                    disabled={!room.manual_override}
                    onClick={() =>
                      onCommand(room.room_id, {
                        manual_override: true,
                        ventilation: !room.vent_relay,
                      })
                    }
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                      room.vent_relay
                        ? "border-amber-500/50 bg-amber-500/20 text-amber-300"
                        : "border-slate-800 bg-slate-900 text-slate-400"
                    } ${room.manual_override ? "cursor-pointer hover:opacity-90" : "opacity-80 cursor-not-allowed"}`}
                  >
                    <Fan className="h-3.5 w-3.5" />
                    Vent {room.vent_relay ? "ON" : "OFF"}
                  </button>
                </div>
              </div>

              {/* Demo Fault Controls (especially handy for ROOM-2 & ROOM-3 or offline demo) */}
              <div className="mt-4 flex items-center gap-2">
                {room.source === "SIMULATOR" && (
                  <button
                    onClick={() => onExcursion(room.room_id)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                  >
                    <Flame className="h-3.5 w-3.5" /> Simulate Excursion
                  </button>
                )}
                {room.excursion_active && room.source === "SIMULATOR" && (
                  <button
                    onClick={() => onReset(room.room_id)}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Reset
                  </button>
                )}
                {room.source === "WOKWI_MQTT" && (
                  <p className="text-[11px] text-slate-400">
                    Adjust DHT22 temp / potentiometer / switch in Wokwi to test live MQTT alerts.
                  </p>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
