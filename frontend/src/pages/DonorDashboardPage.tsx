import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Droplet,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Clock,
  CheckCircle2,
  XCircle,
  UserCog,
  Settings,
  Bell,
  History,
  LogOut,
  FileCheck2,
  Phone,
  AlertTriangle,
} from 'lucide-react';
import { useAuth, type PreferredContactMethod } from '../context/AuthContext.tsx';
import { apiFetch, type AvailabilityStatus } from '../lib/api.ts';
import { BLOOD_GROUPS, KARACHI_AREAS, type BloodGroup } from '../data/bloodCompatibility.ts';
import { MedicalNotice } from '../components/MedicalNotice.tsx';
import { TiltCard3D } from '../components/TiltCard3D.tsx';
import { AnimatedCounter } from '../components/AnimatedCounter.tsx';

interface DonorProfileDetail {
  userId: number;
  fullName: string;
  email: string;
  phone: string;
  bloodGroup: BloodGroup;
  city: string;
  area: string;
  landmark: string | null;
  approxLocation: string | null;
  dateOfBirth: string | null;
  age: number | null;
  latitude: number | null;
  longitude: number | null;
  availabilityStatus: AvailabilityStatus;
  verificationStatus: 'UNVERIFIED' | 'PENDING' | 'VERIFIED' | 'REJECTED';
  consentToContact: boolean;
  preferredContactMethod: PreferredContactMethod;
  allowEmergencyAlerts: boolean;
  availabilityReminderDays: number;
  lastAvailabilityConfirmedAt: string | null;
  needsAvailabilityReminder: boolean;
  lastDonationDate: string | null;
  createdAt: string;
  updatedAt: string;
}

interface VerificationRecord {
  id: number;
  document_type: string;
  reference_note: string;
  status: string;
  reviewer_note: string | null;
  created_at: string;
}

interface DonorMatchItem {
  match_id: number;
  request_id: number;
  match_score: number;
  distance_km: number | null;
  response_status: string;
  contact_consented: number;
  responded_at: string | null;
  patient_identifier: string;
  required_blood_group: string;
  units_required: number;
  hospital_name: string;
  hospital_area: string;
  urgency: string;
  request_status: string;
  notes: string | null;
  requester_contact_phone: string | null;
}

type DashboardTab = 'OVERVIEW' | 'EDIT_PROFILE' | 'VERIFICATION' | 'SETTINGS';

