import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Linking,
  Platform,
  useWindowDimensions
} from 'react-native';
import {
  ShieldAlert,
  Radio,
  PhoneCall,
  AlertTriangle,
  LifeBuoy,
  Anchor,
  Users,
  Compass
} from 'lucide-react-native';
import { CaptainProfile } from '../services/storageService';
import { EmergencySosButton } from '../components/EmergencySosButton';

interface SosScreenProps {
  profile: CaptainProfile;
  latitude: number;
  longitude: number;
  onTriggerSos: (type?: string) => void;
  isNightVision?: boolean;
}

export const SosScreen: React.FC<SosScreenProps> = ({
  profile,
  latitude,
  longitude,
  onTriggerSos
}) => {
  const [selectedSosType, setSelectedSosType] = useState('ENGINE_FAILURE');
  const { width } = useWindowDimensions();

  const distressTypes = [
    { id: 'ENGINE_FAILURE', label: 'Engine / Prop Breakdown', icon: '⚙️' },
    { id: 'MEDICAL', label: 'Crew Medical Emergency', icon: '🩺' },
    { id: 'HULL_BREACH', label: 'Taking Water / Hull Breach', icon: '🌊' },
    { id: 'MAN_OVERBOARD', label: 'Man Overboard (MOB)', icon: '🛟' }
  ];

  const handleCallCoastGuard = () => {
    Linking.openURL('tel:112'); // Maritime emergency dispatch
  };

  const handleCallNextOfKin = () => {
    if (profile.emergencyPhone) {
      Linking.openURL(`tel:${profile.emergencyPhone}`);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingBottom: 120 }]}
    >
      {/* HEADER BANNER (Sharp Edges) */}
      <View style={styles.headerBanner}>
        <View style={styles.sosBadge}>
          <ShieldAlert size={28} color="#ffffff" strokeWidth={2.4} />
        </View>
        <View style={styles.headerTextCol}>
          <Text style={styles.bannerTitle}>DISTRESS BEACON CENTER</Text>
          <Text style={styles.bannerSub}>Direct MRCC & Office Dispatch Link</Text>
        </View>
      </View>

      {/* EMERGENCY SATELLITE POSITION CARD (Sharp Edges) */}
      <View style={styles.positionCard}>
        <View style={styles.cardHeaderRow}>
          <Radio size={16} color="#0284c7" />
          <Text style={styles.cardHeaderTitle}>BROADCAST SATELLITE FIX</Text>
        </View>

        <Text style={styles.coordsValue}>
          {latitude.toFixed(4)}° N, {longitude.toFixed(4)}° E
        </Text>

        <View style={styles.vesselMetaRow}>
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>VESSEL</Text>
            <Text style={styles.metaVal}>{profile.boatName}</Text>
          </View>
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>REG ID</Text>
            <Text style={styles.metaVal}>{profile.boatId}</Text>
          </View>
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>CREW SOULS</Text>
            <Text style={styles.metaVal}>{profile.crewCount} Onboard</Text>
          </View>
        </View>
      </View>

      {/* NATURE OF DISTRESS SELECTOR (Sharp Edges) */}
      <Text style={styles.sectionTitle}>SELECT DISTRESS REASON</Text>
      <View style={styles.distressGrid}>
        {distressTypes.map((type) => {
          const isSelected = selectedSosType === type.id;
          return (
            <TouchableOpacity
              key={type.id}
              activeOpacity={0.8}
              onPress={() => setSelectedSosType(type.id)}
              style={[
                styles.distressCard,
                isSelected && styles.distressCardSelected
              ]}
            >
              <Text style={styles.distressIcon}>{type.icon}</Text>
              <Text
                style={[
                  styles.distressLabel,
                  isSelected && styles.distressLabelSelected
                ]}
              >
                {type.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* SUITABLE POSITION: GIANT 3-SECOND HOLD DISTRESS TRIGGER (Sharp Edges) */}
      <View style={styles.triggerWrapper}>
        <Text style={styles.triggerHint}>
          PRESS & HOLD FIRMLY FOR 3 SECONDS TO BROADCAST
        </Text>
        <EmergencySosButton onTrigger={() => onTriggerSos(selectedSosType)} />
      </View>

      {/* QUICK CALL SHORTCUTS (Sharp Edges) */}
      <View style={styles.callsRow}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handleCallCoastGuard}
          style={styles.callBtnRed}
        >
          <PhoneCall size={18} color="#ffffff" />
          <Text style={styles.callBtnText}>CALL MRCC 112</Text>
        </TouchableOpacity>

        {profile.emergencyPhone ? (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleCallNextOfKin}
            style={styles.callBtnNavy}
          >
            <PhoneCall size={18} color="#0f172a" />
            <Text style={styles.callBtnNavyText}>NEXT-OF-KIN</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff'
  },
  content: {
    padding: 16,
    paddingTop: Platform.OS === 'android' ? 16 : 48
  },
  headerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef2f2',
    borderWidth: 2,
    borderColor: '#dc2626',
    borderRadius: 0, // NO ROUND EDGES
    padding: 12,
    marginBottom: 14
  },
  sosBadge: {
    width: 44,
    height: 44,
    borderRadius: 0, // NO ROUND EDGES
    backgroundColor: '#dc2626',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10
  },
  headerTextCol: {
    flex: 1
  },
  bannerTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#dc2626',
    letterSpacing: 0.5
  },
  bannerSub: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
    marginTop: 1
  },
  positionCard: {
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#0f172a',
    borderRadius: 0, // NO ROUND EDGES
    padding: 14,
    marginBottom: 16
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6
  },
  cardHeaderTitle: {
    fontSize: 10,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: 0.5
  },
  coordsValue: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: 0.5,
    fontVariant: ['tabular-nums'],
    marginBottom: 10
  },
  vesselMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 2,
    borderTopColor: '#e2e8f0',
    paddingTop: 8
  },
  metaItem: {
    flex: 1
  },
  metaLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 0.4
  },
  metaVal: {
    fontSize: 12,
    fontWeight: '900',
    color: '#0284c7',
    marginTop: 2
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: 0.5,
    marginBottom: 8
  },
  distressGrid: {
    gap: 6,
    marginBottom: 18
  },
  distressCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#e2e8f0',
    borderRadius: 0, // NO ROUND EDGES
    paddingVertical: 10,
    paddingHorizontal: 12
  },
  distressCardSelected: {
    backgroundColor: '#fef2f2',
    borderColor: '#dc2626'
  },
  distressIcon: {
    fontSize: 18,
    marginRight: 10
  },
  distressLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a'
  },
  distressLabelSelected: {
    color: '#dc2626',
    fontWeight: '900'
  },
  triggerWrapper: {
    marginBottom: 16
  },
  triggerHint: {
    fontSize: 10,
    fontWeight: '900',
    color: '#dc2626',
    textAlign: 'center',
    letterSpacing: 0.5,
    marginBottom: 8
  },
  callsRow: {
    flexDirection: 'row',
    gap: 10
  },
  callBtnRed: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#dc2626',
    borderRadius: 0, // NO ROUND EDGES
    paddingVertical: 12
  },
  callBtnText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: 0.4
  },
  callBtnNavy: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#0f172a',
    borderRadius: 0, // NO ROUND EDGES
    paddingVertical: 12
  },
  callBtnNavyText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: 0.4
  }
});
