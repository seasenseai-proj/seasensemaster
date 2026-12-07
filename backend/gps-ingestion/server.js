const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const readline = require("readline");

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static("public"));
app.set("etag", false);

// Disable caching globally
app.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  next();
});

const DATA_DIR = path.join(__dirname, "data");
const STORE_PATH = path.join(DATA_DIR, "seasense_store.json");

function createDefaultDevices() {
  const list = [];
  for (let i = 1; i <= 10; i++) {
    const num = String(i).padStart(3, "0");
    list.push({
      device_id: `SS-DEV-${num}`,
      qr_code: `SEASENSE:DEV:SS-DEV-${num}`,
      status: "AVAILABLE",
      assigned_vessel_id: null,
      assigned_by: null,
      assigned_at: null,
      last_seen_at: null,
      last_fix: null,
    });
  }
  return list;
}

const DEFAULT_ZONES = [
  {
    id: "ZONE-IMBL-PK",
    name: "IMBL Boundary Line",
    type: "HAZARD_BOUNDARY",
    line: [
      { latitude: 23.65, longitude: 66.30 },
      { latitude: 23.75, longitude: 67.10 },
      { latitude: 23.82, longitude: 67.90 },
    ],
    polygon: [
      { latitude: 23.65, longitude: 66.30 },
      { latitude: 23.75, longitude: 67.10 },
      { latitude: 23.82, longitude: 67.90 },
      { latitude: 23.40, longitude: 67.90 },
      { latitude: 23.40, longitude: 66.30 },
    ],
  },
];

function loadStore() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, "utf8"));
      return {
        fishermen: Array.isArray(parsed.fishermen) ? parsed.fishermen : [],
        vessels: Array.isArray(parsed.vessels) ? parsed.vessels : [],
        devices: Array.isArray(parsed.devices) && parsed.devices.length > 0 ? parsed.devices : createDefaultDevices(),
        gpsLogs: Array.isArray(parsed.gpsLogs) ? parsed.gpsLogs : [],
        activeSosAlerts: Array.isArray(parsed.activeSosAlerts) ? parsed.activeSosAlerts : [],
        counters: parsed.counters || { fisherman: 0, vessel: 0 },
      };
    }
  } catch (err) {
    console.warn("Could not load persisted store, initializing fresh store:", err.message);
  }
  return {
    fishermen: [],
    vessels: [],
    devices: createDefaultDevices(),
    gpsLogs: [],
    activeSosAlerts: [],
    counters: { fisherman: 0, vessel: 0 },
  };
}

const store = loadStore();

function saveStore() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const toPersist = {
      ...store,
      gpsLogs: store.gpsLogs.slice(-2000),
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(toPersist, null, 2), "utf8");
  } catch (err) {
    console.error("Failed to save store:", err.message);
  }
}

function nextFishermanId() {
  store.counters.fisherman = (store.counters.fisherman || store.fishermen.length) + 1;
  return `FISH-${String(store.counters.fisherman).padStart(4, "0")}`;
}

function nextVesselId() {
  store.counters.vessel = (store.counters.vessel || store.vessels.length) + 1;
  return `VESSEL-${String(store.counters.vessel).padStart(4, "0")}`;
}

