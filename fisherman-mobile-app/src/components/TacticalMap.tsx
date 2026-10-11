import React, { useEffect, useRef, useState } from 'react';
import { 
  Navigation, 
  Compass, 
  AlertTriangle, 
  Layers, 
  MapPin, 
  ShieldCheck, 
  Waves,
  Wind
} from 'lucide-react';
import L from 'leaflet';

interface TacticalMapProps {
  latitude: number;
  longitude: number;
  speedKnots: number;
  headingDeg: number;
  vesselName: string;
  boatId: string;
}

export const TacticalMap: React.FC<TacticalMapProps> = ({
  latitude,
  longitude,
  speedKnots,
  headingDeg,
  vesselName,
  boatId
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const boatMarkerRef = useRef<L.Marker | null>(null);
  const trailPolylineRef = useRef<L.Polyline | null>(null);
  const borderLineRef = useRef<L.Polyline | null>(null);

  // Distance to nearest International Maritime Boundary Line
  const distanceToBorderNM = Math.max(0.8, Number((Math.abs(latitude - 23.75) * 60).toFixed(1)));

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [latitude, longitude],
      zoom: 12,
      zoomControl: false,
      attributionControl: false
    });

    // MapTiler Daylight Streets Tiles (API Key: 1ewpYZtt28SC1GBtFVuV)
    const maptilerUrl = 'https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key=1ewpYZtt28SC1GBtFVuV';
    L.tileLayer(maptilerUrl, {
      maxZoom: 19,
      tileSize: 256,
      attribution: '© MapTiler © OpenStreetMap contributors'
    }).addTo(map);

    // International Maritime Boundary Line (Red dotted danger line)
    const borderCoords: [number, number][] = [
      [23.70, 66.50],
      [23.75, 67.20],
      [23.80, 67.80]
    ];
    borderLineRef.current = L.polyline(borderCoords, {
      color: '#dc2626',
      weight: 3,
      dashArray: '8, 8',
      opacity: 0.95
    }).addTo(map);

    // Initial boat marker (Zero round edges)
    const boatIcon = L.divIcon({
      className: 'custom-boat-marker',
      html: `
        <div style="transform: rotate(${headingDeg}deg); transition: transform 0.5s ease; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center;">
          <div style="width: 32px; height: 32px; background: #0284c7; border: 2px solid #0f172a; border-radius: 0px; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 6px rgba(0,0,0,0.3);">
            <div style="width: 0; height: 0; border-left: 7px solid transparent; border-right: 7px solid transparent; border-bottom: 16px solid #ffffff;"></div>
          </div>
        </div>
      `,
      iconSize: [36, 36],
      iconAnchor: [18, 18]
    });

    boatMarkerRef.current = L.marker([latitude, longitude], { icon: boatIcon }).addTo(map);

    // Breadcrumb trail polyline
    trailPolylineRef.current = L.polyline([[latitude, longitude]], {
      color: '#0284c7',
      weight: 3.5,
      opacity: 0.9,
      dashArray: '4, 4'
    }).addTo(map);

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Update marker position, heading & breadcrumb trail
  useEffect(() => {
    if (!mapInstanceRef.current || !boatMarkerRef.current) return;

    boatMarkerRef.current.setLatLng([latitude, longitude]);

    const updatedIcon = L.divIcon({
      className: 'custom-boat-marker',
      html: `
        <div style="transform: rotate(${headingDeg}deg); transition: transform 0.5s ease; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center;">
          <div style="width: 32px; height: 32px; background: #0284c7; border: 2px solid #0f172a; border-radius: 0px; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 6px rgba(0,0,0,0.3);">
            <div style="width: 0; height: 0; border-left: 7px solid transparent; border-right: 7px solid transparent; border-bottom: 16px solid #ffffff;"></div>
          </div>
        </div>
      `,
      iconSize: [36, 36],
      iconAnchor: [18, 18]
    });
    boatMarkerRef.current.setIcon(updatedIcon);

    if (trailPolylineRef.current) {
      trailPolylineRef.current.addLatLng([latitude, longitude]);
    }
  }, [latitude, longitude, headingDeg]);

  // Recenter map button
  const handleRecenter = () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([latitude, longitude], 13);
    }
  };

  return (
    <div className="relative w-full h-full rounded-none overflow-hidden bg-white">
      
      {/* Leaflet Map Div */}
      <div ref={mapContainerRef} className="w-full h-full z-0" />

      {/* Top Border Proximity Warning Banner (Sharp 0px edges) */}
      <div className="absolute top-2 inset-x-2 z-10">
        <div className="bg-white border-2 border-slate-900 rounded-none px-3 py-1.5 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className="text-red-600 shrink-0" />
            <div className="text-left">
              <span className="text-[10px] font-black uppercase tracking-wider text-red-600 block leading-tight">
                International Border Warning
              </span>
              <span className="text-[11px] font-extrabold text-slate-900">
                {distanceToBorderNM} NM to Boundary • Maintain 180° Course
              </span>
            </div>
          </div>
          <span className="text-[9px] font-black uppercase px-2 py-0.5 bg-red-100 text-red-800 border border-red-600 rounded-none">
            Active Radar
          </span>
        </div>
      </div>

      {/* Recenter Action Button (Sharp square) */}
      <div className="absolute bottom-3 right-3 z-10 flex flex-col gap-2">
        <button
          type="button"
          onClick={handleRecenter}
          className="w-10 h-10 rounded-none bg-white hover:bg-slate-100 border-2 border-slate-900 text-sky-700 flex items-center justify-center shadow-md active:scale-95 transition-all cursor-pointer font-black"
          title="Recenter on Boat"
        >
          <Navigation size={18} />
        </button>
      </div>

      {/* Bottom Floating Telemetry Bar (Sharp rectangle) */}
      <div className="absolute bottom-3 left-3 z-10">
        <div className="bg-white border-2 border-slate-900 rounded-none px-2.5 py-1 flex items-center gap-2 shadow-md text-xs font-mono">
          <div className="flex items-center gap-1.5 text-slate-900 font-extrabold">
            <span className="w-2 h-2 bg-emerald-600 rounded-none"></span>
            <span>{latitude.toFixed(4)}°N, {longitude.toFixed(4)}°E</span>
          </div>
        </div>
      </div>

    </div>
  );
};
