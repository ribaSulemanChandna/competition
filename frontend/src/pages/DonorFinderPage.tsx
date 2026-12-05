import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  MapPin,
  Droplet,
  ShieldCheck,
  ShieldAlert,
  BellRing,
  CheckCircle2,
  Phone,
  Lock,
  Siren,
  SlidersHorizontal,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';
import {
  BLOOD_COMPATIBILITY,
  BLOOD_GROUPS,
  KARACHI_AREAS,
  type BloodGroup,
} from '../data/bloodCompatibility.ts';
import { MedicalNotice } from '../components/MedicalNotice.tsx';
import { KarachiMap, type MapHospitalPin, type MapDonorZone } from '../components/KarachiMap.tsx';
import { TiltCard3D } from '../components/TiltCard3D.tsx';

interface RankedDonorItem {
  donorUserId: number;
  displayName: string;
  bloodGroup: BloodGroup;
  isExactMatch: boolean;
  city: string;
  area: string;
  distanceKm: number | null;
  availabilityStatus: 'AVAILABLE' | 'TEMPORARILY_UNAVAILABLE' | 'UNAVAILABLE';
  verificationStatus: string;
  consentToContact: boolean;
  allowEmergencyAlerts: boolean;
  matchScore: number;
  matchReasons: string[];
  matchId: number | null;
  responseStatus: string | null;
  contactConsented: boolean;
  donorPhone: string | null;
  donorEmail: string | null;
}

interface ActiveRequestOption {
  id: number;
  request_code: string;
  required_blood_group: BloodGroup;
  hospital_name: string;
  hospital_area: string;
  status: string;
}

