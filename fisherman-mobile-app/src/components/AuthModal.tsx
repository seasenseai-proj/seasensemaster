import React, { useState } from 'react';
import { 
  Anchor, 
  Ship, 
  User, 
  Phone, 
  Users, 
  MapPin, 
  Lock, 
  Check, 
  ArrowRight,
  ShieldCheck,
  AlertCircle
} from 'lucide-react';
import { TactileKeypad } from './TactileKeypad';
import { offlineStorage, CaptainProfile } from '../services/offlineStorage';

interface AuthModalProps {
  onSuccess: (profile: CaptainProfile) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ onSuccess }) => {
  const [mode, setMode] = useState<'SIGN_IN' | 'SIGN_UP'>('SIGN_IN');

  // Sign In State
  const [signInPin, setSignInPin] = useState('');
  const [signInError, setSignInError] = useState(false);

  // Sign Up Form State
  const [step, setStep] = useState<1 | 2>(1);
  const [captainName, setCaptainName] = useState('');
  const [phone, setPhone] = useState('');
  const [boatId, setBoatId] = useState('VESSEL-PK-082');
  const [boatName, setBoatName] = useState('Al-Madina (PK-082)');
  const [harbor, setHarbor] = useState('Karachi Fish Harbour');
  const [crewCount, setCrewCount] = useState(6);
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [signUpPin, setSignUpPin] = useState('');
  const [signUpError, setSignUpError] = useState('');

  // Handle Sign In PIN Input
  const handleSignInDigit = (digit: string) => {
    if (signInPin.length < 4) {
      const nextPin = signInPin + digit;
      setSignInPin(nextPin);
      setSignInError(false);

      if (nextPin.length === 4) {
        if (offlineStorage.verifyPin(nextPin)) {
          offlineStorage.setSessionActive(true);
          const profile = offlineStorage.getProfile() || {
            id: 'USER-' + Date.now(),
            captainName: 'Rashid Khan',
            phone: '0300-2456781',
            boatId: 'VESSEL-PK-082',
            boatName: 'Al-Madina (PK-082)',
            harbor: 'Karachi Fish Harbour',
            crewCount: 6,
            emergencyPhone: '0302-9988771',
            pin: nextPin,
            registeredAt: new Date().toISOString()
          };
          setTimeout(() => onSuccess(profile), 150);
        } else {
          setSignInError(true);
          setSignInPin('');
        }
      }
    }
  };

  // Handle Sign Up PIN Input
  const handleSignUpDigit = (digit: string) => {
    if (signUpPin.length < 4) {
      const nextPin = signUpPin + digit;
      setSignUpPin(nextPin);

      if (nextPin.length === 4) {
        const newProfile: CaptainProfile = {
          id: `CAPT-${Date.now().toString().slice(-5)}`,
          captainName: captainName || 'Captain On Duty',
          phone: phone || '0300-0000000',
          boatId: boatId || 'VESSEL-PK-082',
          boatName: boatName || 'Fishing Vessel',
          harbor: harbor || 'Fish Harbour',
          crewCount: Number(crewCount) || 6,
          emergencyPhone: emergencyPhone || phone,
          pin: nextPin,
          registeredAt: new Date().toISOString()
        };

        offlineStorage.saveProfile(newProfile);
        setTimeout(() => onSuccess(newProfile), 150);
      }
    }
  };

  const handleNextStepSignUp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!captainName.trim()) {
      setSignUpError('Please enter Captain Name');
      return;
    }
    setSignUpError('');
    setStep(2);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/30 backdrop-blur-md flex items-center justify-center p-4 select-none overflow-y-auto font-sans">
      
      {/* Container Card matching web app Login */}
      <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-100 flex flex-col my-auto">
        
        {/* Header Block with Blue Gradient */}
        <div className="p-6 pb-5 bg-gradient-to-br from-blue-600 to-sky-500 text-white flex flex-col items-center">
          <div className="h-14 w-14 bg-white/10 rounded-2xl flex items-center justify-center mb-3 backdrop-blur-md border border-white/20 shadow-md">
            <Anchor className="h-7 w-7 text-white drop-shadow-md" />
          </div>
          <h1 className="text-2xl font-black tracking-tight uppercase">SeaSense AI</h1>
          <p className="text-blue-100 text-xs font-semibold text-center mt-0.5">Fisherman Tactical Cockpit</p>
        </div>

        {/* Form Body */}
        <div className="p-6">
          
          {/* Segmented Mode Toggle */}
          <div className="flex p-1 bg-slate-100 rounded-2xl border border-slate-200/80 mb-5">
            <button
              type="button"
              onClick={() => { setMode('SIGN_IN'); setSignInPin(''); setSignInError(false); }}
              className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer rounded-xl ${
                mode === 'SIGN_IN' 
                  ? 'bg-white text-blue-600 shadow-sm font-black' 
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Sign In (PIN)
            </button>
            <button
              type="button"
              onClick={() => { setMode('SIGN_UP'); setStep(1); setSignUpPin(''); }}
              className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer rounded-xl ${
                mode === 'SIGN_UP' 
                  ? 'bg-white text-blue-600 shadow-sm font-black' 
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Register Vessel
            </button>
          </div>

          {/* ========================================= */}
          {/* MODE 1: SIGN IN (TACTILE PIN)             */}
          {/* ========================================= */}
          {mode === 'SIGN_IN' && (
            <div className="text-center animate-in fade-in duration-200">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-3">
                Enter 4-Digit Captain PIN
              </span>

              {/* PIN Slots */}
              <div className={`flex justify-center gap-3 mb-5 ${signInError ? 'animate-bounce' : ''}`}>
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className={`w-12 h-14 rounded-2xl border-2 flex items-center justify-center transition-all ${
                      signInPin.length > idx
                        ? 'border-blue-500 bg-blue-50/60 text-blue-600 shadow-md shadow-blue-500/10'
                        : 'border-slate-200 bg-slate-50 text-slate-400'
                    }`}
                  >
                    {signInPin.length > idx ? (
                      <div className="w-3.5 h-3.5 rounded-full bg-blue-600"></div>
                    ) : (
                      <div className="w-2 h-2 rounded-full bg-slate-300"></div>
                    )}
                  </div>
                ))}
              </div>

              {signInError && (
                <div className="mb-4 text-xs font-bold text-rose-600 flex items-center justify-center gap-1.5 animate-pulse bg-rose-50 px-3 py-1.5 rounded-xl border border-rose-100">
                  <AlertCircle size={14} />
                  <span>Incorrect PIN. Try demo PIN: 1234</span>
                </div>
              )}

              {/* Tactile Keypad */}
              <TactileKeypad
                onDigitPress={handleSignInDigit}
                onClear={() => setSignInPin((p) => p.slice(0, -1))}
                onQuickDemo={() => {
                  setSignInPin('1234');
                  setTimeout(() => {
                    const demo = offlineStorage.getProfile() || {
                      id: 'DEMO-01',
                      captainName: 'Rashid Khan',
                      phone: '0300-2456781',
                      boatId: 'VESSEL-PK-082',
                      boatName: 'Al-Madina (PK-082)',
                      harbor: 'Karachi Fish Harbour',
                      crewCount: 6,
                      emergencyPhone: '0302-9988771',
                      pin: '1234',
                      registeredAt: new Date().toISOString()
                    };
                    onSuccess(demo);
                  }, 150);
                }}
              />

              <p className="text-[11px] text-slate-400 font-medium mt-4">
                100% Offline Authenticated • Deep Sea Ready
              </p>
            </div>
          )}

          {/* ========================================= */}
          {/* MODE 2: SIGN UP / REGISTER NEW VESSEL     */}
          {/* ========================================= */}
          {mode === 'SIGN_UP' && step === 1 && (
            <form onSubmit={handleNextStepSignUp} className="space-y-3.5 text-left animate-in fade-in duration-200">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Captain Full Name
                </label>
                <div className="relative">
                  <User size={15} className="absolute left-3.5 top-3.5 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={captainName}
                    onChange={(e) => setCaptainName(e.target.value)}
                    placeholder="Capt. Rashid Khan"
                    className="w-full h-11 bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 text-xs font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Boat Name & Registration ID
                </label>
                <div className="relative">
                  <Ship size={15} className="absolute left-3.5 top-3.5 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={boatName}
                    onChange={(e) => setBoatName(e.target.value)}
                    placeholder="Al-Madina (PK-082)"
                    className="w-full h-11 bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 text-xs font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Mobile Phone
                  </label>
                  <div className="relative">
                    <Phone size={14} className="absolute left-3 top-3.5 text-slate-400" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0300-1234567"
                      className="w-full h-11 bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-2 text-xs font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Crew Count
                  </label>
                  <div className="relative">
                    <Users size={14} className="absolute left-3 top-3.5 text-slate-400" />
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={crewCount}
                      onChange={(e) => setCrewCount(Number(e.target.value))}
                      className="w-full h-11 bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-2 text-xs font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white transition-colors"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Emergency Next-of-Kin Phone
                </label>
                <div className="relative">
                  <Phone size={14} className="absolute left-3 top-3.5 text-slate-400" />
                  <input
                    type="tel"
                    value={emergencyPhone}
                    onChange={(e) => setEmergencyPhone(e.target.value)}
                    placeholder="0302-9988771"
                    className="w-full h-11 bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-2 text-xs font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white transition-colors"
                  />
                </div>
              </div>

              {signUpError && (
                <span className="text-xs text-rose-600 font-bold block">{signUpError}</span>
              )}

              <button
                type="submit"
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold text-xs uppercase tracking-wider rounded-2xl shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2 mt-4 cursor-pointer transition-all"
              >
                <span>Continue: Set 4-Digit PIN</span>
                <ArrowRight size={16} />
              </button>
            </form>
          )}

          {/* SIGN UP STEP 2: SET 4-DIGIT PIN */}
          {mode === 'SIGN_UP' && step === 2 && (
            <div className="text-center animate-in fade-in duration-200">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-3">
                Set Your 4-Digit Security PIN
              </span>

              {/* PIN Slots */}
              <div className="flex justify-center gap-3 mb-5">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className={`w-12 h-14 rounded-2xl border-2 flex items-center justify-center transition-all ${
                      signUpPin.length > idx
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-600 shadow-md shadow-emerald-500/10'
                        : 'border-slate-200 bg-slate-50 text-slate-400'
                    }`}
                  >
                    {signUpPin.length > idx ? (
                      <div className="w-3.5 h-3.5 rounded-full bg-emerald-600"></div>
                    ) : (
                      <div className="w-2 h-2 rounded-full bg-slate-300"></div>
                    )}
                  </div>
                ))}
              </div>

              <TactileKeypad
                onDigitPress={handleSignUpDigit}
                onClear={() => setSignUpPin((p) => p.slice(0, -1))}
                onQuickDemo={() => {
                  setSignUpPin('1234');
                  setTimeout(() => {
                    const newProfile: CaptainProfile = {
                      id: `CAPT-${Date.now().toString().slice(-5)}`,
                      captainName: captainName || 'Rashid Khan',
                      phone: phone || '0300-2456781',
                      boatId: boatId || 'VESSEL-PK-082',
                      boatName: boatName || 'Al-Madina (PK-082)',
                      harbor: harbor || 'Karachi Fish Harbour',
                      crewCount: Number(crewCount) || 6,
                      emergencyPhone: emergencyPhone || '0302-9988771',
                      pin: '1234',
                      registeredAt: new Date().toISOString()
                    };
                    offlineStorage.saveProfile(newProfile);
                    onSuccess(newProfile);
                  }, 150);
                }}
              />

              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-xs font-bold text-slate-500 hover:text-blue-600 mt-4 block mx-auto underline cursor-pointer"
              >
                ← Back to Vessel Details
              </button>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-3 bg-slate-50/80 border-t border-slate-100 text-center text-[11px] text-slate-500 font-semibold flex items-center justify-center gap-1.5">
          <ShieldCheck size={14} className="text-emerald-500" />
          <span>SeaSense Maritime PWA Engine • Deep Sea Ready</span>
        </div>

      </div>

    </div>
  );
};
