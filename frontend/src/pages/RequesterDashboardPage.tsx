import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Siren,
  Clock,
  MapPin,
  Building2,
  XCircle,
  CheckCircle2,
  ShieldCheck,
  ShieldAlert,
  Phone,
  Lock,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { MedicalNotice } from '../components/MedicalNotice.tsx';
import { RequestStatusStepper } from '../components/RequestStatusStepper.tsx';
import { TiltCard3D } from '../components/TiltCard3D.tsx';
import { AnimatedCounter } from '../components/AnimatedCounter.tsx';
import { ConfirmDialogModal } from '../components/ConfirmDialogModal.tsx';

interface BloodRequestRow {
  id: number;
  request_code: string;
  patient_identifier: string;
  required_blood_group: string;
  units_required: number;
  hospital_name: string;
  hospital_area: string;
  hospital_address: string | null;
  city: string;
  required_date: string | null;
  urgency: 'CRITICAL' | 'URGENT' | 'NORMAL';
  contact_phone: string;
  notes: string | null;
  status: string;
  created_at: string;
  notified_count?: number;
  accepted_count?: number;
  operationalPriority?: {
    score: number;
    tier: 'CRITICAL_HIGH' | 'ELEVATED' | 'STANDARD';
    label: string;
    disclaimer: string;
  };
}

interface StatusHistoryItem {
  id: number;
  from_status: string | null;
  to_status: string;
  note: string | null;
  created_at: string;
}

interface MatchedDonorItem {
  matchId: number;
  displayName: string;
  bloodGroup: string;
  area: string;
  verificationStatus: string;
  responseStatus: string;
  contactConsented: boolean;
  distanceKm: number | null;
  matchScore: number;
  donorPhone: string | null;
  donorEmail: string | null;
  respondedAt: string | null;
}

interface PreviewDonorItem {
  donorUserId: number;
  displayName: string;
  bloodGroup: string;
  area: string;
  distanceKm?: number | null;
  matchScore?: number;
  verificationStatus: string;
  availabilityStatus: string;
  contactHiddenUntilConsent: boolean;
}

interface RequestDetailPayload {
  ok: true;
  request: BloodRequestRow;
  compatibleBloodGroups: string[];
  statusHistory: StatusHistoryItem[];
  matchedDonors: MatchedDonorItem[];
  availableDonorsPreview: PreviewDonorItem[];
}

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pending',
  SEARCHING_DONORS: 'Searching for Donors',
  DONOR_NOTIFIED: 'Donors Notified',
  DONOR_RESPONSE_RECEIVED: 'Donor Response Received',
  ACCEPTED: 'Donor Accepted',
  CONTACT_ESTABLISHED: 'Contact Established',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

