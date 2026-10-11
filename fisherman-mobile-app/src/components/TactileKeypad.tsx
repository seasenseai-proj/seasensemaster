import React from 'react';
import { Delete, Sparkles } from 'lucide-react';

interface TactileKeypadProps {
  onDigitPress: (digit: string) => void;
  onClear: () => void;
  onQuickDemo?: () => void;
}

export const TactileKeypad: React.FC<TactileKeypadProps> = ({
  onDigitPress,
  onClear,
  onQuickDemo
}) => {
  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div className="grid grid-cols-3 gap-2.5 w-full max-w-xs mx-auto">
      {digits.map((num) => (
        <button
          key={num}
          type="button"
          onClick={() => onDigitPress(num)}
          className="h-13 rounded-2xl bg-slate-50 border border-slate-200 hover:bg-blue-50 hover:border-blue-300 active:scale-95 text-xl font-bold text-slate-800 transition-all shadow-sm flex items-center justify-center cursor-pointer select-none"
        >
          {num}
        </button>
      ))}

      {/* Clear Button */}
      <button
        type="button"
        onClick={onClear}
        className="h-13 rounded-2xl bg-slate-100 border border-slate-200 hover:bg-slate-200 active:scale-95 text-slate-600 flex items-center justify-center transition-all cursor-pointer select-none"
        title="Delete Digit"
      >
        <Delete size={20} />
      </button>

      {/* Zero */}
      <button
        type="button"
        onClick={() => onDigitPress('0')}
        className="h-13 rounded-2xl bg-slate-50 border border-slate-200 hover:bg-blue-50 hover:border-blue-300 active:scale-95 text-xl font-bold text-slate-800 transition-all shadow-sm flex items-center justify-center cursor-pointer select-none"
      >
        0
      </button>

      {/* Quick Demo Fill (1234) */}
      <button
        type="button"
        onClick={onQuickDemo}
        className="h-13 rounded-2xl bg-blue-50 border border-blue-200 hover:bg-blue-100 active:scale-95 text-blue-600 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1 transition-all cursor-pointer select-none"
        title="Quick Fill Demo PIN"
      >
        <Sparkles size={14} />
        <span>1234</span>
      </button>
    </div>
  );
};
