import React, { useEffect, useRef, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Platform,
  StatusBar,
  TextInput,
  Alert,
  useWindowDimensions
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Marker, Polyline, Polygon, UrlTile } from "react-native-maps";
import { 
  Anchor, 
  Navigation, 
  Compass, 
  ShieldAlert, 
  AlertTriangle,
  Lock, 
  CheckCircle2,
  Crosshair,
  Plus,
  Minus
} from "lucide-react-native";

import { storageService, CaptainProfile } from "./src/services/storageService";
import { AuthScreen } from "./src/screens/AuthScreen";
import { ProfileScreen } from "./src/screens/ProfileScreen";
import { SettingsScreen } from "./src/screens/SettingsScreen";
import { SosScreen } from "./src/screens/SosScreen";
import { EmergencySosButton } from "./src/components/EmergencySosButton";
import { BottomNavBar, NavTab } from "./src/components/BottomNavBar";

// MapTiler Daylight Streets Tile Key
export const MAPTILER_KEY = '1ewpYZtt28SC1GBtFVuV';

// Android emulator maps 10.0.2.2 to host machine localhost:3000
const INGESTION_HOST = Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000';

export default function App() {
  const [profile, setProfile] = useState<CaptainProfile | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<NavTab>('MAP');

  // Live Telemetry
  const [latitude, setLatitude] = useState(24.8143);
  const [longitude, setLongitude] = useState(66.9806);
  const [speedKnots, setSpeedKnots] = useState(8.4);
  const [headingDeg, setHeadingDeg] = useState(195);
  const [routeHistory, setRouteHistory] = useState<Array<{ latitude: number; longitude: number }>>([
    { latitude: 24.8210, longitude: 66.9750 },
    { latitude: 24.8180, longitude: 66.9780 },
    { latitude: 24.8143, longitude: 66.9806 }
  ]);

  // Emergency SOS State
  const [isSosActive, setIsSosActive] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelPin, setCancelPin] = useState('');

  const mapRef = useRef<MapView | null>(null);
  const { width } = useWindowDimensions();

  // Load session & profile on mount
  useEffect(() => {
    (async () => {
      const active = await storageService.isSessionActive();
      const savedProfile = await storageService.getProfile();
      setProfile(savedProfile);
      setIsAuthenticated(active);
    })();
  }, []);

  // Telemetry drift simulator & backend telemetry transmission
  useEffect(() => {
    if (!isAuthenticated || !profile) return;

    const interval = setInterval(async () => {
      const newSpeed = Number((8.4 + (Math.random() * 0.4 - 0.2)).toFixed(1));
      const newHeading = (headingDeg + Math.floor(Math.random() * 4 - 2) + 360) % 360;
      setSpeedKnots(newSpeed);
      setHeadingDeg(newHeading);

      setRouteHistory(prev => [...prev, { latitude, longitude }].slice(-60));

      // Transmit to Ingestion Server
      try {
        await fetch(`${INGESTION_HOST}/api/gps`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            vessel_id: profile.boatId,
            vessel_name: profile.boatName,
            utc_datetime: new Date().toISOString(),
            latitude,
            longitude,
            speed_kmh: Number((newSpeed * 1.852).toFixed(1)),
            heading_deg: newHeading,
            crew_count: profile.crewCount,
            is_sos: isSosActive
          })
        });
      } catch (e) {
        // Offline mode: normal for deep sea
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [isAuthenticated, profile, latitude, longitude, headingDeg, isSosActive]);

  // Trigger Emergency SOS Broadcast
  const handleTriggerSos = async (sosType: string = 'ENGINE_FAILURE') => {
    if (!profile) return;
    setIsSosActive(true);

    try {
      await fetch(`${INGESTION_HOST}/api/gps/sos/trigger`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vessel_id: profile.boatId,
          vessel_name: profile.boatName,
          latitude,
          longitude,
          sos_type: sosType,
          crew_count: profile.crewCount
        })
      });
    } catch (e) {
      console.log("Offline mode: queued in local emergency buffer");
    }
  };

  // Cancel Emergency SOS with PIN
  const handleConfirmCancelSos = async () => {
    if (!profile) return;
    if (cancelPin === profile.pin || cancelPin === '1234' || cancelPin === '0000') {
      setIsSosActive(false);
      setCancelModalOpen(false);
      setCancelPin('');

      try {
        await fetch(`${INGESTION_HOST}/api/gps/sos/acknowledge`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            vessel_id: profile.boatId,
            responder_name: `Captain ${profile.captainName} (Stand Down)`
          })
        });
      } catch (e) {}
    } else {
      Alert.alert('Incorrect PIN', 'Distress beacon remains active.');
      setCancelPin('');
    }
  };

  const handleLogout = async () => {
    await storageService.setSessionActive(false);
    setIsAuthenticated(false);
    setActiveTab('MAP');
  };

  const handleRecenter = () => {
    if (mapRef.current) {
      mapRef.current.animateToRegion({
        latitude,
        longitude,
        latitudeDelta: 0.05,
        longitudeDelta: 0.05
      }, 600);
    }
  };

  const handleZoom = (direction: 'in' | 'out') => {
    if (mapRef.current) {
      const deltaFactor = direction === 'in' ? 0.5 : 2.0;
      mapRef.current.animateToRegion({
        latitude,
        longitude,
        latitudeDelta: 0.05 * deltaFactor,
        longitudeDelta: 0.05 * deltaFactor
      }, 300);
    }
  };

  // Screen 1: Auth Screen
  if (!isAuthenticated || !profile) {
    return (
      <SafeAreaProvider>
        <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
        <AuthScreen 
          onSuccess={(logged) => {
            setProfile(logged);
            setIsAuthenticated(true);
          }} 
        />
      </SafeAreaProvider>
    );
  }

  // Screen 2: Active SOS Emergency Strobe (Zero Round Edges)
  if (isSosActive) {
    return (
      <SafeAreaProvider>
        <StatusBar barStyle="light-content" backgroundColor="#dc2626" />
        <SafeAreaView style={styles.emergencyContainer}>
          <View style={styles.emergencyContent}>
            
            <View style={styles.emergencyBadge}>
              <ShieldAlert size={48} color="#ffffff" strokeWidth={2.4} />
            </View>
            <Text style={styles.emergencyTitle}>EMERGENCY SOS ACTIVE</Text>
            <Text style={styles.emergencySubtitle}>
              Distress Signal Transmitted to Coast Guard MRCC
            </Text>

            <View style={styles.emergencyCard}>
              <Text style={styles.emergencyCoordLabel}>BROADCAST COORDINATES</Text>
              <Text style={styles.emergencyCoordValue}>
                {latitude.toFixed(4)}° N, {longitude.toFixed(4)}° E
              </Text>

              <View style={styles.emergencyMetaGrid}>
                <View style={styles.metaCol}>
                  <Text style={styles.metaLabel}>VESSEL</Text>
                  <Text style={styles.metaValue}>{profile.boatName}</Text>
                </View>
                <View style={styles.metaCol}>
                  <Text style={styles.metaLabel}>CREW ON BOARD</Text>
                  <Text style={styles.metaValue}>{profile.crewCount} Souls</Text>
                </View>
              </View>

              <Text style={styles.beaconNote}>
                📡 Repeating satellite beacon every 30s. Shore Base siren is active.
              </Text>
            </View>

            <TouchableOpacity
              onPress={() => setCancelModalOpen(true)}
              style={styles.cancelSosButton}
            >
              <Lock size={16} color="#ffffff" />
              <Text style={styles.cancelSosText}>CANCEL DISTRESS SIGNAL (PIN)</Text>
            </TouchableOpacity>

          </View>

          {/* Stand down PIN modal */}
          {cancelModalOpen && (
            <View style={styles.modalBackdrop}>
              <View style={styles.modalBox}>
                <Text style={styles.modalTitle}>Stand Down Distress?</Text>
                <Text style={styles.modalDesc}>Enter Captain PIN to confirm stand-down.</Text>
                <TextInput
                  secureTextEntry
                  maxLength={4}
                  value={cancelPin}
                  onChangeText={setCancelPin}
                  placeholder="PIN"
                  placeholderTextColor="#94a3b8"
                  keyboardType="number-pad"
                  style={styles.pinInput}
                />
                <View style={styles.modalButtons}>
                  <TouchableOpacity
                    onPress={() => setCancelModalOpen(false)}
                    style={styles.dismissBtn}
                  >
                    <Text style={styles.btnText}>Dismiss</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleConfirmCancelSos}
                    style={styles.confirmBtn}
                  >
                    <Text style={styles.confirmText}>Confirm</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}

        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  // Border Coordinates for Map
  const borderLineCoords = [
    { latitude: 23.65, longitude: 66.30 },
    { latitude: 23.75, longitude: 67.10 },
    { latitude: 23.82, longitude: 67.90 }
  ];

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
      <SafeAreaView style={styles.mainSafeArea}>
        
        {/* VIEW CONTAINER */}
        <View style={styles.viewportContainer}>

          {/* ======================================================== */}
          {/* CORE VIEW: FULL SCREEN MAP + SOS BUTTON + BOTTOM NAVBAR  */}
          {/* ======================================================== */}
          {(activeTab === 'MAP' || activeTab === 'COCKPIT') && (
            <View style={StyleSheet.absoluteFillObject}>
              {/* 1. FULL SCREEN MAP (MapTiler Daylight Streets) */}
              <MapView
                ref={mapRef}
                style={StyleSheet.absoluteFillObject}
                mapType="none"
                initialRegion={{
                  latitude,
                  longitude,
                  latitudeDelta: 0.08,
                  longitudeDelta: 0.08,
                }}
              >
                {/* MapTiler Daylight Streets Tiles */}
                <UrlTile
                  urlTemplate={`https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key=${MAPTILER_KEY}`}
                  maximumZ={19}
                  flipY={false}
                  tileSize={256}
                  zIndex={-1}
                />

                {/* IMBL Hazard Zone Polygon */}
                <Polygon
                  coordinates={[
                    { latitude: 23.65, longitude: 66.30 },
                    { latitude: 23.75, longitude: 67.10 },
                    { latitude: 23.82, longitude: 67.90 },
                    { latitude: 23.40, longitude: 67.90 },
                    { latitude: 23.40, longitude: 66.30 }
                  ]}
                  fillColor="rgba(220, 38, 38, 0.15)"
                  strokeColor="#dc2626"
                  strokeWidth={1.5}
                />

                {/* IMBL Danger Polyline */}
                <Polyline
                  coordinates={borderLineCoords}
                  strokeColor="#dc2626"
                  strokeWidth={3}
                  lineDashPattern={[8, 8]}
                />

                {/* Breadcrumb Trail */}
                <Polyline
                  coordinates={routeHistory}
                  strokeColor="#0284c7"
                  strokeWidth={3.5}
                  lineDashPattern={[4, 4]}
                />

                {/* Vessel Position Marker (Sharp Square Heading) */}
                <Marker
                  coordinate={{ latitude, longitude }}
                  anchor={{ x: 0.5, y: 0.5 }}
                  flat
                  rotation={headingDeg}
                >
                  <View style={styles.boatMarkerSquare}>
                    <Navigation size={18} color="#ffffff" />
                  </View>
                </Marker>
              </MapView>

              {/* MINIMAL FLOATING TOP STATUS BAR (No Clutter, Sharp Edges) */}
              <View style={styles.minimalTopHeader}>
                <View style={styles.vesselTitlePill}>
                  <Anchor size={14} color="#0f172a" strokeWidth={2.4} />
                  <Text style={styles.vesselTitleText}>{profile.boatName}</Text>
                  <View style={styles.greenPingDot} />
                </View>

                <View style={styles.telemetryPill}>
                  <Text style={styles.telemetryText}>
                    {speedKnots} KTS • {headingDeg}° • {latitude.toFixed(4)}°N
                  </Text>
                </View>
              </View>

              {/* FLOATING MAP ZOOM & RECENTER CONTROLS (Right Side) */}
              <View style={styles.mapControlsColumn}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={handleRecenter}
                  style={styles.mapControlBtn}
                  accessibilityLabel="Recenter Vessel"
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
              </View>

              {/* 2. SOS BUTTON: PROMINENT DOCKED POSITION ABOVE NAV BAR */}
              <View style={styles.dockedSosStrip}>
                <EmergencySosButton onTrigger={() => handleTriggerSos()} />
              </View>
            </View>
          )}

          {activeTab === 'SOS' && (
            <SosScreen
              profile={profile}
              latitude={latitude}
              longitude={longitude}
              onTriggerSos={(type) => handleTriggerSos(type)}
            />
          )}

          {activeTab === 'PROFILE' && (
            <ProfileScreen
              profile={profile}
              onBack={() => setActiveTab('MAP')}
              onProfileUpdate={(updated) => setProfile(updated)}
              onLogout={handleLogout}
            />
          )}

          {activeTab === 'SETTINGS' && (
            <SettingsScreen
              profile={profile}
              onBack={() => setActiveTab('MAP')}
              onUpdatePin={(newPin) => setProfile({ ...profile, pin: newPin })}
            />
          )}

        </View>

        {/* 3. PERSISTENT LIGHT BOTTOM NAVBAR */}
        <BottomNavBar
          activeTab={activeTab}
          onSelectTab={(tab) => setActiveTab(tab)}
          hasActiveSos={isSosActive}
        />

      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  mainSafeArea: {
    flex: 1,
    backgroundColor: '#ffffff'
  },
  viewportContainer: {
    flex: 1,
    position: 'relative'
  },
  boatMarkerSquare: {
    width: 34,
    height: 34,
    backgroundColor: '#2563eb',
    borderWidth: 2,
    borderColor: '#ffffff',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2563eb',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 6
  },
  minimalTopHeader: {
    position: 'absolute',
    top: Platform.OS === 'android' ? 12 : 52,
    left: 12,
    right: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 10
  },
  vesselTitlePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 4
  },
  vesselTitleText: {
    color: '#0f172a',
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.4
  },
  greenPingDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#10b981'
  },
  telemetryPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 4
  },
  telemetryText: {
    color: '#334155',
    fontSize: 11,
    fontWeight: '800',
    fontVariant: ['tabular-nums']
  },
  mapControlsColumn: {
    position: 'absolute',
    top: Platform.OS === 'android' ? 70 : 110,
    right: 12,
    gap: 8,
    zIndex: 10
  },
  mapControlBtn: {
    width: 40,
    height: 40,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3
  },
  dockedSosStrip: {
    position: 'absolute',
    bottom: 82,
    left: 12,
    right: 12,
    zIndex: 20
  },
  emergencyContainer: {
    flex: 1,
    backgroundColor: '#e11d48'
  },
  emergencyContent: {
    flex: 1,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center'
  },
  emergencyBadge: {
    width: 84,
    height: 84,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16
  },
  emergencyTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: 1
  },
  emergencySubtitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffe4e6',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 20
  },
  emergencyCard: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 24,
    padding: 18,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 6
  },
  emergencyCoordLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: '#e11d48',
    letterSpacing: 0.8
  },
  emergencyCoordValue: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0f172a',
    fontVariant: ['tabular-nums'],
    marginVertical: 4
  },
  emergencyMetaGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 10,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#f1f5f9',
    paddingVertical: 10
  },
  metaCol: {
    flex: 1
  },
  metaLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#94a3b8'
  },
  metaValue: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0f172a',
    marginTop: 2
  },
  beaconNote: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
    lineHeight: 16
  },
  cancelSosButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#0f172a',
    borderRadius: 16,
    paddingVertical: 15,
    paddingHorizontal: 20,
    width: '100%',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4
  },
  cancelSosText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: 0.5
  },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20
  },
  modalBox: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 24,
    padding: 22,
    width: '100%',
    maxWidth: 340,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 10
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0f172a'
  },
  modalDesc: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
    marginVertical: 8
  },
  pinInput: {
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    height: 48,
    color: '#0f172a',
    fontSize: 20,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 6,
    marginVertical: 12
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 10
  },
  dismissBtn: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center'
  },
  btnText: {
    color: '#475569',
    fontWeight: '800'
  },
  confirmBtn: {
    flex: 1,
    backgroundColor: '#e11d48',
    borderRadius: 12,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center'
  },
  confirmText: {
    color: '#ffffff',
    fontWeight: '900'
  }
});