export function DonorFinderPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();

  const paramBlood = searchParams.get('bloodGroup') as BloodGroup | null;
  const paramArea = searchParams.get('area');
  const paramRequestId = Number(searchParams.get('requestId') || 0);

  const [bloodGroup, setBloodGroup] = useState<BloodGroup>(
    paramBlood && BLOOD_GROUPS.includes(paramBlood) ? paramBlood : 'O+'
  );
  const [exactOnly, setExactOnly] = useState(false);
  const [donorArea, setDonorArea] = useState<string>('ALL');
  const [referenceArea, setReferenceArea] = useState<string>(
    paramArea && KARACHI_AREAS.includes(paramArea as (typeof KARACHI_AREAS)[number])
      ? paramArea
      : KARACHI_AREAS[2]
  );
  const [maxDistanceKm, setMaxDistanceKm] = useState<string>('');
  const [availability, setAvailability] = useState<
    'AVAILABLE' | 'TEMPORARILY_UNAVAILABLE' | 'UNAVAILABLE' | 'ALL'
  >('AVAILABLE');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'relevance' | 'distance'>('relevance');
  const [showMap, setShowMap] = useState(false);
  const [mapHospitals, setMapHospitals] = useState<MapHospitalPin[]>([]);
  const [mapDonorZones, setMapDonorZones] = useState<MapDonorZone[]>([]);
  const [selectedRequestId, setSelectedRequestId] = useState<number>(
    paramRequestId > 0 ? paramRequestId : 0
  );

  const [myRequests, setMyRequests] = useState<ActiveRequestOption[]>([]);
  const [donors, setDonors] = useState<RankedDonorItem[]>([]);
  const [compatibleGroups, setCompatibleGroups] = useState<BloodGroup[]>(
    BLOOD_COMPATIBILITY[bloodGroup].canReceiveFrom
  );
  const [loading, setLoading] = useState(false);
  const [dispatchingId, setDispatchingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ ok: true; requests: ActiveRequestOption[] }>('/api/requests/mine')
      .then((res) => {
        const active = res.requests.filter(
          (r) => r.status !== 'COMPLETED' && r.status !== 'CANCELLED'
        );
        setMyRequests(active);
      })
      .catch(() => {
        setMyRequests([]);
      });
  }, [user]);

  const runSearch = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        bloodGroup,
        exactOnly: String(exactOnly),
        verifiedOnly: String(verifiedOnly),
        sortBy,
        city: 'Karachi',
        referenceArea,
        availability,
      });
      if (donorArea !== 'ALL') {
        qs.set('area', donorArea);
      }
      if (maxDistanceKm) {
        qs.set('maxDistanceKm', maxDistanceKm);
      }
      if (selectedRequestId > 0) {
        qs.set('requestId', String(selectedRequestId));
      }

      const res = await apiFetch<{
        ok: true;
        compatibleBloodGroups: BloodGroup[];
        donors: RankedDonorItem[];
      }>(`/api/matching/donors?${qs.toString()}`);

      setCompatibleGroups(res.compatibleBloodGroups);
      setDonors(res.donors);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to search compatible donors.');
    } finally {
      setLoading(false);
    }
  }, [
    user,
    bloodGroup,
    exactOnly,
    verifiedOnly,
    sortBy,
    donorArea,
    referenceArea,
    maxDistanceKm,
    availability,
    selectedRequestId,
  ]);

  useEffect(() => {
    if (!showMap) return;
    apiFetch<{
      ok: true;
      hospitals: MapHospitalPin[];
      approxDonorZones: MapDonorZone[];
    }>('/api/map/karachi-overview')
      .then((res) => {
        setMapHospitals(res.hospitals);
        setMapDonorZones(res.approxDonorZones);
      })
      .catch(() => {});
  }, [showMap]);

  useEffect(() => {
    setCompatibleGroups(
      exactOnly ? [bloodGroup] : BLOOD_COMPATIBILITY[bloodGroup].canReceiveFrom
    );
    void runSearch();
  }, [runSearch, bloodGroup, exactOnly]);

  const handleDispatchAlert = async (donorUserId: number) => {
    if (!selectedRequestId) return;
    setDispatchingId(donorUserId);
    setFeedback(null);
    setError(null);
    try {
      const res = await apiFetch<{ ok: true; notifiedCount: number }>(
        `/api/matching/requests/${selectedRequestId}/dispatch`,
        {
          method: 'POST',
          body: JSON.stringify({ donorUserIds: [donorUserId], limit: 1 }),
        }
      );
      setFeedback(
        res.notifiedCount > 0
          ? 'Consent-based request alert sent to donor.'
          : 'Donor was already notified or is currently unavailable.'
      );
      await runSearch();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send alert.');
    } finally {
      setDispatchingId(null);
    }
  };

  const selectClass =
    'w-full rounded-xl border border-slate-700/80 bg-slate-950/80 text-slate-100 px-3 py-2.5 text-sm focus:outline-none focus:border-cyan-400';

  return (
    <section className="py-10 sm:py-14 neo-grid-bg min-h-[75vh]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Header */}
        <div className="neo-glass-strong rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">
              <Search className="h-3.5 w-3.5" />
              Smart Karachi Donor Discovery
            </div>
            <h1 className="text-2xl font-bold text-white">
              Find Compatible &amp; Nearby Blood Donors
            </h1>
            <p className="text-sm text-slate-300">
              Ranks explicitly available Karachi donors by RBC blood compatibility, Haversine
              distance, and consent status.
            </p>
          </div>
          <Link
            to={`/request-blood?group=${encodeURIComponent(bloodGroup)}`}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold bg-red-600 text-white hover:bg-red-500 neo-glow-red neo-btn-magnetic shrink-0"
          >
            <Siren className="h-4 w-4" />
            Create Emergency Request
          </Link>
        </div>

        {/* Interactive 3D Blood Group Selector + Filter Matrix */}
        <div className="neo-glass rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-cyan-400" />
              Interactive 3D Blood Group Selector &amp; Filters
            </h2>
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-slate-400">Compatible RBC donor groups:</span>
              {compatibleGroups.map((g) => (
                <span
                  key={g}
                  className="px-2 py-0.5 rounded-md font-bold bg-red-500/20 text-red-200 border border-red-400/35"
                >
                  {g}
                </span>
              ))}
            </div>
          </div>

          {/* 3D Interactive Blood Group Strip */}
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5">
            {BLOOD_GROUPS.map((g) => {
              const active = g === bloodGroup;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => setBloodGroup(g)}
                  className={`neo-3d-chip py-2.5 rounded-xl text-sm font-extrabold border cursor-pointer flex items-center justify-center gap-1.5 ${
                    active
                      ? 'bg-gradient-to-br from-red-600 to-rose-800 text-white border-red-400 neo-glow-red'
                      : 'bg-slate-900/80 text-slate-200 border-slate-700/80 hover:border-cyan-400/60 hover:text-cyan-200'
                  }`}
                >
                  <Droplet
                    className={`h-3.5 w-3.5 ${active ? 'text-cyan-300 fill-current' : 'text-red-400'}`}
                  />
                  {g}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Hospital / Target Area
              </label>
              <select
                value={referenceArea}
                onChange={(e) => setReferenceArea(e.target.value)}
                className={selectClass}
              >
                {KARACHI_AREAS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Filter Donor Area
              </label>
              <select
                value={donorArea}
                onChange={(e) => setDonorArea(e.target.value)}
                className={selectClass}
              >
                <option value="ALL">All Karachi Areas</option>
                {KARACHI_AREAS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Max Distance
              </label>
              <select
                value={maxDistanceKm}
                onChange={(e) => setMaxDistanceKm(e.target.value)}
                className={selectClass}
              >
                <option value="">Any Distance</option>
                <option value="5">Within 5 km</option>
                <option value="10">Within 10 km</option>
                <option value="15">Within 15 km</option>
                <option value="25">Within 25 km</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Availability
              </label>
              <select
                value={availability}
                onChange={(e) =>
                  setAvailability(
                    e.target.value as
                      | 'AVAILABLE'
                      | 'TEMPORARILY_UNAVAILABLE'
                      | 'UNAVAILABLE'
                      | 'ALL'
                  )
                }
                className={selectClass}
              >
                <option value="AVAILABLE">Available Only</option>
                <option value="TEMPORARILY_UNAVAILABLE">Temporarily Unavailable</option>
                <option value="UNAVAILABLE">Unavailable</option>
                <option value="ALL">All Statuses</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Match Mode</label>
              <button
                type="button"
                onClick={() => setExactOnly((prev) => !prev)}
                className={`w-full rounded-xl border px-3 py-2.5 text-xs font-bold cursor-pointer transition-colors ${
                  exactOnly
                    ? 'bg-red-600 text-white border-red-400 neo-glow-red'
                    : 'bg-slate-900/80 text-slate-200 border-slate-700 hover:border-cyan-400/50'
                }`}
              >
                {exactOnly ? 'Exact Group Only' : 'All RBC Compatible'}
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-xs font-semibold text-slate-300">Sort by:</label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'relevance' | 'distance')}
                className="rounded-xl border border-slate-700 bg-slate-950/80 text-slate-100 px-3 py-1.5 text-xs font-semibold"
              >
                <option value="relevance">Smart Relevance Score</option>
                <option value="distance">Nearest Distance First</option>
              </select>

              <button
                type="button"
                onClick={() => setVerifiedOnly((v) => !v)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                  verifiedOnly
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                    : 'bg-slate-900/80 text-slate-300 border-slate-700 hover:border-cyan-400/50'
                }`}
              >
                {verifiedOnly ? 'Admin-Verified Only' : 'All Verification States'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowMap((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold border border-cyan-400/35 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20 cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5" />
              {showMap ? 'Hide Karachi Map' : 'Show Karachi Map'}
            </button>
          </div>

          {showMap && (
            <div className="pt-2">
              <KarachiMap
                hospitals={mapHospitals}
                donorZones={mapDonorZones}
                heightClass="h-[340px]"
              />
            </div>
          )}

          {user && myRequests.length > 0 && (
            <div className="pt-3 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center gap-3">
              <label className="text-xs font-semibold text-cyan-300 shrink-0">
                Link Active Blood Request (for Alert Dispatch):
              </label>
              <select
                value={selectedRequestId}
                onChange={(e) => {
                  const nextId = Number(e.target.value);
                  setSelectedRequestId(nextId);
                  const found = myRequests.find((r) => r.id === nextId);
                  if (found) {
                    setBloodGroup(found.required_blood_group);
                    setReferenceArea(found.hospital_area);
                  }
                }}
                className="rounded-xl border border-slate-700 bg-slate-950/80 text-slate-100 px-3 py-2 text-xs sm:text-sm flex-1"
              >
                <option value={0}>None (Browse Matches Only)</option>
                {myRequests.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.request_code} — {r.required_blood_group} at {r.hospital_name} (
                    {r.hospital_area})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Auth Gate or Live Results */}
        {!user ? (
          <div className="neo-glass-strong rounded-2xl p-8 text-center space-y-4 border border-cyan-400/30">
            <div className="h-12 w-12 rounded-2xl bg-red-500/20 border border-red-400/35 text-red-400 flex items-center justify-center mx-auto">
              <Lock className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-bold text-white">
              Sign In to Search Privacy-Protected Donors
            </h2>
            <p className="text-sm text-slate-300 max-w-md mx-auto">
              To protect donor privacy in Karachi, searching compatible donors requires an
              authenticated Donor, Requester, or Admin account.
            </p>
            <div className="flex justify-center gap-3">
              <Link
                to="/login"
                state={{ from: '/find-donors' }}
                className="px-5 py-2.5 rounded-xl text-sm font-bold bg-red-600 text-white hover:bg-red-500 neo-glow-red"
              >
                Sign In
              </Link>
              <Link
                to="/signup"
                className="px-5 py-2.5 rounded-xl text-sm font-semibold border border-cyan-400/35 text-cyan-200 bg-cyan-500/10 hover:bg-cyan-500/20"
              >
                Create Account
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {feedback && (
              <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/35 px-4 py-3 text-sm text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>{feedback}</span>
              </div>
            )}
            {error && (
              <div className="rounded-xl bg-red-500/15 border border-red-400/35 px-4 py-3 text-sm text-red-200 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-red-400 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex items-center justify-between text-sm text-slate-300">
              <p>
                Showing <strong className="text-white">{donors.length}</strong> ranked donor(s)
                compatible with <strong className="text-red-400">{bloodGroup}</strong> · Distance
                from <strong className="text-cyan-300">{referenceArea}, Karachi</strong>
              </p>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {[1, 2, 3].map((s) => (
                  <div key={s} className="h-60 rounded-2xl neo-skeleton border border-slate-800" />
                ))}
              </div>
            ) : donors.length === 0 ? (
              <div className="neo-glass rounded-2xl p-10 text-center space-y-3">
                <p className="text-base font-bold text-white">
                  No matching donors found for these filters
                </p>
                <p className="text-sm text-slate-300">
                  Try widening your distance limit, selecting &ldquo;All Karachi Areas&rdquo;, or
                  allowing all RBC compatible donor groups.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {donors.map((donor, idx) => (
                  <TiltCard3D
                    key={donor.donorUserId}
                    glowColor={donor.isExactMatch ? 'red' : 'cyan'}
                    className="p-5 flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-900 text-cyan-300 border border-slate-700">
                              #{idx + 1} · Score {donor.matchScore}
                            </span>
                            {donor.isExactMatch && (
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-500/20 text-red-200 border border-red-400/35">
                                Exact Match
                              </span>
                            )}
                          </div>
                          <h3 className="text-base font-bold text-white mt-1.5">
                            {donor.displayName}
                          </h3>
                        </div>

                        <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-red-600 to-rose-800 text-white font-extrabold text-sm flex items-center justify-center shrink-0 neo-glow-red border border-red-400/30">
                          {donor.bloodGroup}
                        </div>
                      </div>

                      <div className="space-y-1.5 text-xs text-slate-300">
                        <p className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                          <span>
                            {donor.area}, {donor.city}
                            {donor.distanceKm !== null
                              ? ` · ~${donor.distanceKm} km away`
                              : ' · Distance unavailable'}
                          </span>
                        </p>
                        <p className="flex items-center gap-1.5">
                          <Droplet className="h-3.5 w-3.5 text-red-400 shrink-0" />
                          <span>
                            Availability:{' '}
                            <strong
                              className={
                                donor.availabilityStatus === 'AVAILABLE'
                                  ? 'text-emerald-300'
                                  : donor.availabilityStatus === 'TEMPORARILY_UNAVAILABLE'
                                    ? 'text-amber-300'
                                    : 'text-slate-400'
                              }
                            >
                              {donor.availabilityStatus.replaceAll('_', ' ')}
                            </strong>
                          </span>
                        </p>
                        <p className="flex items-center gap-1.5">
                          {donor.verificationStatus === 'VERIFIED' ? (
                            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                          ) : (
                            <ShieldAlert className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          )}
                          <span>
                            {donor.verificationStatus === 'VERIFIED'
                              ? 'Admin Reviewed'
                              : donor.verificationStatus === 'PENDING'
                                ? 'Verification Pending'
                                : 'Unverified Donor'}
                          </span>
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {donor.matchReasons.map((reason) => (
                          <span
                            key={reason}
                            className="px-2 py-0.5 rounded-md text-[11px] bg-slate-900/90 border border-slate-700/80 text-slate-300"
                          >
                            {reason}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-800">
                      {donor.contactConsented && donor.donorPhone ? (
                        <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/35 px-3 py-2 text-xs font-bold text-emerald-200 flex items-center justify-center gap-1.5">
                          <Phone className="h-3.5 w-3.5" />
                          Consented Contact: {donor.donorPhone}
                        </div>
                      ) : selectedRequestId > 0 ? (
                        donor.responseStatus ? (
                          <div className="text-center text-xs font-semibold text-cyan-200 py-2 bg-slate-900/70 rounded-xl border border-slate-700">
                            Alert Status: {donor.responseStatus.replaceAll('_', ' ')}
                          </div>
                        ) : donor.availabilityStatus === 'AVAILABLE' && donor.consentToContact ? (
                          <button
                            type="button"
                            disabled={dispatchingId === donor.donorUserId}
                            onClick={() => handleDispatchAlert(donor.donorUserId)}
                            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-red-600 text-white hover:bg-red-500 disabled:opacity-60 cursor-pointer neo-glow-red neo-btn-magnetic"
                          >
                            <BellRing className="h-3.5 w-3.5" />
                            {dispatchingId === donor.donorUserId
                              ? 'Sending Alert...'
                              : 'Send Request Alert'}
                          </button>
                        ) : (
                          <p className="text-center text-xs text-slate-500 py-2">
                            Not available for alert dispatch
                          </p>
                        )
                      ) : (
                        <Link
                          to={`/request-blood?group=${encodeURIComponent(bloodGroup)}`}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border border-red-400/35 text-red-200 bg-red-500/10 hover:bg-red-500/20"
                        >
                          <Siren className="h-3.5 w-3.5" />
                          Request Blood to Contact
                        </Link>
                      )}
                    </div>
                  </TiltCard3D>
                ))}
              </div>
            )}
          </div>
        )}

        <MedicalNotice compact />
      </div>
    </section>
  );
}