export function RequesterDashboardPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedParamId = Number(searchParams.get('requestId') || 0);

  const [requests, setRequests] = useState<BloodRequestRow[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(
    selectedParamId > 0 ? selectedParamId : null
  );
  const [detail, setDetail] = useState<RequestDetailPayload | null>(null);
  const [filter, setFilter] = useState<'ALL' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED'>('ALL');
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [cancelTargetId, setCancelTargetId] = useState<number | null>(null);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ ok: true; requests: BloodRequestRow[] }>('/api/requests/mine');
      setRequests(res.requests);
      setSelectedId((prev) => {
        if (prev && res.requests.some((r) => r.id === prev)) return prev;
        return res.requests[0]?.id ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your blood requests.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadDetail = useCallback(async (id: number) => {
    setDetailLoading(true);
    try {
      const res = await apiFetch<RequestDetailPayload>(`/api/requests/${id}`);
      setDetail(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load request details.');
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  useEffect(() => {
    if (selectedId) {
      void loadDetail(selectedId);
    } else {
      setDetail(null);
    }
  }, [selectedId, loadDetail]);

  useEffect(() => {
    const sync = () => {
      void loadRequests();
      if (selectedId) {
        void loadDetail(selectedId);
      }
    };
    const timer = window.setInterval(sync, 20000);
    let es: EventSource | null = null;
    if (typeof EventSource !== 'undefined') {
      es = new EventSource('/api/events/stream', { withCredentials: true });
      es.addEventListener('request_updated', sync);
      es.addEventListener('notification_created', sync);
    }

    return () => {
      window.clearInterval(timer);
      es?.close();
    };
  }, [selectedId, loadRequests, loadDetail]);

  const handleCancelRequest = async (id: number) => {
    setError(null);
    setFeedback(null);
    try {
      await apiFetch(`/api/requests/${id}/cancel`, { method: 'POST' });
      setFeedback('Blood request cancelled.');
      await loadRequests();
      await loadDetail(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel request.');
    } finally {
      setCancelTargetId(null);
    }
  };

  const handleDispatchSmartMatch = async (id: number) => {
    setError(null);
    setFeedback(null);
    try {
      const res = await apiFetch<{ ok: true; notifiedCount: number }>(
        `/api/matching/requests/${id}/dispatch`,
        { method: 'POST', body: JSON.stringify({ limit: 5 }) }
      );
      setFeedback(
        res.notifiedCount > 0
          ? `Smart match dispatched consent-based alerts to ${res.notifiedCount} compatible donor(s).`
          : 'All currently available compatible donors have already been notified.'
      );
      await loadRequests();
      await loadDetail(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to dispatch donor alerts.');
    }
  };

  const handleMarkContactEstablished = async (requestId: number, matchId: number) => {
    setError(null);
    setFeedback(null);
    try {
      await apiFetch(`/api/requests/${requestId}/matches/${matchId}/contact-established`, {
        method: 'POST',
      });
      setFeedback('Marked as Contact Established.');
      await loadRequests();
      await loadDetail(requestId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark contact established.');
    }
  };

  const handleCompleteRequest = async (requestId: number) => {
    setError(null);
    setFeedback(null);
    try {
      await apiFetch(`/api/requests/${requestId}/complete`, { method: 'POST' });
      setFeedback('Request marked as Completed. Participating donors were notified.');
      await loadRequests();
      await loadDetail(requestId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark request completed.');
    }
  };

  const filteredRequests = requests.filter((r) => {
    if (filter === 'ALL') return true;
    if (filter === 'COMPLETED') return r.status === 'COMPLETED';
    if (filter === 'CANCELLED') return r.status === 'CANCELLED';
    return r.status !== 'COMPLETED' && r.status !== 'CANCELLED';
  });

  const activeCount = requests.filter(
    (r) => r.status !== 'COMPLETED' && r.status !== 'CANCELLED'
  ).length;
  const completedCount = requests.filter((r) => r.status === 'COMPLETED').length;
  const cancelledCount = requests.filter((r) => r.status === 'CANCELLED').length;

  return (
    <section className="py-8 sm:py-12 neo-grid-bg min-h-[75vh]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="neo-glass-strong rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-cyan-300">
              Emergency Coordination Hub
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-white">
              Patient / Requester Dashboard
            </h1>
            <p className="text-sm text-slate-300 mt-0.5">
              Signed in as <strong className="text-white">{user?.fullName}</strong> · Track
              emergency blood requests in Karachi
            </p>
          </div>
          <Link
            to="/request-blood"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold bg-red-600 text-white hover:bg-red-500 neo-glow-red neo-btn-magnetic"
          >
            <Siren className="h-4 w-4" />
            + New Emergency Request
          </Link>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <TiltCard3D glowColor="cyan" className="p-5">
            <p className="text-xs font-semibold uppercase text-slate-400">Total Submitted</p>
            <p className="text-2xl font-extrabold text-white mt-1">
              <AnimatedCounter value={requests.length} />
            </p>
          </TiltCard3D>
          <TiltCard3D glowColor="red" className="p-5">
            <p className="text-xs font-semibold uppercase text-slate-400">Active Requests</p>
            <p className="text-2xl font-extrabold text-red-400 mt-1">
              <AnimatedCounter value={activeCount} />
            </p>
          </TiltCard3D>
          <TiltCard3D glowColor="emerald" className="p-5">
            <p className="text-xs font-semibold uppercase text-slate-400">Completed</p>
            <p className="text-2xl font-extrabold text-emerald-300 mt-1">
              <AnimatedCounter value={completedCount} />
            </p>
          </TiltCard3D>
          <TiltCard3D glowColor="cyan" className="p-5">
            <p className="text-xs font-semibold uppercase text-slate-400">Cancelled</p>
            <p className="text-2xl font-extrabold text-slate-300 mt-1">
              <AnimatedCounter value={cancelledCount} />
            </p>
          </TiltCard3D>
        </div>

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

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Request List */}
          <div className="lg:col-span-5 neo-glass rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-white">Your Blood Requests</h2>
              <div className="flex gap-1 text-xs">
                {(['ALL', 'ACTIVE', 'COMPLETED', 'CANCELLED'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilter(f)}
                    className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                      filter === f
                        ? 'bg-red-600 text-white'
                        : 'bg-slate-900 text-slate-300 border border-slate-800 hover:border-cyan-400/40'
                    }`}
                  >
                    {f[0] + f.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="space-y-3">
                {[1, 2].map((i) => (
                  <div key={i} className="h-24 rounded-xl neo-skeleton border border-slate-800" />
                ))}
              </div>
            ) : filteredRequests.length === 0 ? (
              <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-6 text-center space-y-3">
                <p className="text-sm text-slate-300">No blood requests in this view yet.</p>
                <Link
                  to="/request-blood"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-red-600 text-white hover:bg-red-500"
                >
                  <Siren className="h-3.5 w-3.5" />
                  Submit Emergency Request
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredRequests.map((req) => {
                  const active = req.id === selectedId;
                  return (
                    <button
                      key={req.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(req.id);
                        setSearchParams({ requestId: String(req.id) });
                      }}
                      className={`w-full text-left rounded-xl border p-4 transition-all cursor-pointer space-y-2 ${
                        active
                          ? 'border-cyan-400 bg-cyan-500/10 ring-1 ring-cyan-400/50'
                          : 'border-slate-800 hover:border-cyan-400/40 bg-slate-900/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono font-bold text-cyan-300">
                          {req.request_code}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            req.status === 'CANCELLED'
                              ? 'bg-slate-800 text-slate-300'
                              : req.status === 'COMPLETED'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-amber-500/20 text-amber-200'
                          }`}
                        >
                          {STATUS_LABELS[req.status] || req.status}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-white truncate">
                          {req.hospital_name}
                        </p>
                        <span className="px-2 py-0.5 rounded-lg text-xs font-extrabold bg-red-600 text-white shrink-0">
                          {req.required_blood_group} · {req.units_required}u
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>{req.hospital_area}, Karachi</span>
                        <span className="font-semibold text-red-300">
                          {req.operationalPriority ? `${req.operationalPriority.label}` : req.urgency}
                        </span>
                      </div>
                      {req.operationalPriority && (
                        <p className="text-[10px] text-slate-500">
                          {req.operationalPriority.disclaimer}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Selected Request Details */}
          <div className="lg:col-span-7 space-y-6">
            {detailLoading ? (
              <div className="h-96 rounded-2xl neo-skeleton border border-slate-800" />
            ) : !detail ? (
              <div className="neo-glass rounded-2xl p-8 text-center text-sm text-slate-400">
                Select a blood request on the left to inspect its details, status history, and
                privacy-protected compatible donors.
              </div>
            ) : (
              <div className="neo-glass-strong rounded-2xl p-6 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-800 pb-4">
                  <div>
                    <p className="text-xs font-mono font-bold text-cyan-300">
                      {detail.request.request_code}
                    </p>
                    <h2 className="text-xl font-bold text-white mt-0.5">
                      Patient: {detail.request.patient_identifier}
                    </h2>
                    <p className="text-sm text-slate-300 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="h-4 w-4 text-cyan-400" />
                        {detail.request.hospital_name}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-4 w-4 text-red-400" />
                        {detail.request.hospital_area}, {detail.request.city}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-3 py-1 rounded-xl text-sm font-extrabold bg-red-600 text-white neo-glow-red">
                      {detail.request.required_blood_group} · {detail.request.units_required} Unit(s)
                    </span>
                    {detail.request.status !== 'CANCELLED' &&
                      detail.request.status !== 'COMPLETED' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDispatchSmartMatch(detail.request.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-red-600 text-white hover:bg-red-500 cursor-pointer"
                          >
                            Notify Top Matches
                          </button>
                          <Link
                            to={`/find-donors?requestId=${detail.request.id}&bloodGroup=${encodeURIComponent(detail.request.required_blood_group)}&area=${encodeURIComponent(detail.request.hospital_area)}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-cyan-400/35 text-cyan-200 bg-cyan-500/10 hover:bg-cyan-500/20"
                          >
                            Browse Filters
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleCompleteRequest(detail.request.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Mark Completed
                          </button>
                          <button
                            type="button"
                            onClick={() => setCancelTargetId(detail.request.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-red-400/40 text-red-300 hover:bg-red-500/15 cursor-pointer"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Cancel
                          </button>
                        </>
                      )}
                  </div>
                </div>

                <RequestStatusStepper status={detail.request.status} />

                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      void loadRequests();
                      void loadDetail(detail.request.id);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Sync Live Status
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm text-slate-200 bg-slate-950/60 rounded-xl p-4 border border-slate-800">
                  <p>
                    <strong>Status:</strong>{' '}
                    {STATUS_LABELS[detail.request.status] || detail.request.status}
                  </p>
                  <p>
                    <strong>Priority:</strong> {detail.request.urgency}
                  </p>
                  <p>
                    <strong>Required Date:</strong> {detail.request.required_date || 'Immediate'}
                  </p>
                  <p>
                    <strong>Location:</strong> {detail.request.hospital_address || '—'}
                  </p>
                  <p>
                    <strong>Compatible Donor Groups:</strong>{' '}
                    {detail.compatibleBloodGroups.join(', ')}
                  </p>
                  <p>
                    <strong>Attendant Phone:</strong> {detail.request.contact_phone}
                  </p>
                  {detail.request.notes && (
                    <p className="sm:col-span-2">
                      <strong>Notes:</strong> {detail.request.notes}
                    </p>
                  )}
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white">
                      Matching &amp; Available Compatible Donors (Privacy-Protected)
                    </h3>
                    <span className="inline-flex items-center gap-1 text-[11px] text-cyan-300">
                      <Lock className="h-3 w-3" />
                      Contact hidden until donor consents
                    </span>
                  </div>

                  {detail.matchedDonors.length > 0 && (
                    <div className="space-y-2">
                      {detail.matchedDonors.map((m) => (
                        <div
                          key={m.matchId}
                          className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm"
                        >
                          <div>
                            <p className="font-bold text-white">
                              {m.displayName} · <span className="text-red-400">{m.bloodGroup}</span>
                            </p>
                            <p className="text-xs text-slate-300">
                              {m.area}, Karachi · Status: {m.responseStatus}
                              {m.respondedAt ? ` · Responded ${m.respondedAt}` : ''}
                            </p>
                          </div>
                          {m.contactConsented && m.donorPhone ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 text-xs font-bold">
                                <Phone className="h-3.5 w-3.5" />
                                {m.donorPhone}
                              </span>
                              {m.responseStatus === 'ACCEPTED' &&
                                detail.request.status !== 'COMPLETED' &&
                                detail.request.status !== 'CANCELLED' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleMarkContactEstablished(detail.request.id, m.matchId)
                                    }
                                    className="px-3 py-1.5 rounded-lg bg-cyan-600 text-white text-xs font-bold hover:bg-cyan-500 cursor-pointer"
                                  >
                                    Confirm Contact Established
                                  </button>
                                )}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">Awaiting donor consent</span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {detail.availableDonorsPreview.length === 0 ? (
                    <p className="text-xs text-slate-300 rounded-xl bg-slate-900/70 border border-slate-800 p-4">
                      No donors marked Available for {detail.compatibleBloodGroups.join(', ')} right
                      now. Use Browse Filters to widen your search.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {detail.availableDonorsPreview.map((d) => (
                        <div
                          key={d.donorUserId}
                          className="rounded-xl border border-slate-800 p-3 text-xs space-y-1 bg-slate-900/60"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-white">{d.displayName}</span>
                            <span className="px-2 py-0.5 rounded bg-red-500/20 text-red-200 font-bold">
                              {d.bloodGroup}
                            </span>
                          </div>
                          <p className="text-slate-300">
                            {d.area}, Karachi
                            {typeof d.distanceKm === 'number' ? ` · ~${d.distanceKm} km` : ''}
                          </p>
                          <div className="flex items-center justify-between text-[11px] pt-1">
                            <span className="inline-flex items-center gap-1 text-slate-400">
                              {d.verificationStatus === 'VERIFIED' ? (
                                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                              ) : (
                                <ShieldAlert className="h-3.5 w-3.5 text-slate-500" />
                              )}
                              {d.verificationStatus}
                            </span>
                            <span className="text-cyan-300/80">Phone protected</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-cyan-400" />
                    Request Status History
                  </h3>
                  <ol className="space-y-2 border-l-2 border-red-500/40 pl-4">
                    {detail.statusHistory.map((item) => (
                      <li key={item.id} className="text-xs space-y-0.5">
                        <p className="font-bold text-white">
                          {STATUS_LABELS[item.to_status] || item.to_status}
                        </p>
                        {item.note && <p className="text-slate-300">{item.note}</p>}
                        <p className="text-[11px] text-slate-500">{item.created_at}</p>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            )}

            <MedicalNotice compact />
          </div>
        </div>
      </div>

      <ConfirmDialogModal
        open={cancelTargetId !== null}
        title="Cancel Emergency Blood Request?"
        description="This will mark the request as Cancelled in the database and stop further donor notifications for it."
        confirmLabel="Confirm Cancellation"
        tone="danger"
        onConfirm={() => cancelTargetId && void handleCancelRequest(cancelTargetId)}
        onCancel={() => setCancelTargetId(null)}
      />
    </section>
  );
}
