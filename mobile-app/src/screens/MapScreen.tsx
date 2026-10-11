import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  useWindowDimensions
} from 'react-native';
import MapView, { Marker, Polyline, Polygon, UrlTile } from 'react-native-maps';
import {
  Navigation,
  Compass,
  AlertTriangle,
  Layers,
  Crosshair,
  ShieldCheck,
  Plus,
  Minus
} from 'lucide-react-native';
import { EmergencySosButton } from '../components/EmergencySosButton';

export const MAPTILER_KEY = '1ewpYZtt28SC1GBtFVuV';

export type MapStyleType = 'streets-v2' | 'outdoor-v2' | 'ocean' | 'hybrid';

interface MapScreenProps {
  latitude: number;
  longitude: number;
  speedKnots: number;
  headingDeg: number;
  routeHistory: Array<{ latitude: number; longitude: number }>;
  vesselName: string;
  boatId: string;
  isNightVision?: boolean;
  onTriggerSos: () => void;
}

export const MapScreen: React.FC<MapScreenProps> = ({
  latitude,
  longitude,
  speedKnots,
  headingDeg,
  routeHistory,
  vesselName,
  boatId,
  onTriggerSos
}) => {
  const mapRef = useRef<MapView | null>(null);
  const [mapStyle, setMapStyle] = useState<MapStyleType>('streets-v2');
  const [showLayersModal, setShowLayersModal] = useState(false);
  const { width } = useWindowDimensions();

  // MapTiler Tile URL Template
  const getTileUrl = (style: MapStyleType) => {
    switch (style) {
      case 'streets-v2':
        return `https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key=${MAPTILER_KEY}`;
      case 'outdoor-v2':
        return `https://api.maptiler.com/maps/outdoor-v2/{z}/{x}/{y}.png?key=${MAPTILER_KEY}`;
      case 'ocean':
        return `https://api.maptiler.com/maps/ocean/{z}/{x}/{y}.jpg?key=${MAPTILER_KEY}`;
      case 'hybrid':
        return `https://api.maptiler.com/maps/hybrid/{z}/{x}/{y}.jpg?key=${MAPTILER_KEY}`;
      default:
        return `https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key=${MAPTILER_KEY}`;
    }
  };

  // International Maritime Boundary Line (IMBL) coordinates
  const imblLine = [
    { latitude: 23.65, longitude: 66.30 },
    { latitude: 23.75, longitude: 67.10 },
    { latitude: 23.82, longitude: 67.90 }
  ];

  // IMBL Restricted Hazard Polygon
  const hazardPolygon = [
    { latitude: 23.65, longitude: 66.30 },
    { latitude: 23.75, longitude: 67.10 },
    { latitude: 23.82, longitude: 67.90 },
    { latitude: 23.40, longitude: 67.90 },
    { latitude: 23.40, longitude: 66.30 }
  ];

  // Calculated distance to maritime border
  const distanceToBorderNM = Math.max(0.7, Number((Math.abs(latitude - 23.75) * 60).toFixed(1)));
  const isNearBorder = distanceToBorderNM < 1.5;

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

  return (
    <View style={styles.container}>
      {/* FULL SCREEN MAP */}
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={{
          latitude,
          longitude,
          latitudeDelta: 0.08,
          longitudeDelta: 0.08
        }}
        mapType="none" // MapTiler vector/raster tile provider
      >
        {/* MapTiler Daylight Tile Layer */}
        <UrlTile
          urlTemplate={getTileUrl(mapStyle)}
          maximumZ={19}
          flipY={false}
          tileSize={256}
          zIndex={-1}
        />

        {/* IMBL Hazard Zone Polygon */}
        <Polygon
          coordinates={hazardPolygon}
          fillColor="rgba(220, 38, 38, 0.15)"
          strokeColor="#dc2626"
          strokeWidth={1.5}
        />

        {/* IMBL Border Line */}
        <Polyline
          coordinates={imblLine}
          strokeColor="#dc2626"
          strokeWidth={3}
          lineDashPattern={[8, 8]}
        />

        {/* Breadcrumb Voyage Polyline */}
        <Polyline
          coordinates={routeHistory}
          strokeColor="#0284c7"
          strokeWidth={3.5}
          lineDashPattern={[4, 4]}
        />

        {/* Vessel Position Marker with True Heading Rotation (No Round Edges) */}
        <Marker
          coordinate={{ latitude, longitude }}
          anchor={{ x: 0.5, y: 0.5 }}
          flat
          rotation={headingDeg}
        >
          <View style={styles.vesselMarkerContainer}>
            <View style={styles.boatMarkerSquare}>
              <Navigation size={18} color="#ffffff" />
            </View>
          </View>
        </Marker>
      </MapView>

      {/* FLOATING TOP HUD: Border Alert & Coordinates (Sharp Edges) */}
      <View style={styles.topHudContainer}>
        <View style={[styles.hudBox, isNearBorder && styles.hudBoxWarning]}>
          {isNearBorder ? (
            <AlertTriangle size={15} color="#dc2626" />
          ) : (
            <ShieldCheck size={15} color="#059669" />
          )}
          <Text style={[styles.hudBoxText, isNearBorder && styles.hudBoxTextWarning]}>
            {isNearBorder
              ? `WARNING: ${distanceToBorderNM} NM TO BORDER`
              : `BORDER: ${distanceToBorderNM} NM (SAFE ZONE)`}
          </Text>
        </View>

        <View style={styles.coordsBox}>
          <Text style={styles.coordsText}>
            {latitude.toFixed(4)}°N  {longitude.toFixed(4)}°E
          </Text>
        </View>
      </View>

      {/* FLOATING RIGHT MAP CONTROLS (Sharp Square Buttons) */}
      <View style={styles.controlsColumn}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setShowLayersModal(!showLayersModal)}
          style={styles.controlSquare}
          accessibilityLabel="Switch Map Layer"
        >
          <Layers size={18} color="#0f172a" />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handleRecenter}
          style={styles.controlSquare}
          accessibilityLabel="Recenter Vessel"
        >
          <Crosshair size={18} color="#0284c7" />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => handleZoom('in')}
          style={styles.controlSquare}
          accessibilityLabel="Zoom In"
        >
          <Plus size={18} color="#0f172a" />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => handleZoom('out')}
          style={styles.controlSquare}
          accessibilityLabel="Zoom Out"
        >
          <Minus size={18} color="#0f172a" />
        </TouchableOpacity>
      </View>

      {/* LAYER SELECTION MODAL (Sharp Rectangular Box) */}
      {showLayersModal && (
        <View style={styles.layerSelectorBox}>
          <Text style={styles.layerTitle}>MAPTILER MAP TILES</Text>
          <TouchableOpacity
            style={[styles.layerOption, mapStyle === 'streets-v2' && styles.layerOptionActive]}
            onPress={() => { setMapStyle('streets-v2'); setShowLayersModal(false); }}
          >
            <Text style={[styles.layerText, mapStyle === 'streets-v2' && styles.layerTextActive]}>
              ☀️ Daylight Streets Vector
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.layerOption, mapStyle === 'outdoor-v2' && styles.layerOptionActive]}
            onPress={() => { setMapStyle('outdoor-v2'); setShowLayersModal(false); }}
          >
            <Text style={[styles.layerText, mapStyle === 'outdoor-v2' && styles.layerTextActive]}>
              🏖️ Coastal Outdoor
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.layerOption, mapStyle === 'ocean' && styles.layerOptionActive]}
            onPress={() => { setMapStyle('ocean'); setShowLayersModal(false); }}
          >
            <Text style={[styles.layerText, mapStyle === 'ocean' && styles.layerTextActive]}>
              🌊 Ocean Bathymetry
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.layerOption, mapStyle === 'hybrid' && styles.layerOptionActive]}
            onPress={() => { setMapStyle('hybrid'); setShowLayersModal(false); }}
          >
            <Text style={[styles.layerText, mapStyle === 'hybrid' && styles.layerTextActive]}>
              🛰️ Satellite Hybrid
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* FLOATING BOTTOM TELEMETRY CARD (Speed & Bearing) */}
      <View style={styles.bottomStatsCard}>
        <View style={styles.statCol}>
          <Text style={styles.statLabel}>VESSEL SPEED</Text>
          <View style={styles.valRow}>
            <Text style={styles.statValueNavy}>{speedKnots}</Text>
            <Text style={styles.statUnit}>KTS</Text>
          </View>
        </View>

        <View style={styles.statDivider} />

        <View style={styles.statCol}>
          <Text style={styles.statLabel}>HEADING</Text>
          <View style={styles.valRow}>
            <Compass size={16} color="#0284c7" style={{ marginRight: 4 }} />
            <Text style={styles.statValueBlue}>{headingDeg}°</Text>
            <Text style={styles.statUnit}>SSW</Text>
          </View>
        </View>

        <View style={styles.statDivider} />

        <View style={styles.statCol}>
          <Text style={styles.statLabel}>ACTIVE TILE</Text>
          <Text style={styles.statValueMap}>
            {mapStyle.toUpperCase()}
          </Text>
          <Text style={styles.statUnit}>MAPTILER API</Text>
        </View>
      </View>

      {/* SUITABLE POSITION: ANCHORED DOCKED SOS BUTTON ABOVE BOTTOM NAVBAR */}
      <View style={styles.mapSosStrip}>
        <EmergencySosButton onTrigger={onTriggerSos} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff'
  },
  map: {
    width: '100%',
    height: '100%'
  },
  vesselMarkerContainer: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 0 // NO ROUND EDGES
  },
  boatMarkerSquare: {
    width: 32,
    height: 32,
    backgroundColor: '#0284c7',
    borderWidth: 2,
    borderColor: '#0f172a',
    borderRadius: 0, // NO ROUND EDGES
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 4
  },
  topHudContainer: {
    position: 'absolute',
    top: Platform.OS === 'android' ? 12 : 54,
    left: 10,
    right: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 10
  },
  hudBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#0f172a',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 0, // NO ROUND EDGES
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 4
  },
  hudBoxWarning: {
    backgroundColor: '#fef2f2',
    borderColor: '#dc2626'
  },
  hudBoxText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: 0.3
  },
  hudBoxTextWarning: {
    color: '#dc2626'
  },
  coordsBox: {
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#0f172a',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 0, // NO ROUND EDGES
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 4
  },
  coordsText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0f172a',
    fontVariant: ['tabular-nums']
  },
  controlsColumn: {
    position: 'absolute',
    top: Platform.OS === 'android' ? 68 : 108,
    right: 10,
    gap: 6,
    zIndex: 10
  },
  controlSquare: {
    width: 40,
    height: 40,
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#0f172a',
    borderRadius: 0, // NO ROUND EDGES
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 4
  },
  layerSelectorBox: {
    position: 'absolute',
    top: Platform.OS === 'android' ? 120 : 160,
    right: 10,
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#0f172a',
    borderRadius: 0, // NO ROUND EDGES
    padding: 8,
    width: 210,
    zIndex: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 8
  },
  layerTitle: {
    fontSize: 10,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: 0.5,
    marginBottom: 6,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0'
  },
  layerOption: {
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 0, // NO ROUND EDGES
    marginBottom: 3
  },
  layerOptionActive: {
    backgroundColor: '#0284c7'
  },
  layerText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0f172a'
  },
  layerTextActive: {
    color: '#ffffff'
  },
  bottomStatsCard: {
    position: 'absolute',
    bottom: 124,
    left: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#0f172a',
    borderRadius: 0, // NO ROUND EDGES
    paddingVertical: 8,
    paddingHorizontal: 10,
    zIndex: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 6
  },
  statCol: {
    alignItems: 'center',
    flex: 1
  },
  statDivider: {
    width: 2,
    height: 30,
    backgroundColor: '#e2e8f0'
  },
  statLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 0.5,
    marginBottom: 2
  },
  valRow: {
    flexDirection: 'row',
    alignItems: 'baseline'
  },
  statValueNavy: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0f172a'
  },
  statValueBlue: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0284c7'
  },
  statValueMap: {
    fontSize: 12,
    fontWeight: '800',
    color: '#059669'
  },
  statUnit: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748b',
    marginLeft: 3
  },
  mapSosStrip: {
    position: 'absolute',
    bottom: 60,
    left: 10,
    right: 10,
    zIndex: 15,
    borderRadius: 0 // NO ROUND EDGES
  }
});