function getDistanceNM(lat1, lon1, lat2, lon2) {
  const R = 3440.065;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

function getBearing(lat1, lon1, lat2, lon2) {
  const y = Math.sin(((lon2 - lon1) * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180);
  const x =
    Math.cos((lat1 * Math.PI) / 180) * Math.sin((lat2 * Math.PI) / 180) -
    Math.sin((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.cos(((lon2 - lon1) * Math.PI) / 180);
  return Math.round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360);
}

function isVesselVerifiedAndLinked(vessel) {
  return (
    Boolean(vessel) &&
    vessel.verification_status === "VERIFIED" &&
    vessel.device_status === "LINKED" &&
    Boolean(vessel.device_id)
  );
}

function resolveVesselSummary(vessel) {
  const verificationStatus = vessel.verification_status || "PENDING_VERIFICATION";
  const fisherman = store.fishermen.find((f) => f.fisherman_id === vessel.fisherman_id) || null;
  const device = store.devices.find(
    (d) => d.device_id === vessel.device_id || d.assigned_vessel_id === vessel.vessel_id
  );
  const canStream =
    verificationStatus === "VERIFIED" &&
    vessel.device_status === "LINKED" &&
    Boolean(vessel.device_id);
  const vesselLogs = canStream
    ? store.gpsLogs.filter(
        (l) =>
          l.device_id === vessel.device_id &&
          (!l.vessel_id || l.vessel_id === vessel.vessel_id)
      )
    : [];
  const latestFix = vesselLogs.length > 0 ? vesselLogs[vesselLogs.length - 1] : null;
  return {
    ...vessel,
    verification_status: verificationStatus,
    fisherman_name: fisherman ? fisherman.full_name : null,
    fisherman_mobile: fisherman ? fisherman.mobile_number : null,
    device: device || null,
    latest_fix: latestFix,
  };
}

// Health check
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    counts: {
      fishermen: store.fishermen.length,
      vessels: store.vessels.length,
      devices: store.devices.length,
      available_devices: store.devices.filter((d) => d.status === "AVAILABLE").length,
      gps_logs: store.gpsLogs.length,
    },
  });
});

// Geographic boundary zones
app.get("/api/zones", (req, res) => {
  res.json({ zones: DEFAULT_ZONES });
});

