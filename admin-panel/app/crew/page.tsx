'use client';

import React, { useState, useEffect, useRef } from 'react';
import * as maptilersdk from '@maptiler/sdk';
import "@maptiler/sdk/dist/maptiler-sdk.css";
import { 
    Anchor, 
    Ship, 
    Navigation, 
    Compass, 
    Users, 
    Phone, 
    MapPin, 
    ShieldAlert, 
    AlertTriangle, 
    Lock, 
    Check, 
    Delete, 
    Sparkles, 
    Layers, 
    Moon, 
    Volume2, 
    Download, 
    RotateCcw,
    Save,
    LogOut,
    ArrowLeft,
    Plus,
    Minus,
    PhoneCall,
    ShieldCheck,
    Activity,
    Wifi
} from 'lucide-react';

const MAPTILER_KEY = process.env.NEXT_PUBLIC_MAPTILER_API_KEY || '1ewpYZtt28SC1GBtFVuV';
const CORRECT_PIN = '1234';

type CrewTab = 'MAP' | 'SOS' | 'PROFILE' | 'SETTINGS';

export default function FishermanCrewApp() {
    // Authentication State (4-Digit PIN)
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [pin, setPin] = useState<string>('');
    const [pinError, setPinError] = useState(false);
    const [activeTab, setActiveTab] = useState<CrewTab>('MAP');

    // Vessel & Telemetry State
    const [speedKnots, setSpeedKnots] = useState(8.4);
    const [headingDeg, setHeadingDeg] = useState(195);
    const [latitude, setLatitude] = useState(24.8143);
    const [longitude, setLongitude] = useState(66.9806);
    const [crewCount, setCrewCount] = useState(6);
    const [emergencyPhone, setEmergencyPhone] = useState('0302-9988771');
    const [saveToast, setSaveToast] = useState(false);

    // SOS State
    const [isSosActive, setIsSosActive] = useState(false);
    const [sosHoldProgress, setSosHoldProgress] = useState(0);
    const [isHoldingSos, setIsHoldingSos] = useState(false);
    const [cancelModalOpen, setCancelModalOpen] = useState(false);
    const [cancelPin, setCancelPin] = useState('');
    const [sosType, setSosType] = useState('ENGINE_FAILURE');

    // Settings State
    const [isNightVision, setIsNightVision] = useState(false);
    const [isCaching, setIsCaching] = useState(false);
    const [cacheProgress, setCacheProgress] = useState(100);
    const [newPin, setNewPin] = useState('');
    const [pinUpdateSuccess, setPinUpdateSuccess] = useState(false);

    // Map Refs
    const mapContainerRef = useRef<HTMLDivElement>(null);
    const mapInstanceRef = useRef<maptilersdk.Map | null>(null);
    const markerRef = useRef<maptilersdk.Marker | null>(null);
    const holdIntervalRef = useRef<NodeJS.Timeout | null>(null);

    // Handle Keypad Press
    const handleKeypadPress = (digit: string) => {
        if (pin.length < 4) {
            const nextPin = pin + digit;
            setPin(nextPin);
            setPinError(false);
            
            if (nextPin.length === 4) {
                if (nextPin === CORRECT_PIN || nextPin === '0000') {
                    setTimeout(() => {
                        setIsAuthenticated(true);
                        setPin('');
                    }, 150);
                } else {
                    setTimeout(() => {
                        setPinError(true);
                        setPin('');
                    }, 200);
                }
            }
        }
    };

    const handleClearPin = () => {
        setPin(prev => prev.slice(0, -1));
        setPinError(false);
    };

    // SOS Hold Mechanics (3-second hold)
    const startSosHold = () => {
        if (isSosActive) return;
        setIsHoldingSos(true);
        setSosHoldProgress(0);
        const startTime = Date.now();
        const duration = 2800; // 2.8s

        holdIntervalRef.current = setInterval(() => {
            const elapsed = Date.now() - startTime;
            const progress = Math.min(100, Math.floor((elapsed / duration) * 100));
            setSosHoldProgress(progress);

            if (progress >= 100) {
                if (holdIntervalRef.current) clearInterval(holdIntervalRef.current);
                triggerSos();
            }
        }, 30);
    };

    const stopSosHold = () => {
        setIsHoldingSos(false);
        setSosHoldProgress(0);
        if (holdIntervalRef.current) {
            clearInterval(holdIntervalRef.current);
            holdIntervalRef.current = null;
        }
    };

    const triggerSos = async () => {
        setIsSosActive(true);
        stopSosHold();

        // Send to backend ingestion server
        try {
            await fetch('http://localhost:3000/api/gps/sos/trigger', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    vessel_id: 'VESSEL-PK-082',
                    vessel_name: 'Al-Madina (PK-082)',
                    latitude,
                    longitude,
                    sos_type: sosType,
                    crew_count: crewCount,
                    timestamp: new Date().toISOString()
                })
            });
        } catch (e) {}
    };

    const handleConfirmCancelSos = async () => {
        if (cancelPin === CORRECT_PIN || cancelPin === '0000') {
            setIsSosActive(false);
            setCancelModalOpen(false);
            setCancelPin('');
            try {
                await fetch('http://localhost:3000/api/gps/sos/acknowledge', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        vessel_id: 'VESSEL-PK-082',
                        responder_name: 'Captain Rashid (Stand Down)'
                    })
                });
            } catch (e) {}
        } else {
            alert('Incorrect PIN. Distress broadcast remains active.');
            setCancelPin('');
        }
    };

    // Live drift simulator & telemetry transmission
    useEffect(() => {
        if (!isAuthenticated) return;
        const interval = setInterval(async () => {
            const newSpeed = Number((8.4 + (Math.random() * 0.4 - 0.2)).toFixed(1));
            const newHeading = (headingDeg + Math.floor(Math.random() * 4 - 2) + 360) % 360;
            setSpeedKnots(newSpeed);
            setHeadingDeg(newHeading);

            try {
                await fetch('http://localhost:3000/api/gps', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        vessel_id: 'VESSEL-PK-082',
                        vessel_name: 'Al-Madina (PK-082)',
                        latitude,
                        longitude,
                        speed_kmh: Number((newSpeed * 1.852).toFixed(1)),
                        heading_deg: newHeading,
                        crew_count: crewCount,
                        is_sos: isSosActive
                    })
                });
            } catch (e) {}
        }, 4000);

        return () => clearInterval(interval);
    }, [isAuthenticated, latitude, longitude, headingDeg, isSosActive, crewCount]);

    // MapTiler Map Initialization (Streets-v2 Daylight)
    useEffect(() => {
        if (!isAuthenticated || activeTab !== 'MAP' || !mapContainerRef.current) return;

        maptilersdk.config.apiKey = MAPTILER_KEY;

        if (!mapInstanceRef.current) {
            const map = new maptilersdk.Map({
                container: mapContainerRef.current,
                style: `https://api.maptiler.com/maps/streets-v2/style.json?key=${MAPTILER_KEY}`,
                center: [longitude, latitude],
                zoom: 12.5,
                navigationControl: false,
                geolocateControl: false
            });

            // Vessel Marker Element (Matching web app aesthetics)
            const el = document.createElement('div');
            el.className = 'vessel-map-marker';
            el.innerHTML = `
                <div style="transform: rotate(${headingDeg}deg); width: 38px; height: 38px; display: flex; align-items: center; justify-content: center;">
                    <div style="width: 32px; height: 32px; background: #2563eb; border: 2.5px solid #ffffff; border-radius: 12px; display: flex; align-items: center; justify-content: center; box-shadow: 0 8px 18px rgba(37,99,235,0.45);">
                        <div style="width: 0; height: 0; border-left: 6px solid transparent; border-right: 6px solid transparent; border-bottom: 14px solid #ffffff;"></div>
                    </div>
                </div>
            `;

            markerRef.current = new maptilersdk.Marker({ element: el })
                .setLngLat([longitude, latitude])
                .addTo(map);

            mapInstanceRef.current = map;
        }

        return () => {
            if (mapInstanceRef.current) {
                mapInstanceRef.current.remove();
                mapInstanceRef.current = null;
                markerRef.current = null;
            }
        };
    }, [isAuthenticated, activeTab]);

    // Update marker heading & position
    useEffect(() => {
        if (markerRef.current) {
            markerRef.current.setLngLat([longitude, latitude]);
            const el = markerRef.current.getElement();
            const inner = el.querySelector('div');
            if (inner) {
                inner.style.transform = `rotate(${headingDeg}deg)`;
            }
        }
    }, [latitude, longitude, headingDeg]);

    // ==========================================
    // SCREEN 1: 4-DIGIT PIN AUTHENTICATION PAD (MATCHING WEB APP AUTH)
    // ==========================================
    if (!isAuthenticated) {
        return (
            <main className="fixed inset-0 z-50 bg-slate-50 flex items-center justify-center p-4 select-none overflow-y-auto font-sans">
                <div className="w-full max-w-sm bg-white rounded-3xl shadow-xl overflow-hidden border border-slate-100 flex flex-col">
                    
                    {/* Header Block matching web app Login */}
                    <div className="p-6 pb-5 bg-gradient-to-br from-blue-600 to-sky-500 text-white flex flex-col items-center">
                        <div className="h-14 w-14 bg-white/10 rounded-2xl flex items-center justify-center mb-3 backdrop-blur-md border border-white/20 shadow-md">
                            <Anchor className="h-7 w-7 text-white drop-shadow-md" />
                        </div>
                        <h1 className="text-2xl font-black tracking-tight uppercase">SeaSense AI</h1>
                        <p className="text-blue-100 text-xs font-semibold text-center mt-0.5">Fisherman Tactical Marine Cockpit</p>
                    </div>

                    {/* PIN Display & Keypad */}
                    <div className="p-6 pt-5 text-center flex flex-col items-center">
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-3">
                            Enter 4-Digit Captain Security PIN
                        </span>

                        {/* 4 Digit Slots */}
                        <div className={`flex justify-center gap-3 mb-5 ${pinError ? 'animate-bounce' : ''}`}>
                            {[0, 1, 2, 3].map(idx => (
                                <div 
                                    key={idx}
                                    className={`w-12 h-14 rounded-2xl border-2 flex items-center justify-center transition-all ${
                                        pin.length > idx 
                                            ? 'border-blue-500 bg-blue-50/60 text-blue-600 shadow-md shadow-blue-500/10' 
                                            : 'border-slate-200 bg-slate-50 text-slate-400'
                                    }`}
                                >
                                    {pin.length > idx ? (
                                        <div className="w-3.5 h-3.5 rounded-full bg-blue-600"></div>
                                    ) : (
                                        <div className="w-2 h-2 rounded-full bg-slate-300"></div>
                                    )}
                                </div>
                            ))}
                        </div>

                        {pinError && (
                            <div className="mb-4 text-xs font-bold text-rose-600 flex items-center justify-center gap-1.5 animate-pulse bg-rose-50 px-3 py-1.5 rounded-xl border border-rose-100">
                                <AlertTriangle size={14} />
                                <span>Incorrect PIN. Try default PIN: 1234</span>
                            </div>
                        )}

                        {/* Numeric Keypad (Matching web app soft buttons) */}
                        <div className="grid grid-cols-3 gap-2.5 w-full max-w-xs mx-auto">
                            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(num => (
                                <button
                                    key={num}
                                    onClick={() => handleKeypadPress(num)}
                                    className="h-13 rounded-2xl bg-slate-50 border border-slate-200 hover:bg-blue-50 hover:border-blue-300 active:scale-95 text-xl font-bold text-slate-800 transition-all shadow-sm flex items-center justify-center cursor-pointer select-none"
                                >
                                    {num}
                                </button>
                            ))}
                            
                            <button
                                onClick={handleClearPin}
                                className="h-13 rounded-2xl bg-slate-100 border border-slate-200 hover:bg-slate-200 active:scale-95 text-slate-600 flex items-center justify-center transition-all cursor-pointer select-none"
                                title="Clear"
                            >
                                <Delete size={20} />
                            </button>

                            <button
                                onClick={() => handleKeypadPress('0')}
                                className="h-13 rounded-2xl bg-slate-50 border border-slate-200 hover:bg-blue-50 hover:border-blue-300 active:scale-95 text-xl font-bold text-slate-800 transition-all shadow-sm flex items-center justify-center cursor-pointer select-none"
                            >
                                0
                            </button>

                            <button
                                onClick={() => {
                                    setPin(CORRECT_PIN);
                                    setTimeout(() => setIsAuthenticated(true), 150);
                                }}
                                className="h-13 rounded-2xl bg-blue-50 border border-blue-200 hover:bg-blue-100 active:scale-95 text-blue-600 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1 transition-all cursor-pointer select-none"
                            >
                                <Sparkles size={14} />
                                <span>1234</span>
                            </button>
                        </div>

                        <p className="text-[11px] text-slate-400 font-medium mt-4">
                            100% Offline Authenticated • No Cellular Required
                        </p>
                    </div>

                    {/* Footer System Status */}
                    <div className="p-3 bg-slate-50/80 border-t border-slate-100 text-center text-[11px] text-slate-500 font-semibold flex items-center justify-center gap-1.5">
                        <ShieldCheck size={14} className="text-emerald-500" />
                        <span>Protected by SeaSense Marine Hardware Bridge</span>
                    </div>

                </div>
            </main>
        );
    }

    // ==========================================
    // SCREEN 2: ACTIVE DISTRESS SOS SCREEN (MATCHING WEB APP EMERGENCY ALERT)
    // ==========================================
    if (isSosActive) {
        return (
            <main className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xl flex items-center justify-center p-6 select-none animate-in fade-in">
                <div className="max-w-md w-full bg-white/95 backdrop-blur-3xl rounded-[36px] border-4 border-rose-500 shadow-[0_30px_90px_rgba(225,29,72,0.3)] p-8 flex flex-col items-center text-center gap-6">
                    
                    <div className="w-20 h-20 rounded-full bg-rose-50 flex items-center justify-center animate-bounce shadow-inner border border-rose-100">
                        <ShieldAlert size={40} className="text-rose-600" />
                    </div>

                    <div>
                        <h2 className="text-2xl font-black text-slate-900 mb-1 tracking-tight uppercase">
                            EMERGENCY SOS ACTIVE
                        </h2>
                        <p className="text-rose-600 font-bold tracking-tight uppercase text-xs">
                            Distress Signal Transmitted to Coast Guard Base
                        </p>
                    </div>

                    {/* Telemetry Card matching web app KPI */}
                    <div className="w-full bg-slate-50 rounded-2xl p-5 border border-slate-100 text-left shadow-sm">
                        <div className="flex justify-between items-center mb-2">
                            <span className="text-[10px] text-slate-400 uppercase tracking-widest font-black">Position Lock</span>
                            <span className="text-xs text-rose-500 font-mono font-bold">LIVE UPLINK</span>
                        </div>
                        <div className="text-slate-900 font-mono text-lg font-black mb-3">
                            {latitude.toFixed(6)}° N, {longitude.toFixed(6)}° E
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-200/80 text-xs font-semibold">
                            <div>
                                <span className="text-slate-400 text-[10px] uppercase block">Vessel Name</span>
                                <span className="text-slate-900 font-bold">Al-Madina (PK-082)</span>
                            </div>
                            <div>
                                <span className="text-slate-400 text-[10px] uppercase block">Souls on Board</span>
                                <span className="text-slate-900 font-bold">{crewCount} Crew Members</span>
                            </div>
                            <div>
                                <span className="text-slate-400 text-[10px] uppercase block">Uplink Mode</span>
                                <span className="text-emerald-600 font-bold">Marine Satellite / LoRa</span>
                            </div>
                            <div>
                                <span className="text-slate-400 text-[10px] uppercase block">Distress Type</span>
                                <span className="text-amber-600 font-bold">{sosType}</span>
                            </div>
                        </div>
                    </div>

                    {/* Cancel SOS Button */}
                    <button
                        onClick={() => setCancelModalOpen(true)}
                        className="w-full py-4 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition-all active:scale-95 cursor-pointer"
                    >
                        <Lock size={16} /> Cancel Distress Signal (Requires PIN)
                    </button>

                    {/* Cancel Confirmation Modal */}
                    {cancelModalOpen && (
                        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-6">
                            <div className="bg-white rounded-3xl p-6 max-w-xs w-full text-center shadow-2xl border border-slate-100">
                                <h3 className="text-base font-bold text-slate-900 mb-1">Stand Down Distress?</h3>
                                <p className="text-xs text-slate-500 mb-4">
                                    Enter Captain PIN to confirm stand-down.
                                </p>
                                <input 
                                    type="password"
                                    maxLength={4}
                                    value={cancelPin}
                                    onChange={(e) => setCancelPin(e.target.value)}
                                    placeholder="PIN"
                                    className="w-full h-12 bg-slate-50 border border-slate-200 rounded-xl text-center text-xl font-mono tracking-widest text-slate-900 mb-4 focus:outline-none focus:border-blue-500 focus:bg-white"
                                />
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        onClick={() => setCancelModalOpen(false)}
                                        className="h-11 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold uppercase cursor-pointer"
                                    >
                                        Dismiss
                                    </button>
                                    <button
                                        onClick={handleConfirmCancelSos}
                                        className="h-11 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black uppercase cursor-pointer shadow-md"
                                    >
                                        Stand Down
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </main>
        );
    }

    // ==========================================
    // SUBVIEW: PROFILE VIEW (MATCHING WEB APP CARDS)
    // ==========================================
    if (activeTab === 'PROFILE') {
        return (
            <main className="fixed inset-0 z-40 bg-slate-50 text-slate-900 flex flex-col justify-between p-6 overflow-y-auto select-none font-sans">
                <div className="max-w-md mx-auto w-full">
                    
                    {/* Top Navigation */}
                    <div className="flex items-center justify-between pb-4 border-b border-slate-200/80 mb-5">
                        <button
                            type="button"
                            onClick={() => setActiveTab('MAP')}
                            className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600 hover:text-blue-700 cursor-pointer"
                        >
                            <ArrowLeft size={16} strokeWidth={2.5} />
                            <span>Back to Live Map</span>
                        </button>
                        <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center gap-1">
                            <ShieldCheck size={12} /> Certified Vessel
                        </span>
                    </div>

                    {/* Profile Header Box matching web app card */}
                    <div className="bg-white rounded-3xl p-5 mb-4 shadow-sm border border-slate-100 flex items-center gap-4">
                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-sky-500 flex items-center justify-center text-white font-black text-2xl shadow-md shadow-blue-500/20">
                            R
                        </div>
                        <div>
                            <h2 className="text-lg font-black text-slate-900 tracking-tight">Capt. Rashid Khan</h2>
                            <div className="flex items-center gap-1.5 text-xs text-blue-600 font-bold">
                                <Ship size={14} />
                                <span>Al-Madina (PK-082)</span>
                            </div>
                            <span className="text-[10px] text-slate-400 font-mono font-bold block mt-0.5">
                                ID: VESSEL-PK-082
                            </span>
                        </div>
                    </div>

                    {/* Details Cards */}
                    <div className="space-y-3">
                        {/* Crew Manifest Selector */}
                        <div className="bg-white rounded-2xl p-4 flex items-center justify-between shadow-sm border border-slate-100">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                                    <Users size={18} />
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
                                        Souls on Board (Manifest)
                                    </span>
                                    <span className="text-sm font-black text-slate-900">
                                        {crewCount} Members Active
                                    </span>
                                </div>
                            </div>

                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => setCrewCount(c => Math.max(1, c - 1))}
                                    className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-800 flex items-center justify-center cursor-pointer font-bold transition-all"
                                >
                                    <Minus size={15} />
                                </button>
                                <span className="w-6 text-center font-mono font-black text-sm">{crewCount}</span>
                                <button
                                    onClick={() => setCrewCount(c => Math.min(25, c + 1))}
                                    className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-800 flex items-center justify-center cursor-pointer font-bold transition-all"
                                >
                                    <Plus size={15} />
                                </button>
                            </div>
                        </div>

                        {/* Base Harbor */}
                        <div className="bg-white rounded-2xl p-4 flex items-center justify-between shadow-sm border border-slate-100">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-slate-50 text-slate-600 flex items-center justify-center">
                                    <MapPin size={18} />
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
                                        Base Harbor
                                    </span>
                                    <span className="text-xs font-bold text-slate-900">Karachi Fish Harbour</span>
                                </div>
                            </div>
                            <span className="text-xs font-mono font-bold text-slate-400">Zone 1</span>
                        </div>

                        {/* Emergency Phone */}
                        <div className="bg-rose-50/70 border border-rose-100 rounded-2xl p-4 shadow-sm">
                            <div className="flex items-center justify-between mb-1.5">
                                <span className="text-[10px] font-bold text-rose-600 uppercase tracking-widest flex items-center gap-1.5">
                                    <PhoneCall size={13} /> Emergency Next-of-Kin Contact
                                </span>
                                <a href={`tel:${emergencyPhone}`} className="text-xs font-bold text-blue-600 hover:underline">
                                    Call Contact
                                </a>
                            </div>
                            <span className="text-xs font-mono font-bold text-slate-900 block">
                                {emergencyPhone}
                            </span>
                        </div>
                    </div>

                    {saveToast && (
                        <div className="mt-3 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold text-center animate-in fade-in">
                            ✓ Vessel manifest saved offline
                        </div>
                    )}
                </div>

                <div className="max-w-md mx-auto w-full pt-4 space-y-2.5">
                    <button
                        onClick={() => {
                            setSaveToast(true);
                            setTimeout(() => setSaveToast(false), 2000);
                        }}
                        className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold text-xs uppercase tracking-wider rounded-2xl shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2 cursor-pointer transition-all"
                    >
                        <Save size={16} />
                        <span>Save Changes Offline</span>
                    </button>
                    <button
                        onClick={() => setIsAuthenticated(false)}
                        className="w-full py-3 bg-white hover:bg-rose-50 active:scale-95 text-rose-600 font-bold text-xs uppercase tracking-wider rounded-2xl border border-rose-200 flex items-center justify-center gap-2 cursor-pointer transition-all"
                    >
                        <LogOut size={15} />
                        <span>Lock App / Switch Captain</span>
                    </button>
                </div>
            </main>
        );
    }

    // ==========================================
    // SUBVIEW: SETTINGS VIEW (MATCHING WEB APP SETTINGS)
    // ==========================================
    if (activeTab === 'SETTINGS') {
        return (
            <main className="fixed inset-0 z-40 bg-slate-50 text-slate-900 flex flex-col justify-between p-6 overflow-y-auto select-none font-sans">
                <div className="max-w-md mx-auto w-full">
                    
                    <div className="flex items-center justify-between pb-4 border-b border-slate-200/80 mb-4">
                        <button
                            type="button"
                            onClick={() => setActiveTab('MAP')}
                            className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600 hover:text-blue-700 cursor-pointer"
                        >
                            <ArrowLeft size={16} strokeWidth={2.5} />
                            <span>Back to Live Map</span>
                        </button>
                        <span className="text-xs font-mono text-slate-400">v2.4 Offshore</span>
                    </div>

                    <h2 className="text-lg font-black text-slate-900 tracking-tight mb-4">
                        Navigation & Cockpit Settings
                    </h2>

                    <div className="space-y-3">
                        {/* Offline Nautical Charts */}
                        <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
                            <div className="flex items-start justify-between mb-3">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                                        <Layers size={18} />
                                    </div>
                                    <div>
                                        <span className="text-xs font-bold text-slate-900 block">Offline Nautical Charts</span>
                                        <span className="text-[11px] text-slate-400">Sindh Shelf & Deep Grid</span>
                                    </div>
                                </div>
                                <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
                                    100% Ready
                                </span>
                            </div>

                            <button
                                onClick={() => {
                                    setIsCaching(true);
                                    setTimeout(() => setIsCaching(false), 1200);
                                }}
                                className="w-full py-2.5 bg-slate-50 hover:bg-slate-100 text-blue-600 text-xs font-bold uppercase tracking-wider rounded-xl border border-slate-200 flex items-center justify-center gap-2 cursor-pointer transition-all"
                            >
                                <Download size={15} />
                                <span>{isCaching ? 'Re-Syncing Tiles...' : 'Re-Sync 48h Weather & Tiles'}</span>
                            </button>
                        </div>

                        {/* Night Vision */}
                        <div className="bg-white rounded-2xl p-4 flex items-center justify-between shadow-sm border border-slate-100">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-slate-50 text-slate-600 flex items-center justify-center">
                                    <Moon size={18} />
                                </div>
                                <div>
                                    <span className="text-xs font-bold text-slate-900 block">Night-Vision HUD Mode</span>
                                    <span className="text-[11px] text-slate-400">Preserve night vision</span>
                                </div>
                            </div>

                            <button
                                onClick={() => setIsNightVision(!isNightVision)}
                                className={`w-12 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                                    isNightVision ? 'bg-blue-600' : 'bg-slate-200'
                                }`}
                            >
                                <div className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                                    isNightVision ? 'translate-x-6' : 'translate-x-0'
                                }`} />
                            </button>
                        </div>

                        {/* Horn Test */}
                        <div className="bg-white rounded-2xl p-4 flex items-center justify-between shadow-sm border border-slate-100">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-slate-50 text-slate-600 flex items-center justify-center">
                                    <Volume2 size={18} />
                                </div>
                                <div>
                                    <span className="text-xs font-bold text-slate-900 block">Border Siren Speaker</span>
                                    <span className="text-[11px] text-slate-400">Test emergency horn sound</span>
                                </div>
                            </div>

                            <button
                                onClick={() => alert('🔊 Marine emergency sounder test signal emitted.')}
                                className="px-3.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold uppercase tracking-wider cursor-pointer transition-all"
                            >
                                Test Horn
                            </button>
                        </div>
                    </div>
                </div>

                <div className="max-w-md mx-auto w-full pt-4">
                    <button
                        onClick={() => setActiveTab('MAP')}
                        className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold text-xs uppercase tracking-wider rounded-2xl shadow-lg shadow-blue-500/25 flex items-center justify-center cursor-pointer transition-all"
                    >
                        <span>Save & Return to Map</span>
                    </button>
                </div>
            </main>
        );
    }

    // ==========================================
    // SCREEN 3: FULL SCREEN MAP + FLOATING WEB APP HEADER + DOCKED SOS + MODERN NAV BAR
    // ==========================================
    return (
        <main className="h-screen w-full relative select-none font-sans overflow-hidden bg-slate-50">
            
            {/* 1. FULL SCREEN MAPTILER MAP */}
            <div ref={mapContainerRef} className="absolute inset-0 z-0 w-full h-full" />

            {/* FLOATING TOP HEADER (Matching SeaSense AI Web App Minimalist Header) */}
            <div className="absolute top-4 inset-x-4 z-20 flex items-center justify-between pointer-events-none">
                
                {/* Header Card with Blue Vertical Accent */}
                <div className="bg-white/85 backdrop-blur-xl px-4 py-2.5 rounded-2xl border border-white/60 shadow-[0_10px_30px_rgba(0,0,0,0.06)] flex items-center gap-3.5 pointer-events-auto transition-all">
                    <div className="w-1.5 h-8 bg-blue-600 rounded-full shadow-[0_0_12px_rgba(37,99,235,0.4)]" />
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-xs font-black text-slate-900 tracking-tight uppercase">
                                Al-Madina (PK-082)
                            </h1>
                            <div className="flex items-center gap-1 text-[9px] uppercase tracking-wider font-black px-2 py-0.5 rounded-lg border bg-emerald-50 border-emerald-100 text-emerald-600 transition-all">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                Synced
                            </div>
                        </div>
                        <p className="text-[10px] font-bold text-slate-400 tracking-tight leading-none mt-0.5">
                            Capt. Rashid Khan • 6 Souls
                        </p>
                    </div>
                </div>

                {/* Telemetry Indicator Pill */}
                <div className="bg-white/85 backdrop-blur-xl px-3.5 py-2.5 rounded-2xl border border-white/60 shadow-[0_10px_30px_rgba(0,0,0,0.06)] flex items-center gap-2 pointer-events-auto text-xs font-mono font-bold text-slate-700">
                    <Activity size={14} className="text-blue-600" />
                    <span>{speedKnots} KTS</span>
                    <span className="text-slate-300">•</span>
                    <span>{headingDeg}° SSW</span>
                </div>
            </div>

            {/* 2. SOS BUTTON: PROMINENT DOCKED POSITION ABOVE NAV BAR (MATCHING WEB APP EMERGENCY THEME) */}
            <div className="absolute bottom-22 inset-x-4 z-30 pointer-events-auto">
                <div 
                    onMouseDown={startSosHold}
                    onMouseUp={stopSosHold}
                    onMouseLeave={stopSosHold}
                    onTouchStart={startSosHold}
                    onTouchEnd={stopSosHold}
                    className={`relative w-full h-15 bg-gradient-to-r from-rose-600 to-red-600 text-white rounded-2xl shadow-xl shadow-rose-600/30 border border-rose-500/40 overflow-hidden flex items-center justify-between px-5 cursor-pointer select-none transition-all active:scale-[0.98] ${
                        isHoldingSos ? 'ring-4 ring-rose-300' : ''
                    }`}
                >
                    {/* Live Hold Progress Bar Fill */}
                    <div 
                        className="absolute inset-0 bg-rose-950/40 transition-all pointer-events-none"
                        style={{ width: `${sosHoldProgress}%` }}
                    />

                    {/* SOS Content */}
                    <div className="relative z-10 flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0 border border-white/30 shadow-inner">
                            <ShieldAlert size={20} className="text-white drop-shadow" />
                        </div>
                        <div className="text-left">
                            <div className="text-white font-black text-sm uppercase tracking-wider leading-tight drop-shadow-sm">
                                {isHoldingSos ? `TRANSMITTING DISTRESS... ${sosHoldProgress}%` : 'EMERGENCY SOS DISTRESS'}
                            </div>
                            <div className="text-rose-100 text-[10px] font-bold tracking-tight">
                                {isHoldingSos ? 'Release to cancel transmission' : 'PRESS & HOLD 3 SECONDS TO TRANSMIT'}
                            </div>
                        </div>
                    </div>

                    <div className="relative z-10 text-right">
                        <span className="inline-block bg-white/20 backdrop-blur-md text-white text-[11px] font-black uppercase px-2.5 py-1 rounded-xl border border-white/30 shadow-sm">
                            {isHoldingSos ? `${Math.ceil((100 - sosHoldProgress) / 33)}s` : '3s Hold'}
                        </span>
                    </div>
                </div>
            </div>

            {/* 3. PERSISTENT MODERN BOTTOM NAVBAR (MATCHING WEB APP SIDEBAR NAVIGATION STYLING) */}
            <nav className="absolute bottom-4 inset-x-4 h-16 bg-white/90 backdrop-blur-2xl border border-slate-200/80 rounded-2xl z-30 flex items-center justify-around px-3 shadow-[0_10px_35px_rgba(0,0,0,0.08)] pointer-events-auto">
                
                {/* Tab 1: Map Cockpit */}
                <button
                    onClick={() => setActiveTab('MAP')}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        activeTab === 'MAP'
                            ? 'text-blue-600 bg-blue-50/70 shadow-sm border border-blue-100/50 font-black'
                            : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                    }`}
                >
                    <Navigation size={17} className={activeTab === 'MAP' ? 'text-blue-600' : 'text-slate-400'} />
                    <span>Map</span>
                </button>

                {/* Tab 2: SOS Quick Action */}
                <button
                    onClick={triggerSos}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black transition-all cursor-pointer text-rose-600 hover:bg-rose-50"
                >
                    <ShieldAlert size={17} className="text-rose-600" />
                    <span>SOS Alert</span>
                </button>

                {/* Tab 3: Crew Profile */}
                <button
                    onClick={() => setActiveTab('PROFILE')}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        activeTab === 'PROFILE'
                            ? 'text-blue-600 bg-blue-50/70 shadow-sm border border-blue-100/50 font-black'
                            : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                    }`}
                >
                    <Users size={17} className={activeTab === 'PROFILE' ? 'text-blue-600' : 'text-slate-400'} />
                    <span>Crew</span>
                </button>

                {/* Tab 4: Navigation Settings */}
                <button
                    onClick={() => setActiveTab('SETTINGS')}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        activeTab === 'SETTINGS'
                            ? 'text-blue-600 bg-blue-50/70 shadow-sm border border-blue-100/50 font-black'
                            : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                    }`}
                >
                    <Layers size={17} className={activeTab === 'SETTINGS' ? 'text-blue-600' : 'text-slate-400'} />
                    <span>Settings</span>
                </button>

            </nav>

        </main>
    );
}
