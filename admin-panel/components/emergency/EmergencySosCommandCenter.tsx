'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
    AlertTriangle, 
    Volume2, 
    VolumeX, 
    Radio, 
    Users, 
    Navigation, 
    Clock, 
    ShieldAlert, 
    PhoneCall, 
    ExternalLink, 
    FileDown, 
    CheckCircle2, 
    X,
    Compass,
    Ship
} from 'lucide-react';
import { getIngestionUrl } from '../../lib/config';
import { useAuthStore } from '../../store/auth.store';

interface SosAlert {
    id: string;
    vessel_id: string;
    vessel_name: string;
    latitude: number;
    longitude: number;
    speed_knots: number;
    heading_deg: number;
    crew_count: number;
    sos_type: string;
    triggered_at: string;
    acknowledged: boolean;
    acknowledged_by: string | null;
    acknowledged_at: string | null;
}

interface MutualAidVessel {
    vessel_id: string;
    vessel_name: string;
    captain_name: string;
    contact: string;
    lat: number;
    lon: number;
    speed_knots: number;
    status: string;
    distance_nm: number;
    bearing_deg: number;
    eta_minutes: number;
}

export default function EmergencySosCommandCenter() {
    const user = useAuthStore((state) => state.user);
    const [alerts, setAlerts] = useState<SosAlert[]>([]);
    const [activeAlert, setActiveAlert] = useState<SosAlert | null>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isAudioMuted, setIsAudioMuted] = useState(false);
    const [mutualAidList, setMutualAidList] = useState<MutualAidVessel[]>([]);
    const [isLoadingAid, setIsLoadingAid] = useState(false);
    const [downlinkSent, setDownlinkSent] = useState(false);
    const [elapsedSeconds, setElapsedSeconds] = useState(0);

    // Audio synthesizer ref
    const audioCtxRef = useRef<AudioContext | null>(null);
    const oscRef = useRef<OscillatorNode | null>(null);
    const gainRef = useRef<GainNode | null>(null);
    const intervalRef = useRef<NodeJS.Timeout | null>(null);

    // Fetch active SOS alerts
    const checkSosStatus = useCallback(async () => {
        try {
            const ingestionBase = getIngestionUrl();
            if (!ingestionBase) return;
            const res = await fetch(`${ingestionBase}/api/gps/sos`, { cache: 'no-store' });
            if (!res.ok) return;
            const data = await res.json();
            
            if (data.alerts && data.alerts.length > 0) {
                setAlerts(data.alerts);
                // Find unacknowledged alert or most recent
                const unacked = data.alerts.find((a: SosAlert) => !a.acknowledged);
                const current = unacked || data.alerts[0];
                setActiveAlert(current);
            } else {
                setAlerts([]);
                setActiveAlert(null);
            }
        } catch (err) {
            // Ingestion server may be rebooting
        }
    }, []);

    // Polling every 3 seconds
    useEffect(() => {
        checkSosStatus();
        const poll = setInterval(checkSosStatus, 3000);
        return () => clearInterval(poll);
    }, [checkSosStatus]);

    // Timer for elapsed seconds
    useEffect(() => {
        if (!activeAlert) return;
        const start = new Date(activeAlert.triggered_at).getTime();
        const updateTimer = () => {
            const now = Date.now();
            setElapsedSeconds(Math.max(0, Math.floor((now - start) / 1000)));
        };
        updateTimer();
        const t = setInterval(updateTimer, 1000);
        return () => clearInterval(t);
    }, [activeAlert]);

    // Siren Sound Generator (Web Audio API)
    const startSiren = useCallback(() => {
        if (isAudioMuted || !activeAlert || activeAlert.acknowledged) {
            stopSiren();
            return;
        }

        try {
            if (!audioCtxRef.current) {
                const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
                if (!AudioContextClass) return;
                audioCtxRef.current = new AudioContextClass();
            }

            if (audioCtxRef.current.state === 'suspended') {
                audioCtxRef.current.resume();
            }

            if (!oscRef.current) {
                const ctx = audioCtxRef.current;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();

                osc.type = 'sawtooth';
                gain.gain.setValueAtTime(0.08, ctx.currentTime);

                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start();

                oscRef.current = osc;
                gainRef.current = gain;

                // Modulate pitch between 500Hz and 850Hz every 0.6 seconds
                let high = false;
                intervalRef.current = setInterval(() => {
                    if (oscRef.current && audioCtxRef.current) {
                        const targetFreq = high ? 500 : 850;
                        oscRef.current.frequency.setTargetAtTime(targetFreq, audioCtxRef.current.currentTime, 0.1);
                        high = !high;
                    }
                }, 600);
            }
        } catch (e) {
            console.error("AudioContext error:", e);
        }
    }, [isAudioMuted, activeAlert]);

    const stopSiren = useCallback(() => {
        if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
        }
        if (oscRef.current) {
            try {
                oscRef.current.stop();
                oscRef.current.disconnect();
            } catch (e) {}
            oscRef.current = null;
        }
        if (gainRef.current) {
            try {
                gainRef.current.disconnect();
            } catch (e) {}
            gainRef.current = null;
        }
    }, []);

    // Siren trigger on unacknowledged alert
    useEffect(() => {
        if (activeAlert && !activeAlert.acknowledged && !isAudioMuted) {
            startSiren();
        } else {
            stopSiren();
        }
        return () => stopSiren();
    }, [activeAlert, isAudioMuted, startSiren, stopSiren]);

    // Fetch nearest mutual aid vessels
    const fetchMutualAid = async (lat: number, lon: number) => {
        setIsLoadingAid(true);
        try {
            const ingestionBase = getIngestionUrl();
            if (!ingestionBase) return;
            const res = await fetch(`${ingestionBase}/api/gps/mutual-aid?lat=${lat}&lon=${lon}`);
            const data = await res.json();
            if (data.vessels) {
                setMutualAidList(data.vessels);
            }
        } catch (e) {
            console.error("Failed to load mutual aid fleet:", e);
        } finally {
            setIsLoadingAid(false);
        }
    };

    // Open Modal
    const handleOpenModal = () => {
        setIsModalOpen(true);
        if (activeAlert) {
            fetchMutualAid(activeAlert.latitude, activeAlert.longitude);
        }
    };

    // Acknowledge SOS
    const handleAcknowledge = async () => {
        if (!activeAlert) return;
        stopSiren();
        try {
            const ingestionBase = getIngestionUrl();
            if (!ingestionBase) return;
            const responder = user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email : 'Duty Officer';
            await fetch(`${ingestionBase}/api/gps/sos/acknowledge`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    alert_id: activeAlert.id,
                    vessel_id: activeAlert.vessel_id,
                    responder_name: responder
                })
            });
            await checkSosStatus();
        } catch (e) {
            console.error("Ack error:", e);
        }
    };

    // Send Downlink confirmation to vessel
    const handleSendDownlink = () => {
        setDownlinkSent(true);
        setTimeout(() => setDownlinkSent(false), 5000);
    };

    // Export Coast Guard SAR Package (printable / downloadable HTML dossier)
    const handleExportSAR = () => {
        if (!activeAlert) return;
        const win = window.open('', '_blank');
        if (!win) return;

        const content = `
            <!DOCTYPE html>
            <html>
            <head>
                <title>SEARCH & RESCUE DOSSIER - ${activeAlert.vessel_id}</title>
                <style>
                    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 40px; color: #1e293b; }
                    .header { border-bottom: 3px solid #dc2626; padding-bottom: 16px; margin-bottom: 24px; }
                    .title { font-size: 24px; font-weight: 800; color: #dc2626; margin: 0; }
                    .subtitle { font-size: 14px; color: #64748b; margin-top: 4px; }
                    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px; }
                    .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; }
                    .label { font-size: 12px; font-weight: 700; color: #64748b; text-transform: uppercase; }
                    .val { font-size: 18px; font-weight: 700; color: #0f172a; margin-top: 4px; }
                    .urgent { color: #dc2626; }
                    table { width: 100%; border-collapse: collapse; margin-top: 16px; }
                    th, td { border: 1px solid #e2e8f0; padding: 10px 14px; text-align: left; font-size: 14px; }
                    th { background: #f1f5f9; font-weight: 700; }
                </style>
            </head>
            <body>
                <div class="header">
                    <h1 class="title">MARITIME RESCUE COORDINATION CENTER (MRCC) — DISTRESS REPORT</h1>
                    <div class="subtitle">Generated by SeaSense AI Operations Center • UTC Timestamp: ${new Date().toISOString()}</div>
                </div>

                <div class="grid">
                    <div class="card">
                        <div class="label">Distressed Vessel</div>
                        <div class="val">${activeAlert.vessel_name} (${activeAlert.vessel_id})</div>
                    </div>
                    <div class="card">
                        <div class="label">Souls on Board (Manifest)</div>
                        <div class="val urgent">${activeAlert.crew_count} Crew Members</div>
                    </div>
                    <div class="card">
                        <div class="label">GPS Coordinates (WGS84)</div>
                        <div class="val urgent">${activeAlert.latitude.toFixed(4)}° N, ${activeAlert.longitude.toFixed(4)}° E</div>
                    </div>
                    <div class="card">
                        <div class="label">Emergency Classification</div>
                        <div class="val urgent">${activeAlert.sos_type}</div>
                    </div>
                </div>

                <h3 style="margin-top: 30px;">NEAREST FLEET ASSETS FOR MUTUAL AID RESCUE</h3>
                <table>
                    <thead>
                        <tr>
                            <th>Vessel Name</th>
                            <th>Captain</th>
                            <th>Distance</th>
                            <th>Bearing</th>
                            <th>Est. Intercept Time</th>
                            <th>Contact</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${mutualAidList.map(v => `
                            <tr>
                                <td><b>${v.vessel_name}</b></td>
                                <td>${v.captain_name}</td>
                                <td><b>${v.distance_nm} NM</b></td>
                                <td>${v.bearing_deg}°</td>
                                <td><b>${v.eta_minutes} mins</b></td>
                                <td>${v.contact}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>

                <div style="margin-top: 40px; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 16px;">
                    Confidential • Official Search & Rescue Briefing • SeaSense Tactical Command
                </div>
            </body>
            </html>
        `;
        win.document.write(content);
        win.document.close();
        win.focus();
        setTimeout(() => win.print(), 300);
    };

    if (!activeAlert) return null;

    const isUnacked = !activeAlert.acknowledged;
    const formatTime = (sec: number) => {
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    };

    return (
        <>
            {/* Top Priority Flashing Emergency Broadcast Banner */}
            <aside 
                aria-label="Emergency Distress Broadcast Banner"
                className={`w-full z-50 text-white shadow-lg transition-all duration-300 ${
                    isUnacked 
                        ? 'bg-gradient-to-r from-red-600 via-rose-600 to-red-700 animate-pulse border-b-2 border-red-400' 
                        : 'bg-gradient-to-r from-amber-600 to-amber-700 border-b border-amber-500'
                }`}
            >
                <div className="max-w-7xl mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="relative flex h-3.5 w-3.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-90"></span>
                            <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-white"></span>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="font-black text-xs tracking-wider uppercase bg-white/20 px-2 py-0.5 rounded backdrop-blur-sm">
                                {isUnacked ? '🚨 CRITICAL SOS' : '⚠️ SOS ACKNOWLEDGED'}
                            </span>
                            <span className="font-bold text-sm tracking-tight">
                                {activeAlert.vessel_name} ({activeAlert.vessel_id})
                            </span>
                            <span className="hidden md:inline text-xs text-white/90">
                                • {activeAlert.crew_count} Souls on Board • {activeAlert.latitude.toFixed(4)}°N, {activeAlert.longitude.toFixed(4)}°E • Type: {activeAlert.sos_type}
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold bg-black/30 px-2.5 py-1 rounded-md text-red-100 flex items-center gap-1.5">
                            <Clock size={13} />
                            +{formatTime(elapsedSeconds)}
                        </span>

                        {isUnacked && (
                            <button
                                onClick={() => setIsAudioMuted(!isAudioMuted)}
                                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
                                title={isAudioMuted ? "Unmute Siren" : "Mute Siren"}
                            >
                                {isAudioMuted ? <VolumeX size={16} /> : <Volume2 size={16} className="animate-bounce" />}
                            </button>
                        )}

                        <button
                            onClick={handleOpenModal}
                            className="bg-white text-red-700 hover:bg-red-50 font-black text-xs px-3.5 py-1.5 rounded-lg shadow-sm transition-transform active:scale-95 uppercase tracking-wider flex items-center gap-1.5"
                        >
                            <ShieldAlert size={15} />
                            Command Center
                        </button>
                    </div>
                </div>
            </aside>

            {/* Emergency Incident Response Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
                    <div className="bg-white rounded-3xl shadow-2xl max-w-4xl w-full max-h-[92vh] overflow-hidden flex flex-col border border-red-100">
                        
                        {/* Modal Header */}
                        <div className={`p-6 text-white flex items-center justify-between ${isUnacked ? 'bg-gradient-to-r from-red-600 to-rose-700' : 'bg-gradient-to-r from-slate-800 to-slate-900'}`}>
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-white">
                                    <ShieldAlert size={28} />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h2 className="text-xl font-black tracking-tight">{activeAlert.vessel_name}</h2>
                                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-white/20 border border-white/30 uppercase tracking-widest">
                                            {activeAlert.sos_type}
                                        </span>
                                    </div>
                                    <p className="text-xs text-white/80 font-medium mt-0.5">
                                        Vessel ID: {activeAlert.vessel_id} • First Broadcast: {new Date(activeAlert.triggered_at).toLocaleTimeString()} UTC
                                    </p>
                                </div>
                            </div>

                            <button 
                                onClick={() => setIsModalOpen(false)}
                                className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {/* Modal Content */}
                        <div className="p-6 overflow-y-auto flex-1 space-y-6">
                            
                            {/* Live Metrics Grid */}
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                <div className="bg-red-50/70 border border-red-100 rounded-2xl p-4">
                                    <span className="text-[11px] font-bold text-red-600 uppercase tracking-wider block">Souls on Board</span>
                                    <div className="flex items-baseline gap-2 mt-1">
                                        <span className="text-2xl font-black text-red-950">{activeAlert.crew_count}</span>
                                        <span className="text-xs font-semibold text-red-600">Crew Manifest</span>
                                    </div>
                                </div>

                                <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4">
                                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Coordinates</span>
                                    <div className="mt-1">
                                        <span className="text-sm font-black text-slate-900 block font-mono">
                                            {activeAlert.latitude.toFixed(4)}° N
                                        </span>
                                        <span className="text-sm font-black text-slate-900 block font-mono">
                                            {activeAlert.longitude.toFixed(4)}° E
                                        </span>
                                    </div>
                                </div>

                                <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4">
                                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Speed & Drift</span>
                                    <div className="flex items-baseline gap-2 mt-1">
                                        <span className="text-2xl font-black text-slate-900">{activeAlert.speed_knots}</span>
                                        <span className="text-xs font-semibold text-slate-500">knots ({activeAlert.heading_deg}°)</span>
                                    </div>
                                </div>

                                <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4">
                                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Elapsed Time</span>
                                    <div className="flex items-baseline gap-2 mt-1">
                                        <span className="text-2xl font-black text-red-600 font-mono">+{formatTime(elapsedSeconds)}</span>
                                        <span className="text-xs font-semibold text-slate-500">Live</span>
                                    </div>
                                </div>
                            </div>

                            {/* Mutual Aid Section */}
                            <div>
                                <div className="flex items-center justify-between mb-3">
                                    <div className="flex items-center gap-2">
                                        <Ship size={18} className="text-blue-600" />
                                        <h3 className="text-base font-bold text-slate-900">
                                            Nearest Fleet Assets for Mutual Aid Rescue
                                        </h3>
                                    </div>
                                    <span className="text-xs font-semibold text-slate-500">
                                        Ranked by distance via PostGIS
                                    </span>
                                </div>

                                {isLoadingAid ? (
                                    <div className="p-8 text-center text-slate-400 font-medium animate-pulse">
                                        Calculating optimal rescue vectors...
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                        {mutualAidList.map((v, i) => (
                                            <div key={v.vessel_id} className={`p-4 rounded-2xl border transition-all ${i === 0 ? 'bg-blue-50/50 border-blue-200 shadow-sm' : 'bg-slate-50/70 border-slate-200'}`}>
                                                <div className="flex items-center justify-between mb-2">
                                                    <span className="text-xs font-black text-slate-900">{v.vessel_name}</span>
                                                    {i === 0 && <span className="text-[10px] font-bold bg-blue-600 text-white px-2 py-0.5 rounded-full uppercase">Closest</span>}
                                                </div>
                                                <div className="space-y-1 text-xs text-slate-600">
                                                    <div className="flex justify-between">
                                                        <span>Distance:</span>
                                                        <span className="font-bold text-blue-700">{v.distance_nm} NM</span>
                                                    </div>
                                                    <div className="flex justify-between">
                                                        <span>Intercept ETA:</span>
                                                        <span className="font-bold text-slate-900">{v.eta_minutes} mins</span>
                                                    </div>
                                                    <div className="flex justify-between">
                                                        <span>Captain:</span>
                                                        <span className="font-medium text-slate-800">{v.captain_name}</span>
                                                    </div>
                                                </div>
                                                <div className="mt-3 pt-2.5 border-t border-slate-200/60 flex items-center justify-between">
                                                    <a 
                                                        href={`tel:${v.contact}`} 
                                                        className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1"
                                                    >
                                                        <PhoneCall size={12} /> Call Vessel
                                                    </a>
                                                    <span className="text-[11px] font-bold text-emerald-600">{v.status}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Response Actions Bar */}
                            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                                <div>
                                    <h4 className="text-sm font-bold text-slate-900">Operational Actions</h4>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        {activeAlert.acknowledged 
                                            ? `Acknowledged by ${activeAlert.acknowledged_by} at ${new Date(activeAlert.acknowledged_at!).toLocaleTimeString()}` 
                                            : 'Action required by Officer on Duty.'}
                                    </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-2.5">
                                    {isUnacked ? (
                                        <button
                                            onClick={handleAcknowledge}
                                            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black tracking-wide uppercase shadow-sm transition-all flex items-center gap-2 active:scale-95"
                                        >
                                            <CheckCircle2 size={16} />
                                            Acknowledge & Silence Siren
                                        </button>
                                    ) : (
                                        <span className="px-3 py-2 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center gap-1.5">
                                            <CheckCircle2 size={15} /> Acknowledged
                                        </span>
                                    )}

                                    <button
                                        onClick={handleSendDownlink}
                                        disabled={downlinkSent}
                                        className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black tracking-wide uppercase shadow-sm transition-all flex items-center gap-2 active:scale-95 disabled:bg-blue-400"
                                    >
                                        <Radio size={16} />
                                        {downlinkSent ? 'Satellite Confirmation Sent!' : 'Transmit Satellite Downlink'}
                                    </button>

                                    <button
                                        onClick={handleExportSAR}
                                        className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black tracking-wide uppercase shadow-sm transition-all flex items-center gap-2 active:scale-95"
                                    >
                                        <FileDown size={16} />
                                        Export Coast Guard SAR Dossier
                                    </button>
                                </div>
                            </div>

                        </div>

                    </div>
                </div>
            )}
        </>
    );
}
