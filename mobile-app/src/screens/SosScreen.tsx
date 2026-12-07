import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { ShieldAlert, Radio, ArrowLeft } from 'lucide-react-native';
import { Language, translations } from '../i18n/translations';
import { VesselRecord } from '../services/storageService';
import { EmergencySosButton } from '../components/EmergencySosButton';

interface SosScreenProps {
  vessel: VesselRecord;
  latitude: number | null;
  longitude: number | null;
  lang: Language;
  onTriggerSos: (type?: string) => void;
  onBack: () => void;
}

export const SosScreen: React.FC<SosScreenProps> = ({
  vessel,
  latitude,
  longitude,
  lang,
  onTriggerSos,
  onBack,
}) => {
  const t = translations[lang];
  const isUr = lang === 'ur';
  const [selectedSosType, setSelectedSosType] = useState('ENGINE_FAILURE');

  const distressTypes = [
    { id: 'ENGINE_FAILURE', label: t.reasonEngine, icon: '⚙️' },
    { id: 'MEDICAL', label: t.reasonMedical, icon: '🩺' },
    { id: 'HULL_BREACH', label: t.reasonHull, icon: '🌊' },
    { id: 'MAN_OVERBOARD', label: t.reasonMob, icon: '🛟' },
  ];

  const hasFix = latitude !== null && longitude !== null;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
    >
      {/* Back Navigation */}
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={onBack}
        style={[styles.backBtn, isUr && styles.rtlRow]}
      >
        <ArrowLeft size={16} color="#0f172a" />
        <Text style={styles.backText}>{t.backToMap}</Text>
      </TouchableOpacity>

      {/* Header Banner */}
      <View style={[styles.headerBanner, isUr && styles.rtlRow]}>
        <View style={styles.sosBadge}>
          <ShieldAlert size={26} color="#ffffff" strokeWidth={2.4} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.bannerTitle, isUr && styles.rtlText]}>
            {t.sosBannerTitle}
          </Text>
          <Text style={[styles.bannerSub, isUr && styles.rtlText]}>
            {t.sosBannerSub}
          </Text>
        </View>
      </View>

      {/* Current Position & Boat Meta */}
      <View style={styles.positionCard}>
        <View style={[styles.cardHeaderRow, isUr && styles.rtlRow]}>
          <Radio size={16} color="#0284c7" />
          <Text style={styles.cardHeaderTitle}>{t.sosFixTitle}</Text>
        </View>

        {hasFix ? (
          <Text style={styles.coordsValue}>
            {latitude.toFixed(4)}° N, {longitude.toFixed(4)}° E
          </Text>
        ) : (
          <Text style={[styles.noFixText, isUr && styles.rtlText]}>
            {t.sosNoGpsFix}
          </Text>
        )}

        <View style={styles.vesselMetaRow}>
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>{t.sosVesselLabel}</Text>
            <Text style={styles.metaVal} numberOfLines={1}>
              {vessel.boatName}
            </Text>
          </View>
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>{t.hardwareDeviceLabel}</Text>
            <Text style={styles.metaVal} numberOfLines={1}>
              {vessel.deviceId || '—'}
            </Text>
          </View>
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>{t.sosCrewLabel}</Text>
            <Text style={styles.metaVal}>
              {vessel.crewCount} {t.sosSouls}
            </Text>
          </View>
        </View>
      </View>

      {/* Emergency Type Selector */}
      <Text style={[styles.sectionTitle, isUr && styles.rtlText]}>
        {t.sosSelectReason}
      </Text>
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
                isSelected && styles.distressCardSelected,
                isUr && styles.rtlRow,
              ]}
            >
              <Text style={styles.distressIcon}>{type.icon}</Text>
              <Text
                style={[
                  styles.distressLabel,
                  isSelected && styles.distressLabelSelected,
                  isUr && styles.rtlText,
                ]}
              >
                {type.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* 2.5s Hold Trigger (auto-disables 3s after sending) */}
      <View style={styles.triggerWrapper}>
        <Text style={styles.triggerHint}>{t.sosHint}</Text>
        <EmergencySosButton
          lang={lang}
          onTrigger={() => onTriggerSos(selectedSosType)}
        />
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f1f5f9',
  },
  content: {
    padding: 16,
    paddingBottom: 110,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
  },
  backText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0f172a',
  },
  headerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  sosBadge: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#dc2626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#b91c1c',
  },
  bannerSub: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
    marginTop: 2,
  },
  positionCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  cardHeaderTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
    letterSpacing: 0.4,
  },
  coordsValue: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0f172a',
    fontVariant: ['tabular-nums'],
    marginBottom: 12,
  },
  noFixText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748b',
    marginBottom: 12,
  },
  vesselMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 10,
    gap: 8,
  },
  metaItem: {
    flex: 1,
  },
  metaLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#94a3b8',
    letterSpacing: 0.4,
  },
  metaVal: {
    fontSize: 12,
    fontWeight: '900',
    color: '#0284c7',
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  distressGrid: {
    gap: 8,
    marginBottom: 20,
  },
  distressCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  distressCardSelected: {
    backgroundColor: '#fef2f2',
    borderColor: '#dc2626',
  },
  distressIcon: {
    fontSize: 20,
  },
  distressLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  distressLabelSelected: {
    color: '#b91c1c',
    fontWeight: '900',
  },
  triggerWrapper: {
    marginTop: 4,
  },
  triggerHint: {
    fontSize: 10,
    fontWeight: '800',
    color: '#dc2626',
    textAlign: 'center',
    marginBottom: 8,
    letterSpacing: 0.4,
  },
  rtlRow: {
    flexDirection: 'row-reverse',
  },
  rtlText: {
    textAlign: 'right',
  },
});
