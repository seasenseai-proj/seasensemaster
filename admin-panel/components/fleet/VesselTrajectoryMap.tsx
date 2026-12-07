'use client';

import React, { useEffect, useRef } from 'react';
import * as maptilersdk from '@maptiler/sdk';
import '@maptiler/sdk/dist/maptiler-sdk.css';
import { getIngestionUrl, getMapStyle, getMapTilerKey } from '@/lib/config';

export interface VesselTrailPoint {
    latitude: number;
    longitude: number;
    speed_knots?: number;
    heading_deg?: number;
    time?: string;
}

export interface PredictionWaypoint {
    latitude: number;
    longitude: number;
    eta_minutes: number;
}

interface VesselTrajectoryMapProps {
    vesselName: string;
    latestFix: {
        latitude: number;
        longitude: number;
        speed_knots?: number;
        heading_deg?: number;
    } | null;
    trail: VesselTrailPoint[];
    predictedPoints: PredictionWaypoint[];
    boundaryRisk?: boolean;
}

export default function VesselTrajectoryMap({
    vesselName,
    latestFix,
    trail,
    predictedPoints,
    boundaryRisk = false,
}: VesselTrajectoryMapProps) {
    const mapContainer = useRef<HTMLDivElement>(null);
    const map = useRef<maptilersdk.Map | null>(null);
    const vesselMarkerRef = useRef<maptilersdk.Marker | null>(null);
    const predEndMarkerRef = useRef<maptilersdk.Marker | null>(null);
    const fittedOnceRef = useRef(false);

    useEffect(() => {
        if (!mapContainer.current || map.current) return;

        const key = getMapTilerKey();
        if (key) {
            maptilersdk.config.apiKey = key;
        }

        const startCenter: [number, number] = latestFix
            ? [latestFix.longitude, latestFix.latitude]
            : [0, 0];

        const instance = new maptilersdk.Map({
            container: mapContainer.current,
            style: getMapStyle() as any,
            center: startCenter,
            zoom: latestFix ? 11 : 2,
            navigationControl: true,
        });
        map.current = instance;

        instance.on('load', async () => {
            if (!map.current) return;

            map.current.addSource('vessel-past-trail', {
                type: 'geojson',
                data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [] } },
            });
            map.current.addLayer({
                id: 'vessel-past-trail-line',
                type: 'line',
                source: 'vessel-past-trail',
                layout: { 'line-join': 'round', 'line-cap': 'round' },
                paint: { 'line-color': '#0284c7', 'line-width': 3.5, 'line-opacity': 0.85 },
            });

            map.current.addSource('vessel-pred-path', {
                type: 'geojson',
                data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [] } },
            });
            map.current.addLayer({
                id: 'vessel-pred-path-line',
                type: 'line',
                source: 'vessel-pred-path',
                layout: { 'line-join': 'round', 'line-cap': 'round' },
                paint: {
                    'line-color': '#f59e0b',
                    'line-width': 4,
                    'line-dasharray': [2, 2],
                },
            });

            map.current.addSource('vessel-pred-nodes', {
                type: 'geojson',
                data: { type: 'FeatureCollection', features: [] },
            });
            map.current.addLayer({
                id: 'vessel-pred-nodes-circle',
                type: 'circle',
                source: 'vessel-pred-nodes',
                paint: {
                    'circle-radius': 5,
                    'circle-color': '#f59e0b',
                    'circle-stroke-width': 2,
                    'circle-stroke-color': '#ffffff',
                },
            });

            // Load maritime hazard zones (IMBL)
            try {
                const ingestionUrl = getIngestionUrl();
                if (ingestionUrl) {
                    const res = await fetch(`${ingestionUrl}/api/zones`, { cache: 'no-store' });
                    if (res.ok && map.current) {
                        const data = await res.json();
                        const zones = Array.isArray(data.zones) ? data.zones : [];
                        const features = zones
                            .filter((z: any) => Array.isArray(z.line) && z.line.length > 1)
                            .map((z: any) => ({
                                type: 'Feature',
                                properties: { name: z.name },
                                geometry: {
                                    type: 'LineString',
                                    coordinates: z.line.map((p: any) => [p.longitude, p.latitude]),
                                },
                            }));
                        map.current.addSource('maritime-zones', {
                            type: 'geojson',
                            data: { type: 'FeatureCollection', features },
                        });
                        map.current.addLayer({
                            id: 'maritime-zones-line',
                            type: 'line',
                            source: 'maritime-zones',
                            paint: { 'line-color': '#dc2626', 'line-width': 2.5, 'line-dasharray': [3, 2] },
                        });
                    }
                }
            } catch {
                // Non-blocking
            }
        });

        return () => {
            if (map.current) {
                map.current.remove();
                map.current = null;
                vesselMarkerRef.current = null;
                predEndMarkerRef.current = null;
            }
        };
    }, []);

    useEffect(() => {
        const instance = map.current;
        if (!instance) return;

        const updateLayers = () => {
            const trailCoords = trail.map((p) => [p.longitude, p.latitude]);
            const pastSource = instance.getSource('vessel-past-trail') as maptilersdk.GeoJSONSource | undefined;
            if (pastSource) {
                pastSource.setData({
                    type: 'Feature',
                    properties: {},
                    geometry: { type: 'LineString', coordinates: trailCoords },
                });
            }

            const lineColor = boundaryRisk ? '#dc2626' : '#f59e0b';
            if (instance.getLayer('vessel-pred-path-line')) {
                instance.setPaintProperty('vessel-pred-path-line', 'line-color', lineColor);
            }
            if (instance.getLayer('vessel-pred-nodes-circle')) {
                instance.setPaintProperty('vessel-pred-nodes-circle', 'circle-color', lineColor);
            }

            const predCoords =
                latestFix && predictedPoints.length > 0
                    ? [
                          [latestFix.longitude, latestFix.latitude],
                          ...predictedPoints.map((p) => [p.longitude, p.latitude]),
                      ]
                    : [];
            const predSource = instance.getSource('vessel-pred-path') as maptilersdk.GeoJSONSource | undefined;
            if (predSource) {
                predSource.setData({
                    type: 'Feature',
                    properties: {},
                    geometry: { type: 'LineString', coordinates: predCoords },
                });
            }

            const nodesSource = instance.getSource('vessel-pred-nodes') as maptilersdk.GeoJSONSource | undefined;
            if (nodesSource) {
                nodesSource.setData({
                    type: 'FeatureCollection',
                    features: predictedPoints.map((pt) => ({
                        type: 'Feature',
                        properties: { eta: `+${pt.eta_minutes}m` },
                        geometry: { type: 'Point', coordinates: [pt.longitude, pt.latitude] },
                    })),
                });
            }

            if (latestFix) {
                if (!vesselMarkerRef.current) {
                    const el = document.createElement('div');
                    el.innerHTML = `<div style="width:18px;height:18px;border-radius:9999px;background:#0284c7;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>`;
                    vesselMarkerRef.current = new maptilersdk.Marker({ element: el })
                        .setLngLat([latestFix.longitude, latestFix.latitude])
                        .setPopup(new maptilersdk.Popup({ offset: 15 }).setHTML(`<strong>${vesselName}</strong><br/>Current Fix`))
                        .addTo(instance);
                } else {
                    vesselMarkerRef.current.setLngLat([latestFix.longitude, latestFix.latitude]);
                }
            }

            if (predictedPoints.length > 0) {
                const endPt = predictedPoints[predictedPoints.length - 1];
                const badgeColor = boundaryRisk ? '#dc2626' : '#f59e0b';
                if (!predEndMarkerRef.current) {
                    const el = document.createElement('div');
                    el.innerHTML = `<div style="background:${badgeColor};color:#fff;font-size:10px;font-weight:800;padding:2px 7px;border-radius:9999px;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);">+${endPt.eta_minutes}m</div>`;
                    predEndMarkerRef.current = new maptilersdk.Marker({ element: el })
                        .setLngLat([endPt.longitude, endPt.latitude])
                        .addTo(instance);
                } else {
                    predEndMarkerRef.current.setLngLat([endPt.longitude, endPt.latitude]);
                }
            } else if (predEndMarkerRef.current) {
                predEndMarkerRef.current.remove();
                predEndMarkerRef.current = null;
            }

            const allCoords = [...trailCoords, ...predCoords];
            if (!fittedOnceRef.current && allCoords.length > 0) {
                const bounds = new maptilersdk.LngLatBounds(
                    allCoords[0] as [number, number],
                    allCoords[0] as [number, number]
                );
                for (const c of allCoords) bounds.extend(c as [number, number]);
                instance.fitBounds(bounds, { padding: 55, maxZoom: 12, duration: 500 });
                fittedOnceRef.current = true;
            }
        };

        if (instance.isStyleLoaded()) {
            updateLayers();
        } else {
            instance.once('load', updateLayers);
        }
    }, [vesselName, latestFix, trail, predictedPoints, boundaryRisk]);

    return <div ref={mapContainer} className="w-full h-[360px] rounded-2xl overflow-hidden bg-slate-100" />;
}

