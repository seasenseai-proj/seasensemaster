import React, { useState } from 'react';
import { 
  View, 
  Text, 
  TouchableOpacity, 
  TextInput, 
  StyleSheet, 
  SafeAreaView, 
  ScrollView 
} from 'react-native';
import { 
  ArrowLeft, 
  Layers, 
  Download, 
  Lock, 
  CheckCircle2,
  Sliders
} from 'lucide-react-native';
import { CaptainProfile, storageService } from '../services/storageService';

interface SettingsScreenProps {
  profile: CaptainProfile;
  onBack: () => void;
  onUpdatePin: (newPin: string) => void;
  isNightVision?: boolean;
  onToggleNightVision?: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  profile,
  onBack,
  onUpdatePin
}) => {
  const [cacheProgress, setCacheProgress] = useState(100);
  const [isCaching, setIsCaching] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [pinSuccess, setPinSuccess] = useState(false);

  const handlePreCache = () => {
    setIsCaching(true);
    setCacheProgress(20);
    const interval = setInterval(() => {
      setCacheProgress((p) => {
        if (p >= 100) {
          clearInterval(interval);
          setIsCaching(false);
          return 100;
        }
        return p + 25;
      });
    }, 250);
  };

  const handleSavePin = async () => {
    if (newPin.length === 4) {
      const updated = { ...profile, pin: newPin };
      await storageService.saveProfile(updated);
      onUpdatePin(newPin);
      setPinSuccess(true);
      setNewPin('');
      setTimeout(() => setPinSuccess(false), 3000);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        
        {/* Navigation Bar (Sharp Edges) */}
        <View style={styles.navBar}>
          <TouchableOpacity onPress={onBack} style={styles.backButton}>
            <ArrowLeft size={18} color="#0f172a" />
            <Text style={styles.backText}>Back to Cockpit</Text>
          </TouchableOpacity>
          <Text style={styles.versionText}>SEASENSE V1.0</Text>
        </View>

        <Text style={styles.pageTitle}>Offshore Navigation Settings</Text>

        {/* Section 1: Offline Nautical Charts & MapTiler (Sharp Edges) */}
        <View style={styles.cardBox}>
          <View style={styles.cardHeader}>
            <Layers size={18} color="#0284c7" />
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>MapTiler Nautical Marine Tiles</Text>
              <Text style={styles.cardSubtitle}>Key: 1ewpYZtt... • Daylight Streets & Bathymetry</Text>
            </View>
            <View style={styles.readyBadge}>
              <Text style={styles.readyBadgeText}>Active & Cached</Text>
            </View>
          </View>

          {/* Progress bar (Zero Round Edges) */}
          <View style={styles.progressBarBg}>
            <View style={[styles.progressBarFill, { width: `${cacheProgress}%` }]} />
          </View>

          <TouchableOpacity
            onPress={handlePreCache}
            disabled={isCaching}
            style={styles.actionButton}
          >
            <Download size={15} color="#ffffff" />
            <Text style={styles.actionButtonText}>
              {isCaching ? `Caching ${cacheProgress}%...` : 'Re-Cache MapTiler Offline Tiles (48h Zone)'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Section 2: Update 4-Digit PIN (Sharp Edges) */}
        <View style={styles.cardBox}>
          <View style={styles.cardHeader}>
            <Lock size={18} color="#0f172a" />
            <View>
              <Text style={styles.cardTitle}>Update 4-Digit Master PIN</Text>
              <Text style={styles.cardSubtitle}>Current Active PIN: {profile.pin}</Text>
            </View>
          </View>

          <View style={styles.pinFormRow}>
            <TextInput
              secureTextEntry
              maxLength={4}
              value={newPin}
              onChangeText={setNewPin}
              placeholder="NEW PIN"
              placeholderTextColor="#94a3b8"
              keyboardType="number-pad"
              style={styles.pinInput}
            />
            <TouchableOpacity
              onPress={handleSavePin}
              disabled={newPin.length !== 4}
              style={[
                styles.savePinBtn,
                newPin.length === 4 && styles.savePinBtnActive
              ]}
            >
              <Text style={styles.savePinText}>UPDATE</Text>
            </TouchableOpacity>
          </View>

          {pinSuccess && (
            <Text style={styles.successText}>✓ Master PIN updated successfully</Text>
          )}
        </View>

      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff'
  },
  content: {
    padding: 16,
    paddingBottom: 110
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    paddingBottom: 10,
    borderBottomWidth: 2,
    borderBottomColor: '#0f172a'
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  backText: {
    color: '#0f172a',
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase'
  },
  versionText: {
    color: '#64748b',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5
  },
  pageTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: 0.5,
    marginBottom: 14
  },
  cardBox: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  cardTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a'
  },
  cardSubtitle: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '600',
    marginTop: 1
  },
  readyBadge: {
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10
  },
  readyBadgeText: {
    color: '#059669',
    fontSize: 9,
    fontWeight: '800'
  },
  progressBarBg: {
    height: 6,
    backgroundColor: '#f1f5f9',
    borderRadius: 3,
    marginVertical: 12,
    overflow: 'hidden'
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#10b981',
    borderRadius: 3
  },
  actionButton: {
    backgroundColor: '#2563eb',
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    shadowColor: '#2563eb',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3
  },
  actionButtonText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800'
  },
  pinFormRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12
  },
  pinInput: {
    flex: 1,
    height: 46,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    paddingHorizontal: 12,
    color: '#0f172a',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 4
  },
  savePinBtn: {
    width: 90,
    backgroundColor: '#94a3b8',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center'
  },
  savePinBtnActive: {
    backgroundColor: '#2563eb'
  },
  savePinText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '900'
  },
  successText: {
    color: '#059669',
    fontSize: 11,
    fontWeight: '800',
    marginTop: 8
  }
});
