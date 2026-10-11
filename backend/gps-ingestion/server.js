const express = require("express");
const cors = require("cors");

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static('public'));
app.set('etag', false);

// Disable caching globally
app.use((req, res, next) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    next();
});

// Global in-memory storage
let gpsLogs = [];
let activeSosAlerts = [];

// Sister fleet vessels catalog for Search & Rescue (SAR) / Mutual Aid simulation
const fleetCatalog = [
    { vessel_id: "VESSEL-PK-014", vessel_name: "SeaFalcon-04", captain_name: "Capt. Tariq", contact: "+92 300 2345671", lat: 24.8320, lon: 66.9950, speed_knots: 9.2, status: "FISHING" },
    { vessel_id: "VESSEL-PK-029", vessel_name: "Al-Rehman-02", captain_name: "Capt. Bilal", contact: "+92 302 9876543", lat: 24.7890, lon: 66.9510, speed_knots: 8.5, status: "CRUISING" },
    { vessel_id: "VESSEL-PK-055", vessel_name: "Indus Pearl", captain_name: "Capt. Aslam", contact: "+92 333 4455667", lat: 24.8450, lon: 67.0120, speed_knots: 7.0, status: "ANCHORED" }
];

// Helper: Haversine distance in Nautical Miles
function getDistanceNM(lat1, lon1, lat2, lon2) {
    const R = 3440.065; // Earth radius in nautical miles
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Number((R * c).toFixed(2));
}

