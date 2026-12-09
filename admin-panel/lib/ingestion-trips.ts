import { getIngestionUrl } from './config';

export interface IngestionTripPoint {
    latitude: number;
    longitude: number;
    speed: number;
    timestamp: string;
    heading: number;
}

export interface IngestionTrip {
    id: string;
    vessel: { name: string; mmsi: string };
    status: string;
    startTime: string;
    endTime: string;
    distance: number;
    avgSpeed: number;
    startPoint: { latitude: number; longitude: number };
    endPoint: { latitude: number; longitude: number };
    points: IngestionTripPoint[];
}

const tripCache = new Map<string, IngestionTrip>();

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos((lat1 * Math.PI) / 180) *
            Math.cos((lat2 * Math.PI) / 180) *
            Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function fetchIngestionTrips(filters?: {
    startDate?: string;
    endDate?: string;
    month?: string;
    year?: string;
}): Promise<IngestionTrip[]> {
    const ingestionUrl = getIngestionUrl();
    if (!ingestionUrl) return [];

    const [gpsRes, vesselsRes] = await Promise.all([
        fetch(`${ingestionUrl}/api/gps`, { cache: 'no-store' }),
        fetch(`${ingestionUrl}/api/vessels`, { cache: 'no-store' }).catch(() => null),
    ]);
    if (!gpsRes.ok) return [];

    const rawLogs = await gpsRes.json();
    const logs = Array.isArray(rawLogs) ? rawLogs : Array.isArray(rawLogs?.logs) ? rawLogs.logs : [];
    const vesselsData = vesselsRes && vesselsRes.ok ? await vesselsRes.json() : { vessels: [] };
    const vesselsList: any[] = Array.isArray(vesselsData?.vessels) ? vesselsData.vessels : [];

    const vesselById = new Map<string, any>();
    const vesselByDevice = new Map<string, any>();
    for (const v of vesselsList) {
        if (v.vessel_id) vesselById.set(v.vessel_id, v);
        if (v.device_id) vesselByDevice.set(String(v.device_id).toUpperCase(), v);
    }

    const validLogs = logs
        .filter((l: any) => {
            const lat = Number(l.latitude);
            const lon = Number(l.longitude);
            const ts = Date.parse(l.received_at || l.utc_datetime || '');
            return Number.isFinite(lat) && Number.isFinite(lon) && lat !== 0 && lon !== 0 && !Number.isNaN(ts);
        })
        .sort(
            (a: any, b: any) =>
                Date.parse(a.received_at || a.utc_datetime) - Date.parse(b.received_at || b.utc_datetime)
        );

    const byKey = new Map<string, any[]>();
    for (const log of validLogs) {
        const key = String(log.vessel_id || log.device_id || 'SS-DEV-001');
        if (!byKey.has(key)) byKey.set(key, []);
        byKey.get(key)!.push(log);
    }

    const GAP_MS = 15 * 60 * 1000;
    const allTrips: IngestionTrip[] = [];

    for (const [key, groupLogs] of byKey.entries()) {
        const chunks: any[][] = [];
        let current: any[] = [];

        for (const log of groupLogs) {
            const ts = Date.parse(log.received_at || log.utc_datetime);
            if (current.length > 0) {
                const prevTs = Date.parse(current[current.length - 1].received_at || current[current.length - 1].utc_datetime);
                if (ts - prevTs > GAP_MS) {
                    chunks.push(current);
                    current = [];
                }
            }
            current.push(log);
        }
        if (current.length > 0) chunks.push(current);

        chunks.forEach((chunk, idx) => {
            if (chunk.length < 2) return;
            const first = chunk[0];
            const last = chunk[chunk.length - 1];
            const devCode = first.device_id ? String(first.device_id).toUpperCase() : '';
            const matchedVessel =
                (first.vessel_id && vesselById.get(first.vessel_id)) ||
                (devCode && vesselByDevice.get(devCode)) ||
                null;

            let distKm = 0;
            let speedSum = 0;
            const points: IngestionTripPoint[] = chunk.map((p: any, i: number) => {
                const lat = Number(p.latitude);
                const lon = Number(p.longitude);
                const spd = Number(p.speed_knots ?? (Number(p.speed_kmh || 0) * 0.539957));
                speedSum += Number.isFinite(spd) ? spd : 0;
                if (i > 0) {
                    distKm += haversineKm(
                        Number(chunk[i - 1].latitude),
                        Number(chunk[i - 1].longitude),
                        lat,
                        lon
                    );
                }
                return {
                    latitude: lat,
                    longitude: lon,
                    speed: Number(spd.toFixed(1)),
                    timestamp: p.received_at || p.utc_datetime,
                    heading: Number(p.heading_deg || 0),
                };
            });

            const startTime = points[0].timestamp;
            const endTime = points[points.length - 1].timestamp;
            const isRecent = Date.now() - Date.parse(endTime) < 5 * 60 * 1000;
            const id = `ING-${key}-${idx + 1}`;

            const trip: IngestionTrip = {
                id,
                vessel: {
                    name: matchedVessel?.boat_name || first.vessel_name || devCode || 'Tracked Vessel',
                    mmsi: matchedVessel?.registration_number || devCode || key,
                },
                status: isRecent ? 'ACTIVE' : 'COMPLETED',
                startTime,
                endTime,
                distance: Number(distKm.toFixed(2)),
                avgSpeed: Number((speedSum / points.length).toFixed(1)),
                startPoint: { latitude: points[0].latitude, longitude: points[0].longitude },
                endPoint: { latitude: points[points.length - 1].latitude, longitude: points[points.length - 1].longitude },
                points,
            };
            tripCache.set(id, trip);
            allTrips.push(trip);
        });
    }

    const filtered = allTrips.filter((t) => {
        if (!filters) return true;
        const d = new Date(t.startTime);
        if (filters.startDate && d < new Date(filters.startDate)) return false;
        if (filters.endDate) {
            const end = new Date(filters.endDate);
            end.setUTCHours(23, 59, 59, 999);
            if (d > end) return false;
        }
        if (filters.month && d.getMonth() + 1 !== Number(filters.month)) return false;
        if (filters.year && d.getFullYear() !== Number(filters.year)) return false;
        return true;
    });

    return filtered.sort((a, b) => Date.parse(b.startTime) - Date.parse(a.startTime));
}

export async function getIngestionTripById(tripId: string): Promise<IngestionTrip | null> {
    if (tripCache.has(tripId)) {
        return tripCache.get(tripId)!;
    }
    const trips = await fetchIngestionTrips();
    return trips.find((t) => t.id === tripId) || null;
}
