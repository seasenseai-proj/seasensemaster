import React, { useState } from 'react';
import { 
  View, 
  Text, 
  TouchableOpacity, 
  StyleSheet, 
  SafeAreaView, 
  ScrollView,
  Linking
} from 'react-native';
import { 
  ArrowLeft, 
  Ship, 
  Phone, 
  Users, 
  MapPin, 
  ShieldCheck, 
  PhoneCall, 
  LogOut,
  Plus,
  Minus
} from 'lucide-react-native';
import { CaptainProfile, storageService } from '../services/storageService';

interface ProfileScreenProps {
  profile: CaptainProfile;
  onBack: () => void;
  onProfileUpdate: (updated: CaptainProfile) => void;
  onLogout: () => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  profile,
  onBack,
  onProfileUpdate,
  onLogout
}) => {
  const [crewCount, setCrewCount] = useState(profile.crewCount);
  const [savedToast, setSavedToast] = useState(false);

  const handleUpdateCrew = async (newCount: number) => {
    setCrewCount(newCount);
    const updated = { ...profile, crewCount: newCount };
    await storageService.saveProfile(updated);
    onProfileUpdate(updated);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  const handleCallEmergency = () => {
    if (profile.emergencyPhone) {
      Linking.openURL(`tel:${profile.emergencyPhone}`);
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
          <View style={styles.badge}>
            <ShieldCheck size={12} color="#059669" />
            <Text style={styles.badgeText}>Certified Vessel</Text>
          </View>
        </View>

        {/* Profile Card (Sharp 0px Radius) */}
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{profile.captainName.charAt(0)}</Text>
          </View>
          <View style={styles.profileMeta}>
            <Text style={styles.captainName}>{profile.captainName}</Text>
            <View style={styles.boatRow}>
              <Ship size={14} color="#0284c7" />
              <Text style={styles.boatName}>{profile.boatName}</Text>
            </View>
            <Text style={styles.boatId}>REG ID: {profile.boatId}</Text>
          </View>
        </View>

        {/* Specification Cards (Sharp 0px Radius) */}
        <View style={styles.cardBox}>
          <View style={styles.cardHeader}>
            <Users size={18} color="#0284c7" />
            <View>
              <Text style={styles.cardLabel}>SOULS ON BOARD (CREW MANIFEST)</Text>
              <Text style={styles.cardValue}>{crewCount} Crew Members Active</Text>
            </View>
          </View>

          <View style={styles.counterRow}>
            <TouchableOpacity 
              onPress={() => handleUpdateCrew(Math.max(1, crewCount - 1))}
              style={styles.counterButton}
            >
              <Minus size={16} color="#ffffff" />
            </TouchableOpacity>
            <Text style={styles.counterNumber}>{crewCount}</Text>
            <TouchableOpacity 
              onPress={() => handleUpdateCrew(Math.min(25, crewCount + 1))}
              style={styles.counterButton}
            >
              <Plus size={16} color="#ffffff" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.cardBox}>
          <View style={styles.cardHeader}>
            <MapPin size={18} color="#0284c7" />
            <View>
              <Text style={styles.cardLabel}>REGISTERED HOME HARBOUR</Text>
              <Text style={styles.cardValue}>{profile.harbor}</Text>
            </View>
          </View>
        </View>

        {/* Emergency Contact */}
        <View style={[styles.cardBox, styles.emergencyCard]}>
          <View>
            <Text style={styles.emergencyLabel}>EMERGENCY NEXT-OF-KIN</Text>
            <Text style={styles.cardValue}>
              {profile.emergencyPhone || 'None Provided'}
            </Text>
          </View>

          {profile.emergencyPhone ? (
            <TouchableOpacity 
              onPress={handleCallEmergency}
              style={styles.callButton}
            >
              <Text style={styles.callButtonText}>CALL NOW</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {savedToast && (
          <View style={styles.toast}>
            <Text style={styles.toastText}>✓ Manifest updated on device</Text>
          </View>
        )}

        {/* Logout Button (Sharp Edges) */}
        <TouchableOpacity onPress={onLogout} style={styles.logoutButton}>
          <LogOut size={16} color="#dc2626" />
          <Text style={styles.logoutText}>DISCONNECT VESSEL SESSION</Text>
        </TouchableOpacity>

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
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#d1fae5',
    borderWidth: 1,
    borderColor: '#059669',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 0 // NO ROUND EDGES
  },
  badgeText: {
    color: '#059669',
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase'
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 24,
    padding: 16,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: '#2563eb',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2563eb',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4
  },
  avatarText: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '900'
  },
  profileMeta: {
    flex: 1
  },
  captainName: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0f172a'
  },
  boatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2
  },
  boatName: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2563eb'
  },
  boatId: {
    fontSize: 10,
    color: '#94a3b8',
    fontWeight: '700',
    marginTop: 2
  },
  cardBox: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 20,
    padding: 16,
    marginBottom: 10,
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
  cardLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 0.8
  },
  cardValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 2
  },
  counterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 8
  },
  counterButton: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center'
  },
  counterNumber: {
    color: '#0f172a',
    fontSize: 16,
    fontWeight: '900',
    width: 24,
    textAlign: 'center'
  },
  emergencyCard: {
    backgroundColor: '#fff1f2',
    borderColor: '#fecdd3',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  emergencyLabel: {
    fontSize: 9,
    fontWeight: '900',
    color: '#e11d48'
  },
  callButton: {
    backgroundColor: '#e11d48',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    shadowColor: '#e11d48',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3
  },
  callButtonText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '900'
  },
  toast: {
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    borderRadius: 14,
    padding: 10,
    alignItems: 'center',
    marginVertical: 6
  },
  toastText: {
    color: '#059669',
    fontSize: 11,
    fontWeight: '800'
  },
  logoutButton: {
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#fecdd3',
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 10
  },
  logoutText: {
    color: '#e11d48',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.5
  }
});
