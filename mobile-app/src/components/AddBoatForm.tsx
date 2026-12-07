import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { Ship, ArrowRight } from 'lucide-react-native';
import { Language, translations } from '../i18n/translations';
import { VesselRecord } from '../services/storageService';
import { seasenseApi } from '../services/seasenseApi';

interface AddBoatFormProps {
  fishermanId: string;
  lang: Language;
  onCreated: (vessel: VesselRecord) => void;
  onCancel?: () => void;
  showStepBadge?: boolean;
}

export const AddBoatForm: React.FC<AddBoatFormProps> = ({
  fishermanId,
  lang,
  onCreated,
  onCancel,
  showStepBadge = false,
}) => {
  const t = translations[lang];
  const isUr = lang === 'ur';

  const boatTypes = [
    { key: 'Gillnetter', label: t.typeGillnetter },
    { key: 'Trawler', label: t.typeTrawler },
    { key: 'Fishing Launch', label: t.typeLaunch },
    { key: 'Wooden Hora', label: t.typeHora },
    { key: 'Other', label: t.typeOther },
  ];

  const [boatName, setBoatName] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [boatType, setBoatType] = useState('Gillnetter');
  const [boatSize, setBoatSize] = useState('');
  const [crewCount, setCrewCount] = useState('');
  const [homeHarbour, setHomeHarbour] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!boatName.trim() || !homeHarbour.trim()) {
      setError(t.errRequiredBoat);
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const parsedCrew = Math.max(1, parseInt(crewCount, 10) || 1);
      const { vessel } = await seasenseApi.registerBoat({
        fishermanId,
        boatName: boatName.trim(),
        registrationNumber: registrationNumber.trim(),
        boatType,
        boatSize: boatSize.trim(),
        crewCount: parsedCrew,
        homeHarbour: homeHarbour.trim(),
      });
      onCreated(vessel);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.card}>
      {showStepBadge && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{t.step2Badge}</Text>
        </View>
      )}

      <View style={[styles.headerRow, isUr && styles.rtlRow]}>
        <View style={styles.iconBox}>
          <Ship size={20} color="#0284c7" strokeWidth={2.2} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, isUr && styles.rtlText]}>{t.addBoatTitle}</Text>
          <Text style={[styles.desc, isUr && styles.rtlText]}>{t.addBoatDesc}</Text>
        </View>
      </View>

      <View style={[styles.idPill, isUr && styles.rtlRow]}>
        <Text style={styles.idLabel}>{t.fishermanIdLabel}:</Text>
        <Text style={styles.idValue}>{fishermanId}</Text>
      </View>

      <Text style={[styles.label, isUr && styles.rtlText]}>{t.boatNameLabel}</Text>
      <TextInput
        style={[styles.input, isUr && styles.rtlInput]}
        placeholder={t.boatNamePlaceholder}
        placeholderTextColor="#94a3b8"
        value={boatName}
        onChangeText={setBoatName}
      />

      <Text style={[styles.label, isUr && styles.rtlText]}>{t.regNumberLabel}</Text>
      <TextInput
        style={[styles.input, isUr && styles.rtlInput]}
        placeholder={t.regNumberPlaceholder}
        placeholderTextColor="#94a3b8"
        autoCapitalize="characters"
        value={registrationNumber}
        onChangeText={setRegistrationNumber}
      />

      <Text style={[styles.label, isUr && styles.rtlText]}>{t.boatTypeLabel}</Text>
      <View style={[styles.chipsRow, isUr && styles.rtlRow]}>
        {boatTypes.map((item) => {
          const active = boatType === item.key;
          return (
            <TouchableOpacity
              key={item.key}
              activeOpacity={0.75}
              onPress={() => setBoatType(item.key)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.twoCol}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.label, isUr && styles.rtlText]}>{t.boatSizeLabel}</Text>
          <TextInput
            style={[styles.input, isUr && styles.rtlInput]}
            placeholder={t.boatSizePlaceholder}
            placeholderTextColor="#94a3b8"
            value={boatSize}
            onChangeText={setBoatSize}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.label, isUr && styles.rtlText]}>{t.crewCountLabel}</Text>
          <TextInput
            style={[styles.input, isUr && styles.rtlInput]}
            placeholder={t.crewPlaceholder}
            placeholderTextColor="#94a3b8"
            keyboardType="number-pad"
            value={crewCount}
            onChangeText={setCrewCount}
          />
        </View>
      </View>

      <Text style={[styles.label, isUr && styles.rtlText]}>{t.harbourLabel}</Text>
      <TextInput
        style={[styles.input, isUr && styles.rtlInput]}
        placeholder={t.harbourPlaceholder}
        placeholderTextColor="#94a3b8"
        value={homeHarbour}
        onChangeText={setHomeHarbour}
      />

      {error ? <Text style={[styles.errorText, isUr && styles.rtlText]}>{error}</Text> : null}

      <View style={styles.actionsRow}>
        {onCancel ? (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={onCancel}
            style={styles.cancelButton}
          >
            <Text style={styles.cancelButtonText}>{t.cancelBtn}</Text>
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleSubmit}
          disabled={submitting}
          style={[styles.submitButton, { flex: 1 }]}
        >
          {submitting ? (
            <ActivityIndicator color="#ffffff" size="small" />
          ) : (
            <>
              <Text style={styles.submitButtonText}>{t.saveBoatBtn}</Text>
              <ArrowRight size={17} color="#ffffff" />
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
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
  idPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 14,
  },
  idLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 0.5,
  },
  idValue: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0284c7',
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
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  chipActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  chipTextActive: {
    color: '#ffffff',
  },
  errorText: {
    color: '#dc2626',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 10,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  cancelButton: {
    height: 50,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#475569',
  },
  submitButton: {
    height: 50,
    borderRadius: 12,
    backgroundColor: '#0284c7',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitButtonText: {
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

