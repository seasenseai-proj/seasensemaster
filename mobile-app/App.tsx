import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  StatusBar,
  ActivityIndicator,
  Platform,
} from 'react-native';
import {
  Anchor,
  Navigation,
  ShieldAlert,
  Crosshair,
  Plus,
  Minus,
  Languages,
  Cpu,
  Radio,
} from 'lucide-react-native';

function getMapsModule(): any | null {
  try {
    return require('react-native-maps');
  } catch {
    return null;
  }
}

function getLocationModule(): any | null {
  try {
    return require('expo-location');
  } catch {
    return null;
  }
}

import { Language, translations } from './src/i18n/translations';
import {
  FishermanProfile,
  MapLayerStyle,
  storageService,
  VesselRecord,
} from './src/services/storageService';
import {
  BoundaryZone,
  seasenseApi,
  VesselTrackingResponse,
} from './src/services/seasenseApi';
import { getMapTileUrl } from './src/services/config';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { SosScreen } from './src/screens/SosScreen';
import { BottomNavBar, NavTab } from './src/components/BottomNavBar';

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { errorMessage: string | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { errorMessage: null };
  }

  static getDerivedStateFromError(error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    return { errorMessage: msg };
  }

  render() {
    if (this.state.errorMessage) {
      return (
        <View style={styles.errorContainer}>
          <Text style={styles.errorHeading}>SeaSense Startup Error</Text>
          <Text style={styles.errorBody}>{this.state.errorMessage}</Text>
          <TouchableOpacity
            style={styles.errorRetryBtn}
            onPress={() => this.setState({ errorMessage: null })}
          >
            <Text style={styles.errorRetryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

function SeaSenseApp() {
  const [hydrated, setHydrated] = useState(true);
  const [lang, setLang] = useState<Language>('en');
  const [mapStyle, setMapStyle] = useState<MapLayerStyle>('daylight');

  const [fisherman, setFisherman] = useState<FishermanProfile | null>(null);
  const [vessels, setVessels] = useState<VesselRecord[]>([]);
  const [activeVesselId, setActiveVesselId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('MAP');
  const [sosViewOpen, setSosViewOpen] = useState(false);
  const [showPrediction, setShowPrediction] = useState(true);

  // Real tracking data from SeaSense hardware + backend
  const [tracking, setTracking] = useState<VesselTrackingResponse | null>(null);
  const [zones, setZones] = useState<BoundaryZone[]>([]);
  const [phoneCoords, setPhoneCoords] = useState<{ latitude: number; longitude: number } | null>(null);

  // 3-second auto-disabling SOS state
  const [isSosActive, setIsSosActive] = useState(false);
  const [sosCountdown, setSosCountdown] = useState(3);
  const sosTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const mapRef = useRef<any>(null);
  const currentRegionRef = useRef<{
    latitude: number;
    longitude: number;
    latitudeDelta: number;
    longitudeDelta: number;
  }>({
    latitude: 0,
    longitude: 0,
    latitudeDelta: 40,
    longitudeDelta: 40,
  });
  const regionInitializedRef = useRef(false);
  const lastHardwareFixTimeRef = useRef<number>(0);
  const t = translations[lang];
  const isUr = lang === 'ur';

  const activeVessel =
    vessels.find((v) => v.vesselId === activeVesselId) || vessels[0] || null;

  // Hydrate persisted fisherman, boats, language, and map style (non-blocking)
  useEffect(() => {
    console.log('[SeaSense] SeaSenseApp mounted');
    let mounted = true;

    (async () => {
      try {
        const [savedLang, savedMapStyle, savedFisherman, savedVessels, savedActiveId] =
          await Promise.all([
            storageService.getLanguage(),
            storageService.getMapStyle(),
            storageService.getFisherman(),
            storageService.getVessels(),
            storageService.getActiveVesselId(),
          ]);

        if (!mounted) return;
        setLang(savedLang);
        setMapStyle(savedMapStyle);
        setFisherman(savedFisherman);
        setVessels(savedVessels);
        setActiveVesselId(savedActiveId || savedVessels[0]?.vesselId || null);

        if (savedFisherman) {
          const remoteVessels = await seasenseApi.fetchFishermanVessels(
            savedFisherman.fishermanId
          );
          if (mounted && remoteVessels && remoteVessels.length > 0) {
            setVessels(remoteVessels);
            await storageService.saveVessels(remoteVessels);
            if (!savedActiveId) {
              setActiveVesselId(remoteVessels[0].vesselId);
              await storageService.setActiveVesselId(remoteVessels[0].vesselId);
            }
          }
        }

        const remoteZones = await seasenseApi.fetchZones();
        if (mounted && remoteZones.length > 0) {
          setZones(remoteZones);
        }
      } catch {
        // Offline / clean fallback
      } finally {
        if (mounted) setHydrated(true);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  // Watch phone GPS and transmit live boat signal to backend when activeVessel exists
  useEffect(() => {
    if (!hydrated || !fisherman || !activeVessel) return;
    let active = true;

    const readAndSendPhoneGps = async () => {
      try {
        const Location = getLocationModule();
        if (!Location?.requestForegroundPermissionsAsync) return;
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status !== 'granted') return;
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy?.Balanced,
        });
        if (!active || !pos?.coords) return;

        const nextCoords = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        };
        setPhoneCoords(nextCoords);

        const isVerifiedAndPhoneLinked =
          activeVessel.verificationStatus === 'VERIFIED' &&
          activeVessel.deviceStatus === 'LINKED' &&
          Boolean(activeVessel.deviceId) &&
          activeVessel.deviceId!.startsWith('MOBILE-');

        if (isVerifiedAndPhoneLinked) {
          const speedKmh =
            pos.coords.speed && pos.coords.speed > 0
              ? Number((pos.coords.speed * 3.6).toFixed(1))
              : 0;
          const headingDeg =
            pos.coords.heading && pos.coords.heading >= 0
              ? Math.round(pos.coords.heading)
              : 0;

          await seasenseApi.sendGpsPing({
            vessel: activeVessel,
            latitude: nextCoords.latitude,
            longitude: nextCoords.longitude,
            speedKmh,
            headingDeg,
          });
        }
      } catch {
        // Safe ignore if device GPS unavailable or permission declined
      }
    };

    readAndSendPhoneGps();
    const gpsInterval = setInterval(readAndSendPhoneGps, 5000);

    return () => {
      active = false;
      clearInterval(gpsInterval);
    };
  }, [
    hydrated,
    fisherman?.fishermanId,
    activeVessel?.vesselId,
    activeVessel?.deviceId,
    activeVessel?.deviceStatus,
    activeVessel?.verificationStatus,
  ]);

  const refreshTracking = useCallback(async () => {
    if (!activeVessel) return;
    const res = await seasenseApi.getVesselTracking(activeVessel.vesselId);
    if (!res) return;
    setTracking(res);

    if (
      res.latestFix?.received_at &&
      res.device?.device_id &&
      !res.device.device_id.startsWith('MOBILE-')
    ) {
      const fixTime = new Date(res.latestFix.received_at).getTime();
      if (!Number.isNaN(fixTime)) {
        lastHardwareFixTimeRef.current = fixTime;
      }
    }

    // Sync latest verification & hardware assignment back into local boat record if changed on server
    if (
      res.vessel.deviceId !== activeVessel.deviceId ||
      res.vessel.deviceStatus !== activeVessel.deviceStatus ||
      res.vessel.verificationStatus !== activeVessel.verificationStatus
    ) {
      const updatedList = await storageService.upsertVessel(res.vessel);
      setVessels(updatedList);
    }
  }, [activeVessel]);

  // Poll backend every 4 seconds for hardware telemetry updates
  useEffect(() => {
    if (!hydrated || !activeVessel) return;
    refreshTracking();
    const interval = setInterval(refreshTracking, 4000);
    return () => clearInterval(interval);
  }, [hydrated, activeVessel?.vesselId, refreshTracking]);

  // Cleanup SOS interval on unmount
  useEffect(() => {
    return () => {
      if (sosTimerRef.current) clearInterval(sosTimerRef.current);
    };
  }, []);

  const handleToggleLanguage = async () => {
    const next: Language = lang === 'en' ? 'ur' : 'en';
    setLang(next);
    await storageService.setLanguage(next);
  };

  const handleSetLanguage = async (next: Language) => {
    setLang(next);
    await storageService.setLanguage(next);
  };

  const handleChangeMapStyle = async (style: MapLayerStyle) => {
    setMapStyle(style);
    await storageService.setMapStyle(style);
  };

  const handleFishermanCreated = async (profile: FishermanProfile) => {
    await storageService.saveFisherman(profile);
    setFisherman(profile);
  };

  const handleBoatCreated = async (vessel: VesselRecord) => {
    const updated = await storageService.upsertVessel(vessel);
    await storageService.setActiveVesselId(vessel.vesselId);
    setVessels(updated);
    setActiveVesselId(vessel.vesselId);
  };

  const handleVesselUpdated = async (vessel: VesselRecord) => {
    const updated = await storageService.upsertVessel(vessel);
    setVessels(updated);
  };

  const handleSelectVessel = async (vesselId: string) => {
    setActiveVesselId(vesselId);
    await storageService.setActiveVesselId(vesselId);
    setTracking(null);
  };

  // Active SOS stays on for 3 seconds and disables automatically
  const handleTriggerSos = async (sosType = 'ENGINE_FAILURE') => {
    if (!activeVessel || isSosActive) return;

    if (sosTimerRef.current) {
      clearInterval(sosTimerRef.current);
      sosTimerRef.current = null;
    }

    const fix = tracking?.latestFix;
    const reportLat = fix ? fix.latitude : phoneCoords?.latitude ?? null;
    const reportLng = fix ? fix.longitude : phoneCoords?.longitude ?? null;

    setIsSosActive(true);
    setSosCountdown(3);

    seasenseApi.triggerSos({
      vessel: activeVessel,
      latitude: reportLat,
      longitude: reportLng,
      sosType,
    });

    let remaining = 3;
    sosTimerRef.current = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        if (sosTimerRef.current) {
          clearInterval(sosTimerRef.current);
          sosTimerRef.current = null;
        }
        setIsSosActive(false);
        setSosCountdown(3);
        seasenseApi.acknowledgeSos(activeVessel.vesselId);
      } else {
        setSosCountdown(remaining);
      }
    }, 1000);
  };

  const liveFix =
    activeVessel?.verificationStatus === 'VERIFIED' &&
    activeVessel?.deviceStatus === 'LINKED' &&
    Boolean(activeVessel?.deviceId)
      ? tracking?.latestFix || null
      : null;
  const focusLat = liveFix?.latitude ?? phoneCoords?.latitude ?? null;
  const focusLng = liveFix?.longitude ?? phoneCoords?.longitude ?? null;

  useEffect(() => {
    const seed = focusLat !== null && focusLng !== null
      ? { latitude: focusLat, longitude: focusLng, latitudeDelta: 0.05, longitudeDelta: 0.05 }
      : zones[0]?.line?.[0] ?? zones[0]?.polygon?.[0]
      ? {
          latitude: (zones[0]?.line?.[0] ?? zones[0]?.polygon?.[0]).latitude,
          longitude: (zones[0]?.line?.[0] ?? zones[0]?.polygon?.[0]).longitude,
          latitudeDelta: 2.0,
          longitudeDelta: 2.0,
        }
      : null;

    if (seed && !regionInitializedRef.current && mapRef.current) {
      currentRegionRef.current = seed;
      regionInitializedRef.current = true;
      mapRef.current.animateToRegion(seed, 400);
    }
  }, [focusLat, focusLng, zones]);

  const handleRecenter = async () => {
    let targetLat = focusLat;
    let targetLng = focusLng;

    if (targetLat === null || targetLng === null) {
      try {
        const Location = getLocationModule();
        if (Location?.requestForegroundPermissionsAsync) {
          const perm = await Location.requestForegroundPermissionsAsync();
          if (perm.status === 'granted') {
            const pos = await Location.getCurrentPositionAsync({
              accuracy: Location.Accuracy?.Balanced,
            });
            if (pos?.coords) {
              const lat: number = pos.coords.latitude;
              const lng: number = pos.coords.longitude;
              targetLat = lat;
              targetLng = lng;
              setPhoneCoords({ latitude: lat, longitude: lng });
            }
          }
        }
      } catch {
        // Fallback to zone seed if GPS unavailable
      }
    }

    if (targetLat === null || targetLng === null) {
      const zoneFallback = zones[0]?.line?.[0] ?? zones[0]?.polygon?.[0] ?? null;
      if (zoneFallback) {
        targetLat = zoneFallback.latitude;
        targetLng = zoneFallback.longitude;
      }
    }

    if (mapRef.current && targetLat !== null && targetLng !== null) {
      const targetRegion = {
        latitude: targetLat,
        longitude: targetLng,
        latitudeDelta: 0.05,
        longitudeDelta: 0.05,
      };
      currentRegionRef.current = targetRegion;
      mapRef.current.animateToRegion(targetRegion, 450);
    }
  };

  const handleZoom = (direction: 'in' | 'out') => {
    if (!mapRef.current) return;
    const base = currentRegionRef.current;
    const factor = direction === 'in' ? 0.5 : 2.0;
    const nextLatDelta = Math.max(0.002, Math.min(120, base.latitudeDelta * factor));
    const nextLngDelta = Math.max(0.002, Math.min(120, base.longitudeDelta * factor));
    const centerLat = focusLat !== null && base.latitude === 0 ? focusLat : base.latitude;
    const centerLng = focusLng !== null && base.longitude === 0 ? focusLng : base.longitude;

    const nextRegion = {
      latitude: centerLat,
      longitude: centerLng,
      latitudeDelta: nextLatDelta,
      longitudeDelta: nextLngDelta,
    };
    currentRegionRef.current = nextRegion;
    mapRef.current.animateToRegion(nextRegion, 250);
  };

  if (!hydrated) {
    return (
      <View style={styles.loadingScreen}>
        <ActivityIndicator size="large" color="#0284c7" />
      </View>
    );
  }

  // First-time registration (Fisherman Profile -> Add My Boat) — NO login, NO PIN boxes
  if (!fisherman || !activeVessel) {
    return (
      <>
        <StatusBar barStyle="dark-content" />
        <OnboardingScreen
          lang={lang}
          onToggleLanguage={handleToggleLanguage}
          existingFisherman={fisherman}
          onFishermanCreated={handleFishermanCreated}
          onBoatCreated={handleBoatCreated}
        />
      </>
    );
  }

  // Active SOS View: Automatically disables after 3 seconds
  if (isSosActive) {
    const shownLat = liveFix?.latitude ?? phoneCoords?.latitude ?? null;
    const shownLng = liveFix?.longitude ?? phoneCoords?.longitude ?? null;

    return (
      <>
        <StatusBar barStyle="light-content" />
        <View style={styles.emergencyContainer}>
          <View style={styles.emergencyContent}>
            <View style={styles.emergencyBadge}>
              <ShieldAlert size={46} color="#ffffff" strokeWidth={2.4} />
            </View>

            <Text style={styles.emergencyTitle}>{t.sosActiveTitle}</Text>
            <Text style={styles.emergencySubtitle}>{t.sosActiveSub}</Text>

            <View style={styles.countdownPill}>
              <Text style={styles.countdownText}>
                {t.sosAutoDisable} {sosCountdown}
                {t.sosSeconds}
              </Text>
            </View>

            <View style={styles.emergencyCard}>
              <Text style={styles.emergencyCoordLabel}>{t.sosBroadcastCoords}</Text>
              <Text style={styles.emergencyCoordValue}>
                {shownLat !== null && shownLng !== null
                  ? `${shownLat.toFixed(4)}° N, ${shownLng.toFixed(4)}° E`
                  : t.sosNoGpsFix}
              </Text>

              <View style={styles.emergencyMetaGrid}>
                <View style={styles.metaCol}>
                  <Text style={styles.metaLabel}>{t.sosVesselLabel}</Text>
                  <Text style={styles.metaValue}>{activeVessel.boatName}</Text>
                </View>
                <View style={styles.metaCol}>
                  <Text style={styles.metaLabel}>{t.sosCrewLabel}</Text>
                  <Text style={styles.metaValue}>
                    {activeVessel.crewCount} {t.sosSouls}
                  </Text>
                </View>
              </View>

              <Text style={styles.beaconNote}>{t.sosAutoNote}</Text>
            </View>
          </View>
        </View>
      </>
    );
  }

  const tileUrl = getMapTileUrl(mapStyle);
  const hasMapTilerKey = Boolean(
    typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_MAPTILER_KEY?.trim()
  );

  const trailCoords =
    tracking?.trail?.map((pt) => ({
      latitude: pt.latitude,
      longitude: pt.longitude,
    })) || [];

  const prediction =
    activeVessel.verificationStatus === 'VERIFIED' &&
    activeVessel.deviceStatus === 'LINKED' &&
    Boolean(activeVessel.deviceId)
      ? tracking?.prediction || null
      : null;

  const predCoords =
    showPrediction && liveFix && prediction?.points?.length
      ? [
          { latitude: liveFix.latitude, longitude: liveFix.longitude },
          ...prediction.points.map((pt) => ({
            latitude: pt.latitude,
            longitude: pt.longitude,
          })),
        ]
      : [];
  const predEndPoint =
    showPrediction && prediction?.points?.length
      ? prediction.points[prediction.points.length - 1]
      : null;

  const isVerified = activeVessel.verificationStatus === 'VERIFIED';
  const isHardwareLinked =
    activeVessel.deviceStatus === 'LINKED' && Boolean(activeVessel.deviceId);

  const zoneSeedCoord = zones[0]?.line?.[0] ?? zones[0]?.polygon?.[0] ?? null;
  const mapInitialRegion = {
    latitude: focusLat ?? zoneSeedCoord?.latitude ?? 0,
    longitude: focusLng ?? zoneSeedCoord?.longitude ?? 0,
    latitudeDelta: focusLat !== null ? 0.08 : zoneSeedCoord ? 2.0 : 40,
    longitudeDelta: focusLng !== null ? 0.08 : zoneSeedCoord ? 2.0 : 40,
  };

  const mapsMod = getMapsModule();
  const MapViewComp = mapsMod?.default || null;
  const MarkerComp = mapsMod?.Marker || null;
  const PolylineComp = mapsMod?.Polyline || null;
  const PolygonComp = mapsMod?.Polygon || null;
  const UrlTileComp = mapsMod?.UrlTile || null;

  return (
    <>
      <StatusBar barStyle="dark-content" />
      <View style={styles.mainSafeArea}>
        <View style={styles.viewportContainer}>
          {sosViewOpen ? (
            <SosScreen
              vessel={activeVessel}
              latitude={focusLat}
              longitude={focusLng}
              lang={lang}
              onBack={() => setSosViewOpen(false)}
              onTriggerSos={(type) => {
                setSosViewOpen(false);
                handleTriggerSos(type);
              }}
            />
          ) : (
            <>
              {activeTab === 'MAP' && (
            <View style={{ flex: 1 }}>
              {MapViewComp ? (
                <MapViewComp
                  ref={mapRef}
                  style={StyleSheet.absoluteFill}
                  mapType={
                    hasMapTilerKey
                      ? Platform.OS === 'android'
                        ? 'none'
                        : 'standard'
                      : mapStyle === 'ocean'
                      ? 'hybrid'
                      : 'standard'
                  }
                  initialRegion={mapInitialRegion}
                  onRegionChangeComplete={(reg: any) => {
                    if (reg && typeof reg.latitudeDelta === 'number') {
                      currentRegionRef.current = reg;
                    }
                  }}
                >
                  {hasMapTilerKey && UrlTileComp ? (
                    <UrlTileComp
                      urlTemplate={tileUrl}
                      maximumZ={19}
                      flipY={false}
                      tileSize={256}
                      zIndex={1}
                    />
                  ) : null}

                  {zones.map((zone) => (
                    <React.Fragment key={zone.id}>
                      {PolygonComp && zone.polygon?.length > 2 ? (
                        <PolygonComp
                          coordinates={zone.polygon}
                          fillColor="rgba(220, 38, 38, 0.14)"
                          strokeColor="#dc2626"
                          strokeWidth={1.5}
                        />
                      ) : null}
                      {PolylineComp && zone.line?.length > 1 ? (
                        <PolylineComp
                          coordinates={zone.line}
                          strokeColor="#dc2626"
                          strokeWidth={3}
                          lineDashPattern={[8, 8]}
                        />
                      ) : null}
                    </React.Fragment>
                  ))}

                  {PolylineComp && trailCoords.length > 1 ? (
                    <PolylineComp
                      coordinates={trailCoords}
                      strokeColor="#0284c7"
                      strokeWidth={3.5}
                      lineDashPattern={[4, 4]}
                    />
                  ) : null}

                  {PolylineComp && predCoords.length > 1 ? (
                    <PolylineComp
                      coordinates={predCoords}
                      strokeColor={prediction?.boundary_risk ? '#dc2626' : '#f59e0b'}
                      strokeWidth={3.5}
                      lineDashPattern={[10, 6]}
                    />
                  ) : null}

                  {MarkerComp && predEndPoint ? (
                    <MarkerComp
                      coordinate={{
                        latitude: predEndPoint.latitude,
                        longitude: predEndPoint.longitude,
                      }}
                      anchor={{ x: 0.5, y: 0.5 }}
                    >
                      <View
                        style={[
                          styles.predEndBadge,
                          prediction?.boundary_risk && styles.predEndBadgeRisk,
                        ]}
                      >
                        <Text style={styles.predEndBadgeText}>+{predEndPoint.eta_minutes}m</Text>
                      </View>
                    </MarkerComp>
                  ) : null}

                  {MarkerComp && liveFix ? (
                    <MarkerComp
                      coordinate={{
                        latitude: liveFix.latitude,
                        longitude: liveFix.longitude,
                      }}
                      anchor={{ x: 0.5, y: 0.5 }}
                      flat
                      rotation={liveFix.heading_deg || 0}
                    >
                      <View style={styles.boatMarkerSquare}>
                        <Navigation size={18} color="#ffffff" />
                      </View>
                    </MarkerComp>
                  ) : MarkerComp && phoneCoords ? (
                    <MarkerComp
                      coordinate={phoneCoords}
                      anchor={{ x: 0.5, y: 0.5 }}
                    >
                      <View style={styles.phoneMarkerDot} />
                    </MarkerComp>
                  ) : null}
                </MapViewComp>
              ) : (
                <View style={styles.mapFallbackBox}>
                  <Anchor size={36} color="#0284c7" />
                  <Text style={styles.mapFallbackTitle}>{activeVessel.boatName}</Text>
                  <Text style={styles.mapFallbackSub}>
                    {liveFix
                      ? `${liveFix.latitude.toFixed(4)}° N, ${liveFix.longitude.toFixed(4)}° E`
                      : t.noCoordsYet}
                  </Text>
                </View>
              )}

              {/* Floating Top Status Header + Quick Language Switch */}
              <View pointerEvents="box-none" style={styles.topOverlay}>
                <View style={styles.topRow}>
                  <View style={styles.vesselPill}>
                    <Anchor size={14} color="#0f172a" strokeWidth={2.4} />
                    <Text style={styles.vesselTitleText} numberOfLines={1}>
                      {activeVessel.boatName}
                    </Text>
                    <View
                      style={[
                        styles.statusDot,
                        { backgroundColor: liveFix ? '#10b981' : '#f59e0b' },
                      ]}
                    />
                  </View>

                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={handleToggleLanguage}
                    style={styles.langSwitchPill}
                  >
                    <Languages size={14} color="#0284c7" />
                    <Text style={styles.langSwitchText}>{t.langToggle}</Text>
                  </TouchableOpacity>
                </View>

                {/* Hardware & Telemetry Card */}
                {liveFix ? (
                  <View style={[styles.telemetryBanner, isUr && styles.rtlRow]}>
                    <View style={[styles.hwPill, isUr && styles.rtlRow]}>
                      <Radio size={13} color="#059669" />
                      <Text style={styles.hwPillText}>
                        {isHardwareLinked && !activeVessel.deviceId?.startsWith('MOBILE-')
                          ? t.gpsLiveHardware
                          : t.gpsMobileLive}{' '}
                        · {activeVessel.deviceId || activeVessel.vesselId}
                      </Text>
                    </View>
                    <Text style={styles.telemetryNumbers}>
                      {liveFix.speed_knots} {t.speedUnit} · {liveFix.heading_deg}° ·{' '}
                      {liveFix.latitude.toFixed(4)}°N, {liveFix.longitude.toFixed(4)}°E
                    </Text>
                    {prediction?.boundary_risk ? (
                      <View style={styles.boundaryAlertStrip}>
                        <Text style={styles.boundaryAlertText}>
                          ⚠ {t.predBoundaryWarn}
                          {prediction.estimated_crossing_minutes != null
                            ? ` (~${prediction.estimated_crossing_minutes} ${t.predMinShort})`
                            : ''}
                        </Text>
                      </View>
                    ) : prediction?.points?.length ? (
                      <Text style={styles.predMetaSub}>
                        {t.predPathLabel} · {prediction.predicted_heading_deg}° ·{' '}
                        {prediction.predicted_speed_knots} {t.speedUnit}
                      </Text>
                    ) : null}
                  </View>
                ) : (
                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => setActiveTab('VESSEL')}
                    style={[
                      styles.standbyBanner,
                      (!isVerified || !isHardwareLinked) && styles.pendingBanner,
                    ]}
                  >
                    <View style={[styles.standbyHeader, isUr && styles.rtlRow]}>
                      <Cpu
                        size={14}
                        color={isVerified && isHardwareLinked ? '#0369a1' : '#b45309'}
                      />
                      <Text
                        style={[
                          styles.standbyTitle,
                          { color: isVerified && isHardwareLinked ? '#0c4a6e' : '#92400e' },
                        ]}
                      >
                        {!isVerified
                          ? t.pendingVerifyTitle
                          : isHardwareLinked
                          ? `${t.hardwareStandbyTitle} (${activeVessel.deviceId})`
                          : t.noHardwareBannerTitle}
                      </Text>
                    </View>
                    <Text style={[styles.standbyBody, isUr && styles.rtlText]}>
                      {!isVerified
                        ? t.pendingVerifyBody
                        : isHardwareLinked
                        ? t.hardwareStandbyBody
                        : t.noHardwareBannerBody}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Floating Map Zoom & Recenter Controls */}
              <View style={styles.mapControlsColumn}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={handleRecenter}
                  style={styles.mapControlBtn}
                  accessibilityLabel="Recenter"
                >
                  <Crosshair size={18} color="#0284c7" />
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => handleZoom('in')}
                  style={styles.mapControlBtn}
                  accessibilityLabel="Zoom In"
                >
                  <Plus size={18} color="#0f172a" />
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => handleZoom('out')}
                  style={styles.mapControlBtn}
                  accessibilityLabel="Zoom Out"
                >
                  <Minus size={18} color="#0f172a" />
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setShowPrediction((p) => !p)}
                  style={[styles.mapControlBtn, showPrediction && styles.mapControlBtnActive]}
                  accessibilityLabel={showPrediction ? t.predToggleOn : t.predToggleOff}
                >
                  <Text
                    style={[
                      styles.predToggleMiniText,
                      showPrediction && { color: '#ffffff' },
                    ]}
                  >
                    30m
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Separate Floating SOS Action Button (Thumb-zone, separated from bottom nav) */}
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setSosViewOpen(true)}
                style={styles.sosFab}
                accessibilityRole="button"
                accessibilityLabel={t.navSos}
              >
                <ShieldAlert size={22} color="#ffffff" strokeWidth={2.5} />
                <Text style={styles.sosFabLabel}>{t.navSos}</Text>
              </TouchableOpacity>
            </View>
          )}

          {activeTab === 'VESSEL' && (
            <ProfileScreen
              fisherman={fisherman}
              vessels={vessels}
              activeVessel={activeVessel}
              tracking={tracking}
              lang={lang}
              onSelectVessel={handleSelectVessel}
              onVesselUpdated={handleVesselUpdated}
              onRefreshTracking={refreshTracking}
            />
          )}

          {activeTab === 'SETTINGS' && (
            <SettingsScreen
              lang={lang}
              onChangeLanguage={handleSetLanguage}
              mapStyle={mapStyle}
              onChangeMapStyle={handleChangeMapStyle}
            />
          )}
            </>
          )}
        </View>

        <BottomNavBar
          activeTab={activeTab}
          onSelectTab={(tab) => {
            setSosViewOpen(false);
            setActiveTab(tab);
          }}
          lang={lang}
        />
      </View>
    </>
  );
}

