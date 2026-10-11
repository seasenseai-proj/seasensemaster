import React, { useState, useRef, useEffect } from 'react';
import { ShieldAlert } from 'lucide-react';

interface EmergencySosButtonProps {
  onTrigger: () => void;
  disabled?: boolean;
}

export const EmergencySosButton: React.FC<EmergencySosButtonProps> = ({
  onTrigger,
  disabled = false
}) => {
  const [progress, setProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const timerRef = useRef<number | null>(null);

  const HOLD_DURATION_MS = 2500;

  const startHold = () => {
    if (disabled) return;
    setIsHolding(true);
    setProgress(0);

    const startTime = Date.now();

    timerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - startTime;
      const pct = Math.min(100, Math.round((elapsed / HOLD_DURATION_MS) * 100));
      setProgress(pct);

      if (pct >= 100) {
        if (timerRef.current) clearInterval(timerRef.current);
        timerRef.current = null;
        setIsHolding(false);
        setProgress(0);
        onTrigger();
      }
    }, 35);
  };

  const cancelHold = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsHolding(false);
    setProgress(0);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  return (
    <div className="relative w-full select-none">
      <button
        type="button"
        disabled={disabled}
        onMouseDown={startHold}
        onMouseUp={cancelHold}
        onMouseLeave={cancelHold}
        onTouchStart={startHold}
        onTouchEnd={cancelHold}
        className={`relative w-full h-15 bg-gradient-to-r from-rose-600 to-red-600 text-white rounded-2xl shadow-xl shadow-rose-600/30 border border-rose-500/40 overflow-hidden flex items-center justify-between px-5 cursor-pointer transition-all active:scale-[0.98] ${
          isHolding ? 'ring-4 ring-rose-300' : ''
        }`}
        aria-label="Emergency SOS button. Hold 3 seconds"
      >
        {/* Smooth Hold Progress Meter Fill */}
        <div 
          className="absolute top-0 bottom-0 left-0 bg-rose-950/40 transition-all duration-75 pointer-events-none"
          style={{ width: `${progress}%` }}
        />

        {/* Content Row */}
        <div className="relative z-10 flex items-center gap-3 w-full">
          <div className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0 border border-white/30 shadow-inner">
            <ShieldAlert size={20} className="text-white drop-shadow" />
          </div>

          <div className="text-left flex-1">
            <div className="text-sm font-black text-white tracking-wider uppercase leading-tight drop-shadow-sm">
              {progress > 0 ? `TRANSMITTING DISTRESS... ${progress}%` : 'EMERGENCY SOS DISTRESS'}
            </div>
            <div className="text-rose-100 text-[10px] font-bold tracking-tight">
              {progress > 0 ? 'Release to cancel distress signal' : 'PRESS & HOLD 3 SECONDS TO TRANSMIT'}
            </div>
          </div>

          <div className="shrink-0">
            <span className="inline-block bg-white/20 backdrop-blur-md text-white text-[11px] font-black uppercase px-2.5 py-1 rounded-xl border border-white/30 shadow-sm">
              {progress > 0 ? `${Math.ceil((100 - progress) / 33)}s` : '3s Hold'}
            </span>
          </div>
        </div>
      </button>
    </div>
  );
};
