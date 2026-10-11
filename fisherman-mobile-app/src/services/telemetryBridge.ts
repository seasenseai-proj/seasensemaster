import { offlineStorage } from './offlineStorage';

const INGESTION_API = 'http://localhost:3000/api/gps';

export interface TelemetryPacket {
  vessel_id: string;
  vessel_name: string;
  utc_datetime: string;
  latitude: number;
  longitude: number;
  speed_kmh: number;
  heading_deg: number;
  crew_count: number;
  is_sos?: boolean;
  sos_type?: string;
}

export const telemetryBridge = {
  // Transmit real-time telemetry ping
  async sendTelemetry(packet: TelemetryPacket): Promise<boolean> {
    try {
      const res = await fetch(INGESTION_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(packet)
      });
      return res.ok;
    } catch (err) {
      // In offline mode, silent fail (or queue in hardware buffer)
      return false;
    }
  },

  // Transmit Emergency SOS Distress Beacon to Shore & Office Admin Web Siren
  async broadcastEmergencySos(
    vesselId: string,
    vesselName: string,
    lat: number,
    lon: number,
    sosType: string,
    crewCount: number
  ): Promise<{ success: boolean; alertId?: string }> {
    const payload = {
      vessel_id: vesselId,
      vessel_name: vesselName,
      latitude: lat,
      longitude: lon,
      sos_type: sosType,
      crew_count: crewCount,
      timestamp: new Date().toISOString()
    };

    try {
      const res = await fetch(`${INGESTION_API}/sos/trigger`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        const data = await res.json();
        return { success: true, alertId: data.alert?.id };
      }
    } catch (err) {
      console.warn('Network unavailable: queuing SOS in local emergency buffer');
    }

    // Queue offline so it automatically flushes when connection is available
    offlineStorage.queueOfflineSos(payload);
    return { success: true, alertId: `OFFLINE-BEACON-${Date.now()}` };
  },

  // Cancel Emergency SOS (Stand-Down)
  async cancelEmergencySos(vesselId: string, captainName: string): Promise<boolean> {
    try {
      const res = await fetch(`${INGESTION_API}/sos/acknowledge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vessel_id: vesselId,
          responder_name: `Captain ${captainName} (Confirmed Stand Down)`
        })
      });
      return res.ok;
    } catch (e) {
      return true;
    }
  }
};