export function DonorDashboardPage() {
  const { logout, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState<DashboardTab>('OVERVIEW');
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<DonorProfileDetail | null>(null);
  const [verificationRecords, setVerificationRecords] = useState<VerificationRecord[]>([]);
  const [incoming, setIncoming] = useState<DonorMatchItem[]>([]);
  const [accepted, setAccepted] = useState<DonorMatchItem[]>([]);
  const [history, setHistory] = useState<DonorMatchItem[]>([]);
  const [notifications, setNotifications] = useState<
    Array<{
      id: number;
      title: string;
      message: string;
      is_read: number;
      created_at: string;
    }>
  >([]);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [area, setArea] = useState<string>(KARACHI_AREAS[0]);
  const [approxLocation, setApproxLocation] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [lastDonationDate, setLastDonationDate] = useState('');
  const [consentToContact, setConsentToContact] = useState(false);
  const [preferredContactMethod, setPreferredContactMethod] =
    useState<PreferredContactMethod>('PHONE_AFTER_ACCEPT');
  const [allowEmergencyAlerts, setAllowEmergencyAlerts] = useState(true);
  const [availabilityReminderDays, setAvailabilityReminderDays] = useState(14);

  const [docType, setDocType] = useState<'BLOOD_GROUP_REPORT' | 'DONOR_CARD' | 'CNIC_NAME_CHECK'>(
    'BLOOD_GROUP_REPORT'
  );
  const [referenceNote, setReferenceNote] = useState('');

  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, reqRes, notifRes] = await Promise.all([
        apiFetch<{
          ok: true;
          profile: DonorProfileDetail;
          verificationRecords: VerificationRecord[];
        }>('/api/donors/me'),
        apiFetch<{
          ok: true;
          incoming: DonorMatchItem[];
          accepted: DonorMatchItem[];
          history: DonorMatchItem[];
        }>('/api/donors/me/requests'),
        apiFetch<{
          ok: true;
          notifications: Array<{
            id: number;
            title: string;
            message: string;
            is_read: number;
            created_at: string;
          }>;
        }>('/api/notifications'),
      ]);

      const p = meRes.profile;
      setProfile(p);
      setVerificationRecords(meRes.verificationRecords);
      setIncoming(reqRes.incoming);
      setAccepted(reqRes.accepted);
      setHistory(reqRes.history);
      setNotifications(notifRes.notifications);

      setFullName(p.fullName);
      setPhone(p.phone);
      setBloodGroup(p.bloodGroup);
      setArea(p.area);
      setApproxLocation(p.approxLocation || p.landmark || '');
      setDateOfBirth(p.dateOfBirth || '');
      setLastDonationDate(p.lastDonationDate || '');
      setConsentToContact(p.consentToContact);
      setPreferredContactMethod(p.preferredContactMethod);
      setAllowEmergencyAlerts(p.allowEmergencyAlerts);
      setAvailabilityReminderDays(p.availabilityReminderDays ?? 14);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to load donor dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboardData();
  }, [loadDashboardData]);

  useEffect(() => {
    const refreshDonorLists = () => {
      Promise.all([
        apiFetch<{
          ok: true;
          incoming: DonorMatchItem[];
          accepted: DonorMatchItem[];
          history: DonorMatchItem[];
        }>('/api/donors/me/requests'),
        apiFetch<{
          ok: true;
          notifications: Array<{
            id: number;
            title: string;
            message: string;
            is_read: number;
            created_at: string;
          }>;
        }>('/api/notifications'),
      ])
        .then(([reqRes, notifRes]) => {
          setIncoming(reqRes.incoming);
          setAccepted(reqRes.accepted);
          setHistory(reqRes.history);
          setNotifications(notifRes.notifications);
        })
        .catch(() => {});
    };

    const timer = window.setInterval(refreshDonorLists, 20000);
    let es: EventSource | null = null;
    if (typeof EventSource !== 'undefined') {
      es = new EventSource('/api/events/stream', { withCredentials: true });
      es.addEventListener('request_updated', refreshDonorLists);
      es.addEventListener('notification_created', refreshDonorLists);
    }

    return () => {
      window.clearInterval(timer);
      es?.close();
    };
  }, []);

  const handleAvailabilityChange = async (newStatus: AvailabilityStatus) => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      await apiFetch('/api/donors/me/availability', {
        method: 'PATCH',
        body: JSON.stringify({ availabilityStatus: newStatus }),
      });
      setProfile((prev) => (prev ? { ...prev, availabilityStatus: newStatus } : prev));
      await refreshUser();
      setStatusMessage(`Availability updated to ${newStatus.replaceAll('_', ' ')}.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to update availability.');
    }
  };

  const handleSaveProfileOrSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setStatusMessage(null);
    setErrorMessage(null);

    try {
      const res = await apiFetch<{ ok: true; profile: DonorProfileDetail }>('/api/donors/me', {
        method: 'PUT',
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          bloodGroup,
          city: 'Karachi',
          area,
          approxLocation: approxLocation.trim() || `${area}, Karachi`,
          dateOfBirth: dateOfBirth || null,
          lastDonationDate: lastDonationDate || null,
          consentToContact,
          preferredContactMethod,
          allowEmergencyAlerts,
          availabilityReminderDays,
        }),
      });
      setProfile(res.profile);
      await refreshUser();
      setStatusMessage('Donor profile and preferences saved successfully.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitVerification = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await apiFetch<{ ok: true; message: string }>('/api/donors/me/verification', {
        method: 'POST',
        body: JSON.stringify({ documentType: docType, referenceNote }),
      });
      setReferenceNote('');
      setStatusMessage(res.message);
      await loadDashboardData();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to submit verification.');
    } finally {
      setSaving(false);
    }
  };

  const handleRespondToMatch = async (matchId: number, action: 'ACCEPT' | 'DECLINE') => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      await apiFetch(`/api/donors/me/requests/${matchId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ action, confirmConsent: action === 'ACCEPT' }),
      });
      setStatusMessage(
        action === 'ACCEPT'
          ? 'Request accepted. Contact details shared based on your consent.'
          : 'Request declined.'
      );
      await loadDashboardData();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to respond to request.');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const inputClass =
    'w-full rounded-xl border border-slate-700 bg-slate-950/80 text-white placeholder-slate-500 px-3.5 py-2.5 text-sm focus:outline-none focus:border-cyan-400';

  if (loading) {
    return (
      <section className="py-10 neo-grid-bg min-h-[75vh]">
        <div className="max-w-6xl mx-auto px-4 space-y-6">
          <div className="h-28 rounded-2xl neo-skeleton border border-slate-800" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-28 rounded-2xl neo-skeleton border border-slate-800" />
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (!profile) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4 text-center space-y-3">
        <p className="text-red-400 font-semibold">{errorMessage || 'Donor profile not found.'}</p>
        <Link to="/" className="text-sm text-cyan-300 underline">
          Return Home
        </Link>
      </div>
    );
  }

  return (
    <section className="py-8 sm:py-12 neo-grid-bg min-h-[75vh]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Top Donor Command Header */}
        <div className="neo-glass-strong rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4">
            <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-red-600 to-rose-900 text-white font-extrabold text-xl flex items-center justify-center neo-glow-red border border-red-400/35 shrink-0">
              {profile.bloodGroup}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold text-white">{profile.fullName}</h1>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                    profile.verificationStatus === 'VERIFIED'
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35'
                      : profile.verificationStatus === 'PENDING'
                        ? 'bg-amber-500/15 text-amber-200 border-amber-400/35'
                        : 'bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  {profile.verificationStatus === 'VERIFIED' ? (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  ) : (
                    <ShieldAlert className="h-3.5 w-3.5" />
                  )}
                  {profile.verificationStatus === 'VERIFIED'
                    ? 'Admin Reviewed'
                    : profile.verificationStatus === 'PENDING'
                      ? 'Verification Pending'
                      : 'Unverified Donor'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                  {profile.area}, {profile.city}
                </span>
                {profile.age !== null && <span>Age: {profile.age} yrs</span>}
                <span className="text-slate-400">Email: {profile.email}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="flex flex-wrap gap-1.5 bg-slate-950/75 border border-slate-800 p-1 rounded-xl">
              {(
                [
                  { id: 'AVAILABLE', label: 'Available' },
                  { id: 'TEMPORARILY_UNAVAILABLE', label: 'Temp. Away' },
                  { id: 'UNAVAILABLE', label: 'Unavailable' },
                ] as const
              ).map((opt) => {
                const active = profile.availabilityStatus === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleAvailabilityChange(opt.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? opt.id === 'AVAILABLE'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : opt.id === 'TEMPORARILY_UNAVAILABLE'
                            ? 'bg-amber-600 text-white shadow-xs'
                            : 'bg-slate-700 text-white shadow-xs'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-700 text-slate-300 hover:bg-red-500/15 hover:text-red-300 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        {profile.needsAvailabilityReminder && (
          <div className="rounded-xl bg-amber-500/15 border border-amber-400/35 px-4 py-3 text-xs sm:text-sm text-amber-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span>
              <strong>Availability Reminder:</strong> Please confirm that your status (
              <strong>{profile.availabilityStatus.replaceAll('_', ' ')}</strong>) is still up to
              date.
            </span>
            <button
              type="button"
              onClick={async () => {
                const res = await apiFetch<{ ok: true; profile: DonorProfileDetail }>(
                  '/api/donors/me/confirm-availability',
                  { method: 'POST' }
                );
                setProfile(res.profile);
                setStatusMessage('Availability status confirmed.');
              }}
              className="px-3.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold hover:bg-amber-400 cursor-pointer shrink-0"
            >
              Confirm Current Status
            </button>
          </div>
        )}

        {statusMessage && (
          <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/35 px-4 py-3 text-sm text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}
        {errorMessage && (
          <div className="rounded-xl bg-red-500/15 border border-red-400/35 px-4 py-3 text-sm text-red-200 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-red-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-2">
          {(
            [
              { id: 'OVERVIEW', label: 'Dashboard & Requests', icon: Bell },
              { id: 'EDIT_PROFILE', label: 'Edit Profile', icon: UserCog },
              { id: 'VERIFICATION', label: 'Verification', icon: FileCheck2 },
              { id: 'SETTINGS', label: 'Account & Contact Settings', icon: Settings },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-red-600 text-white neo-glow-red'
                    : 'bg-slate-900/75 text-slate-300 border border-slate-800 hover:border-cyan-400/50'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: OVERVIEW & REQUESTS */}
        {tab === 'OVERVIEW' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <TiltCard3D glowColor="red" className="p-5">
                <p className="text-xs font-semibold uppercase text-slate-400">Blood Group</p>
                <p className="text-2xl font-extrabold text-red-400 mt-1">{profile.bloodGroup}</p>
                <p className="text-xs text-slate-400 mt-1">{profile.area}, Karachi</p>
              </TiltCard3D>
              <TiltCard3D glowColor="cyan" className="p-5">
                <p className="text-xs font-semibold uppercase text-slate-400">Incoming Alerts</p>
                <p className="text-2xl font-extrabold text-cyan-300 mt-1">
                  <AnimatedCounter value={incoming.length} />
                </p>
                <p className="text-xs text-slate-400 mt-1">Awaiting your response</p>
              </TiltCard3D>
              <TiltCard3D glowColor="emerald" className="p-5">
                <p className="text-xs font-semibold uppercase text-slate-400">Accepted Requests</p>
                <p className="text-2xl font-extrabold text-emerald-300 mt-1">
                  <AnimatedCounter value={accepted.length} />
                </p>
                <p className="text-xs text-slate-400 mt-1">Consent-based active matches</p>
              </TiltCard3D>
              <TiltCard3D glowColor="cyan" className="p-5">
                <p className="text-xs font-semibold uppercase text-slate-400">Donation History</p>
                <p className="text-2xl font-extrabold text-white mt-1">
                  <AnimatedCounter value={history.length} />
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Last: {profile.lastDonationDate ? profile.lastDonationDate : 'None recorded yet'}
                </p>
              </TiltCard3D>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="neo-glass rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <Bell className="h-4 w-4 text-red-400" />
                    Incoming Blood Requests
                  </h2>
                  <span className="text-xs text-cyan-300">{incoming.length} pending</span>
                </div>

                {incoming.length === 0 ? (
                  <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-5 text-sm text-slate-300">
                    No incoming emergency requests assigned to you yet. Keep your availability set
                    to <strong className="text-white">Available</strong> to appear in matching
                    Karachi hospital requests.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {incoming.map((item) => (
                      <div
                        key={item.match_id}
                        className="rounded-xl border border-red-400/30 bg-red-500/10 p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-white">
                              {item.hospital_name} ({item.hospital_area})
                            </p>
                            <p className="text-xs text-slate-300">
                              Needs{' '}
                              <strong className="text-red-300">{item.required_blood_group}</strong>{' '}
                              · {item.units_required} unit(s) · Priority: {item.urgency}
                            </p>
                          </div>
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-500/20 text-red-200 border border-red-400/35">
                            {item.urgency}
                          </span>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleRespondToMatch(item.match_id, 'ACCEPT')}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-red-600 text-white hover:bg-red-500 neo-glow-red cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Accept &amp; Consent to Contact
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRespondToMatch(item.match_id, 'DECLINE')}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 cursor-pointer"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Decline
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-6">
                <div className="neo-glass rounded-2xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <Droplet className="h-4 w-4 text-red-400" />
                    Accepted Requests
                  </h2>
                  {accepted.length === 0 ? (
                    <p className="text-sm text-slate-400">
                      You have no active accepted requests right now.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {accepted.map((item) => (
                        <div
                          key={item.match_id}
                          className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 p-4 space-y-1 text-xs sm:text-sm"
                        >
                          <p className="font-bold text-white">
                            {item.hospital_name} — {item.required_blood_group} ({item.units_required}{' '}
                            unit)
                          </p>
                          <p className="text-slate-300">Status: {item.request_status}</p>
                          {item.requester_contact_phone && (
                            <p className="text-emerald-300 font-semibold flex items-center gap-1.5 pt-1">
                              <Phone className="h-3.5 w-3.5" />
                              Requester Contact: {item.requester_contact_phone}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="neo-glass rounded-2xl p-6 space-y-3">
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <History className="h-4 w-4 text-cyan-400" />
                    Donation History
                  </h2>
                  {history.length === 0 ? (
                    <p className="text-sm text-slate-400">
                      No completed platform donations recorded yet.
                    </p>
                  ) : (
                    <ul className="space-y-2 text-sm text-slate-200">
                      {history.map((h) => (
                        <li
                          key={h.match_id}
                          className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 flex items-center justify-between"
                        >
                          <span>
                            {h.hospital_name} ({h.required_blood_group})
                          </span>
                          <span className="text-xs font-semibold text-emerald-300">Completed</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>

            <div className="neo-glass rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Bell className="h-4 w-4 text-cyan-400" />
                  Notifications
                </h2>
                {notifications.some((n) => n.is_read === 0) && (
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch('/api/notifications/read-all', { method: 'POST' });
                      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
                    }}
                    className="text-xs font-semibold text-cyan-300 hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              {notifications.length === 0 ? (
                <p className="text-sm text-slate-400">
                  No notifications yet. Matching alerts and status updates will appear here.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {notifications.slice(0, 6).map((n) => (
                    <div
                      key={n.id}
                      className={`rounded-xl border p-3.5 text-xs space-y-1 ${
                        n.is_read === 0
                          ? 'border-red-400/35 bg-red-500/10'
                          : 'border-slate-800 bg-slate-900/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-white">{n.title}</span>
                        <span className="text-[11px] text-slate-400">{n.created_at}</span>
                      </div>
                      <p className="text-slate-300">{n.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: EDIT PROFILE */}
        {tab === 'EDIT_PROFILE' && (
          <form
            onSubmit={handleSaveProfileOrSettings}
            className="neo-glass-strong rounded-2xl p-6 sm:p-8 space-y-5 max-w-3xl"
          >
            <div>
              <h2 className="text-lg font-bold text-white">Edit Donor Profile</h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Keep your Karachi area and blood group accurate. Your private phone is protected.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                  Private Phone Number
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold uppercase text-slate-300 mb-2">
                Blood Group
              </span>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                {BLOOD_GROUPS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setBloodGroup(g)}
                    className={`neo-3d-chip py-2 rounded-xl text-sm font-bold border cursor-pointer ${
                      bloodGroup === g
                        ? 'bg-red-600 text-white border-red-400 neo-glow-red'
                        : 'bg-slate-900/80 text-slate-300 border-slate-700'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                  Karachi Area
                </label>
                <select
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className={inputClass}
                >
                  {KARACHI_AREAS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                  Date of Birth
                </label>
                <input
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                  Last Donation Date
                </label>
                <input
                  type="date"
                  value={lastDonationDate}
                  onChange={(e) => setLastDonationDate(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                Approximate Location / Landmark
              </label>
              <input
                type="text"
                value={approxLocation}
                onChange={(e) => setApproxLocation(e.target.value)}
                placeholder="Neighborhood landmark (never exact home address)"
                className={inputClass}
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="px-6 py-3 rounded-xl text-sm font-bold bg-red-600 text-white hover:bg-red-500 disabled:opacity-60 neo-glow-red cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Profile Changes'}
            </button>
          </form>
        )}

        {/* TAB 3: VERIFICATION */}
        {tab === 'VERIFICATION' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleSubmitVerification}
              className="lg:col-span-7 neo-glass-strong rounded-2xl p-6 space-y-4"
            >
              <h2 className="text-lg font-bold text-white">Submit Donor Verification Details</h2>
              <p className="text-xs sm:text-sm text-slate-300">
                Verification is reviewed manually by platform administrators. Submitting details
                places your status in <strong className="text-amber-300">PENDING</strong> and never
                marks you medically verified automatically.
              </p>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-300 mb-1.5">
                  Verification Evidence Type
                </label>
                <select
                  value={docType}
                  onChange={(e) =>
                    setDocType(
                      e.target.value as 'BLOOD_GROUP_REPORT' | 'DONOR_CARD' | 'CNIC_NAME_CHECK'
                    )
                  }
                  className={inputClass}
                >
                  <option value="BLOOD_GROUP_REPORT">Hospital Blood Group Lab Report</option>
                  <option value="DONOR_CARD">Previous Blood Bank Donor Card</option>
                  <option value="CNIC_NAME_CHECK">Identity / Hospital Reference Check</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-300 mb-1.5">
                  Reference Note / Lab Info
                </label>
                <textarea
                  rows={3}
                  required
                  value={referenceNote}
                  onChange={(e) => setReferenceNote(e.target.value)}
                  placeholder="e.g. Aga Khan Lab Report #AK-2026-441 confirming O+ blood group"
                  className={inputClass}
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl text-sm font-bold bg-red-600 text-white hover:bg-red-500 neo-glow-red cursor-pointer"
              >
                {saving ? 'Submitting...' : 'Submit for Admin Review'}
              </button>
            </form>

            <div className="lg:col-span-5 neo-glass rounded-2xl p-6 space-y-3">
              <h3 className="text-base font-bold text-white">Submission History</h3>
              {verificationRecords.length === 0 ? (
                <p className="text-sm text-slate-400">No verification submissions yet.</p>
              ) : (
                <ul className="space-y-2.5 text-xs sm:text-sm">
                  {verificationRecords.map((rec) => (
                    <li
                      key={rec.id}
                      className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white">{rec.document_type}</span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-800 text-cyan-300 border border-slate-700">
                          {rec.status}
                        </span>
                      </div>
                      <p className="text-slate-300">{rec.reference_note}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: SETTINGS */}
        {tab === 'SETTINGS' && (
          <form
            onSubmit={handleSaveProfileOrSettings}
            className="neo-glass-strong rounded-2xl p-6 sm:p-8 space-y-5 max-w-2xl"
          >
            <div>
              <h2 className="text-lg font-bold text-white">Account &amp; Contact Settings</h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Control how requesters may contact you after you accept an emergency request.
              </p>
            </div>

            <div className="space-y-3">
              <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-800 bg-slate-900/60 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentToContact}
                  onChange={(e) => setConsentToContact(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-cyan-400"
                />
                <span className="text-sm text-slate-300">
                  <strong className="text-white">Consent to Contact Sharing:</strong> Allow sharing
                  my selected contact details only with requesters whose blood request I explicitly
                  accept.
                </span>
              </label>

              <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-800 bg-slate-900/60 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowEmergencyAlerts}
                  onChange={(e) => setAllowEmergencyAlerts(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-cyan-400"
                />
                <span className="text-sm text-slate-300">
                  <strong className="text-white">Emergency Karachi Alerts:</strong> Notify me inside
                  the app when compatible urgent requests match my area.
                </span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-300 mb-1.5">
                Preferred Contact Method
              </label>
              <select
                value={preferredContactMethod}
                onChange={(e) =>
                  setPreferredContactMethod(e.target.value as PreferredContactMethod)
                }
                className={inputClass}
              >
                <option value="PHONE_AFTER_ACCEPT">Share Phone Only After Accepting</option>
                <option value="IN_APP_CONSENT">In-App Coordination Only</option>
                <option value="EMAIL_AND_PHONE_AFTER_ACCEPT">
                  Share Email &amp; Phone After Accepting
                </option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-300 mb-1.5">
                Availability Reminder Frequency
              </label>
              <select
                value={availabilityReminderDays}
                onChange={(e) => setAvailabilityReminderDays(Number(e.target.value))}
                className={inputClass}
              >
                <option value={7}>Every 7 days</option>
                <option value={14}>Every 14 days (Recommended)</option>
                <option value={30}>Every 30 days</option>
                <option value={0}>Reminders Off</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 rounded-xl text-sm font-bold bg-red-600 text-white hover:bg-red-500 neo-glow-red cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Contact Settings'}
              </button>
              <Link
                to="/forgot-password"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold border border-slate-700 text-slate-200 hover:border-cyan-400/50"
              >
                <Clock className="h-4 w-4" />
                Change / Reset Password
              </Link>
            </div>
          </form>
        )}

        <MedicalNotice compact />
      </div>
    </section>
  );
}