export default function App() {
  return (
    <View style={styles.rootFlex}>
      <AppErrorBoundary>
        <SeaSenseApp />
      </AppErrorBoundary>
    </View>
  );
}

const styles = StyleSheet.create({
  rootFlex: {
    flex: 1,
    backgroundColor: '#f1f5f9',
  },
  errorContainer: {
    flex: 1,
    backgroundColor: '#fef2f2',
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorHeading: {
    fontSize: 18,
    fontWeight: '900',
    color: '#b91c1c',
    marginBottom: 10,
  },
  errorBody: {
    fontSize: 13,
    color: '#7f1d1d',
    textAlign: 'center',
    marginBottom: 18,
  },
  errorRetryBtn: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },
  errorRetryText: {
    color: '#ffffff',
    fontWeight: '800',
  },
  loadingScreen: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainSafeArea: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 44,
  },
  mapFallbackBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e2e8f0',
    padding: 24,
    gap: 8,
  },
  mapFallbackTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0f172a',
  },
  mapFallbackSub: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
    textAlign: 'center',
  },
  viewportContainer: {
    flex: 1,
    position: 'relative',
  },
  boatMarkerSquare: {
    width: 34,
    height: 34,
    backgroundColor: '#0284c7',
    borderWidth: 2,
    borderColor: '#ffffff',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
  },
  phoneMarkerDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#0ea5e9',
    borderWidth: 3,
    borderColor: '#ffffff',
  },
  topOverlay: {
    position: 'absolute',
    top: Platform.OS === 'android' ? 10 : 14,
    left: 12,
    right: 12,
    gap: 8,
    zIndex: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  vesselPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 12,
    elevation: 4,
  },
  vesselTitleText: {
    flex: 1,
    color: '#0f172a',
    fontSize: 13,
    fontWeight: '900',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  langSwitchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderWidth: 1,
    borderColor: '#bae6fd',
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 12,
    elevation: 4,
  },
  langSwitchText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0284c7',
  },
  telemetryBanner: {
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    elevation: 4,
  },
  hwPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  hwPillText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#047857',
  },
  telemetryNumbers: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
  standbyBanner: {
    backgroundColor: 'rgba(240, 249, 255, 0.96)',
    borderWidth: 1,
    borderColor: '#bae6fd',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    elevation: 4,
  },
  pendingBanner: {
    backgroundColor: 'rgba(255, 251, 235, 0.96)',
    borderColor: '#fde68a',
  },
  standbyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  standbyTitle: {
    fontSize: 11,
    fontWeight: '900',
  },
  standbyBody: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
    marginTop: 2,
  },
  mapControlsColumn: {
    position: 'absolute',
    top: Platform.OS === 'android' ? 164 : 174,
    right: 12,
    gap: 8,
    zIndex: 30,
    elevation: 12,
  },
  mapControlBtn: {
    width: 40,
    height: 40,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  sosFab: {
    position: 'absolute',
    right: 16,
    bottom: Platform.OS === 'android' ? 92 : 98,
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: '#dc2626',
    borderWidth: 2,
    borderColor: '#fecaca',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#dc2626',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
    zIndex: 25,
  },
  sosFabLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: '#ffffff',
    marginTop: 2,
    letterSpacing: 0.4,
  },
  emergencyContainer: {
    flex: 1,
    backgroundColor: '#dc2626',
  },
  emergencyContent: {
    flex: 1,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emergencyBadge: {
    width: 84,
    height: 84,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emergencyTitle: {
    fontSize: 21,
    fontWeight: '900',
    color: '#ffffff',
    textAlign: 'center',
  },
  emergencySubtitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fee2e2',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 14,
  },
  countdownPill: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    marginBottom: 20,
  },
  countdownText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '900',
  },
  emergencyCard: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 18,
  },
  emergencyCoordLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: '#dc2626',
    letterSpacing: 0.6,
  },
  emergencyCoordValue: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0f172a',
    fontVariant: ['tabular-nums'],
    marginVertical: 6,
  },
  emergencyMetaGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 10,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#f1f5f9',
    paddingVertical: 10,
  },
  metaCol: {
    flex: 1,
  },
  metaLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#94a3b8',
  },
  metaValue: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0f172a',
    marginTop: 2,
  },
  beaconNote: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '700',
    lineHeight: 17,
  },
  rtlRow: {
    flexDirection: 'row-reverse',
  },
  rtlText: {
    textAlign: 'right',
  },
  mapControlBtnActive: {
    backgroundColor: '#f59e0b',
    borderColor: '#d97706',
  },
  predToggleMiniText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#0f172a',
  },
  predEndBadge: {
    backgroundColor: '#f59e0b',
    borderWidth: 2,
    borderColor: '#ffffff',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    elevation: 4,
  },
  predEndBadgeRisk: {
    backgroundColor: '#dc2626',
  },
  predEndBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#ffffff',
  },
  predMetaSub: {
    marginTop: 4,
    fontSize: 10,
    fontWeight: '800',
    color: '#d97706',
  },
  boundaryAlertStrip: {
    marginTop: 6,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  boundaryAlertText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#dc2626',
  },
});