// =======================================================
// STEP 1: FISHERMAN REGISTRATION (FISH-0001)
// =======================================================
app.post("/api/fishermen", (req, res) => {
  const { full_name, mobile_number, cnic } = req.body || {};
  if (!full_name || !String(full_name).trim() || !mobile_number || !String(mobile_number).trim()) {
    return res.status(400).json({
      status: "error",
      message: "full_name and mobile_number are required",
    });
  }

  const normalizedPhone = String(mobile_number).trim();
  const existing = store.fishermen.find((f) => f.mobile_number === normalizedPhone);
  if (existing) {
    existing.full_name = String(full_name).trim();
    if (cnic !== undefined) existing.cnic = String(cnic).trim();
    existing.updated_at = new Date().toISOString();
    saveStore();
    return res.json({ status: "success", fisherman: existing });
  }

  const fisherman = {
    fisherman_id: nextFishermanId(),
    full_name: String(full_name).trim(),
    mobile_number: normalizedPhone,
    cnic: cnic ? String(cnic).trim() : "",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  store.fishermen.push(fisherman);
  saveStore();
  res.status(201).json({ status: "success", fisherman });
});

app.get("/api/fishermen/:id", (req, res) => {
  const fisherman = store.fishermen.find((f) => f.fisherman_id === req.params.id);
  if (!fisherman) {
    return res.status(404).json({ status: "error", message: "Fisherman not found" });
  }
  const vessels = store.vessels
    .filter((v) => v.fisherman_id === fisherman.fisherman_id)
    .map(resolveVesselSummary);

  res.json({ status: "success", fisherman, vessels });
});

// =======================================================
// STEP 2: BOAT REGISTRATION (VESSEL-0001)
// =======================================================
app.post("/api/vessels", (req, res) => {
  const {
    fisherman_id,
    boat_name,
    registration_number,
    boat_type,
    boat_size,
    crew_count,
    home_harbour,
  } = req.body || {};

  if (!fisherman_id || !boat_name || !String(boat_name).trim()) {
    return res.status(400).json({
      status: "error",
      message: "fisherman_id and boat_name are required",
    });
  }

  const vessel = {
    vessel_id: nextVesselId(),
    fisherman_id: String(fisherman_id).trim(),
    boat_name: String(boat_name).trim(),
    registration_number: registration_number ? String(registration_number).trim() : "",
    boat_type: boat_type ? String(boat_type).trim() : "Gillnetter",
    boat_size: boat_size ? String(boat_size).trim() : "",
    crew_count: Math.max(1, Number(crew_count || 1)),
    home_harbour: home_harbour ? String(home_harbour).trim() : "",
    device_id: null,
    device_status: "PENDING_HARDWARE",
    verification_status: "PENDING_VERIFICATION",
    verified_at: null,
    verified_by: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  store.vessels.push(vessel);
  saveStore();
  res.status(201).json({ status: "success", vessel: resolveVesselSummary(vessel) });
});

app.get("/api/vessels", (req, res) => {
  const { fisherman_id, verified, linked } = req.query;
  let filtered = fisherman_id
    ? store.vessels.filter((v) => v.fisherman_id === fisherman_id)
    : store.vessels;
  if (verified === "true") {
    filtered = filtered.filter((v) => v.verification_status === "VERIFIED");
  } else if (verified === "false") {
    filtered = filtered.filter((v) => v.verification_status !== "VERIFIED" && v.verification_status !== "REJECTED");
  }
  if (linked === "true") {
    filtered = filtered.filter((v) => v.device_status === "LINKED" && Boolean(v.device_id));
  }
  res.json({
    status: "success",
    vessels: filtered.map(resolveVesselSummary),
  });
});

function handleVerifyVessel(req, res) {
  const vessel = store.vessels.find((v) => v.vessel_id === req.params.id);
  if (!vessel) {
    return res.status(404).json({ status: "error", message: "Vessel not found" });
  }
  const now = new Date().toISOString();
  vessel.verification_status = "VERIFIED";
  vessel.verified_at = now;
  vessel.verified_by = req.body?.verified_by || "Admin";
  vessel.updated_at = now;
  saveStore();
  res.json({
    status: "success",
    message: `Vessel ${vessel.vessel_id} verified`,
    vessel: resolveVesselSummary(vessel),
  });
}

app.post("/api/vessels/:id/verify", handleVerifyVessel);
app.patch("/api/vessels/:id/verify", handleVerifyVessel);

app.post("/api/vessels/:id/reject", (req, res) => {
  const vessel = store.vessels.find((v) => v.vessel_id === req.params.id);
  if (!vessel) {
    return res.status(404).json({ status: "error", message: "Vessel not found" });
  }
  vessel.verification_status = "REJECTED";
  vessel.updated_at = new Date().toISOString();
  saveStore();
  res.json({
    status: "success",
    message: `Vessel ${vessel.vessel_id} rejected`,
    vessel: resolveVesselSummary(vessel),
  });
});

app.patch("/api/vessels/:id", (req, res) => {
  const vessel = store.vessels.find((v) => v.vessel_id === req.params.id);
  if (!vessel) {
    return res.status(404).json({ status: "error", message: "Vessel not found" });
  }

  const updatable = [
    "boat_name",
    "registration_number",
    "boat_type",
    "boat_size",
    "crew_count",
    "home_harbour",
  ];
  for (const field of updatable) {
    if (req.body[field] !== undefined) {
      vessel[field] =
        field === "crew_count"
          ? Math.max(1, Number(req.body[field]))
          : String(req.body[field]).trim();
    }
  }
  vessel.updated_at = new Date().toISOString();
  saveStore();
  res.json({ status: "success", vessel: resolveVesselSummary(vessel) });
});

// =======================================================
// STEP 3: SEASENSE GPS HARDWARE INVENTORY & LINKING
// =======================================================
app.get("/api/devices", (req, res) => {
  const { status } = req.query;
  const devices = status
    ? store.devices.filter((d) => d.status === String(status).toUpperCase())
    : store.devices;
  res.json({ status: "success", devices });
});

app.post("/api/devices/assign", (req, res) => {
  const { device_id, vessel_id, technician_name } = req.body || {};
  if (!device_id || !vessel_id) {
    return res.status(400).json({
      status: "error",
      message: "device_id and vessel_id are required",
    });
  }

  const normalizedDevId = String(device_id)
    .trim()
    .toUpperCase()
    .replace(/^SEASENSE:DEV:/i, "");
  const vessel = store.vessels.find((v) => v.vessel_id === String(vessel_id).trim());
  if (!vessel) {
    return res.status(404).json({ status: "error", message: "Vessel not found" });
  }

  let device = store.devices.find((d) => d.device_id === normalizedDevId);
  if (!device) {
    device = {
      device_id: normalizedDevId,
      qr_code: `SEASENSE:DEV:${normalizedDevId}`,
      status: "AVAILABLE",
      assigned_vessel_id: null,
      assigned_by: null,
      assigned_at: null,
      last_seen_at: null,
      last_fix: null,
    };
    store.devices.push(device);
  }

  for (const d of store.devices) {
    if (d.assigned_vessel_id === vessel.vessel_id && d.device_id !== normalizedDevId) {
      d.status = "AVAILABLE";
      d.assigned_vessel_id = null;
      d.assigned_by = null;
      d.assigned_at = null;
    }
  }

  if (device.assigned_vessel_id && device.assigned_vessel_id !== vessel.vessel_id) {
    const prevVessel = store.vessels.find((v) => v.vessel_id === device.assigned_vessel_id);
    if (prevVessel) {
      prevVessel.device_id = null;
      prevVessel.device_status = "PENDING_HARDWARE";
    }
  }

  const now = new Date().toISOString();
  device.status = "ASSIGNED";
  device.assigned_vessel_id = vessel.vessel_id;
  device.assigned_by = technician_name ? String(technician_name).trim() : "SeaSense Technician";
  device.assigned_at = now;

  vessel.device_id = device.device_id;
  vessel.device_status = "LINKED";
  vessel.updated_at = now;

  saveStore();
  res.json({
    status: "success",
    message: `Device ${device.device_id} assigned to ${vessel.vessel_id}`,
    vessel: resolveVesselSummary(vessel),
    device,
  });
});

// =======================================================
// LSTM TRAJECTORY PREDICTION WORKER & IMBL RISK CHECK
// =======================================================
let lstmWorker = null;
let lstmReady = false;
let lstmReqSeq = 0;
const lstmPending = new Map();
const predictionCache = new Map();

function startPredictionWorker() {
  if (lstmWorker) return;
  const workerPath = path.join(__dirname, "predict_worker.py");
  if (!fs.existsSync(workerPath)) return;

  const pyBin = process.env.PYTHON_BIN || "python";
  const child = spawn(pyBin, [workerPath], {
    stdio: ["pipe", "pipe", "pipe"],
    env: process.env,
  });
  lstmWorker = child;
  lstmReady = false;

  const rl = readline.createInterface({ input: child.stdout });
  rl.on("line", (line) => {
    try {
      const msg = JSON.parse(line);
      if (msg.ready) {
        lstmReady = true;
        console.log(
          `[LSTM] Trajectory model loaded (ADE=${Math.round(msg.ade_meters || 0)}m, FDE=${Math.round(msg.fde_meters || 0)}m)`
        );
        return;
      }
      if (msg.id && lstmPending.has(msg.id)) {
        const entry = lstmPending.get(msg.id);
        lstmPending.delete(msg.id);
        clearTimeout(entry.timer);
        entry.resolve(msg);
      }
    } catch {
      // Ignore non-JSON stdout
    }
  });

  child.stderr.on("data", (buf) => {
    const text = String(buf).trim();
    if (text) console.warn("[LSTM stderr]", text);
  });

  child.on("exit", () => {
    for (const [id, entry] of lstmPending.entries()) {
      clearTimeout(entry.timer);
      entry.resolve(null);
      lstmPending.delete(id);
    }
    lstmWorker = null;
    lstmReady = false;
    setTimeout(startPredictionWorker, 4000);
  });
}

startPredictionWorker();

function pointInPolygon(lat, lon, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].latitude;
    const yi = polygon[i].longitude;
    const xj = polygon[j].latitude;
    const yj = polygon[j].longitude;
    const intersect =
      yi > lon !== yj > lon &&
      lat < ((xj - xi) * (lon - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function evaluateBoundaryRisk(points) {
  if (!Array.isArray(points) || points.length === 0) {
    return { boundary_risk: false, estimated_crossing_minutes: null, crossing_zone: null };
  }
  for (const pt of points) {
    for (const zone of DEFAULT_ZONES) {
      if (zone.polygon?.length > 2 && pointInPolygon(pt.latitude, pt.longitude, zone.polygon)) {
        return {
          boundary_risk: true,
          estimated_crossing_minutes: pt.eta_minutes,
          crossing_zone: zone.name,
        };
      }
      if (zone.line?.length > 0) {
        for (const vtx of zone.line) {
          if (getDistanceNM(pt.latitude, pt.longitude, vtx.latitude, vtx.longitude) <= 1.0) {
            return {
              boundary_risk: true,
              estimated_crossing_minutes: pt.eta_minutes,
              crossing_zone: zone.name,
            };
          }
        }
      }
    }
  }
  return { boundary_risk: false, estimated_crossing_minutes: null, crossing_zone: null };
}

function predictTrajectory(vesselId, trailLogs) {
  if (!trailLogs || trailLogs.length < 2) return Promise.resolve(null);
  const lastLog = trailLogs[trailLogs.length - 1];
  const cacheKey = `${vesselId}|${lastLog.received_at}|${trailLogs.length}`;
  if (predictionCache.has(cacheKey)) {
    return Promise.resolve(predictionCache.get(cacheKey));
  }

  if (!lstmWorker || !lstmReady || !lstmWorker.stdin.writable) {
    return Promise.resolve(null);
  }

  const reqId = `pred_${++lstmReqSeq}`;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      lstmPending.delete(reqId);
      resolve(null);
    }, 2000);

    lstmPending.set(reqId, {
      timer,
      resolve: (raw) => {
        if (!raw || raw.status === "ERROR" || raw.status === "INSUFFICIENT_DATA") {
          return resolve(null);
        }
        const risk = evaluateBoundaryRisk(raw.points || []);
        const enriched = { ...raw, ...risk };
        predictionCache.set(cacheKey, enriched);
        if (predictionCache.size > 200) {
          const oldest = predictionCache.keys().next().value;
          predictionCache.delete(oldest);
        }
        resolve(enriched);
      },
    });

    try {
      const compactLogs = trailLogs.slice(-40).map((l) => ({
        latitude: l.latitude,
        longitude: l.longitude,
        speed_knots: l.speed_knots || 0,
        heading_deg: l.heading_deg || 0,
        received_at: l.received_at,
      }));
      lstmWorker.stdin.write(JSON.stringify({ id: reqId, logs: compactLogs }) + "\n");
    } catch {
      lstmPending.delete(reqId);
      clearTimeout(timer);
      resolve(null);
    }
  });
}

