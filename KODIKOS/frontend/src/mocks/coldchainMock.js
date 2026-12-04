export const MOCK_ROOMS = [
  {
    room_id: "ROOM-1",
    name: "Chambre Froide 1 (Mitidja Citrus)",
    crop: "Citrus (Washington Navel)",
    source: "WOKWI_MQTT",
    target_temp_c: 4.0,
    max_humidity_pct: 90.0,
    max_ethylene_ppm: 15.0,
    temp_c: 4.5,
    humidity_pct: 88.0,
    ethylene_ppm: 3.2,
    door_open: false,
    cooling_relay: false,
    vent_relay: false,
    manual_override: false,
    excursion_active: false,
    last_updated: new Date().toISOString(),
  },
];

export const MOCK_QUEUE = [
  {
    lot_id: "LOT-103",
    crop: "Citrus (Washington Navel)",
    room_id: "ROOM-1",
    supplier: "Domaine Chrea",
    weight_kg: 2000,
    value_dzd: 280000,
    intake_quality_score: 0.68,
    pre_arrival_delay_hours: 18,
    days_in_storage: 6,
    excursion_penalty_days: 2.2,
    safe_days_remaining: 0.8,
    urgency: "CRITICAL",
    status: "IN_STORAGE",
  },
];

export const MOCK_BENCHMARK = {
  sample_size: 50,
  results: [
    { strategy: "ADHOC", spoiled_lots: 13, total_lots: 50, spoiled_kg: 30000, spoilage_pct: 25.75, spoiled_value_dzd: 3652500 },
    { strategy: "FIFO", spoiled_lots: 8, total_lots: 50, spoiled_kg: 20000, spoilage_pct: 17.17, spoiled_value_dzd: 2275000 },
    { strategy: "DYNAMIC_FEFO", spoiled_lots: 2, total_lots: 50, spoiled_kg: 4500, spoilage_pct: 3.86, spoiled_value_dzd: 432500 },
  ],
  saved_vs_adhoc_dzd: 3220000,
  saved_vs_fifo_dzd: 1842500,
};
