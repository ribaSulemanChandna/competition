import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  LocateFixed,
  Building2,
  Droplet,
  Siren,
  Radio,
  ShieldCheck,
} from 'lucide-react';
import {
  KarachiMap,
  type MapActiveRequest,
  type MapDonorZone,
  type MapHospitalPin,
} from '../components/KarachiMap.tsx';
import { apiFetch } from '../lib/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { MedicalNotice } from '../components/MedicalNotice.tsx';

interface ChannelsStatusResponse {
  ok: true;
  channels: {
    inAppDatabase: { configured: boolean; label: string };
    emailSmtp: { configured: boolean; label: string; setupHint: string };
    smsTwilio: { configured: boolean; label: string; setupHint: string };
  };
}

export function KarachiMapPage() {
  const { user } = useAuth();
  const [hospitals, setHospitals] = useState<MapHospitalPin[]>([]);
  const [donorZones, setDonorZones] = useState<MapDonorZone[]>([]);
  const [activeRequests, setActiveRequests] = useState<MapActiveRequest[]>([]);
  const [showHospitals, setShowHospitals] = useState(true);
  const [showDonors, setShowDonors] = useState(true);
  const [showRequests, setShowRequests] = useState(true);
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(
    null
  );
  const [locationMsg, setLocationMsg] = useState<string | null>(null);
  const [channels, setChannels] = useState<ChannelsStatusResponse['channels'] | null>(null);

  useEffect(() => {
    apiFetch<{
      ok: true;
      hospitals: MapHospitalPin[];
      approxDonorZones: MapDonorZone[];
      activeRequests: MapActiveRequest[];
    }>('/api/map/karachi-overview')
      .then((res) => {
        setHospitals(res.hospitals);
        setDonorZones(res.approxDonorZones);
        setActiveRequests(res.activeRequests);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    apiFetch<ChannelsStatusResponse>('/api/notifications/channels-status')
      .then((res) => setChannels(res.channels))
      .catch(() => {});
  }, [user]);

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setLocationMsg('Geolocation is not supported by your browser.');
      return;
    }
    setLocationMsg('Requesting location permission...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
        setLocationMsg('Centered map on your approximate location.');
      },
      () => {
        setLocationMsg('Location permission declined; showing central Karachi.');
      },
      { timeout: 6000 }
    );
  };

  return (
    <section className="py-10 sm:py-14 neo-grid-bg min-h-[75vh]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="neo-glass-strong rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">
              <MapPin className="h-3.5 w-3.5" />
              Interactive Karachi Command Map
            </span>
            <h1 className="text-2xl font-bold text-white">
              Karachi Hospitals, Donor Zones &amp; Active Requests
            </h1>
            <p className="text-sm text-slate-300">
              Powered by Leaflet. Donor pins represent approximate neighborhood zones only—exact
              private addresses are never displayed.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleLocateMe}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold border border-cyan-400/35 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20 cursor-pointer"
            >
              <LocateFixed className="h-4 w-4 text-cyan-300" />
              Center on My Location
            </button>
            <Link
              to="/request-blood"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-red-600 text-white hover:bg-red-500 neo-glow-red neo-btn-magnetic"
            >
              <Siren className="h-4 w-4" />
              Request Blood
            </Link>
          </div>
        </div>

        {locationMsg && (
          <p className="text-xs text-cyan-300 px-1" aria-live="polite">
            {locationMsg}
          </p>
        )}

        {/* Layer Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowHospitals((v) => !v)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
              showHospitals
                ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50'
                : 'bg-slate-900/70 text-slate-400 border-slate-700'
            }`}
          >
            <Building2 className="h-4 w-4" />
            Hospitals ({hospitals.length})
          </button>
          <button
            type="button"
            onClick={() => setShowDonors((v) => !v)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
              showDonors
                ? 'bg-red-500/20 text-red-200 border-red-400/50'
                : 'bg-slate-900/70 text-slate-400 border-slate-700'
            }`}
          >
            <Droplet className="h-4 w-4" />
            Available Donor Zones ({donorZones.length})
          </button>
          <button
            type="button"
            onClick={() => setShowRequests((v) => !v)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
              showRequests
                ? 'bg-amber-500/20 text-amber-200 border-amber-400/50'
                : 'bg-slate-900/70 text-slate-400 border-slate-700'
            }`}
          >
            <Siren className="h-4 w-4" />
            Active Requests ({activeRequests.length})
          </button>
        </div>

        <KarachiMap
          hospitals={showHospitals ? hospitals : []}
          donorZones={showDonors ? donorZones : []}
          activeRequests={showRequests ? activeRequests : []}
          userLocation={userLocation}
          heightClass="h-[480px]"
        />

        {channels && (
          <div className="neo-glass rounded-2xl p-6 space-y-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Radio className="h-4 w-4 text-cyan-400" />
              Emergency Alert Channel Configuration Status
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 p-3.5 space-y-1">
                <p className="font-bold text-emerald-300 flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4" />
                  {channels.inAppDatabase.label}
                </p>
                <p className="text-emerald-200/85">Active — real SQLite alerts &amp; SSE live push.</p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5 space-y-1">
                <p className="font-bold text-white">{channels.emailSmtp.label}</p>
                <p className="text-slate-400">{channels.emailSmtp.setupHint}</p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5 space-y-1">
                <p className="font-bold text-white">{channels.smsTwilio.label}</p>
                <p className="text-slate-400">{channels.smsTwilio.setupHint}</p>
              </div>
            </div>
          </div>
        )}

        <MedicalNotice compact />
      </div>
    </section>
  );
}
