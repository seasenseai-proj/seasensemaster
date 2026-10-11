import React, { useState } from 'react';
import { 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  StyleSheet, 
  ScrollView,
  SafeAreaView
} from 'react-native';
import { 
  Anchor, 
  Ship, 
  User, 
  Phone, 
  Users, 
  ArrowRight,
  ShieldCheck,
  AlertCircle
} from 'lucide-react-native';
import { TactileKeypad } from '../components/TactileKeypad';
import { storageService, CaptainProfile } from '../services/storageService';

interface AuthScreenProps {
  onSuccess: (profile: CaptainProfile) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onSuccess }) => {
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
  const [crewCount, setCrewCount] = useState('6');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [signUpPin, setSignUpPin] = useState('');
  const [signUpError, setSignUpError] = useState('');

  // Handle Sign In PIN Input
  const handleSignInDigit = async (digit: string) => {
    if (signInPin.length < 4) {
      const nextPin = signInPin + digit;
      setSignInPin(nextPin);
      setSignInError(false);

      if (nextPin.length === 4) {
        const isValid = await storageService.verifyPin(nextPin);
        if (isValid) {
          const profile = await storageService.getProfile();
          await storageService.setSessionActive(true);
          onSuccess(profile);
        } else {
          setSignInError(true);
          setTimeout(() => setSignInPin(''), 800);
        }
      }
    }
  };

  const handleClearSignInPin = () => {
    setSignInPin((prev) => prev.slice(0, -1));
    setSignInError(false);
  };

  const handleQuickDemoPin = async () => {
    setSignInPin('1234');
    const isValid = await storageService.verifyPin('1234');
    if (isValid) {
      const profile = await storageService.getProfile();
      await storageService.setSessionActive(true);
      onSuccess(profile);
    }
  };

  // Handle Sign Up Next Step
  const handleNextStepSignUp = () => {
    if (!captainName.trim() || !boatName.trim()) {
      setSignUpError('Please enter Captain Name and Boat Name');
      return;
    }
    setSignUpError('');
    setStep(2);
  };

  // Handle Sign Up PIN Input
  const handleSignUpDigit = async (digit: string) => {
    if (signUpPin.length < 4) {
      const nextPin = signUpPin + digit;
      setSignUpPin(nextPin);
      setSignUpError('');

      if (nextPin.length === 4) {
        const newProfile: CaptainProfile = {
          id: `CAPT-${Date.now()}`,
          captainName: captainName.trim(),
          phone: phone.trim(),
          boatId: boatId.trim() || `PK-${Math.floor(Math.random() * 900 + 100)}`,
          boatName: boatName.trim(),
          harbor: harbor.trim() || 'Karachi Harbour',
          crewCount: parseInt(crewCount) || 4,
          emergencyPhone: emergencyPhone.trim(),
          pin: nextPin,
          registeredAt: new Date().toISOString()
        };

        await storageService.saveProfile(newProfile);
        await storageService.setSessionActive(true);
        onSuccess(newProfile);
      }
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        
        {/* BRAND LOGO HEADER (No Round Edges) */}
        <View style={styles.brandHeader}>
          <View style={styles.brandIconBox}>
            <Anchor size={28} color="#ffffff" strokeWidth={2.4} />
          </View>
          <Text style={styles.brandTitle}>SEASENSE CREW</Text>
          <Text style={styles.brandSubtitle}>OFFSHORE MARITIME HUD SYSTEM</Text>
        </View>

        {/* AUTH MODE TOGGLE (Sharp Rectangular Buttons) */}
        <View style={styles.modeToggle}>
          <TouchableOpacity
            style={[styles.toggleBtn, mode === 'SIGN_IN' && styles.toggleBtnActive]}
            onPress={() => { setMode('SIGN_IN'); setSignInPin(''); setSignInError(false); }}
          >
            <Text style={[styles.toggleText, mode === 'SIGN_IN' && styles.toggleTextActive]}>
              SIGN IN (PIN)
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleBtn, mode === 'SIGN_UP' && styles.toggleBtnActive]}
            onPress={() => { setMode('SIGN_UP'); setStep(1); setSignUpPin(''); setSignUpError(''); }}
          >
            <Text style={[styles.toggleText, mode === 'SIGN_UP' && styles.toggleTextActive]}>
              REGISTER VESSEL
            </Text>
          </TouchableOpacity>
        </View>

        {/* ========================================= */}
        {/* VIEW 1: SIGN IN (4-DIGIT PIN ENTRY)       */}
        {/* ========================================= */}
        {mode === 'SIGN_IN' && (
          <View style={styles.authBox}>
            <Text style={styles.sectionLabel}>ENTER 4-DIGIT SECURITY PIN</Text>

            {/* PIN Slots (Sharp Square Slots) */}
            <View style={styles.pinSlotsRow}>
              {[0, 1, 2, 3].map((index) => {
                const filled = signInPin.length > index;
                return (
                  <View 
                    key={index} 
                    style={[
                      styles.pinSlot, 
                      filled && styles.pinSlotFilled,
                      signInError && styles.pinSlotError
                    ]}
                  >
                    {filled && <View style={styles.pinSquare} />}
                  </View>
                );
              })}
            </View>

            {signInError && (
              <View style={styles.errorRow}>
                <AlertCircle size={14} color="#dc2626" />
                <Text style={styles.errorText}>Invalid PIN. (Default: 1234)</Text>
              </View>
            )}

            {/* Tactile High-Contrast Keypad */}
            <TactileKeypad
              onDigitPress={handleSignInDigit}
              onClear={handleClearSignInPin}
              onQuickDemo={handleQuickDemoPin}
            />

            <Text style={styles.offlineFooterText}>
              ⚡ 100% Offline Capable • No Internet Required at Sea
            </Text>
          </View>
        )}

        {/* ========================================= */}
        {/* VIEW 2: SIGN UP (NEW VESSEL REGISTRATION) */}
        {/* ========================================= */}
        {mode === 'SIGN_UP' && (
          <View style={styles.authBox}>
            {step === 1 ? (
              <View style={styles.formBox}>
                <Text style={styles.sectionLabel}>STEP 1: CAPTAIN & VESSEL DETAILS</Text>

                <Text style={styles.inputLabel}>CAPTAIN NAME *</Text>
                <TextInput
                  style={styles.inputField}
                  placeholder="e.g., Tariq Mehmood"
                  placeholderTextColor="#94a3b8"
                  value={captainName}
                  onChangeText={setCaptainName}
                />

                <Text style={styles.inputLabel}>BOAT / VESSEL NAME *</Text>
                <TextInput
                  style={styles.inputField}
                  placeholder="e.g., Al-Madina (PK-082)"
                  placeholderTextColor="#94a3b8"
                  value={boatName}
                  onChangeText={setBoatName}
                />

                <View style={styles.rowFields}>
                  <View style={styles.halfField}>
                    <Text style={styles.inputLabel}>HULL / REG ID</Text>
                    <TextInput
                      style={styles.inputField}
                      placeholder="PK-082"
                      placeholderTextColor="#94a3b8"
                      value={boatId}
                      onChangeText={setBoatId}
                    />
                  </View>
                  <View style={styles.halfField}>
                    <Text style={styles.inputLabel}>CREW SOULS</Text>
                    <TextInput
                      style={styles.inputField}
                      keyboardType="number-pad"
                      placeholder="6"
                      placeholderTextColor="#94a3b8"
                      value={crewCount}
                      onChangeText={setCrewCount}
                    />
                  </View>
                </View>

                <Text style={styles.inputLabel}>EMERGENCY NEXT-OF-KIN PHONE</Text>
                <TextInput
                  style={styles.inputField}
                  keyboardType="phone-pad"
                  placeholder="+92 300 1234567"
                  placeholderTextColor="#94a3b8"
                  value={emergencyPhone}
                  onChangeText={setEmergencyPhone}
                />

                {signUpError ? (
                  <Text style={styles.formErrorText}>{signUpError}</Text>
                ) : null}

                <TouchableOpacity
                  style={styles.submitButton}
                  onPress={handleNextStepSignUp}
                >
                  <Text style={styles.submitButtonText}>PROCEED TO SET 4-DIGIT PIN</Text>
                  <ArrowRight size={16} color="#ffffff" />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.formBox}>
                <Text style={styles.sectionLabel}>STEP 2: CREATE 4-DIGIT PIN</Text>

                <View style={styles.pinSlotsRow}>
                  {[0, 1, 2, 3].map((index) => {
                    const filled = signUpPin.length > index;
                    return (
                      <View 
                        key={index} 
                        style={[styles.pinSlot, filled && styles.pinSlotFilledEmerald]}
                      >
                        {filled && <View style={styles.pinSquareEmerald} />}
                      </View>
                    );
                  })}
                </View>

                <TactileKeypad
                  onDigitPress={handleSignUpDigit}
                  onClear={() => setSignUpPin((p) => p.slice(0, -1))}
                />

                <TouchableOpacity
                  style={styles.backStepButton}
                  onPress={() => setStep(1)}
                >
                  <Text style={styles.backStepText}>← Edit Vessel Info</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff'
  },
  scrollContent: {
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center'
  },
  brandHeader: {
    alignItems: 'center',
    marginVertical: 18
  },
  brandIconBox: {
    width: 58,
    height: 58,
    backgroundColor: '#2563eb',
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    shadowColor: '#2563eb',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: 0.5
  },
  brandSubtitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
    letterSpacing: 0.5,
    marginTop: 2
  },
  modeToggle: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: 320,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#f1f5f9',
    borderRadius: 16,
    padding: 3,
    marginBottom: 20
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    borderRadius: 13
  },
  toggleBtnActive: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2
  },
  toggleText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
    letterSpacing: 0.3
  },
  toggleTextActive: {
    color: '#2563eb',
    fontWeight: '900'
  },
  authBox: {
    width: '100%',
    alignItems: 'center'
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
    letterSpacing: 0.5,
    marginBottom: 14
  },
  pinSlotsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16
  },
  pinSlot: {
    width: 50,
    height: 58,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center'
  },
  pinSlotFilled: {
    backgroundColor: '#eff6ff',
    borderColor: '#3b82f6'
  },
  pinSlotFilledEmerald: {
    backgroundColor: '#ecfdf5',
    borderColor: '#10b981'
  },
  pinSlotError: {
    backgroundColor: '#fee2e2',
    borderColor: '#e11d48'
  },
  pinSquare: {
    width: 14,
    height: 14,
    backgroundColor: '#2563eb',
    borderRadius: 7
  },
  pinSquareEmerald: {
    width: 14,
    height: 14,
    backgroundColor: '#10b981',
    borderRadius: 7
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10
  },
  errorText: {
    color: '#e11d48',
    fontSize: 12,
    fontWeight: '800'
  },
  offlineFooterText: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 18,
    fontWeight: '600'
  },
  formBox: {
    width: '100%',
    maxWidth: 320
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 4,
    marginTop: 10
  },
  inputField: {
    height: 48,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    paddingHorizontal: 14,
    color: '#0f172a',
    fontSize: 14,
    fontWeight: '700'
  },
  rowFields: {
    flexDirection: 'row',
    gap: 10
  },
  halfField: {
    flex: 1
  },
  formErrorText: {
    color: '#e11d48',
    fontSize: 12,
    fontWeight: '800',
    marginTop: 8
  },
  submitButton: {
    height: 50,
    backgroundColor: '#2563eb',
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 20,
    shadowColor: '#2563eb',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 4
  },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.5
  },
  backStepButton: {
    marginTop: 16,
    alignItems: 'center'
  },
  backStepText: {
    color: '#2563eb',
    fontSize: 12,
    fontWeight: '800'
  }
});
