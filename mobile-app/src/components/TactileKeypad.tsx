import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Delete, Sparkles } from 'lucide-react-native';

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
    <View style={styles.container}>
      <View style={styles.grid}>
        {digits.map((num) => (
          <TouchableOpacity
            key={num}
            activeOpacity={0.7}
            onPress={() => onDigitPress(num)}
            style={styles.keyButton}
            accessibilityRole="button"
            accessibilityLabel={`Digit ${num}`}
          >
            <Text style={styles.keyText}>{num}</Text>
          </TouchableOpacity>
        ))}

        {/* Clear Button */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={onClear}
          style={[styles.keyButton, styles.specialKey]}
          accessibilityRole="button"
          accessibilityLabel="Clear digit"
        >
          <Delete size={22} color="#0f172a" />
        </TouchableOpacity>

        {/* Zero */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => onDigitPress('0')}
          style={styles.keyButton}
          accessibilityRole="button"
          accessibilityLabel="Digit 0"
        >
          <Text style={styles.keyText}>0</Text>
        </TouchableOpacity>

        {/* Demo Fill */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={onQuickDemo}
          style={[styles.keyButton, styles.demoKey]}
          accessibilityRole="button"
          accessibilityLabel="Quick demo pin"
        >
          <Sparkles size={14} color="#0284c7" />
          <Text style={styles.demoText}>1234</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    marginTop: 10
  },
  grid: {
    width: 290,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8
  },
  keyButton: {
    width: 88,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2
  },
  keyText: {
    color: '#0f172a',
    fontSize: 22,
    fontWeight: '800'
  },
  specialKey: {
    backgroundColor: '#f1f5f9',
    borderColor: '#e2e8f0'
  },
  demoKey: {
    backgroundColor: '#eff6ff',
    borderColor: '#bfdbfe',
    flexDirection: 'row',
    gap: 4
  },
  demoText: {
    color: '#2563eb',
    fontSize: 13,
    fontWeight: '800'
  }
});
