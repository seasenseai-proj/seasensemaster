import { getIngestionUrl } from './config';
import { Vessel } from '../types/tracking';

/** Returns true only when a vessel is verified and linked to hardware. */
export function isVerifiedHardwareVessel(v: any): boolean {
  return (
    Boolean(v) &&
    v.verification_status === 'VERIFIED' &&
    v.device_status === 'LINKED' &&
    Boolean(v.device_id)
  );
}

/** Maps a gps-ingestion vessel summary into the admin store Vessel shape. */
export function mapIngestionVessel(v: any): Vessel {
  return {
    id: v.vessel_id,
    name: v.boat_name || v.vessel_id,
    imo: v.registration_number || v.vessel_id,
    mmsi: v.device_id || v.vessel_id,
    type: v.boat_type || 'Fishing Vessel',
    status: v.device_status === 'LINKED' && v.latest_fix ? 'ACTIVE' : 'INACTIVE',
    registrationNumber: v.registration_number || undefined,
    homePort: v.home_harbour || undefined,
    deviceId: v.device_id || undefined,
    deviceStatus: v.device_status === 'LINKED' ? 'ACTIVE' : 'INACTIVE',
  };
}

/** Fetches strictly verified, hardware-connected vessels from gps-ingestion. */
export async function fetchVerifiedHardwareVessels(): Promise<{
  raw: any[];
  vessels: Vessel[];
} | null> {
  const ingestionUrl = getIngestionUrl();
  if (!ingestionUrl) return null;

  const res = await fetch(`${ingestionUrl}/api/vessels?verified=true&linked=true`, {
    cache: 'no-store',
  });
  if (!res.ok) return null;

  const data = await res.json();
  const raw = (Array.isArray(data.vessels) ? data.vessels : []).filter(
    isVerifiedHardwareVessel
  );
  return { raw, vessels: raw.map(mapIngestionVessel) };
}

