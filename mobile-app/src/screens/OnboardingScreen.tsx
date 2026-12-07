import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
} from 'react-native';
import { Anchor, UserCheck, Languages, ArrowRight } from 'lucide-react-native';
import { Language, translations } from '../i18n/translations';
import { FishermanProfile, VesselRecord } from '../services/storageService';
import { seasenseApi } from '../services/seasenseApi';
import { AddBoatForm } from '../components/AddBoatForm';

interface OnboardingScreenProps {
  lang: Language;
  onToggleLanguage: () => void;
  existingFisherman: FishermanProfile | null;
  onFishermanCreated: (profile: FishermanProfile) => void;
  onBoatCreated: (vessel: VesselRecord) => void;
}

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({
  lang,
  onToggleLanguage,
  existingFisherman,
  onFishermanCreated,
  onBoatCreated,
}) => {
  const t = translations[lang];
  const isUr = lang === 'ur';

  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [cnic, setCnic] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleRegisterFisherman = async () => {
    if (!fullName.trim() || !mobileNumber.trim()) {
      setError(t.errRequiredFisherman);
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const { fisherman } = await seasenseApi.registerFisherman({
        fullName: fullName.trim(),
        mobileNumber: mobileNumber.trim(),
        cnic: cnic.trim(),
      });
      onFishermanCreated(fisherman);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Top Brand Bar + Language Switcher */}
          <View style={styles.topBar}>
            <View style={styles.brandRow}>
              <View style={styles.brandBadge}>
                <Anchor size={22} color="#ffffff" strokeWidth={2.4} />
              </View>
              <View>
                <Text style={styles.brandTitle}>{t.appName}</Text>
                <Text style={styles.brandSub}>{t.appSubtitle}</Text>
              </View>
            </View>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={onToggleLanguage}
              style={styles.langPill}
            >
              <Languages size={15} color="#0284c7" />
              <Text style={styles.langPillText}>{t.langToggle}</Text>
            </TouchableOpacity>
          </View>

          {/* Stepper Indicator */}
          <View style={styles.stepperRow}>
            <View style={[styles.stepPill, !existingFisherman && styles.stepPillActive]}>
              <Text
                style={[styles.stepPillText, !existingFisherman && styles.stepPillTextActive]}
              >
                1. {t.step1Title}
              </Text>
            </View>
            <View style={[styles.stepPill, existingFisherman && styles.stepPillActive]}>
              <Text
                style={[styles.stepPillText, existingFisherman && styles.stepPillTextActive]}
              >
                2. {t.addBoatTitle}
              </Text>
            </View>
          </View>

          {!existingFisherman ? (
            <View style={styles.card}>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{t.step1Badge}</Text>
              </View>

              <View style={[styles.headerRow, isUr && styles.rtlRow]}>
                <View style={styles.iconBox}>
                  <UserCheck size={20} color="#0284c7" strokeWidth={2.2} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.title, isUr && styles.rtlText]}>{t.step1Title}</Text>
                  <Text style={[styles.desc, isUr && styles.rtlText]}>{t.step1Desc}</Text>
                </View>
              </View>

              <Text style={[styles.label, isUr && styles.rtlText]}>{t.fullNameLabel}</Text>
              <TextInput
                style={[styles.input, isUr && styles.rtlInput]}
                placeholder={t.fullNamePlaceholder}
                placeholderTextColor="#94a3b8"
                value={fullName}
                onChangeText={setFullName}
              />

              <Text style={[styles.label, isUr && styles.rtlText]}>{t.mobileLabel}</Text>
              <TextInput
                style={[styles.input, isUr && styles.rtlInput]}
                placeholder={t.mobilePlaceholder}
                placeholderTextColor="#94a3b8"
                keyboardType="phone-pad"
                value={mobileNumber}
                onChangeText={setMobileNumber}
              />

              <Text style={[styles.label, isUr && styles.rtlText]}>{t.cnicLabel}</Text>
              <TextInput
                style={[styles.input, isUr && styles.rtlInput]}
                placeholder={t.cnicPlaceholder}
                placeholderTextColor="#94a3b8"
                keyboardType="number-pad"
                value={cnic}
                onChangeText={setCnic}
              />

              {error ? (
                <Text style={[styles.errorText, isUr && styles.rtlText]}>{error}</Text>
              ) : null}

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleRegisterFisherman}
                disabled={submitting}
                style={styles.submitBtn}
              >
                {submitting ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <>
                    <Text style={styles.submitBtnText}>{t.continueToBoat}</Text>
                    <ArrowRight size={18} color="#ffffff" />
                  </>
                )}
              </TouchableOpacity>
            </View>
          ) : (
            <AddBoatForm
              fishermanId={existingFisherman.fishermanId}
              lang={lang}
              showStepBadge
              onCreated={onBoatCreated}
            />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 44,
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 40,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0f172a',
  },
  brandSub: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#bae6fd',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  langPillText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0284c7',
  },
  stepperRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  stepPill: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: '#e2e8f0',
    alignItems: 'center',
  },
  stepPillActive: {
    backgroundColor: '#0f172a',
  },
  stepPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748b',
  },
  stepPillTextActive: {
    color: '#ffffff',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 18,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 3,
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: '#e0f2fe',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 12,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0369a1',
    letterSpacing: 0.6,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#e0f2fe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0f172a',
  },
  desc: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
    lineHeight: 17,
  },
  label: {
    fontSize: 11,
    fontWeight: '800',
    color: '#334155',
    marginBottom: 6,
    marginTop: 10,
    letterSpacing: 0.4,
  },
  input: {
    height: 46,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 14,
    fontWeight: '600',
    color: '#0f172a',
  },
  errorText: {
    color: '#dc2626',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 10,
  },
  submitBtn: {
    height: 50,
    borderRadius: 12,
    backgroundColor: '#0284c7',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 20,
  },
  submitBtnText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#ffffff',
  },
  rtlRow: {
    flexDirection: 'row-reverse',
  },
  rtlText: {
    textAlign: 'right',
  },
  rtlInput: {
    textAlign: 'right',
  },
});

