import React, { useState, useRef, useEffect } from 'react';
import { 
  View, 
  Text, 
  TouchableOpacity, 
  StyleSheet, 
  Vibration 
} from 'react-native';
import { ShieldAlert, Radio } from 'lucide-react-native';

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
  const timerRef = useRef<any>(null);

  const HOLD_DURATION_MS = 2500; // 2.5 seconds hold for optimal responsiveness

  const startHold = () => {
    if (disabled) return;
    setIsHolding(true);
    setProgress(0);
    try { Vibration.vibrate(50); } catch (e) {}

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
        try { Vibration.vibrate([0, 150, 100, 150]); } catch (e) {}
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
        activeOpacity={0.9}
        onPressIn={startHold}
        onPressOut={cancelHold}
        disabled={disabled}
        style={[
          styles.mainButton,
          isHolding && styles.mainButtonHolding
        ]}
        accessibilityRole="button"
        accessibilityLabel="Emergency SOS Distress Button. Hold for 3 seconds"
      >
        {/* Crisp Rectangular Progress Fill Overlay (Zero Round Edges) */}
        <View 
          style={[
            styles.progressFill, 
            { width: `${progress}%` }
          ]} 
        />

        {/* Content Row */}
        <View style={styles.contentRow}>
          {/* Left Icon Block */}
          <View style={styles.iconBox}>
            <ShieldAlert size={26} color="#ffffff" strokeWidth={2.4} />
          </View>

          {/* Center Text Area */}
          <View style={styles.textContainer}>
            <View style={styles.headerRow}>
              <View style={styles.livePingDot} />
              <Text style={styles.sosSubLabel}>SATELLITE DISTRESS BEACON</Text>
            </View>

            <Text style={styles.sosMainTitle}>
              {progress > 0 ? `HOLDING... ${progress}%` : 'HOLD 3s FOR EMERGENCY SOS'}
            </Text>

            <Text style={styles.sosDescription}>
              Instant Coast Guard MRCC & Fleet Office Siren
            </Text>
          </View>

          {/* Right Sharp Percentage Box */}
          <View style={styles.percentBox}>
            <Text style={styles.percentText}>{progress}%</Text>
            <Text style={styles.percentLabel}>HOLD</Text>
          </View>
        </View>

        {/* Bottom Micro Progress Line */}
        <View style={styles.microTrack}>
          <View style={[styles.microBar, { width: `${progress}%` }]} />
        </View>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    borderRadius: 18
  },
  mainButton: {
    backgroundColor: '#e11d48',
    borderWidth: 1,
    borderColor: '#f43f5e',
    borderRadius: 18,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#e11d48',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6
  },
  mainButtonHolding: {
    backgroundColor: '#be123c',
    borderColor: '#fda4af'
  },
  progressFill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#881337',
    borderRadius: 18,
    zIndex: 1
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    zIndex: 2
  },
  iconBox: {
    width: 42,
    height: 42,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12
  },
  textContainer: {
    flex: 1
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2
  },
  livePingDot: {
    width: 6,
    height: 6,
    backgroundColor: '#fef08a',
    borderRadius: 3
  },
  sosSubLabel: {
    color: '#fee2e2',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8
  },
  sosMainTitle: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.5
  },
  sosDescription: {
    color: '#fca5a5',
    fontSize: 10,
    fontWeight: '600',
    marginTop: 1
  },
  percentBox: {
    width: 52,
    height: 42,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8
  },
  percentText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '900',
    fontVariant: ['tabular-nums']
  },
  percentLabel: {
    color: '#fca5a5',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.5
  },
  microTrack: {
    height: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    width: '100%',
    borderRadius: 2
  },
  microBar: {
    height: 4,
    backgroundColor: '#fef08a',
    borderRadius: 2
  }
});
