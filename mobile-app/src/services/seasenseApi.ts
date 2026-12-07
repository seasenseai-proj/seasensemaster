import { getDefaultServerUrl } from './config';
import { FishermanProfile, VesselRecord, storageService } from './storageService';

export interface HardwareDevice {
  device_id: string;
  qr_code?: string;
  status: 'AVAILABLE' | 'ASSIGNED';
  assigned_vessel_id: string | null;
  assigned_by: string | null;
  assigned_at: string | null;
  last_seen_at: string | null;
  last_fix: {
    latitude: number;
    longitude: number;
    speed_knots: number;
    heading_deg: number;
    satellites: number;
    received_at: string;
  } | null;
}

export interface TrackingPoint {
  latitude: number;
  longitude: number;
  speed_knots: number;
  heading_deg: number;
  time: string;
  is_sos: boolean;
}

export interface PredictionPoint {
  latitude: number;
  longitude: number;
  eta_minutes: number;
}

export interface TrajectoryPrediction {
  status: 'ACTIVE' | 'STATIONARY' | 'INSUFFICIENT_DATA' | 'ERROR';
  model?: string;
  horizon_minutes?: number;
  predicted_speed_knots?: number;
  predicted_heading_deg?: number;
  boundary_risk?: boolean;
  estimated_crossing_minutes?: number | null;
  crossing_zone?: string | null;
  ade_meters?: number;
  fde_meters?: number;
  points: PredictionPoint[];
}

export interface VesselTrackingResponse {
  vessel: VesselRecord;
  device: HardwareDevice | null;
  isTransmitting: boolean;
  latestFix: {
    latitude: number;
    longitude: number;
    speed_knots: number;
    heading_deg: number;
    satellites: number;
    received_at: string;
  } | null;
  prediction: TrajectoryPrediction | null;
  trail: TrackingPoint[];
}

export interface BoundaryZone {
  id: string;
  name: string;
  line: Array<{ latitude: number; longitude: number }>;
  polygon: Array<{ latitude: number; longitude: number }>;
}

async function resolveBaseUrl(): Promise<string> {
  return getDefaultServerUrl();
}

async function requestJson<T>(path: string, options?: RequestInit, timeoutMs = 4500): Promise<T> {
  const baseUrl = await resolveBaseUrl();
  if (!baseUrl) {
    throw new Error('Server URL not configured');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options?.headers || {}),
      },
      signal: controller.signal,
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.message || `HTTP ${res.status}`);
    }
    return data as T;
  } finally {
    clearTimeout(timer);
  }
}

function mapApiVessel(raw: any): VesselRecord {
  return {
    vesselId: raw.vessel_id,
    fishermanId: raw.fisherman_id,
    boatName: raw.boat_name,
    registrationNumber: raw.registration_number || '',
    boatType: raw.boat_type || 'Gillnetter',
    boatSize: raw.boat_size || '',
    crewCount: Number(raw.crew_count || 1),
    homeHarbour: raw.home_harbour || '',
    deviceId: raw.device_id || null,
    deviceStatus: raw.device_id || raw.device_status === 'LINKED' ? 'LINKED' : 'PENDING_HARDWARE',
    verificationStatus: raw.verification_status || 'PENDING_VERIFICATION',
    createdAt: raw.created_at || new Date().toISOString(),
  };
}

