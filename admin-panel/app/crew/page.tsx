'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Anchor, Cpu, RefreshCw, Ship, Users, MapPin, Radio } from 'lucide-react';
import { getIngestionUrl } from '../../lib/config';

interface RegisteredVessel {
    vessel_id: string;
    fisherman_id: string;
    boat_name: string;
    registration_number?: string;
    boat_type?: string;
    boat_size?: string;
    crew_count: number;
    home_harbour?: string;
    device_id: string | null;
    device_status: string;
    latest_fix?: {
        latitude: number;
        longitude: number;
        speed_knots: number;
        heading_deg: number;
        received_at: string;
    } | null;
}

export default function CrewFleetMonitorPage() {
    const [vessels, setVessels] = useState<RegisteredVessel[]>([]);
    const [loading, setLoading] = useState(true);

    const loadVessels = useCallback(async () => {
        const baseUrl = getIngestionUrl();
        if (!baseUrl) {
            setLoading(false);
            return;
        }
        try {
            const res = await fetch(`${baseUrl}/api/vessels`, { cache: 'no-store' });
            if (res.ok) {
                const data = await res.json();
                setVessels(Array.isArray(data.vessels) ? data.vessels : []);
            }
        } catch {
            // Backend offline
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadVessels();
        const timer = setInterval(loadVessels, 5000);
        return () => clearInterval(timer);
    }, [loadVessels]);

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900 p-6 md:p-8">
            <div className="max-w-5xl mx-auto space-y-6">
                <div className="bg-white border border-slate-200 rounded-2xl p-6 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-xl bg-slate-900 text-white flex items-center justify-center">
                            <Anchor size={22} />
                        </div>
                        <div>
                            <h1 className="text-xl font-black text-slate-900">
                                Registered Fisherman Vessels &amp; Trackers
                            </h1>
                            <p className="text-xs font-semibold text-slate-500">
                                Live vessel registrations and GPS hardware status from SeaSense Ingestion API
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={loadVessels}
                        className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                    >
                        <RefreshCw size={14} />
                        Refresh
                    </button>
                </div>

                {loading ? (
                    <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm font-bold text-slate-500">
                        Loading registered boats...
                    </div>
                ) : vessels.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2">
                        <Ship size={32} className="mx-auto text-slate-300" />
                        <p className="text-sm font-black text-slate-800">No Fisherman Boats Registered Yet</p>
                        <p className="text-xs text-slate-500">
                            Register a fisherman and boat in the SeaSense Mobile/Web App to monitor hardware telemetry here.
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {vessels.map((v) => (
                            <div
                                key={v.vessel_id}
                                className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-sm"
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <span className="text-[11px] font-mono font-bold text-sky-600">
                                            {v.vessel_id} · {v.fisherman_id}
                                        </span>
                                        <h2 className="text-lg font-black text-slate-900">{v.boat_name}</h2>
                                    </div>
                                    <span
                                        className={`px-2.5 py-1 rounded-lg text-[10px] font-black ${
                                            v.device_id
                                                ? 'bg-emerald-50 text-emerald-700'
                                                : 'bg-amber-50 text-amber-700'
                                        }`}
                                    >
                                        {v.device_id ? `TRACKER: ${v.device_id}` : 'PENDING HARDWARE'}
                                    </span>
                                </div>

                                <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-600">
                                    <span className="inline-flex items-center gap-1">
                                        <Users size={14} /> {v.crew_count} Crew
                                    </span>
                                    {v.home_harbour && (
                                        <span className="inline-flex items-center gap-1">
                                            <MapPin size={14} /> {v.home_harbour}
                                        </span>
                                    )}
                                    <span className="inline-flex items-center gap-1">
                                        <Cpu size={14} /> {v.boat_type || 'Vessel'}
                                    </span>
                                </div>

                                {v.latest_fix ? (
                                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs font-mono font-bold text-emerald-900 flex items-center gap-2">
                                        <Radio size={14} className="text-emerald-600 shrink-0" />
                                        <span>
                                            {v.latest_fix.latitude.toFixed(4)}°N,{' '}
                                            {v.latest_fix.longitude.toFixed(4)}°E · {v.latest_fix.speed_knots} kts
                                        </span>
                                    </div>
                                ) : (
                                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-semibold text-slate-500">
                                        Waiting for GPS hardware transmission...
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
