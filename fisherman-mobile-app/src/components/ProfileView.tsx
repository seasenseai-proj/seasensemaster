import React, { useState } from 'react';
import { 
  User, 
  Ship, 
  Phone, 
  Users, 
  MapPin, 
  ArrowLeft, 
  Save, 
  PhoneCall, 
  LogOut,
  Plus,
  Minus,
  ShieldCheck
} from 'lucide-react';
import { CaptainProfile, offlineStorage } from '../services/offlineStorage';

interface ProfileViewProps {
  profile: CaptainProfile;
  onBack: () => void;
  onProfileUpdate: (updated: CaptainProfile) => void;
  onLogout: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  onBack,
  onProfileUpdate,
  onLogout
}) => {
  const [crewCount, setCrewCount] = useState(profile.crewCount);
  const [emergencyPhone, setEmergencyPhone] = useState(profile.emergencyPhone);
  const [isEditing, setIsEditing] = useState(false);
  const [saveToast, setSaveToast] = useState(false);

  const handleSave = () => {
    const updated: CaptainProfile = {
      ...profile,
      crewCount,
      emergencyPhone
    };
    offlineStorage.saveProfile(updated);
    onProfileUpdate(updated);
    setIsEditing(false);
    setSaveToast(true);
    setTimeout(() => setSaveToast(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-40 bg-slate-50 text-slate-900 flex flex-col justify-between p-6 overflow-y-auto select-none font-sans animate-in fade-in duration-150">
      <div className="max-w-md mx-auto w-full">
        
        {/* Top Navigation */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-200/80 mb-5">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600 hover:text-blue-700 transition-colors cursor-pointer"
          >
            <ArrowLeft size={16} strokeWidth={2.5} />
            <span>Back to Live Map</span>
          </button>

          <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center gap-1">
            <ShieldCheck size={12} /> Certified Vessel
          </span>
        </div>

        {/* Profile Header Box */}
        <div className="bg-white rounded-3xl p-5 mb-4 shadow-sm border border-slate-100 flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-sky-500 flex items-center justify-center text-white font-black text-2xl shadow-md shadow-blue-500/20">
            {profile.captainName.charAt(0)}
          </div>
          <div>
            <h2 className="text-lg font-black text-slate-900 tracking-tight">{profile.captainName}</h2>
            <div className="flex items-center gap-1.5 text-xs text-blue-600 font-bold">
              <Ship size={14} />
              <span>{profile.boatName}</span>
            </div>
            <span className="text-[10px] text-slate-400 font-mono font-bold block mt-0.5">
              ID: {profile.boatId}
            </span>
          </div>
        </div>

        {/* Vessel Specifications & Manifest Grid */}
        <div className="space-y-3">
          
          {/* Active Crew Manifest Selector */}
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
                type="button"
                onClick={() => setCrewCount((c) => Math.max(1, c - 1))}
                className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-800 flex items-center justify-center cursor-pointer transition-all font-bold"
                title="Decrease Crew"
              >
                <Minus size={15} />
              </button>
              <span className="w-6 text-center font-mono font-black text-sm">{crewCount}</span>
              <button
                type="button"
                onClick={() => setCrewCount((c) => Math.min(25, c + 1))}
                className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-800 flex items-center justify-center cursor-pointer transition-all font-bold"
                title="Increase Crew"
              >
                <Plus size={15} />
              </button>
            </div>
          </div>

          {/* Home Port & Harbor */}
          <div className="bg-white rounded-2xl p-4 flex items-center justify-between shadow-sm border border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-50 text-slate-600 flex items-center justify-center">
                <MapPin size={18} />
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
                  Base Harbor
                </span>
                <span className="text-xs font-bold text-slate-900">{profile.harbor}</span>
              </div>
            </div>
            <span className="text-xs font-mono font-bold text-slate-400">Zone 1</span>
          </div>

          {/* Captain Mobile Phone */}
          <div className="bg-white rounded-2xl p-4 flex items-center justify-between shadow-sm border border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-50 text-slate-600 flex items-center justify-center">
                <Phone size={18} />
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
                  Captain Mobile
                </span>
                <span className="text-xs font-mono font-bold text-slate-900">{profile.phone}</span>
              </div>
            </div>
          </div>

          {/* Emergency Next-of-Kin Contact */}
          <div className="bg-rose-50/70 border border-rose-100 rounded-2xl p-4 shadow-sm">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold text-rose-600 uppercase tracking-widest flex items-center gap-1.5">
                <PhoneCall size={13} /> Emergency Next-of-Kin Contact
              </span>
              <a
                href={`tel:${emergencyPhone}`}
                className="text-xs font-bold text-blue-600 hover:underline"
              >
                Call Contact
              </a>
            </div>
            {isEditing ? (
              <input
                type="tel"
                value={emergencyPhone}
                onChange={(e) => setEmergencyPhone(e.target.value)}
                className="w-full h-10 bg-white border border-rose-200 rounded-xl px-3 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-rose-400"
              />
            ) : (
              <span className="text-xs font-mono font-bold text-slate-900 block">
                {emergencyPhone || 'Not set'}
              </span>
            )}
          </div>

        </div>

        {/* Save Confirmation Toast */}
        {saveToast && (
          <div className="mt-3 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold text-center animate-in fade-in">
            ✓ Vessel & Crew Manifest saved offline
          </div>
        )}

      </div>

      {/* Action Buttons */}
      <div className="max-w-md mx-auto w-full pt-4 space-y-2.5">
        <button
          type="button"
          onClick={handleSave}
          className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold text-xs uppercase tracking-wider rounded-2xl shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2 cursor-pointer transition-all"
        >
          <Save size={16} />
          <span>Save Changes Offline</span>
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="w-full py-3 bg-white hover:bg-rose-50 active:scale-95 text-rose-600 font-bold text-xs uppercase tracking-wider rounded-2xl border border-rose-200 flex items-center justify-center gap-2 cursor-pointer transition-all"
        >
          <LogOut size={15} />
          <span>Lock App / Switch Captain</span>
        </button>
      </div>

    </div>
  );
};