// Get live hardware tracking + trail for a registered vessel (strictly matching its linked device when verified & connected)
app.get("/api/vessels/:id/tracking", async (req, res) => {
  const vessel = store.vessels.find((v) => v.vessel_id === req.params.id);
  if (!vessel) {
    return res.status(404).json({ status: "error", message: "Vessel not found" });
  }

  const device = store.devices.find(
    (d) => d.device_id === vessel.device_id || d.assigned_vessel_id === vessel.vessel_id
  );
  const fisherman = store.fishermen.find((f) => f.fisherman_id === vessel.fisherman_id) || null;
  const isVerified = vessel.verification_status === "VERIFIED";
  const isLinked = vessel.device_status === "LINKED" && Boolean(device);

  const trailLogs =
    isVerified && isLinked
      ? store.gpsLogs
          .filter(
            (l) =>
              l.device_id === device.device_id &&
              (!l.vessel_id || l.vessel_id === vessel.vessel_id)
          )
          .slice(-80)
      : [];

  const latestFix = trailLogs.length > 0 ? trailLogs[trailLogs.length - 1] : null;
  const activeAlert = store.activeSosAlerts.find(
    (a) => a.vessel_id === vessel.vessel_id && !a.acknowledged
  );
  const prediction =
    isVerified && isLinked && trailLogs.length >= 2
      ? await predictTrajectory(vessel.vessel_id, trailLogs)
      : null;

  res.json({
    status: "success",
    fisherman,
    vessel: resolveVesselSummary(vessel),
    device: device || null,
    is_transmitting: Boolean(latestFix),
    latest_fix: latestFix,
    active_sos: activeAlert || null,
    prediction,
    trail: trailLogs.map((l) => ({
      latitude: l.latitude,
      longitude: l.longitude,
      speed_knots: l.speed_knots,
      heading_deg: l.heading_deg,
      time: l.received_at,
      is_sos: l.is_sos,
    })),
  });
});

