import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Share,
} from 'react-native';
import {
  Ship,
  Users,
  MapPin,
  Cpu,
  Plus,
  Minus,
  QrCode,
  CheckCircle2,
  Clock,
  RefreshCw,
  UserCheck,
  Copy,
} from 'lucide-react-native';
import { Language, translations } from '../i18n/translations';
import { FishermanProfile, VesselRecord } from '../services/storageService';
import { getDefaultServerUrl } from '../services/config';
import { HardwareDevice, seasenseApi, VesselTrackingResponse } from '../services/seasenseApi';

interface ProfileScreenProps {
  fisherman: FishermanProfile;
  vessels: VesselRecord[];
  activeVessel: VesselRecord;
  tracking: VesselTrackingResponse | null;
  lang: Language;
  onSelectVessel: (vesselId: string) => void;
  onVesselUpdated: (vessel: VesselRecord) => void;
  onRefreshTracking: () => Promise<void>;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  fisherman,
  vessels,
  activeVessel,
  tracking,
  lang,
  onSelectVessel,
  onVesselUpdated,
  onRefreshTracking,
}) => {
  const t = translations[lang];
  const isUr = lang === 'ur';

  const [savedToast, setSavedToast] = useState(false);

  const isLinkedInitially =
    activeVessel.deviceStatus === 'LINKED' && Boolean(activeVessel.deviceId);

  // Hardware pairing drawer state (auto-open when hardware is not yet linked)
  const [showTechPanel, setShowTechPanel] = useState(!isLinkedInitially);
  const [availableDevices, setAvailableDevices] = useState<HardwareDevice[]>([]);
  const [deviceIdInput, setDeviceIdInput] = useState('');
  const [assignLoading, setAssignLoading] = useState(false);
  const [assignMsg, setAssignMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    seasenseApi.getDevices().then((list) => {
      const sorted = [...list].sort((a, b) => {
        const aScore = (a.last_seen_at ? 2 : 0) + (a.status === 'AVAILABLE' ? 1 : 0);
        const bScore = (b.last_seen_at ? 2 : 0) + (b.status === 'AVAILABLE' ? 1 : 0);
        return bScore - aScore;
      });
      setAvailableDevices(sorted);
      if (!deviceIdInput && !activeVessel.deviceId && sorted.length > 0) {
        const preferred =
          sorted.find((d) => d.status === 'AVAILABLE' && d.last_seen_at) ||
          sorted.find((d) => d.status === 'AVAILABLE') ||
          sorted[0];
        if (preferred) setDeviceIdInput(preferred.device_id);
      }
    });
  }, [showTechPanel, activeVessel.vesselId]);

  const handleUpdateCrew = async (nextCount: number) => {
    const clamped = Math.max(1, Math.min(40, nextCount));
    const updated: VesselRecord = { ...activeVessel, crewCount: clamped };
    onVesselUpdated(updated);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1800);
    await seasenseApi.updateBoat(activeVessel.vesselId, { crewCount: clamped });
  };

  const handleAssignDevice = async () => {
    if (!deviceIdInput.trim()) return;
    setAssignLoading(true);
    setAssignMsg(null);
    try {
      const { vessel } = await seasenseApi.assignDevice({
        deviceId: deviceIdInput.trim(),
        vesselId: activeVessel.vesselId,
      });
      onVesselUpdated(vessel);
      setAssignMsg({ ok: true, text: `${t.techAssignSuccess}: ${vessel.deviceId}` });
      setDeviceIdInput('');
      seasenseApi.getDevices('AVAILABLE').then(setAvailableDevices);
      await onRefreshTracking();
    } catch {
      setAssignMsg({ ok: false, text: t.techAssignError });
    } finally {
      setAssignLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshTracking();
    } finally {
      setRefreshing(false);
    }
  };

  const isLinked = activeVessel.deviceStatus === 'LINKED' && Boolean(activeVessel.deviceId);
  const latestFix = tracking?.latestFix || null;
  const phoneDeviceCode = `MOBILE-${activeVessel.vesselId}`;
  const activeHardwareCode =
    deviceIdInput.trim().toUpperCase() ||
    activeVessel.deviceId ||
    availableDevices[0]?.device_id ||
    phoneDeviceCode;
  const serverBaseUrl = getDefaultServerUrl();
  const hardwareEndpoint = serverBaseUrl ? `${serverBaseUrl}/api/gps` : '/api/gps';
  const hardwarePayloadJson = JSON.stringify({
    device_id: activeHardwareCode,
    vessel_id: activeVessel.vesselId,
    latitude: 0,
    longitude: 0,
    speed_kmh: 0,
    heading_deg: 0,
  });

  const handleShareCode = async () => {
    try {
      await Share.share({
        message: `Device ID: ${activeHardwareCode}\nEndpoint: POST ${hardwareEndpoint}\nPayload: ${hardwarePayloadJson}`,
      });
    } catch {
      // Ignore user cancel
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Page Title */}
      <View style={[styles.headerRow, isUr && styles.rtlRow]}>
        <Text style={styles.pageTitle}>{t.vesselScreenTitle}</Text>
      </View>

      {/* Fisherman Identity Card */}
      <View style={styles.card}>
        <View style={[styles.cardTopRow, isUr && styles.rtlRow]}>
          <View style={styles.avatar}>
            <UserCheck size={20} color="#ffffff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.microLabel, isUr && styles.rtlText]}>
              {t.fishermanCardTitle}
            </Text>
            <Text style={[styles.fishermanName, isUr && styles.rtlText]}>
              {fisherman.fullName}
            </Text>
            <Text style={[styles.fishermanMeta, isUr && styles.rtlText]}>
              {fisherman.mobileNumber}
              {fisherman.cnic ? ` · ${fisherman.cnic}` : ''}
            </Text>
          </View>
          <View style={styles.idBadge}>
            <Text style={styles.idBadgeText}>{fisherman.fishermanId}</Text>
          </View>
        </View>
      </View>

      {/* Registered Boats Selector (if more than 1 boat) */}
      {vessels.length > 1 ? (
        <View style={{ marginBottom: 12 }}>
          <Text style={[styles.sectionLabel, isUr && styles.rtlText]}>
            {t.registeredBoatsTitle} ({vessels.length})
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.boatTabsRow}
          >
            {vessels.map((v) => {
              const selected = v.vesselId === activeVessel.vesselId;
              return (
                <TouchableOpacity
                  key={v.vesselId}
                  activeOpacity={0.8}
                  onPress={() => onSelectVessel(v.vesselId)}
                  style={[styles.boatTab, selected && styles.boatTabSelected]}
                >
                  <Text style={[styles.boatTabName, selected && styles.boatTabNameSelected]}>
                    {v.boatName}
                  </Text>
                  <Text style={[styles.boatTabId, selected && styles.boatTabIdSelected]}>
                    {v.vesselId}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* Active Boat Details */}
      <View style={styles.card}>
        <View style={[styles.boatHeaderRow, isUr && styles.rtlRow]}>
          <View style={[styles.boatIconRow, isUr && styles.rtlRow]}>
            <View style={styles.blueIconBox}>
              <Ship size={18} color="#0284c7" />
            </View>
            <View>
              <Text style={styles.boatTitle}>{activeVessel.boatName}</Text>
              <Text style={styles.vesselIdSub}>{activeVessel.vesselId}</Text>
            </View>
          </View>
          <View style={activeVessel.verificationStatus === 'VERIFIED' ? styles.activeBadge : styles.pendingVerifyBadge}>
            <Text style={activeVessel.verificationStatus === 'VERIFIED' ? styles.activeBadgeText : styles.pendingVerifyBadgeText}>
              {activeVessel.verificationStatus === 'VERIFIED' ? t.verifiedBadge : t.pendingVerifyBadge}
            </Text>
          </View>
        </View>

        <View style={styles.metaGrid}>
          <View style={styles.metaCell}>
            <Text style={styles.metaLabel}>{t.regLabel}</Text>
            <Text style={styles.metaValue}>
              {activeVessel.registrationNumber || '—'}
            </Text>
          </View>
          <View style={styles.metaCell}>
            <Text style={styles.metaLabel}>{t.typeSizeLabel}</Text>
            <Text style={styles.metaValue}>
              {activeVessel.boatType}
              {activeVessel.boatSize ? ` · ${activeVessel.boatSize}` : ''}
            </Text>
          </View>
        </View>

        <View style={[styles.harbourRow, isUr && styles.rtlRow]}>
          <MapPin size={15} color="#0284c7" />
          <Text style={styles.harbourText}>
            {t.harbourShortLabel}: {activeVessel.homeHarbour}
          </Text>
        </View>

        {/* Crew Manifest Stepper */}
        <View style={[styles.crewRow, isUr && styles.rtlRow]}>
          <View style={[styles.crewLabelCol, isUr && styles.rtlRow]}>
            <Users size={16} color="#0f172a" />
            <Text style={styles.crewLabel}>{t.crewOnboardLabel}</Text>
          </View>

          <View style={styles.counterRow}>
            <TouchableOpacity
              onPress={() => handleUpdateCrew(activeVessel.crewCount - 1)}
              style={styles.counterBtn}
            >
              <Minus size={15} color="#ffffff" />
            </TouchableOpacity>
            <Text style={styles.counterValue}>{activeVessel.crewCount}</Text>
            <TouchableOpacity
              onPress={() => handleUpdateCrew(activeVessel.crewCount + 1)}
              style={styles.counterBtn}
            >
              <Plus size={15} color="#ffffff" />
            </TouchableOpacity>
          </View>
        </View>

        {savedToast ? (
          <Text style={styles.toastText}>✓ {t.crewSavedToast}</Text>
        ) : null}
      </View>

      {/* GPS Tracking Hardware Status Card */}
      <View style={[styles.card, isLinked ? styles.cardLinked : styles.cardPending]}>
        <View style={[styles.hwHeader, isUr && styles.rtlRow]}>
          <View style={[styles.hwTitleRow, isUr && styles.rtlRow]}>
            <Cpu size={18} color={isLinked ? '#059669' : '#d97706'} />
            <Text style={styles.hwTitle}>{t.hardwareCardTitle}</Text>
          </View>
          <TouchableOpacity onPress={handleRefresh} style={styles.refreshBtn}>
            {refreshing ? (
              <ActivityIndicator size="small" color="#0284c7" />
            ) : (
              <RefreshCw size={15} color="#0284c7" />
            )}
          </TouchableOpacity>
        </View>

        <View
          style={[
            styles.statusPill,
            isLinked ? styles.statusPillLinked : styles.statusPillPending,
            isUr && styles.rtlRow,
          ]}
        >
          {isLinked ? (
            <CheckCircle2 size={15} color="#059669" />
          ) : (
            <Clock size={15} color="#b45309" />
          )}
          <Text
            style={[
              styles.statusPillText,
              { color: isLinked ? '#047857' : '#b45309' },
            ]}
          >
            {isLinked ? t.hardwareLinkedStatus : t.hardwarePendingStatus}
          </Text>
        </View>

        {isLinked ? (
          <View style={styles.deviceBox}>
            <Text style={styles.deviceLabel}>{t.hardwareDeviceLabel}</Text>
            <Text style={styles.deviceIdValue}>{activeVessel.deviceId}</Text>
            {latestFix ? (
              <Text style={styles.fixSummary}>
                {latestFix.latitude.toFixed(4)}°N, {latestFix.longitude.toFixed(4)}°E ·{' '}
                {latestFix.speed_knots} {t.speedUnit} · {t.satsLabel}: {latestFix.satellites}
              </Text>
            ) : null}
          </View>
        ) : null}

        <Text style={[styles.hwDesc, isUr && styles.rtlText]}>
          {isLinked ? t.hardwareStatusDescLinked : t.hardwareStatusDescPending}
        </Text>

        {/* Only show linking & available device options when NOT yet linked */}
        {!isLinked ? (
          <>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setShowTechPanel((p) => !p)}
              style={styles.techToggleBtn}
            >
              <QrCode size={16} color="#0f172a" />
              <Text style={styles.techToggleText}>{t.techPairToggle}</Text>
            </TouchableOpacity>

            {showTechPanel ? (
              <View style={styles.techDrawer}>
                <Text style={[styles.techLabel, isUr && styles.rtlText]}>
                  {t.techDeviceInputLabel}
                </Text>
                <TextInput
                  style={styles.techInput}
                  placeholder={t.techDevicePlaceholder}
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="characters"
                  value={deviceIdInput}
                  onChangeText={setDeviceIdInput}
                />

                <Text style={[styles.techSubLabel, isUr && styles.rtlText]}>
                  {t.techAvailableChips}
                </Text>
                <View style={styles.deviceChips}>
                  <TouchableOpacity
                    onPress={() => setDeviceIdInput(phoneDeviceCode)}
                    style={[
                      styles.devChip,
                      deviceIdInput.trim().toUpperCase() === phoneDeviceCode && styles.devChipSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.devChipText,
                        deviceIdInput.trim().toUpperCase() === phoneDeviceCode &&
                          styles.devChipTextSelected,
                      ]}
                    >
                      {t.hwUsePhoneChip} ({phoneDeviceCode})
                    </Text>
                  </TouchableOpacity>

                  {availableDevices
                    .filter((d) => d.status === 'AVAILABLE')
                    .slice(0, 6)
                    .map((d) => {
                      const selected = deviceIdInput.trim().toUpperCase() === d.device_id;
                      return (
                        <TouchableOpacity
                          key={d.device_id}
                          onPress={() => setDeviceIdInput(d.device_id)}
                          style={[styles.devChip, selected && styles.devChipSelected]}
                        >
                          <Text
                            style={[
                              styles.devChipText,
                              selected && styles.devChipTextSelected,
                            ]}
                          >
                            {d.last_seen_at ? '● ' : ''}
                            {d.device_id}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                </View>

                {/* Hardware Linking Code Card */}
                <View style={styles.hwCodeCard}>
                  <View style={styles.hwCodeTop}>
                    <Text style={styles.hwCodeTitle}>{t.hwCodeTitle}</Text>
                    <TouchableOpacity onPress={handleShareCode} style={styles.copyBtn}>
                      <Copy size={12} color="#0284c7" />
                      <Text style={styles.copyBtnText}>{t.hwShareCodeBtn}</Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.hwCodeHint}>{t.hwCodeHint}</Text>
                  <Text selectable style={styles.hwCodeLine}>
                    ID: {activeHardwareCode}
                  </Text>
                  <Text selectable style={styles.hwCodePayload}>
                    POST {hardwareEndpoint}
                  </Text>
                  <Text selectable style={styles.hwCodePayload}>
                    {hardwarePayloadJson}
                  </Text>
                </View>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleAssignDevice}
                  disabled={assignLoading || !deviceIdInput.trim()}
                  style={[
                    styles.assignBtn,
                    (!deviceIdInput.trim() || assignLoading) && styles.assignBtnDisabled,
                  ]}
                >
                  {assignLoading ? (
                    <ActivityIndicator color="#ffffff" size="small" />
                  ) : (
                    <Text style={styles.assignBtnText}>{t.techAssignBtn}</Text>
                  )}
                </TouchableOpacity>

                {assignMsg ? (
                  <Text
                    style={[
                      styles.assignMsg,
                      { color: assignMsg.ok ? '#059669' : '#dc2626' },
                    ]}
                  >
                    {assignMsg.text}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </>
        ) : null}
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  pageTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0f172a',
  },
  addBoatBtn: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addBoatBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  card: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  cardLinked: {
    borderColor: '#a7f3d0',
  },
  cardPending: {
    borderColor: '#fde68a',
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  microLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 0.5,
  },
  fishermanName: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0f172a',
    marginTop: 1,
  },
  fishermanMeta: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
    marginTop: 2,
  },
  idBadge: {
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  idBadgeText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#0369a1',
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748b',
    marginBottom: 8,
  },
  boatTabsRow: {
    gap: 8,
  },
  boatTab: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  boatTabSelected: {
    backgroundColor: '#0f172a',
    borderColor: '#0f172a',
  },
  boatTabName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
  },
  boatTabNameSelected: {
    color: '#ffffff',
  },
  boatTabId: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
    marginTop: 1,
  },
  boatTabIdSelected: {
    color: '#93c5fd',
  },
  boatHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  boatIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  blueIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#e0f2fe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  boatTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0f172a',
  },
  vesselIdSub: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0284c7',
  },
  activeBadge: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  activeBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#15803d',
  },
  metaGrid: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#f1f5f9',
  },
  metaCell: {
    flex: 1,
  },
  metaLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#94a3b8',
    letterSpacing: 0.4,
  },
  metaValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 2,
  },
  harbourRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  harbourText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  crewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderColor: '#f1f5f9',
  },
  crewLabelCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  crewLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0f172a',
  },
  counterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  counterBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterValue: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0f172a',
    minWidth: 24,
    textAlign: 'center',
  },
  toastText: {
    marginTop: 8,
    fontSize: 11,
    fontWeight: '800',
    color: '#059669',
    textAlign: 'right',
  },
  hwHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  hwTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  hwTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0f172a',
  },
  refreshBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#f0f9ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginBottom: 10,
  },
  statusPillLinked: {
    backgroundColor: '#ecfdf5',
  },
  statusPillPending: {
    backgroundColor: '#fffbeb',
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  deviceBox: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
  },
  deviceLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748b',
  },
  deviceIdValue: {
    fontSize: 16,
    fontWeight: '900',
    color: '#059669',
    marginTop: 2,
  },
  fixSummary: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  hwDesc: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 18,
  },
  techToggleBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingVertical: 10,
  },
  techToggleText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0f172a',
  },
  techDrawer: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderColor: '#e2e8f0',
  },
  techLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#475569',
    marginBottom: 6,
  },
  techInput: {
    height: 44,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  techSubLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748b',
    marginTop: 10,
    marginBottom: 6,
  },
  deviceChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  devChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  devChipSelected: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },
  devChipText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#334155',
  },
  devChipTextSelected: {
    color: '#ffffff',
  },
  assignBtn: {
    marginTop: 12,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
  },
  assignBtnDisabled: {
    backgroundColor: '#94a3b8',
  },
  assignBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
  },
  assignMsg: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: '800',
  },
  rtlRow: {
    flexDirection: 'row-reverse',
  },
  rtlText: {
    textAlign: 'right',
  },
  hwCodeCard: {
    marginTop: 12,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    padding: 10,
    gap: 4,
  },
  hwCodeTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  hwCodeTitle: {
    fontSize: 10,
    fontWeight: '900',
    color: '#0f172a',
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  copyBtnText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0284c7',
  },
  pendingVerifyBadge: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  pendingVerifyBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#b45309',
  },
  hwCodeHint: {
    fontSize: 11,
    color: '#475569',
    marginBottom: 2,
  },
  hwCodeLine: {
    fontSize: 12,
    fontWeight: '900',
    color: '#059669',
  },
  hwCodePayload: {
    fontSize: 11,
    color: '#334155',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 6,
    padding: 6,
  },
});
