import React, { useEffect, useRef } from 'react';
import * as maptilersdk from '@maptiler/sdk';
import "@maptiler/sdk/dist/maptiler-sdk.css";
import { useVesselStore } from '../../store/useVesselStore';

const MAPTILER_KEY = process.env.NEXT_PUBLIC_MAPTILER_API_KEY || '1ewpYZtt28SC1GBtFVuV';

export default function DashboardMap() {
    const mapContainer = useRef<HTMLDivElement>(null);
    const map = useRef<maptilersdk.Map | null>(null);
    const markersRef = useRef<{ [id: string]: maptilersdk.Marker }>({});

    // Read live positions from the store
    const livePositions = useVesselStore((state) => state.livePositions);


    useEffect(() => {
        if (map.current || !mapContainer.current) return; // Initialize map only once

        maptilersdk.config.apiKey = MAPTILER_KEY;

        map.current = new maptilersdk.Map({
            container: mapContainer.current as HTMLDivElement,
            // Using the ultra-clean Data Visualization Light style for a premium light-themed dashboard
            style: `https://api.maptiler.com/maps/streets-v2/style.json?key=${MAPTILER_KEY}`,
            center: [67.0011, 24.8607], // Centered at Karachi
            zoom: 11,
            dragPan: true,
            scrollZoom: true,
            boxZoom: true,
            doubleClickZoom: true,
            touchZoomRotate: true,
            navigationControl: true,
            geolocateControl: true
        });

        map.current.on('load', () => {
            if (!map.current) return;

            // Initialize Trail Source & Layer
            if (!map.current.getSource('vessel-trail-source')) {
                map.current.addSource('vessel-trail-source', {
                    type: 'geojson',
                    data: {
                        type: 'Feature',
                        properties: {},
                        geometry: {
                            type: 'LineString',
                            coordinates: []
                        }
                    }
                });

                map.current.addLayer({
                    id: 'vessel-trail-line',
                    type: 'line',
                    source: 'vessel-trail-source',
                    layout: {
                        'line-join': 'round',
                        'line-cap': 'round'
                    },
                    paint: {
                        'line-color': '#0284c7',
                        'line-width': 4,
                        'line-opacity': 0.85,
                        'line-dasharray': [1.5, 1.5]
                    }
                });
            }
        });

        return () => {
            if (map.current) {
                map.current.remove();
                map.current = null;
                markersRef.current = {};
            }
        };
    }, []);

    // SOS Marker and Breadcrumb Trail Poller
    const sosMarkerRef = useRef<maptilersdk.Marker | null>(null);

    useEffect(() => {
        const updateTrailAndSos = async () => {
            if (!map.current) return;

            try {
                // 1. Fetch Breadcrumb Trail
                const trailRes = await fetch('http://localhost:3000/api/gps/trail', { cache: 'no-store' });
                if (trailRes.ok) {
                    const trailData = await trailRes.json();
                    if (trailData.trail && trailData.trail.length > 1) {
                        const coordinates = trailData.trail.map((p: any) => [p.lng, p.lat]);
                        const source = map.current.getSource('vessel-trail-source') as maptilersdk.GeoJSONSource;
                        if (source) {
                            source.setData({
                                type: 'Feature',
                                properties: {},
                                geometry: {
                                    type: 'LineString',
                                    coordinates
                                }
                            });
                        }
                    }
                }

                // 2. Fetch SOS Alerts
                const sosRes = await fetch('http://localhost:3000/api/gps/sos', { cache: 'no-store' });
                if (sosRes.ok) {
                    const sosData = await sosRes.json();
                    const activeAlert = sosData.alerts?.find((a: any) => !a.acknowledged) || sosData.alerts?.[0];

                    if (activeAlert) {
                        if (!sosMarkerRef.current) {
                            const el = document.createElement('div');
                            el.className = 'sos-beacon-marker z-50 cursor-pointer';
                            el.innerHTML = `
                                <div style="position: relative; display: flex; align-items: center; justify-content: center; width: 64px; height: 64px;">
                                    <span style="position: absolute; width: 100%; height: 100%; border-radius: 9999px; background: rgba(239, 68, 68, 0.6); animation: ping 1s cubic-bezier(0, 0, 0.2, 1) infinite;"></span>
                                    <span style="position: relative; width: 32px; height: 32px; border-radius: 9999px; background: #dc2626; border: 2px solid #ffffff; color: #ffffff; font-weight: 900; font-size: 10px; display: flex; align-items: center; justify-content: center; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.3);">
                                        SOS
                                    </span>
                                </div>
                            `;
                            sosMarkerRef.current = new maptilersdk.Marker({ element: el })
                                .setLngLat([activeAlert.longitude, activeAlert.latitude])
                                .setPopup(
                                    new maptilersdk.Popup({ offset: 25 }).setHTML(
                                        `<div style="padding: 4px;">
                                            <strong style="color: #dc2626; font-size: 13px;">🚨 CRITICAL SOS DISTRESS</strong><br/>
                                            <b>${activeAlert.vessel_name}</b> (${activeAlert.vessel_id})<br/>
                                            Souls on Board: ${activeAlert.crew_count}<br/>
                                            Type: ${activeAlert.sos_type}<br/>
                                            Speed: ${activeAlert.speed_knots} kts
                                        </div>`
                                    )
                                )
                                .addTo(map.current);
                        } else {
                            sosMarkerRef.current.setLngLat([activeAlert.longitude, activeAlert.latitude]);
                        }
                    } else if (sosMarkerRef.current) {
                        sosMarkerRef.current.remove();
                        sosMarkerRef.current = null;
                    }
                }
            } catch (err) {
                // Ignore transient network errors
            }
        };

        const interval = setInterval(updateTrailAndSos, 3000);
        updateTrailAndSos();
        return () => clearInterval(interval);
    }, []);



    // Effect to update makers when livePositions change
    useEffect(() => {
        if (!map.current) return;

        // Filter for active vessels only
        const activeVesselUpdates = Object.values(livePositions).filter(v => v.status?.toUpperCase() === 'ACTIVE');
        const activeIds = new Set(activeVesselUpdates.map(v => v.vesselId));

        activeVesselUpdates.forEach((vesselData) => {
            const { vesselId, location, status } = vesselData;
            
            const lat = location?.lat ?? vesselData.latitude;
            const lng = location?.lng ?? vesselData.longitude;
            
            if (lat === undefined || lng === undefined) return;
            
            const displayStatus = 'ACTIVE';
            const imgFilterClass = 'opacity-95 hover:opacity-100 transition-opacity';

            if (markersRef.current[vesselId]) {
                const marker = markersRef.current[vesselId];
                marker.setLngLat([lng, lat]);
                
                // Update rotation and scale smoothly for all 3D boats
                const el = marker.getElement();
                const svgWrapper = el.querySelector('.boat-wrapper') as HTMLElement;
                if (svgWrapper) {
                    const currentZoom = map.current?.getZoom() || 11;
                    const scale = Math.max(0.3, Math.min(2.0, currentZoom / 11));
                    svgWrapper.setAttribute('data-heading', String(vesselData.heading));
                    svgWrapper.style.transform = `scale(${scale}) rotate(${vesselData.heading}deg)`;
                }

                // Update popup
                const popup = marker.getPopup();
                if (popup) {
                    popup.setHTML(`<strong>Vessel ${vesselId}</strong><br/>Status: ${displayStatus}<br/>Speed: ${vesselData.speed_kmh || vesselData.speed || 0} kn`);
                }
            } else {
                const el = document.createElement('div');
                
                // Photorealistic 3D Wooden Rowboat Asset with wave bouncing
                el.className = 'vessel-marker-3d z-50';
                el.style.width = '72px';
                el.style.height = '72px';
                el.style.position = 'relative';

                const currentZoom = map.current?.getZoom() || 11;
                const scale = Math.max(0.3, Math.min(2.0, currentZoom / 11));

                // The new 3D icon naturally points true-north
                // Increased transition duration to 5s for perfectly smooth continuous movement
                el.innerHTML = `
                    <div class="boat-wrapper w-full h-full" data-heading="${vesselData.heading}" style="transition: transform 5s linear; transform: scale(${scale}) rotate(${vesselData.heading}deg)">
                        <div class="relative w-full h-full">
                            <img src="/boat-marker.png" alt="3D Boat" class="w-full h-full object-contain ${imgFilterClass}" />
                        </div>
                    </div>
                `;

                // Add 5s linear transition for the coordinates (matching polling interval)
                el.style.transition = 'all 5s linear';

                const newMarker = new maptilersdk.Marker({ element: el })
                    .setLngLat([lng, lat])
                    .setPopup(
                        new maptilersdk.Popup({ offset: 25 }).setHTML(
                            `<strong>Vessel ${vesselId}</strong><br/>Status: ${displayStatus}<br/>Speed: ${vesselData.speed_kmh || vesselData.speed || 0} kn`
                        )
                    )
                    .addTo(map.current!);
                
                markersRef.current[vesselId] = newMarker;
            }

        });

        // Clean up markers for vessels that are no longer active
        Object.keys(markersRef.current).forEach((vesselId) => {
            if (!activeIds.has(vesselId)) {
                markersRef.current[vesselId].remove();
                delete markersRef.current[vesselId];
            }
        });

    }, [livePositions]);

    // Handle map movement to prevent marker drifting during pan/zoom
    useEffect(() => {
        if (!map.current) return;

        const handleMoveStart = () => {
            Object.values(markersRef.current).forEach(marker => {
                const el = marker.getElement();
                el.style.transition = 'none';
                const wrapper = el.querySelector('.boat-wrapper') as HTMLElement;
                if (wrapper) wrapper.style.transition = 'none';
            });
        };

        const handleMoveEnd = () => {
            const currentZoom = map.current?.getZoom() || 11;
            const scale = Math.max(0.3, Math.min(2.0, currentZoom / 11)); // Scale between 0.3x and 2x

            Object.values(markersRef.current).forEach(marker => {
                const el = marker.getElement();
                el.style.transition = 'all 5s linear';
                const wrapper = el.querySelector('.boat-wrapper') as HTMLElement;
                if (wrapper) {
                    wrapper.style.transition = 'transform 5s linear';
                    // Apply current scale to the existing rotation
                    const heading = wrapper.getAttribute('data-heading') || '0';
                    wrapper.style.transform = `scale(${scale}) rotate(${heading}deg)`;
                }
            });
        };

        map.current.on('movestart', handleMoveStart);
        map.current.on('moveend', handleMoveEnd);
        map.current.on('zoomstart', handleMoveStart);
        map.current.on('zoomend', handleMoveEnd);

        return () => {
            if (map.current) {
                map.current.off('movestart', handleMoveStart);
                map.current.off('moveend', handleMoveEnd);
                map.current.off('zoomstart', handleMoveStart);
                map.current.off('zoomend', handleMoveEnd);
            }
        };
    }, []);

    return (
        <div ref={mapContainer} className="absolute inset-0 w-full h-full" />
    );
}