// =======================================================
// HARDWARE TELEMETRY INGESTION (ONLY NEEDS device_id)
// =======================================================
app.post("/api/gps", (req, res) => {
  const data = req.body;

  if (!data || Object.keys(data).length === 0) {
    return res.status(400).json({ status: "error", message: "Empty request body." });
  }

  if (data.latitude === undefined || data.longitude === undefined) {
    return res.status(400).json({
      status: "error",
      message: "Missing required fields: latitude, longitude",
    });
  }

  const device_id = data.device_id ? String(data.device_id).trim().toUpperCase() : null;
  let device = device_id ? store.devices.find((d) => d.device_id === device_id) : null;

  // Auto-discover any live non-mobile hardware device sending GPS directly
  if (device_id && !device && !device_id.startsWith("MOBILE-")) {
    device = {
      device_id,
      qr_code: `SEASENSE:DEV:${device_id}`,
      status: data.vessel_id ? "ASSIGNED" : "AVAILABLE",
      assigned_vessel_id: data.vessel_id || null,
      assigned_by: null,
      assigned_at: null,
      last_seen_at: null,
      last_fix: null,
    };
    store.devices.push(device);
  }

  let vessel = null;
  if (device && device.assigned_vessel_id) {
    vessel = store.vessels.find((v) => v.vessel_id === device.assigned_vessel_id) || null;
  } else if (data.vessel_id) {
    vessel = store.vessels.find((v) => v.vessel_id === data.vessel_id) || null;
  }

  const vessel_id = vessel ? vessel.vessel_id : data.vessel_id || null;
  const vessel_name = vessel ? vessel.boat_name : data.vessel_name || null;
  const fisherman_id = vessel ? vessel.fisherman_id : data.fisherman_id || null;
  const crew_count = vessel ? vessel.crew_count : Number(data.crew_count || 1);

  const now = new Date().toISOString();
  const speedKmh = Number(data.speed_kmh || 0);
  const is_sos = Boolean(data.is_sos);
  const sos_type = data.sos_type || "MANUAL";

  const logEntry = {
    received_at: now,
    device_id,
    vessel_id,
    vessel_name,
    fisherman_id,
    utc_datetime: data.utc_datetime || now,
    latitude: Number(data.latitude),
    longitude: Number(data.longitude),
    altitude_m: Number(data.altitude_m || 0),
    speed_kmh: speedKmh,
    speed_knots: Number((speedKmh * 0.539957).toFixed(1)),
    heading_deg: Number(data.heading_deg || 0),
    satellites: Number(data.satellites || 0),
    hdop: Number(data.hdop || 1.0),
    fix_status: Number(data.fix_status !== undefined ? data.fix_status : 1),
    is_sos,
    sos_type,
    crew_count,
    battery_pct: data.battery_pct !== undefined ? Number(data.battery_pct) : null,
  };

  store.gpsLogs.push(logEntry);

  if (device) {
    device.last_seen_at = now;
    device.last_fix = {
      latitude: logEntry.latitude,
      longitude: logEntry.longitude,
      speed_knots: logEntry.speed_knots,
      heading_deg: logEntry.heading_deg,
      satellites: logEntry.satellites,
      received_at: now,
    };
  }

  if (is_sos && vessel_id) {
    const existingIdx = store.activeSosAlerts.findIndex(
      (a) => a.vessel_id === vessel_id && !a.acknowledged
    );
    const sosRecord = {
      id: `SOS-${vessel_id}-${Date.now()}`,
      vessel_id,
      vessel_name,
      device_id,
      latitude: logEntry.latitude,
      longitude: logEntry.longitude,
      speed_knots: logEntry.speed_knots,
      heading_deg: logEntry.heading_deg,
      crew_count,
      sos_type,
      triggered_at: now,
      acknowledged: false,
      acknowledged_by: null,
      acknowledged_at: null,
    };
    if (existingIdx >= 0) {
      store.activeSosAlerts[existingIdx] = {
        ...store.activeSosAlerts[existingIdx],
        ...sosRecord,
      };
    } else {
      store.activeSosAlerts.unshift(sosRecord);
    }
  }

  saveStore();

  res.json({
    status: "success",
    stored_index: store.gpsLogs.length - 1,
    resolved_vessel_id: vessel_id,
    resolved_fisherman_id: fisherman_id,
    is_sos_active: is_sos,
  });
});

