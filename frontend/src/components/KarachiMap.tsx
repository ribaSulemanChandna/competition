import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export interface MapHospitalPin {
  id: number;
  name: string;
  area: string;
  address: string;
  blood_bank_verified: number;
  directory_note: string | null;
  latitude: number;
  longitude: number;
}

export interface MapDonorZone {
  zoneId: string;
  bloodGroup: string;
  area: string;
  verificationStatus: string;
  approxLatitude: number;
  approxLongitude: number;
}

export interface MapActiveRequest {
  id: number;
  requestCode: string;
  requiredBloodGroup: string;
  unitsRequired: number;
  hospitalName: string;
  hospitalArea: string;
  urgency: string;
  status: string;
  latitude: number;
  longitude: number;
}

interface KarachiMapProps {
  hospitals?: MapHospitalPin[];
  donorZones?: MapDonorZone[];
  activeRequests?: MapActiveRequest[];
  userLocation?: { latitude: number; longitude: number } | null;
  heightClass?: string;
}

export function KarachiMap({
  hospitals = [],
  donorZones = [],
  activeRequests = [],
  userLocation = null,
  heightClass = 'h-[440px]',
}: KarachiMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [24.8607, 67.04],
      zoom: 12,
    });

    // OpenStreetMap tiles (styled dark via CSS filter on .leaflet-tile-pane without external API key watermarks)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    // Hospitals (electric cyan pins)
    for (const h of hospitals) {
      const marker = L.circleMarker([h.latitude, h.longitude], {
        radius: 8,
        color: '#22d3ee',
        fillColor: '#06b6d4',
        fillOpacity: 0.9,
        weight: 2,
      });
      const verifiedText =
        h.blood_bank_verified === 1
          ? '<span style="color:#34d399;font-weight:700;">Verified Blood Bank Info</span>'
          : '<span style="color:#fbbf24;font-weight:600;">Reference Listing (Confirm directly)</span>';
      marker.bindPopup(
        `<div style="font-size:12px;line-height:1.45;min-width:190px;color:#e2e8f0;">
          <strong style="color:#ffffff;">${h.name}</strong><br/>
          <span style="color:#94a3b8;">${h.area} — ${h.address}</span><br/>
          ${verifiedText}
        </div>`
      );
      marker.addTo(layerGroup);
    }

    // Approximate Available Donor Zones (~1.1 km neighborhood radius circle)
    for (const d of donorZones) {
      const zone = L.circle([d.approxLatitude, d.approxLongitude], {
        radius: 750,
        color: '#ef4444',
        fillColor: '#dc2626',
        fillOpacity: 0.25,
        weight: 1.5,
      });
      zone.bindPopup(
        `<div style="font-size:12px;line-height:1.45;color:#e2e8f0;">
          <strong style="color:#f87171;">Available Donor Zone (${d.bloodGroup})</strong><br/>
          <span>Area: ${d.area}, Karachi</span><br/>
          <span style="color:#94a3b8;">Status: ${d.verificationStatus}</span><br/>
          <em style="color:#67e8f9;font-size:11px;">Approximate neighborhood zone only.</em>
        </div>`
      );
      zone.addTo(layerGroup);
    }

    // Active Request Hospital Locations
    for (const r of activeRequests) {
      const reqPin = L.circleMarker([r.latitude, r.longitude], {
        radius: 10,
        color: '#fca5a5',
        fillColor: '#ef4444',
        fillOpacity: 0.95,
        weight: 2.5,
      });
      reqPin.bindPopup(
        `<div style="font-size:12px;line-height:1.45;color:#e2e8f0;">
          <strong style="color:#f87171;">${r.urgency} Request: ${r.requiredBloodGroup} (${r.unitsRequired}u)</strong><br/>
          <span>${r.hospitalName} (${r.hospitalArea})</span><br/>
          <span style="color:#67e8f9;">Code: ${r.requestCode}</span>
        </div>`
      );
      reqPin.addTo(layerGroup);
    }

    if (userLocation) {
      const userPin = L.circleMarker([userLocation.latitude, userLocation.longitude], {
        radius: 8,
        color: '#34d399',
        fillColor: '#10b981',
        fillOpacity: 0.95,
        weight: 2,
      });
      userPin.bindPopup('<strong style="color:#34d399;">Your Approximate Location</strong>');
      userPin.addTo(layerGroup);
      map.setView([userLocation.latitude, userLocation.longitude], 13);
    }
  }, [hospitals, donorZones, activeRequests, userLocation]);

  return (
    <div
      ref={containerRef}
      aria-label="Interactive Karachi blood donor and hospital map"
      className={`w-full ${heightClass} rounded-2xl border border-cyan-400/30 overflow-hidden z-0 shadow-[0_0_40px_-10px_rgba(34,211,238,0.2)]`}
    />
  );
}
