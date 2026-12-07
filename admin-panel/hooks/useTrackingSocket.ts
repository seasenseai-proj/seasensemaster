import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useVesselStore } from '../store/useVesselStore';
import { getIngestionUrl, getSocketUrl } from '../lib/config';
import { fetchVerifiedHardwareVessels } from '../lib/vessels';
import { TrackingEvents, VesselLiveUpdate } from '../types/tracking';

export const useTrackingSocket = (namespace = 'tracking') => {
    const socketRef = useRef<Socket | null>(null);
    const [isSocketConnected, setIsSocketConnected] = useState(false);
    const [isIngestionConnected, setIsIngestionConnected] = useState(false);
    const setVessels = useVesselStore((state) => state.setVessels);
    const updateLivePosition = useVesselStore((state) => state.updateLivePosition);
    const setEmergency = useVesselStore((state) => state.setEmergency);

    useEffect(() => {
        const socketUrl = getSocketUrl();
        if (!socketUrl) return;

        const socket = io(`${socketUrl}/${namespace}`, {
            // allowing fallback to polling if websocket fails
        });

        socketRef.current = socket;

        socket.on('connect', () => {
            setIsSocketConnected(true);
            console.log('Connected to tracking namespace');
        });

        socket.on(TrackingEvents.VESSEL_LIVE_UPDATE, (data: VesselLiveUpdate) => {
            updateLivePosition(data);
        });

        socket.on(TrackingEvents.SOS_TRIGGERED, (data: any) => {
            console.warn('SOS Received in Dashboard:', data);
            setEmergency(data);
        });

        socket.on('disconnect', () => {
            setIsSocketConnected(false);
            console.log('Disconnected from tracking namespace');
        });

        return () => {
            socket.disconnect();
        };
    }, [namespace, updateLivePosition, setEmergency]);

    // Sync mobile app & hardware vessels + live fixes from gps-ingestion server
    useEffect(() => {
        let active = true;

        const pollIngestion = async () => {
            const ingestionBase = getIngestionUrl();
            if (!ingestionBase) return;

            try {
                const vesselResult = await fetchVerifiedHardwareVessels();
                if (!vesselResult || !active) return;

                setIsIngestionConnected(true);
                setVessels(vesselResult.vessels);

                for (const v of vesselResult.raw) {
                    const fix = v.latest_fix;
                    if (!fix || fix.latitude == null || fix.longitude == null) {
                        continue;
                    }
                    updateLivePosition({
                        vesselId: v.vessel_id,
                        tripId: v.device_id || v.vessel_id,
                        location: { lat: Number(fix.latitude), lng: Number(fix.longitude) },
                        latitude: Number(fix.latitude),
                        longitude: Number(fix.longitude),
                        speed: Number(fix.speed_knots || 0),
                        speed_kmh: Number(fix.speed_kmh || 0),
                        heading: Number(fix.heading_deg || 0),
                        heading_deg: Number(fix.heading_deg || 0),
                        status: fix.is_sos ? 'EMERGENCY' : 'ACTIVE',
                        lastSeen: fix.received_at || new Date().toISOString(),
                        timestamp: fix.received_at || new Date().toISOString(),
                    });
                }

                const sosRes = await fetch(`${ingestionBase}/api/gps/sos`, { cache: 'no-store' });
                if (sosRes.ok && active) {
                    const sosData = await sosRes.json();
                    const activeAlert = Array.isArray(sosData.alerts)
                        ? sosData.alerts.find((a: any) => !a.acknowledged)
                        : null;
                    if (activeAlert && activeAlert.latitude != null && activeAlert.longitude != null) {
                        setEmergency({
                            vesselId: activeAlert.vessel_id,
                            tripId: activeAlert.device_id || activeAlert.vessel_id,
                            latitude: Number(activeAlert.latitude),
                            longitude: Number(activeAlert.longitude),
                            message: activeAlert.sos_type,
                            timestamp: activeAlert.triggered_at,
                        });
                    }
                }
            } catch {
                if (active) setIsIngestionConnected(false);
            }
        };

        pollIngestion();
        const interval = setInterval(pollIngestion, 3000);
        return () => {
            active = false;
            clearInterval(interval);
        };
    }, [setVessels, updateLivePosition, setEmergency]);

    const emit = (event: string, data: any) => {
        socketRef.current?.emit(event, data);
    };

    return {
        isConnected: isSocketConnected || isIngestionConnected,
        emit,
        socket: socketRef.current,
    };
};