// GET all logs
app.get("/api/gps", (req, res) => {
  res.setHeader("ETag", "");
  res.json(store.gpsLogs);
});

// GET trailing breadcrumb path for live map
app.get("/api/gps/trail", (req, res) => {
  const vesselId = req.query.vessel_id;
  const deviceId = req.query.device_id;
  const verifiedOnly = req.query.verified_only === "1" || req.query.verified_only === "true";

  const verifiedLinkedVessels = verifiedOnly
    ? store.vessels.filter(isVesselVerifiedAndLinked)
    : [];

  const trail = store.gpsLogs
    .filter((l) => {
      if (verifiedOnly) {
        const matchesVerified = verifiedLinkedVessels.some(
          (v) => l.device_id === v.device_id && (!l.vessel_id || l.vessel_id === v.vessel_id)
        );
        if (!matchesVerified) return false;
      }
      if (vesselId) return l.vessel_id === vesselId;
      if (deviceId) return l.device_id === deviceId;
      return true;
    })
    .slice(-80)
    .map((l) => ({
      lat: l.latitude,
      lng: l.longitude,
      speed_knots: l.speed_knots || 0,
      heading: l.heading_deg || 0,
      time: l.received_at,
      is_sos: l.is_sos || false,
    }));
  res.json({ vessel_id: vesselId || null, total_points: trail.length, trail });
});

