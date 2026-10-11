import React, { useState } from 'react';
import { 
  ArrowLeft, 
  Download, 
  Moon, 
  Volume2, 
  Lock, 
  Layers
} from 'lucide-react';
import { offlineStorage, CaptainProfile } from '../services/offlineStorage';

interface SettingsViewProps {
  profile: CaptainProfile;
  onBack: () => void;
  onUpdatePin: (newPin: string) => void;
  isNightVision: boolean;
  onToggleNightVision: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  profile,
  onBack,
  onUpdatePin,
  isNightVision,
  onToggleNightVision
}) => {
  const [cacheProgress, setCacheProgress] = useState(100);
  const [isCaching, setIsCaching] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [pinSuccess, setPinSuccess] = useState(false);

  // Pre-Cache Offline Nautical Charts Simulation
  const handlePreCacheCharts = () => {
    setIsCaching(true);
    setCacheProgress(10);
    const interval = setInterval(() => {
      setCacheProgress((p) => {
        if (p >= 100) {
          clearInterval(interval);
          setIsCaching(false);
          return 100;
        }
        return p + 25;
      });
    }, 300);
  };

  // Test Siren using Web Audio API
  const handleTestSiren = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(650, ctx.currentTime);
      gain.gain.setValueAtTime(0.1, ctx.currentTime);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      setTimeout(() => {
        osc.stop();
        ctx.close();
      }, 800);
    } catch (e) {}
  };

  const handleSavePin = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPin.length === 4) {
      const updated = { ...profile, pin: newPin };
      offlineStorage.saveProfile(updated);
      onUpdatePin(newPin);
      setPinSuccess(true);
      setNewPin('');
      setTimeout(() => setPinSuccess(false), 2500);
    }
  };

  return (
    <div className="fixed inset-0 z-40 bg-slate-50 text-slate-900 flex flex-col justify-between p-6 overflow-y-auto select-none font-sans animate-in fade-in duration-150">
      <div className="max-w-md mx-auto w-full">
        
        {/* Top Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-200/80 mb-4">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600 hover:text-blue-700 transition-colors cursor-pointer"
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
          
          {/* Section 1: Offline Nautical Chart Caching */}
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Layers size={18} />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-900 block">Offline Nautical Charts</span>
                  <span className="text-[11px] text-slate-400">Sindh Shelf & Deep Offshore Grid</span>
                </div>
              </div>
              <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
                100% Ready
              </span>
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden mb-3">
              <div 
                className="bg-emerald-500 h-full transition-all duration-300" 
                style={{ width: `${cacheProgress}%` }}
              />
            </div>

            <button
              type="button"
              disabled={isCaching}
              onClick={handlePreCacheCharts}
              className="w-full py-2.5 bg-slate-50 hover:bg-slate-100 active:scale-95 text-blue-600 text-xs font-bold uppercase tracking-wider rounded-xl border border-slate-200 flex items-center justify-center gap-2 cursor-pointer transition-all"
            >
              <Download size={15} />
              <span>{isCaching ? `Caching ${cacheProgress}%...` : 'Re-Sync 48h Weather & Tiles'}</span>
            </button>
          </div>

          {/* Section 2: Night Vision HUD Mode */}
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
              type="button"
              onClick={onToggleNightVision}
              className={`w-12 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                isNightVision ? 'bg-blue-600' : 'bg-slate-200'
              }`}
            >
              <div className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                isNightVision ? 'translate-x-6' : 'translate-x-0'
              }`} />
            </button>
          </div>

          {/* Section 3: Audio Siren Test */}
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
              type="button"
              onClick={handleTestSiren}
              className="px-3.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 active:scale-95 text-slate-700 text-xs font-bold uppercase tracking-wider cursor-pointer transition-all"
            >
              Test Horn
            </button>
          </div>

          {/* Section 4: Change 4-Digit Security PIN */}
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-slate-50 text-slate-600 flex items-center justify-center">
                <Lock size={18} />
              </div>
              <div>
                <span className="text-xs font-bold text-slate-900 block">Update 4-Digit Master PIN</span>
                <span className="text-[11px] text-slate-400">Current PIN: {profile.pin}</span>
              </div>
            </div>

            <form onSubmit={handleSavePin} className="flex gap-2">
              <input
                type="password"
                maxLength={4}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder="New 4 Digits"
                className="flex-1 h-11 bg-slate-50 border border-slate-200 rounded-xl px-3 font-mono text-center text-lg text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white transition-colors"
              />
              <button
                type="submit"
                disabled={newPin.length !== 4}
                className="px-5 h-11 bg-blue-600 hover:bg-blue-700 active:scale-95 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-xs uppercase rounded-xl transition-all cursor-pointer shadow-md shadow-blue-500/20"
              >
                Update
              </button>
            </form>

            {pinSuccess && (
              <span className="text-xs font-bold text-emerald-600 block mt-2 text-center">
                ✓ Master PIN updated successfully
              </span>
            )}
          </div>

        </div>
      </div>

      {/* Done Button */}
      <div className="max-w-md mx-auto w-full pt-4">
        <button
          type="button"
          onClick={onBack}
          className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold text-xs uppercase tracking-wider rounded-2xl shadow-lg shadow-blue-500/25 flex items-center justify-center cursor-pointer transition-all"
        >
          <span>Save & Return to Map</span>
        </button>
      </div>

    </div>
  );
};
