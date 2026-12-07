import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Vibration,
} from 'react-native';
import { ShieldAlert } from 'lucide-react-native';
import { Language, translations } from '../i18n/translations';

interface EmergencySosButtonProps {
  onTrigger: () => void;
  lang?: Language;
  disabled?: boolean;
}

export const EmergencySosButton: React.FC<EmergencySosButtonProps> = ({
  onTrigger,
  lang = 'en',
  disabled = false,
}) => {
  const t = translations[lang];
  const [progress, setProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const HOLD_DURATION_MS = 2500;

  const startHold = () => {
    if (disabled) return;
    setIsHolding(true);
    setProgress(0);
    try {
      Vibration.vibrate(50);
    } catch {}

    const startTime = Date.now();
    timerRef.current = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const pct = Math.min(100, Math.round((elapsed / HOLD_DURATION_MS) * 100));
      setProgress(pct);

      if (pct >= 100) {
        if (timerRef.current) clearInterval(timerRef.current);
        timerRef.current = null;
        setIsHolding(false);
        setProgress(0);
        try {
          Vibration.vibrate([0, 150, 80, 150]);
        } catch {}
        onTrigger();
      }
    }, 40);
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
    <View style={styles.wrapper}>
      <TouchableOpacity
        activeOpacity={0.92}
        onPressIn={startHold}
        onPressOut={cancelHold}
        disabled={disabled}
        style={[styles.mainButton, isHolding && styles.mainButtonHolding]}
        accessibilityRole="button"
        accessibilityLabel={t.sosHoldButton}
      >
        <View style={[styles.progressFill, { width: `${progress}%` }]} />

        <View style={styles.contentRow}>
          <View style={styles.iconBox}>
            <ShieldAlert size={24} color="#ffffff" strokeWidth={2.4} />
          </View>

          <View style={styles.textContainer}>
            <Text style={styles.sosMainTitle} numberOfLines={1}>
              {progress > 0 ? `${t.sosHolding} ${progress}%` : t.sosHoldButton}
            </Text>
            <Text style={styles.sosDescription} numberOfLines={1}>
              {t.sosSubDesc}
            </Text>
          </View>

          <View style={styles.percentBox}>
            <Text style={styles.percentText}>{progress}%</Text>
          </View>
        </View>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  mainButton: {
    backgroundColor: '#dc2626',
    borderWidth: 1,
    borderColor: '#ef4444',
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#dc2626',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  mainButtonHolding: {
    backgroundColor: '#b91c1c',
    borderColor: '#fecaca',
  },
  progressFill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 12,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textContainer: {
    flex: 1,
  },
  sosMainTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: 0.3,
  },
  sosDescription: {
    fontSize: 11,
    fontWeight: '600',
    color: '#fee2e2',
    marginTop: 2,
  },
  percentBox: {
    minWidth: 46,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.25)',
    alignItems: 'center',
  },
  percentText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#ffffff',
    fontVariant: ['tabular-nums'],
  },
});
