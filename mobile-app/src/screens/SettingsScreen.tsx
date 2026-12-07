import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { Languages, Layers, Info } from 'lucide-react-native';
import { Language, translations } from '../i18n/translations';
import { MapLayerStyle } from '../services/storageService';

interface SettingsScreenProps {
  lang: Language;
  onChangeLanguage: (lang: Language) => void;
  mapStyle: MapLayerStyle;
  onChangeMapStyle: (style: MapLayerStyle) => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  lang,
  onChangeLanguage,
  mapStyle,
  onChangeMapStyle,
}) => {
  const t = translations[lang];
  const isUr = lang === 'ur';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={[styles.pageTitle, isUr && styles.rtlText]}>{t.settingsTitle}</Text>

      {/* Language Switcher */}
      <View style={styles.card}>
        <View style={[styles.cardHeader, isUr && styles.rtlRow]}>
          <View style={styles.iconBox}>
            <Languages size={18} color="#0284c7" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardTitle, isUr && styles.rtlText]}>
              {t.langSectionTitle}
            </Text>
            <Text style={[styles.cardDesc, isUr && styles.rtlText]}>
              {t.langSectionDesc}
            </Text>
          </View>
        </View>

        <View style={styles.segmentRow}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => onChangeLanguage('en')}
            style={[styles.segmentBtn, lang === 'en' && styles.segmentBtnActive]}
          >
            <Text
              style={[
                styles.segmentText,
                lang === 'en' && styles.segmentTextActive,
              ]}
            >
              {t.langNameEn}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => onChangeLanguage('ur')}
            style={[styles.segmentBtn, lang === 'ur' && styles.segmentBtnActive]}
          >
            <Text
              style={[
                styles.segmentText,
                lang === 'ur' && styles.segmentTextActive,
              ]}
            >
              {t.langNameUr}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Map Style Switcher */}
      <View style={styles.card}>
        <View style={[styles.cardHeader, isUr && styles.rtlRow]}>
          <View style={styles.iconBox}>
            <Layers size={18} color="#0284c7" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardTitle, isUr && styles.rtlText]}>
              {t.mapSectionTitle}
            </Text>
          </View>
        </View>

        <View style={styles.segmentRow}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => onChangeMapStyle('daylight')}
            style={[styles.segmentBtn, mapStyle === 'daylight' && styles.segmentBtnActive]}
          >
            <Text
              style={[
                styles.segmentText,
                mapStyle === 'daylight' && styles.segmentTextActive,
              ]}
            >
              {t.mapDaylight}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => onChangeMapStyle('ocean')}
            style={[styles.segmentBtn, mapStyle === 'ocean' && styles.segmentBtnActive]}
          >
            <Text
              style={[
                styles.segmentText,
                mapStyle === 'ocean' && styles.segmentTextActive,
              ]}
            >
              {t.mapOcean}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Architecture / How It Works */}
      <View style={styles.infoCard}>
        <View style={[styles.cardHeader, isUr && styles.rtlRow]}>
          <Info size={18} color="#0369a1" />
          <Text style={[styles.infoTitle, isUr && styles.rtlText]}>
            {t.architectureNoteTitle}
          </Text>
        </View>
        <Text style={[styles.infoBody, isUr && styles.rtlText]}>
          {t.architectureNoteBody}
        </Text>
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
    paddingBottom: 120,
  },
  pageTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0f172a',
    marginBottom: 14,
  },
  card: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#e0f2fe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0f172a',
  },
  cardDesc: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#475569',
  },
  segmentTextActive: {
    color: '#ffffff',
  },
  inputLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748b',
    marginBottom: 6,
  },
  input: {
    height: 44,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 13,
    fontWeight: '600',
    color: '#0f172a',
    marginBottom: 10,
  },
  saveBtn: {
    height: 44,
    borderRadius: 10,
    backgroundColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  infoCard: {
    backgroundColor: '#e0f2fe',
    borderWidth: 1,
    borderColor: '#bae6fd',
    borderRadius: 16,
    padding: 16,
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0c4a6e',
  },
  infoBody: {
    fontSize: 12,
    color: '#0369a1',
    lineHeight: 20,
    fontWeight: '600',
  },
  rtlRow: {
    flexDirection: 'row-reverse',
  },
  rtlText: {
    textAlign: 'right',
  },
});