// GET active emergency SOS signals
app.get("/api/gps/sos", (req, res) => {
  res.json({
    active_count: store.activeSosAlerts.filter((a) => !a.acknowledged).length,
    total_alerts: store.activeSosAlerts.length,
    alerts: store.activeSosAlerts,
  });
});

// POST trigger SOS (accepts optional coordinates if available; never invents fake ones)
app.post("/api/gps/sos/trigger", (req, res) => {
  const {
    vessel_id,
    vessel_name,
    device_id,
    latitude,
    longitude,
    sos_type = "ENGINE_FAILURE",
    crew_count,
  } = req.body || {};

  if (!vessel_id) {
    return res.status(400).json({ status: "error", message: "vessel_id is required" });
  }

  const vessel = store.vessels.find((v) => v.vessel_id === vessel_id);
  const resolvedName = vessel ? vessel.boat_name : vessel_name || vessel_id;
  const resolvedCrew = vessel ? vessel.crew_count : Number(crew_count || 1);

  const hasCoords =
    latitude !== undefined && latitude !== null && longitude !== undefined && longitude !== null;
  const now = new Date().toISOString();

  const existingIdx = store.activeSosAlerts.findIndex(
    (a) => a.vessel_id === vessel_id && !a.acknowledged
  );
  const sosRecord = {
    id: `SOS-${vessel_id}-${Date.now()}`,
    vessel_id,
    vessel_name: resolvedName,
    device_id: vessel?.device_id || device_id || null,
    latitude: hasCoords ? Number(latitude) : null,
    longitude: hasCoords ? Number(longitude) : null,
    crew_count: resolvedCrew,
    sos_type,
    triggered_at: now,
    acknowledged: false,
    acknowledged_by: null,
    acknowledged_at: null,
  };

  if (existingIdx >= 0) {
    store.activeSosAlerts[existingIdx] = sosRecord;
  } else {
    store.activeSosAlerts.unshift(sosRecord);
  }

  if (hasCoords) {
    store.gpsLogs.push({
      received_at: now,
      device_id: sosRecord.device_id,
      vessel_id,
      vessel_name: resolvedName,
      fisherman_id: vessel?.fisherman_id || null,
      utc_datetime: now,
      latitude: Number(latitude),
      longitude: Number(longitude),
      speed_kmh: 0,
      speed_knots: 0,
      heading_deg: 0,
      is_sos: true,
      sos_type,
      crew_count: resolvedCrew,
    });
  }

  saveStore();
  res.json({ status: "success", message: "Emergency SOS broadcast registered", alert: sosRecord });
});

