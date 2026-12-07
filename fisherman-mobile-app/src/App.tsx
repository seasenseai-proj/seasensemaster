import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Anchor, ShieldAlert, Languages, Cpu, Radio } from 'lucide-react';
import { Language, translations } from './i18n/translations';
import {
  FishermanProfile,
  MapLayerStyle,
  offlineStorage,
  VesselRecord,
} from './services/offlineStorage';
import {
  BoundaryZone,
  telemetryBridge,
  VesselTrackingResponse,
} from './services/telemetryBridge';
import { OnboardingView } from './components/OnboardingView';
import { TacticalMap } from './components/TacticalMap';
import { SosView } from './components/SosView';
import { ProfileView } from './components/ProfileView';
import { SettingsView } from './components/SettingsView';
import { BottomNavBar, NavTab } from './components/BottomNavBar';

export default function App() {
  const [lang, setLang] = useState<Language>(() => offlineStorage.getLanguage());
  const [mapStyle, setMapStyle] = useState<MapLayerStyle>(() => offlineStorage.getMapStyle());

  const [fisherman, setFisherman] = useState<FishermanProfile | null>(() =>
    offlineStorage.getFisherman()
  );
  const [vessels, setVessels] = useState<VesselRecord[]>(() => offlineStorage.getVessels());
  const [activeVesselId, setActiveVesselId] = useState<string | null>(() => {
    const savedId = offlineStorage.getActiveVesselId();
    const list = offlineStorage.getVessels();
    return savedId || list[0]?.vesselId || null;
  });

  const [activeTab, setActiveTab] = useState<NavTab>('MAP');
  const [sosViewOpen, setSosViewOpen] = useState(false);
  const [tracking, setTracking] = useState<VesselTrackingResponse | null>(null);
  const [zones, setZones] = useState<BoundaryZone[]>([]);
  const [phoneCoords, setPhoneCoords] = useState<{ latitude: number; longitude: number } | null>(
    null
  );
  const lastHardwareFixTimeRef = useRef<number>(0);

  // 3-second active SOS state (auto-disables cleanly after 3s)
  const [isSosActive, setIsSosActive] = useState(false);
  const [sosCountdown, setSosCountdown] = useState(3);
  const sosTimerRef = useRef<number | null>(null);

  const t = translations[lang];
  const isUr = lang === 'ur';

  const activeVessel =
    vessels.find((v) => v.vesselId === activeVesselId) || vessels[0] || null;

  // Initial sync of registered boats and maritime zones from backend
  useEffect(() => {
    let mounted = true;
    (async () => {
      if (fisherman) {
        const remoteVessels = await telemetryBridge.fetchFishermanVessels(fisherman.fishermanId);
        if (mounted && remoteVessels && remoteVessels.length > 0) {
          setVessels(remoteVessels);
          offlineStorage.saveVessels(remoteVessels);
          if (!activeVesselId) {
            setActiveVesselId(remoteVessels[0].vesselId);
            offlineStorage.setActiveVesselId(remoteVessels[0].vesselId);
          }
        }
      }
      const remoteZones = await telemetryBridge.fetchZones();
      if (mounted && remoteZones.length > 0) {
        setZones(remoteZones);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [fisherman?.fishermanId]);

  // Stream browser/phone geolocation every 5s when no recent external hardware ping exists
  useEffect(() => {
    if (!fisherman || !activeVessel || typeof navigator === 'undefined' || !navigator.geolocation) {
      return;
    }

    const pushLocation = () => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const next = {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          };
          setPhoneCoords(next);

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

            telemetryBridge.sendGpsPing({
              vessel: activeVessel,
              latitude: next.latitude,
              longitude: next.longitude,
              speedKmh,
              headingDeg,
            });
          }
        },
        () => {},
        { enableHighAccuracy: false, timeout: 4000 }
      );
    };

    pushLocation();
    const id = window.setInterval(pushLocation, 5000);
    return () => clearInterval(id);
  }, [
    fisherman?.fishermanId,
    activeVessel?.vesselId,
    activeVessel?.deviceId,
    activeVessel?.deviceStatus,
    activeVessel?.verificationStatus,
  ]);

  const refreshTracking = useCallback(async () => {
    if (!activeVessel) return;
    const res = await telemetryBridge.getVesselTracking(activeVessel.vesselId);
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

    if (
      res.vessel.deviceId !== activeVessel.deviceId ||
      res.vessel.deviceStatus !== activeVessel.deviceStatus ||
      res.vessel.verificationStatus !== activeVessel.verificationStatus
    ) {
      const updated = offlineStorage.upsertVessel(res.vessel);
      setVessels(updated);
    }
  }, [activeVessel]);

  // Poll backend every 4 seconds for real GPS hardware telemetry
  useEffect(() => {
    if (!activeVessel) return;
    refreshTracking();
    const id = window.setInterval(refreshTracking, 4000);
    return () => clearInterval(id);
  }, [activeVessel?.vesselId, refreshTracking]);

  useEffect(() => {
    return () => {
      if (sosTimerRef.current) clearInterval(sosTimerRef.current);
    };
  }, []);

  const handleToggleLanguage = () => {
    const next: Language = lang === 'en' ? 'ur' : 'en';
    setLang(next);
    offlineStorage.setLanguage(next);
  };

  const handleChangeLanguage = (next: Language) => {
    setLang(next);
    offlineStorage.setLanguage(next);
  };

  const handleChangeMapStyle = (style: MapLayerStyle) => {
    setMapStyle(style);
    offlineStorage.setMapStyle(style);
  };

  const handleFishermanCreated = (profile: FishermanProfile) => {
    offlineStorage.saveFisherman(profile);
    setFisherman(profile);
  };

  const handleBoatCreated = (vessel: VesselRecord) => {
    const updated = offlineStorage.upsertVessel(vessel);
    offlineStorage.setActiveVesselId(vessel.vesselId);
    setVessels(updated);
    setActiveVesselId(vessel.vesselId);
  };

  const handleVesselUpdated = (vessel: VesselRecord) => {
    const updated = offlineStorage.upsertVessel(vessel);
    setVessels(updated);
  };

  const handleSelectVessel = (vesselId: string) => {
    setActiveVesselId(vesselId);
    offlineStorage.setActiveVesselId(vesselId);
    setTracking(null);
  };

  // Trigger Emergency SOS: active for 3 seconds, then automatically disables
  const handleTriggerSos = (sosType = 'ENGINE_FAILURE') => {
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

    telemetryBridge.triggerSos({
      vessel: activeVessel,
      latitude: reportLat,
      longitude: reportLng,
      sosType,
    });

    let remaining = 3;
    sosTimerRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        if (sosTimerRef.current) {
          clearInterval(sosTimerRef.current);
          sosTimerRef.current = null;
        }
        setIsSosActive(false);
        setSosCountdown(3);
        telemetryBridge.acknowledgeSos(activeVessel.vesselId);
      } else {
        setSosCountdown(remaining);
      }
    }, 1000);
  };

  // First-time Registration (Fisherman Profile -> Add My Boat), NO PIN & NO login/logout
  if (!fisherman || !activeVessel) {
    return (
      <OnboardingView
        lang={lang}
        onToggleLanguage={handleToggleLanguage}
        existingFisherman={fisherman}
        onFishermanCreated={handleFishermanCreated}
        onBoatCreated={handleBoatCreated}
      />
    );
  }

  const liveFix =
    activeVessel.verificationStatus === 'VERIFIED' &&
    activeVessel.deviceStatus === 'LINKED' &&
    Boolean(activeVessel.deviceId)
      ? tracking?.latestFix || null
      : null;
  const focusLat = liveFix?.latitude ?? phoneCoords?.latitude ?? null;
  const focusLng = liveFix?.longitude ?? phoneCoords?.longitude ?? null;

  // Active SOS View (auto-disables in 3 seconds, no PIN modal)
  if (isSosActive) {
    return (
      <main
        dir={isUr ? 'rtl' : 'ltr'}
        className="min-h-screen w-full bg-red-600 text-white flex flex-col items-center justify-center p-6 select-none"
      >
        <div className="w-full max-w-sm text-center space-y-4">
          <div className="w-20 h-20 mx-auto rounded-2xl bg-white/20 border-2 border-white/40 flex items-center justify-center">
            <ShieldAlert size={44} className="text-white" />
          </div>

          <div>
            <h1 className="text-xl font-black">{t.sosActiveTitle}</h1>
            <p className="text-xs font-bold text-red-100 mt-1">{t.sosActiveSub}</p>
          </div>

          <div className="inline-block bg-slate-900 text-white text-sm font-black px-4 py-2 rounded-xl">
            {t.sosAutoDisable} {sosCountdown}
            {t.sosSeconds}
          </div>

          <div className="bg-white text-slate-900 rounded-2xl p-5 text-start space-y-3 shadow-xl">
            <div>
              <span className="text-[10px] font-black text-red-600 uppercase block">
                {t.sosBroadcastCoords}
              </span>
              <span className="text-lg font-mono font-black block mt-0.5">
                {focusLat !== null && focusLng !== null
                  ? `${focusLat.toFixed(4)}° N, ${focusLng.toFixed(4)}° E`
                  : t.sosNoGpsFix}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 py-2.5 border-y border-slate-100">
              <div>
                <span className="text-[9px] font-extrabold text-slate-400 block">
                  {t.sosVesselLabel}
                </span>
                <span className="text-sm font-black text-slate-900">
                  {activeVessel.boatName}
                </span>
              </div>
              <div>
                <span className="text-[9px] font-extrabold text-slate-400 block">
                  {t.sosCrewLabel}
                </span>
                <span className="text-sm font-black text-slate-900">
                  {activeVessel.crewCount} {t.sosSouls}
                </span>
              </div>
            </div>

            <p className="text-xs font-bold text-slate-600">{t.sosAutoNote}</p>
          </div>
        </div>
      </main>
    );
  }

  const isVerified = activeVessel.verificationStatus === 'VERIFIED';
  const isHardwareLinked =
    activeVessel.deviceStatus === 'LINKED' && Boolean(activeVessel.deviceId);

  return (
    <main
      className={
        activeTab === 'MAP' && !sosViewOpen
          ? 'h-screen w-full relative select-none font-sans overflow-hidden bg-slate-100 text-slate-900'
          : 'min-h-screen w-full relative select-none font-sans overflow-x-hidden overflow-y-auto bg-slate-100 text-slate-900'
      }
    >
      {sosViewOpen ? (
        <SosView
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
        <>
          <div className="absolute inset-0 z-0">
            <TacticalMap
              hardwareLat={liveFix?.latitude ?? null}
              hardwareLng={liveFix?.longitude ?? null}
              phoneLat={phoneCoords?.latitude ?? null}
              phoneLng={phoneCoords?.longitude ?? null}
              headingDeg={liveFix?.heading_deg ?? 0}
              trail={tracking?.trail ?? []}
              prediction={liveFix ? tracking?.prediction ?? null : null}
              zones={zones}
              mapStyle={mapStyle}
              lang={lang}
            />
          </div>

          {/* Floating Top Header + Language Switch + Hardware Telemetry */}
          <div className="absolute top-3 inset-x-3 max-w-xl mx-auto z-20 space-y-2 pointer-events-none">
            <div className="flex items-center justify-between gap-2">
              <div className="flex-1 bg-white/95 backdrop-blur-md border border-slate-200 rounded-xl px-3 py-2 flex items-center gap-2 shadow-sm pointer-events-auto min-w-0">
                <Anchor size={15} className="text-slate-900 shrink-0" />
                <span className="text-xs font-black text-slate-900 truncate flex-1">
                  {activeVessel.boatName}
                </span>
                <span
                  className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                    liveFix ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
              </div>

              <button
                type="button"
                onClick={handleToggleLanguage}
                className="bg-white/95 backdrop-blur-md border border-sky-200 text-sky-600 rounded-xl px-3 py-2 flex items-center gap-1.5 text-xs font-extrabold shadow-sm pointer-events-auto cursor-pointer hover:bg-sky-50"
              >
                <Languages size={14} />
                <span>{t.langToggle}</span>
              </button>
            </div>

            {liveFix ? (
              <div
                dir={isUr ? 'rtl' : 'ltr'}
                className="bg-white/95 backdrop-blur-md border border-emerald-200 rounded-xl px-3 py-2 shadow-sm pointer-events-auto"
              >
                <div className="flex items-center gap-1.5 text-[10px] font-black text-emerald-700">
                  <Radio size={13} />
                  <span>
                    {isHardwareLinked && !activeVessel.deviceId?.startsWith('MOBILE-')
                      ? t.gpsLiveHardware
                      : t.gpsMobileLive}{' '}
                    · {activeVessel.deviceId || activeVessel.vesselId}
                  </span>
                </div>
                <div className="text-xs font-mono font-extrabold text-slate-900 mt-0.5">
                  {liveFix.speed_knots} {t.speedUnit} · {liveFix.heading_deg}° ·{' '}
                  {liveFix.latitude.toFixed(4)}°N, {liveFix.longitude.toFixed(4)}°E
                </div>
                {tracking?.prediction?.boundary_risk ? (
                  <div className="mt-1.5 rounded-lg bg-red-50 border border-red-200 px-2.5 py-1 text-[11px] font-black text-red-700">
                    ⚠ {t.predBoundaryWarn}
                    {tracking.prediction.estimated_crossing_minutes != null
                      ? ` (~${tracking.prediction.estimated_crossing_minutes} ${t.predMinShort})`
                      : ''}
                  </div>
                ) : tracking?.prediction?.points?.length ? (
                  <div className="mt-1 text-[10px] font-extrabold text-amber-700">
                    {t.predPathLabel} · {tracking.prediction.predicted_heading_deg}° ·{' '}
                    {tracking.prediction.predicted_speed_knots} {t.speedUnit}
                  </div>
                ) : null}
              </div>
            ) : (
              <button
                type="button"
                dir={isUr ? 'rtl' : 'ltr'}
                onClick={() => setActiveTab('VESSEL')}
                className={`w-full text-start backdrop-blur-md border rounded-xl px-3 py-2 shadow-sm pointer-events-auto cursor-pointer ${
                  isVerified && isHardwareLinked
                    ? 'bg-sky-50/95 border-sky-200'
                    : 'bg-amber-50/95 border-amber-200'
                }`}
              >
                <div
                  className={`flex items-center gap-1.5 text-[11px] font-black ${
                    isVerified && isHardwareLinked ? 'text-sky-900' : 'text-amber-800'
                  }`}
                >
                  <Cpu size={14} />
                  <span>
                    {!isVerified
                      ? t.pendingVerifyTitle
                      : isHardwareLinked
                      ? `${t.hardwareStandbyTitle} (${activeVessel.deviceId})`
                      : t.noHardwareBannerTitle}
                  </span>
                </div>
                <p className="text-[11px] font-semibold text-slate-600 mt-0.5">
                  {!isVerified
                    ? t.pendingVerifyBody
                    : isHardwareLinked
                    ? t.hardwareStandbyBody
                    : t.noHardwareBannerBody}
                </p>
              </button>
            )}
          </div>

          {/* Separate Thumb-Zone SOS Button (separated from bottom nav bar) */}
          <button
            type="button"
            onClick={() => setSosViewOpen(true)}
            aria-label={t.navSos}
            className="fixed right-4 bottom-24 z-30 w-16 h-16 rounded-2xl bg-red-600 hover:bg-red-700 border-2 border-red-200 text-white shadow-xl shadow-red-600/35 flex flex-col items-center justify-center active:scale-95 cursor-pointer transition-all"
          >
            <ShieldAlert size={22} />
            <span className="text-[10px] font-black mt-0.5 tracking-wide">{t.navSos}</span>
          </button>
        </>
      )}

      {activeTab === 'VESSEL' && (
        <ProfileView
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
        <SettingsView
          lang={lang}
          onChangeLanguage={handleChangeLanguage}
          mapStyle={mapStyle}
          onChangeMapStyle={handleChangeMapStyle}
        />
      )}
        </>
      )}

      <BottomNavBar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setSosViewOpen(false);
          setActiveTab(tab);
        }}
        lang={lang}
      />
    </main>
  );
}