export const seasenseApi = {
  async checkHealth(): Promise<boolean> {
    try {
      await requestJson('/health', { method: 'GET' }, 3000);
      return true;
    } catch {
      return false;
    }
  },

  async registerFisherman(input: {
    fullName: string;
    mobileNumber: string;
    cnic?: string;
  }): Promise<{ fisherman: FishermanProfile; synced: boolean }> {
    try {
      const res = await requestJson<{ fisherman: any }>('/api/fishermen', {
        method: 'POST',
        body: JSON.stringify({
          full_name: input.fullName,
          mobile_number: input.mobileNumber,
          cnic: input.cnic || '',
        }),
      });
      return {
        synced: true,
        fisherman: {
          fishermanId: res.fisherman.fisherman_id,
          fullName: res.fisherman.full_name,
          mobileNumber: res.fisherman.mobile_number,
          cnic: res.fisherman.cnic || '',
          createdAt: res.fisherman.created_at,
        },
      };
    } catch {
      // Offline fallback: deterministic ID format pending backend sync
      return {
        synced: false,
        fisherman: {
          fishermanId: `FISH-${String(Date.now()).slice(-4)}`,
          fullName: input.fullName.trim(),
          mobileNumber: input.mobileNumber.trim(),
          cnic: input.cnic?.trim() || '',
          createdAt: new Date().toISOString(),
        },
      };
    }
  },

  async registerBoat(input: {
    fishermanId: string;
    boatName: string;
    registrationNumber?: string;
    boatType: string;
    boatSize?: string;
    crewCount: number;
    homeHarbour: string;
  }): Promise<{ vessel: VesselRecord; synced: boolean }> {
    try {
      const res = await requestJson<{ vessel: any }>('/api/vessels', {
        method: 'POST',
        body: JSON.stringify({
          fisherman_id: input.fishermanId,
          boat_name: input.boatName,
          registration_number: input.registrationNumber || '',
          boat_type: input.boatType,
          boat_size: input.boatSize || '',
          crew_count: input.crewCount,
          home_harbour: input.homeHarbour,
        }),
      });
      return {
        synced: true,
        vessel: mapApiVessel(res.vessel),
      };
    } catch {
      return {
        synced: false,
        vessel: {
          vesselId: `VESSEL-${String(Date.now()).slice(-4)}`,
          fishermanId: input.fishermanId,
          boatName: input.boatName.trim(),
          registrationNumber: input.registrationNumber?.trim() || '',
          boatType: input.boatType,
          boatSize: input.boatSize?.trim() || '',
          crewCount: Math.max(1, input.crewCount),
          homeHarbour: input.homeHarbour.trim(),
          deviceId: null,
          deviceStatus: 'PENDING_HARDWARE',
          createdAt: new Date().toISOString(),
        },
      };
    }
  },

  async updateBoat(vesselId: string, patch: Partial<VesselRecord>): Promise<void> {
    try {
      await requestJson(`/api/vessels/${vesselId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          crew_count: patch.crewCount,
          boat_name: patch.boatName,
          home_harbour: patch.homeHarbour,
        }),
      });
    } catch {
      // Saved locally in storageService
    }
  },

  async fetchFishermanVessels(fishermanId: string): Promise<VesselRecord[] | null> {
    try {
      const res = await requestJson<{ vessels: any[] }>(
        `/api/vessels?fisherman_id=${encodeURIComponent(fishermanId)}`
      );
      return Array.isArray(res.vessels) ? res.vessels.map(mapApiVessel) : null;
    } catch {
      return null;
    }
  },

  async getVesselTracking(vesselId: string): Promise<VesselTrackingResponse | null> {
    try {
      const res = await requestJson<any>(`/api/vessels/${encodeURIComponent(vesselId)}/tracking`);
      return {
        vessel: mapApiVessel(res.vessel),
        device: res.device || null,
        isTransmitting: Boolean(res.is_transmitting),
        latestFix: res.latest_fix
          ? {
              latitude: Number(res.latest_fix.latitude),
              longitude: Number(res.latest_fix.longitude),
              speed_knots: Number(res.latest_fix.speed_knots || 0),
              heading_deg: Number(res.latest_fix.heading_deg || 0),
              satellites: Number(res.latest_fix.satellites || 0),
              received_at: res.latest_fix.received_at,
            }
          : null,
        prediction: res.prediction || null,
        trail: Array.isArray(res.trail) ? res.trail : [],
      };
    } catch {
      return null;
    }
  },

  async getDevices(status?: 'AVAILABLE' | 'ASSIGNED'): Promise<HardwareDevice[]> {
    try {
      const query = status ? `?status=${status}` : '';
      const res = await requestJson<{ devices: HardwareDevice[] }>(`/api/devices${query}`);
      return Array.isArray(res.devices) ? res.devices : [];
    } catch {
      return [];
    }
  },

  async assignDevice(input: {
    deviceId: string;
    vesselId: string;
    technicianName?: string;
  }): Promise<{ vessel: VesselRecord; device: HardwareDevice }> {
    const res = await requestJson<{ vessel: any; device: HardwareDevice }>('/api/devices/assign', {
      method: 'POST',
      body: JSON.stringify({
        device_id: input.deviceId.trim().toUpperCase(),
        vessel_id: input.vesselId,
        technician_name: input.technicianName || 'SeaSense Technician',
      }),
    });
    return {
      vessel: mapApiVessel(res.vessel),
      device: res.device,
    };
  },

  async sendGpsPing(input: {
    vessel: VesselRecord;
    latitude: number;
    longitude: number;
    speedKmh?: number;
    headingDeg?: number;
    satellites?: number;
  }): Promise<boolean> {
    try {
      await requestJson('/api/gps', {
        method: 'POST',
        body: JSON.stringify({
          device_id: input.vessel.deviceId || `MOBILE-${input.vessel.vesselId}`,
          vessel_id: input.vessel.vesselId,
          vessel_name: input.vessel.boatName,
          fisherman_id: input.vessel.fishermanId,
          crew_count: input.vessel.crewCount,
          latitude: input.latitude,
          longitude: input.longitude,
          speed_kmh: input.speedKmh ?? 0,
          heading_deg: input.headingDeg ?? 0,
          satellites: input.satellites ?? 8,
          fix_status: 1,
        }),
      });
      return true;
    } catch {
      return false;
    }
  },

  async triggerSos(input: {
    vessel: VesselRecord;
    latitude?: number | null;
    longitude?: number | null;
    sosType: string;
  }): Promise<void> {
    try {
      await requestJson('/api/gps/sos/trigger', {
        method: 'POST',
        body: JSON.stringify({
          vessel_id: input.vessel.vesselId,
          vessel_name: input.vessel.boatName,
          device_id: input.vessel.deviceId,
          latitude: input.latitude ?? null,
          longitude: input.longitude ?? null,
          sos_type: input.sosType,
          crew_count: input.vessel.crewCount,
        }),
      });
    } catch {
      // Offline resilient
    }
  },

  async acknowledgeSos(vesselId: string): Promise<void> {
    try {
      await requestJson('/api/gps/sos/acknowledge', {
        method: 'POST',
        body: JSON.stringify({
          vessel_id: vesselId,
          responder_name: 'Auto Stand-Down (3s)',
        }),
      });
    } catch {
      // Offline resilient
    }
  },

  async fetchZones(): Promise<BoundaryZone[]> {
    try {
      const res = await requestJson<{ zones: BoundaryZone[] }>('/api/zones');
      return Array.isArray(res.zones) ? res.zones : [];
    } catch {
      return [];
    }
  },
};