// POST acknowledge / auto-disable SOS signal
app.post("/api/gps/sos/acknowledge", (req, res) => {
  const { alert_id, vessel_id, responder_name = "Auto Stand-Down (3s)" } = req.body || {};
  const alert = store.activeSosAlerts.find(
    (a) =>
      !a.acknowledged &&
      ((alert_id && a.id === alert_id) || (vessel_id && a.vessel_id === vessel_id))
  );

  if (!alert) {
    return res.json({ status: "success", message: "No active SOS alert to stand down" });
  }

  alert.acknowledged = true;
  alert.acknowledged_by = responder_name;
  alert.acknowledged_at = new Date().toISOString();
  saveStore();

  res.json({ status: "success", message: "SOS alert cleared", alert });
});

// Mutual aid endpoint using live tracked vessels instead of hardcoded catalog
app.get("/api/gps/mutual-aid", (req, res) => {
  const targetLat = Number(req.query.lat);
  const targetLon = Number(req.query.lon);
  if (Number.isNaN(targetLat) || Number.isNaN(targetLon)) {
    return res.json({ target_coordinates: null, nearest_count: 0, vessels: [] });
  }

  const latestByVessel = new Map();
  for (const log of store.gpsLogs) {
    if (log.vessel_id) latestByVessel.set(log.vessel_id, log);
  }

  const mutualAidList = Array.from(latestByVessel.values())
    .map((log) => {
      const distanceNM = getDistanceNM(targetLat, targetLon, log.latitude, log.longitude);
      const bearingDeg = getBearing(targetLat, targetLon, log.latitude, log.longitude);
      const speed = Math.max(log.speed_knots || 0, 5);
      return {
        vessel_id: log.vessel_id,
        vessel_name: log.vessel_name,
        lat: log.latitude,
        lon: log.longitude,
        speed_knots: log.speed_knots || 0,
        distance_nm: distanceNM,
        bearing_deg: bearingDeg,
        eta_minutes: Math.round((distanceNM / speed) * 60),
      };
    })
    .sort((a, b) => a.distance_nm - b.distance_nm);

  res.json({
    target_coordinates: { latitude: targetLat, longitude: targetLon },
    nearest_count: mutualAidList.length,
    vessels: mutualAidList,
  });
});

// DELETE all logs and clear SOS
app.delete("/api/gps", (req, res) => {
  store.gpsLogs = [];
  store.activeSosAlerts = [];
  saveStore();
  res.json({ status: "success", message: "All GPS logs and SOS alerts cleared" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`SeaSense Hardware & Telemetry Server running on port ${PORT}`);
});
