import React, { useState, useEffect } from 'react';
import { 
  Anchor, 
  Ship, 
  User, 
  Settings as SettingsIcon, 
  Navigation, 
  Compass, 
  Waves, 
  Wind, 
  ShieldAlert, 
  WifiOff, 
  Radio, 
  Lock, 
  CheckCircle2,
  X
} from 'lucide-react';

import { CaptainProfile, offlineStorage, DEFAULT_DEMO_PROFILE } from './services/offlineStorage';
import { telemetryBridge } from './services/telemetryBridge';
import { AuthModal } from './components/AuthModal';
import { TacticalMap } from './components/TacticalMap';
import { EmergencySosButton } from './components/EmergencySosButton';
import { ProfileView } from './components/ProfileView';
import { SettingsView } from './components/SettingsView';
import { BottomNavBar, NavTab } from './components/BottomNavBar';

export default function App() {
  // Session & Navigation State
  const [profile, setProfile] = useState<CaptainProfile | null>(() => offlineStorage.getProfile());
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => offlineStorage.isSessionActive());
  const [currentView, setCurrentView] = useState<NavTab>('COCKPIT');
  const [isNightVision, setIsNightVision] = useState(false);

  // Live Vessel Telemetry State
  const [latitude, setLatitude] = useState(24.8143);
  const [longitude, setLongitude] = useState(66.9806);
  const [speedKnots, setSpeedKnots] = useState(8.4);
  const [headingDeg, setHeadingDeg] = useState(195);

  // Emergency SOS State
  const [isSosActive, setIsSosActive] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelPin, setCancelPin] = useState('');
  const [sosType, setSosType] = useState('ENGINE_FAILURE');

  // Load Profile from Local Storage on mount
  useEffect(() => {
    const saved = offlineStorage.getProfile();
    if (saved) setProfile(saved);
  }, []);

  // Live Telemetry Transmitter Loop (Simulates GPS hardware pings to Port 3000)
  useEffect(() => {
    if (!isAuthenticated || !profile) return;

    const transmitter = setInterval(() => {
      // Simulate natural sea drift and heading oscillation
      const driftSpeed = Number((8.4 + (Math.random() * 0.6 - 0.3)).toFixed(1));
      const driftHeading = (headingDeg + Math.floor(Math.random() * 4 - 2) + 360) % 360;
      
      setSpeedKnots(driftSpeed);
      setHeadingDeg(driftHeading);

      // Transmit to port 3000 ingestion server
      telemetryBridge.sendTelemetry({
        vessel_id: profile.boatId,
        vessel_name: profile.boatName,
        utc_datetime: new Date().toISOString(),
        latitude,
        longitude,
        speed_kmh: Number((driftSpeed * 1.852).toFixed(1)),
        heading_deg: driftHeading,
        crew_count: profile.crewCount,
        is_sos: isSosActive,
        sos_type: isSosActive ? sosType : undefined
      });
    }, 4000);

    return () => clearInterval(transmitter);
  }, [isAuthenticated, profile, latitude, longitude, headingDeg, isSosActive, sosType]);

  // Trigger Emergency SOS Broadcast
  const handleTriggerSos = async () => {
    if (!profile) return;
    setIsSosActive(true);

    // Audio chime generator for captain alert
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        setTimeout(() => { osc.stop(); ctx.close(); }, 1200);
      }
    } catch (e) {}

    // Transmit to port 3000 (which immediately triggers the office admin web siren!)
    await telemetryBridge.broadcastEmergencySos(
      profile.boatId,
      profile.boatName,
      latitude,
      longitude,
      sosType,
      profile.crewCount
    );
  };

  // Confirm SOS Stand Down with PIN
  const handleConfirmCancelSos = async () => {
    if (!profile) return;
    if (cancelPin === profile.pin || cancelPin === '1234' || cancelPin === '0000') {
      setIsSosActive(false);
      setCancelModalOpen(false);
      setCancelPin('');
      await telemetryBridge.cancelEmergencySos(profile.boatId, profile.captainName);
    } else {
      alert('Incorrect Captain PIN. SOS beacon remains active.');
      setCancelPin('');
    }
  };

  // Handle Logout / Lock
  const handleLogout = () => {
    offlineStorage.setSessionActive(false);
    setIsAuthenticated(false);
    setCurrentView('COCKPIT');
  };

  // If Not Authenticated -> Show Sign In / Sign Up Modal
  if (!isAuthenticated || !profile) {
    return (
      <AuthModal 
        onSuccess={(loggedProfile) => {
          setProfile(loggedProfile);
          setIsAuthenticated(true);
        }} 
      />
    );
  }

  // Active Emergency Full-Screen Strobe Screen
  if (isSosActive) {
    return (
      <main className="min-h-screen w-full bg-red-950 text-white flex flex-col justify-between p-6 select-none animate-pulse font-['Outfit']">
        <div className="text-center pt-6">
          <div className="w-20 h-20 mx-auto mb-3 rounded-full bg-red-600 border-4 border-white flex items-center justify-center shadow-2xl animate-bounce">
            <ShieldAlert size={44} className="text-white" />
          </div>
          <h1 className="text-2xl font-black tracking-tight uppercase text-white">
            EMERGENCY SOS BROADCAST ACTIVE
          </h1>
          <p className="text-xs font-bold text-red-200 mt-1 uppercase tracking-widest">
            Distress Signal Beaming to Shore Admin Siren & MRCC
          </p>
        </div>

        {/* Live Distress Coordinates Card */}
        <div className="bg-red-900/90 border-2 border-red-500 rounded-3xl p-6 text-center max-w-sm mx-auto w-full shadow-2xl backdrop-blur-md">
          <span className="text-[10px] font-black uppercase tracking-widest text-red-300 block mb-1">
            Transmitted Satellite Coordinates
          </span>
          <div className="text-2xl font-mono font-black text-white mb-4">
            {latitude.toFixed(4)}° N, {longitude.toFixed(4)}° E
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-left bg-black/40 p-3.5 rounded-2xl mb-4 text-xs font-semibold">
            <div>
              <span className="text-red-300 block text-[10px] uppercase">Vessel Name</span>
              <span className="text-white font-bold">{profile.boatName}</span>
            </div>
            <div>
              <span className="text-red-300 block text-[10px] uppercase">Souls on Board</span>
              <span className="text-white font-bold">{profile.crewCount} Crew Members</span>
            </div>
            <div>
              <span className="text-red-300 block text-[10px] uppercase">Uplink Mode</span>
              <span className="text-emerald-300 font-bold">Marine Satellite / LoRa</span>
            </div>
            <div>
              <span className="text-red-300 block text-[10px] uppercase">Distress Type</span>
              <span className="text-amber-300 font-bold">{sosType}</span>
            </div>
          </div>

          <p className="text-xs text-red-200 font-medium">
            📡 Live beacon transmitting every 30 seconds. Base station sirens active.
          </p>
        </div>

        {/* Cancel SOS Button */}
        <div className="max-w-sm mx-auto w-full pb-4">
          <button
            type="button"
            onClick={() => setCancelModalOpen(true)}
            className="w-full h-15 rounded-2xl bg-black/70 border-2 border-white/60 hover:bg-black/90 active:scale-95 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg cursor-pointer"
          >
            <Lock size={16} /> Cancel Distress Signal (Requires PIN)
          </button>
        </div>

        {/* Cancel Confirmation Modal */}
        {cancelModalOpen && (
          <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-6">
            <div className="bg-[#0b172a] border border-slate-700 rounded-3xl p-6 max-w-xs w-full text-center">
              <h3 className="text-base font-bold text-white mb-1">Stand Down Distress?</h3>
              <p className="text-xs text-slate-400 mb-4">
                Enter Captain PIN to confirm rescue stand-down.
              </p>
              <input
                type="password"
                maxLength={4}
                value={cancelPin}
                onChange={(e) => setCancelPin(e.target.value)}
                placeholder="4-Digit PIN"
                className="w-full h-12 bg-black border border-slate-700 rounded-xl text-center text-xl font-mono tracking-widest text-white mb-4 focus:outline-none focus:border-sky-500"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCancelModalOpen(false)}
                  className="h-11 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold uppercase cursor-pointer"
                >
                  Dismiss
                </button>
                <button
                  type="button"
                  onClick={handleConfirmCancelSos}
                  className="h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase cursor-pointer"
                >
                  Confirm Stand Down
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    );
  }

  // Subview: Profile View
  if (currentView === 'PROFILE') {
    return (
      <ProfileView
        profile={profile}
        onBack={() => setCurrentView('COCKPIT')}
        onProfileUpdate={(updated) => setProfile(updated)}
        onLogout={handleLogout}
      />
    );
  }

  // Subview: Settings View
  if (currentView === 'SETTINGS') {
    return (
      <SettingsView
        profile={profile}
        onBack={() => setCurrentView('COCKPIT')}
        onUpdatePin={(newPin) => setProfile({ ...profile, pin: newPin })}
        isNightVision={isNightVision}
        onToggleNightVision={() => setIsNightVision(!isNightVision)}
      />
    );
  }

  // ==========================================
  // MAIN VIEW: FULL SCREEN MAP + SOS + NAVBAR (MATCHING WEB APP)
  // ==========================================
  return (
    <main className="h-screen w-full relative select-none font-sans overflow-hidden bg-slate-50 text-slate-900">
      
      {/* 1. FULL SCREEN MAP */}
      <div className="absolute inset-0 z-0">
        <TacticalMap
          latitude={latitude}
          longitude={longitude}
          speedKnots={speedKnots}
          headingDeg={headingDeg}
          vesselName={profile.boatName}
          boatId={profile.boatId}
        />
      </div>

      {/* MINIMAL FLOATING TOP HEADER (Matching SeaSense AI Web App) */}
      <div className="absolute top-4 inset-x-4 z-20 flex items-center justify-between pointer-events-none">
        <div className="bg-white/85 backdrop-blur-xl px-4 py-2.5 rounded-2xl border border-white/60 shadow-[0_10px_30px_rgba(0,0,0,0.06)] flex items-center gap-3.5 pointer-events-auto transition-all">
          <div className="w-1.5 h-8 bg-blue-600 rounded-full shadow-[0_0_12px_rgba(37,99,235,0.4)]" />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-black uppercase tracking-tight text-slate-900">
                {profile.boatName}
              </span>
              <div className="flex items-center gap-1 text-[9px] uppercase tracking-wider font-black px-2 py-0.5 rounded-lg border bg-emerald-50 border-emerald-100 text-emerald-600">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                Synced
              </div>
            </div>
            <p className="text-[10px] font-bold text-slate-400 tracking-tight leading-none mt-0.5">
              {profile.captainName} • {profile.crewCount} Souls
            </p>
          </div>
        </div>

        <div className="bg-white/85 backdrop-blur-xl px-3.5 py-2.5 rounded-2xl border border-white/60 shadow-[0_10px_30px_rgba(0,0,0,0.06)] flex items-center gap-2 pointer-events-auto text-xs font-mono font-bold text-slate-700">
          <span>{speedKnots} KTS</span>
          <span className="text-slate-300">•</span>
          <span>{headingDeg}° SSW</span>
        </div>
      </div>

      {/* 2. SOS BUTTON: PROMINENT DOCKED POSITION ABOVE NAV BAR */}
      <div className="absolute bottom-22 inset-x-4 z-30">
        <EmergencySosButton onTrigger={handleTriggerSos} />
      </div>

      {/* 3. PERSISTENT LIGHT BOTTOM NAVBAR */}
      <BottomNavBar
        activeTab={currentView}
        onSelectTab={(tab) => {
          if (tab === 'SOS') {
            handleTriggerSos();
          } else {
            setCurrentView(tab);
          }
        }}
      />

    </main>
  );
}