// Helper: Compass Bearing calculation
function getBearing(lat1, lon1, lat2, lon2) {
    const y = Math.sin((lon2 - lon1) * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180);
    const x = Math.cos(lat1 * Math.PI / 180) * Math.sin(lat2 * Math.PI / 180) -
              Math.sin(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.cos((lon2 - lon1) * Math.PI / 180);
    const brng = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    return Math.round(brng);
}

// POST GPS telemetry
app.post("/api/gps", (req, res) => {
    const data = req.body;

    if (!data || Object.keys(data).length === 0) {
        return res.status(400).json({ status: "error", message: "Empty request body." });
    }

    const requiredFields = ["utc_datetime", "latitude", "longitude"];
    const missing = requiredFields.filter(f => data[f] === undefined);
    if (missing.length > 0) {
        return res.status(400).json({ status: "error", message: "Missing fields", missing });
    }

    const vessel_id = data.vessel_id || "VESSEL-PK-082";
    const vessel_name = data.vessel_name || "Al-Madina (PK-082)";
    const is_sos = Boolean(data.is_sos);
    const sos_type = data.sos_type || "MANUAL";
    const crew_count = Number(data.crew_count || 6);

    const logEntry = {
        received_at: new Date().toISOString(),
        vessel_id,
        vessel_name,
        utc_datetime: data.utc_datetime,
        latitude: Number(data.latitude),
        longitude: Number(data.longitude),
        altitude_m: Number(data.altitude_m || 0),
        speed_kmh: Number(data.speed_kmh || 0),
        speed_knots: Number(((Number(data.speed_kmh || 0)) * 0.539957).toFixed(1)),
        heading_deg: Number(data.heading_deg || 0),
        satellites: Number(data.satellites || 12),
        hdop: Number(data.hdop || 1.1),
        fix_status: Number(data.fix_status || 1),
        is_sos,
        sos_type,
        crew_count,
        battery_pct: Number(data.battery_pct || 96)
    };

    gpsLogs.push(logEntry);

    // Keep active SOS state updated
    if (is_sos) {
        const existingIdx = activeSosAlerts.findIndex(a => a.vessel_id === vessel_id);
        const sosRecord = {
            id: `SOS-${vessel_id}-${Date.now()}`,
            vessel_id,
            vessel_name,
            latitude: logEntry.latitude,
            longitude: logEntry.longitude,
            speed_knots: logEntry.speed_knots,
            heading_deg: logEntry.heading_deg,
            crew_count,
            sos_type,
            triggered_at: logEntry.received_at,
            acknowledged: false,
            acknowledged_by: null,
            acknowledged_at: null
        };
        if (existingIdx >= 0) {
            activeSosAlerts[existingIdx] = { ...activeSosAlerts[existingIdx], ...sosRecord };
        } else {
            activeSosAlerts.unshift(sosRecord);
        }
    }

    res.json({ 
        status: "success", 
        stored_index: gpsLogs.length - 1,
        is_sos_active: is_sos
    });
});

// GET all logs
app.get("/api/gps", (req, res) => {
    res.setHeader("ETag", "");
    res.json(gpsLogs);
});

// GET trailing breadcrumb path for live map
app.get("/api/gps/trail", (req, res) => {
    const vesselId = req.query.vessel_id || "VESSEL-PK-082";
    const trail = gpsLogs
        .filter(l => !req.query.vessel_id || l.vessel_id === vesselId)
        .slice(-60)
        .map(l => ({
            lat: l.latitude,
            lng: l.longitude,
            speed_knots: l.speed_knots || 0,
            heading: l.heading_deg || 0,
            time: l.received_at,
            is_sos: l.is_sos || false
        }));
    res.json({ vessel_id: vesselId, total_points: trail.length, trail });
});

// GET active emergency SOS signals
app.get("/api/gps/sos", (req, res) => {
    res.json({
        active_count: activeSosAlerts.filter(a => !a.acknowledged).length,
        total_alerts: activeSosAlerts.length,
        alerts: activeSosAlerts
    });
});

// POST trigger SOS manually (e.g. from Fisherman Mobile PWA)
app.post("/api/gps/sos/trigger", (req, res) => {
    const { vessel_id = "VESSEL-PK-082", vessel_name = "Al-Madina (PK-082)", latitude = 24.8143, longitude = 66.9806, sos_type = "MANUAL", crew_count = 6 } = req.body;
    
    const existingIdx = activeSosAlerts.findIndex(a => a.vessel_id === vessel_id);
    const sosRecord = {
        id: `SOS-${vessel_id}-${Date.now()}`,
        vessel_id,
        vessel_name,
        latitude: Number(latitude),
        longitude: Number(longitude),
        speed_knots: 0.4,
        heading_deg: 180,
        crew_count: Number(crew_count),
        sos_type,
        triggered_at: new Date().toISOString(),
        acknowledged: false,
        acknowledged_by: null,
        acknowledged_at: null
    };

    if (existingIdx >= 0) {
        activeSosAlerts[existingIdx] = sosRecord;
    } else {
        activeSosAlerts.unshift(sosRecord);
    }

    // Also push a GPS entry marking SOS
    gpsLogs.push({
        received_at: new Date().toISOString(),
        vessel_id,
        vessel_name,
        utc_datetime: new Date().toISOString(),
        latitude: Number(latitude),
        longitude: Number(longitude),
        speed_kmh: 0.8,
        speed_knots: 0.4,
        heading_deg: 180,
        is_sos: true,
        sos_type,
        crew_count: Number(crew_count)
    });

    res.json({ status: "success", message: "Emergency SOS broadcast registered", alert: sosRecord });
});

// POST acknowledge SOS signal (silences siren & assigns responder)
app.post("/api/gps/sos/acknowledge", (req, res) => {
    const { alert_id, vessel_id, responder_name = "Chief Dispatcher" } = req.body;
    const alert = activeSosAlerts.find(a => (alert_id && a.id === alert_id) || (vessel_id && a.vessel_id === vessel_id));
    
    if (!alert) {
        return res.status(404).json({ status: "error", message: "SOS alert not found" });
    }

    alert.acknowledged = true;
    alert.acknowledged_by = responder_name;
    alert.acknowledged_at = new Date().toISOString();

    res.json({ status: "success", message: "SOS alert acknowledged", alert });
});

// GET Mutual Aid Nearest Fleet vessels
app.get("/api/gps/mutual-aid", (req, res) => {
    const targetLat = Number(req.query.lat || 24.8143);
    const targetLon = Number(req.query.lon || 66.9806);

    const mutualAidList = fleetCatalog.map(boat => {
        const distanceNM = getDistanceNM(targetLat, targetLon, boat.lat, boat.lon);
        const bearingDeg = getBearing(targetLat, targetLon, boat.lat, boat.lon);
        // Estimate intercept time: distance / speed in hours * 60 minutes
        const etaMinutes = Math.round((distanceNM / Math.max(boat.speed_knots, 5)) * 60);

        return {
            ...boat,
            distance_nm: distanceNM,
            bearing_deg: bearingDeg,
            eta_minutes: etaMinutes
        };
    }).sort((a, b) => a.distance_nm - b.distance_nm);

    res.json({
        target_coordinates: { latitude: targetLat, longitude: targetLon },
        nearest_count: mutualAidList.length,
        vessels: mutualAidList
    });
});

// DELETE all logs and clear SOS
app.delete("/api/gps", (req, res) => {
    gpsLogs = [];
    activeSosAlerts = [];
    console.log("🗑️ All GPS logs and SOS alerts cleared");
    res.json({ status: "success", message: "All GPS logs and SOS alerts cleared" });
});

const PORT = 3000;
app.listen(PORT, () => {
    console.log(`🚀 Telemetry & Emergency Ingestion Server running on port ${PORT}`);
});