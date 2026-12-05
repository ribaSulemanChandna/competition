import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Building2,
  CheckCircle2,
  Droplet,
  FileCheck2,
  Flag,
  LayoutDashboard,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Users,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { BLOOD_GROUPS, KARACHI_AREAS } from '../data/bloodCompatibility.ts';
import { MedicalNotice } from '../components/MedicalNotice.tsx';
import { TiltCard3D } from '../components/TiltCard3D.tsx';
import { AnimatedCounter } from '../components/AnimatedCounter.tsx';

type AdminSection =
  | 'OVERVIEW'
  | 'USERS'
  | 'DONORS'
  | 'VERIFICATIONS'
  | 'REQUESTS'
  | 'HOSPITALS'
  | 'REPORTS'
  | 'ACTIVITY'
  | 'SETTINGS';

interface OverviewPayload {
  summary: {
    totalUsers: number;
    totalDonors: number;
    availableDonors: number;
    totalRequests: number;
    pendingRequests: number;
    completedRequests: number;
    cancelledRequests: number;
    pendingVerifications: number;
    openReports: number;
    totalHospitals: number;
    verifiedHospitals: number;
  };
  bloodGroupDistribution: Array<{ bloodGroup: string; count: number }>;
  requestStatusDistribution: Array<{ status: string; count: number }>;
  availabilityDistribution: Array<{ status: string; count: number }>;
  recentAdminLogs: Array<{
    id: number;
    action: string;
    target_type: string;
    target_id: number | null;
    summary: string;
    created_at: string;
    actor_name: string | null;
  }>;
  recentRequestActivity: Array<{
    id: number;
    action: string;
    target_type: string;
    target_id: number;
    summary: string;
    created_at: string;
    actor_name: string | null;
  }>;
}

interface AdminUserRow {
  id: number;
  full_name: string;
  email: string;
  role: 'DONOR' | 'REQUESTER' | 'ADMIN';
  is_active: number;
  created_at: string;
}

interface AdminDonorRow {
  user_id: number;
  full_name: string;
  email: string;
  is_active: number;
  blood_group: string;
  city: string;
  area: string;
  availability_status: 'AVAILABLE' | 'TEMPORARILY_UNAVAILABLE' | 'UNAVAILABLE';
  verification_status: 'UNVERIFIED' | 'PENDING' | 'VERIFIED' | 'REJECTED';
  consent_to_contact: number;
  last_donation_date: string | null;
  updated_at: string;
}

interface VerificationRecordRow {
  id: number;
  donor_user_id: number;
  document_type: string;
  reference_note: string;
  status: string;
  reviewer_note: string | null;
  reviewed_at: string | null;
  created_at: string;
  donor_name: string;
  donor_email: string;
  blood_group: string;
  area: string;
  verification_status: string;
}

interface AdminRequestRow {
  id: number;
  request_code: string;
  patient_identifier: string;
  required_blood_group: string;
  units_required: number;
  hospital_name: string;
  hospital_area: string;
  urgency: 'CRITICAL' | 'URGENT' | 'NORMAL';
  status: string;
  required_date: string | null;
  created_at: string;
  requester_name: string;
  requester_email: string;
  notified_count: number;
  accepted_count: number;
}

interface AdminHospitalRow {
  id: number;
  name: string;
  area: string;
  address: string;
  city: string;
  contact_phone: string | null;
  has_blood_bank: number;
  blood_bank_verified: number;
  directory_note: string | null;
}

interface ReportedAccountRow {
  id: number;
  reporter_user_id: number;
  reported_user_id: number;
  reason: string;
  details: string | null;
  status: 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED';
  resolution_note: string | null;
  created_at: string;
  reviewed_at: string | null;
  reporter_name: string;
  reporter_email: string;
  reported_name: string;
  reported_email: string;
  reported_role: string;
  reported_is_active: number;
}

interface AuditLogRow {
  id: number;
  action: string;
  target_type: string;
  target_id: number | null;
  summary: string;
  created_at: string;
  actor_name: string | null;
  actor_email: string | null;
}

export function AdminDashboardPage() {
  const { user } = useAuth();
  const [section, setSection] = useState<AdminSection>('OVERVIEW');
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [donors, setDonors] = useState<AdminDonorRow[]>([]);
  const [verifications, setVerifications] = useState<VerificationRecordRow[]>([]);
  const [requests, setRequests] = useState<AdminRequestRow[]>([]);
  const [hospitals, setHospitals] = useState<AdminHospitalRow[]>([]);
  const [reports, setReports] = useState<ReportedAccountRow[]>([]);
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [settings, setSettings] = useState({
    auto_dispatch_limit: '5',
    default_availability_reminder_days: '14',
    require_consent_before_contact: 'true',
    maintenance_notice: '',
  });

  const [userQuery, setUserQuery] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('ALL');
  const [userStatusFilter, setUserStatusFilter] = useState('ALL');

  const [donorQuery, setDonorQuery] = useState('');
  const [donorGroupFilter, setDonorGroupFilter] = useState('ALL');
  const [donorAvailFilter, setDonorAvailFilter] = useState('ALL');
  const [donorVerFilter, setDonorVerFilter] = useState('ALL');

  const [reqQuery, setReqQuery] = useState('');
  const [reqStatusFilter, setReqStatusFilter] = useState('ALL');
  const [reqUrgencyFilter, setReqUrgencyFilter] = useState('ALL');

  const [hospitalQuery, setHospitalQuery] = useState('');

  const [verNotes, setVerNotes] = useState<Record<number, string>>({});
  const [reportNotes, setReportNotes] = useState<Record<number, string>>({});
  const [deactivateOnResolve, setDeactivateOnResolve] = useState<Record<number, boolean>>({});

  const [newHospitalName, setNewHospitalName] = useState('');
  const [newHospitalArea, setNewHospitalArea] = useState<string>(KARACHI_AREAS[0]);
  const [newHospitalAddress, setNewHospitalAddress] = useState('');
  const [newHospitalPhone, setNewHospitalPhone] = useState('');
  const [newHospitalHasBank, setNewHospitalHasBank] = useState(true);
  const [newHospitalVerified, setNewHospitalVerified] = useState(false);
  const [newHospitalNote, setNewHospitalNote] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, usr, dnr, ver, reqs, hosp, rep, act, setRes] = await Promise.all([
        apiFetch<OverviewPayload & { ok: true }>('/api/admin/overview'),
        apiFetch<{ ok: true; users: AdminUserRow[] }>('/api/admin/users'),
        apiFetch<{ ok: true; donors: AdminDonorRow[] }>('/api/admin/donors'),
        apiFetch<{ ok: true; records: VerificationRecordRow[] }>('/api/verification/pending'),
        apiFetch<{ ok: true; requests: AdminRequestRow[] }>('/api/admin/requests'),
        apiFetch<{ ok: true; hospitals: AdminHospitalRow[] }>('/api/admin/hospitals'),
        apiFetch<{ ok: true; reports: ReportedAccountRow[] }>('/api/admin/reports'),
        apiFetch<{ ok: true; logs: AuditLogRow[] }>('/api/admin/activity'),
        apiFetch<{ ok: true; settings: Record<string, string> }>('/api/admin/settings'),
      ]);

      setOverview(ov);
      setUsers(usr.users);
      setDonors(dnr.donors);
      setVerifications(ver.records);
      setRequests(reqs.requests);
      setHospitals(hosp.hospitals);
      setReports(rep.reports);
      setLogs(act.logs);
      setSettings({
        auto_dispatch_limit: setRes.settings.auto_dispatch_limit || '5',
        default_availability_reminder_days:
          setRes.settings.default_availability_reminder_days || '14',
        require_consent_before_contact:
          setRes.settings.require_consent_before_contact || 'true',
        maintenance_notice: setRes.settings.maintenance_notice || '',
      });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to load administrator data.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (q && !u.full_name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) {
        return false;
      }
      if (userRoleFilter !== 'ALL' && u.role !== userRoleFilter) return false;
      if (userStatusFilter === 'ACTIVE' && u.is_active !== 1) return false;
      if (userStatusFilter === 'INACTIVE' && u.is_active !== 0) return false;
      return true;
    });
  }, [users, userQuery, userRoleFilter, userStatusFilter]);

  const filteredDonors = useMemo(() => {
    const q = donorQuery.trim().toLowerCase();
    return donors.filter((d) => {
      if (
        q &&
        !d.full_name.toLowerCase().includes(q) &&
        !d.email.toLowerCase().includes(q) &&
        !d.area.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (donorGroupFilter !== 'ALL' && d.blood_group !== donorGroupFilter) return false;
      if (donorAvailFilter !== 'ALL' && d.availability_status !== donorAvailFilter) return false;
      if (donorVerFilter !== 'ALL' && d.verification_status !== donorVerFilter) return false;
      return true;
    });
  }, [donors, donorQuery, donorGroupFilter, donorAvailFilter, donorVerFilter]);

  const filteredRequests = useMemo(() => {
    const q = reqQuery.trim().toLowerCase();
    return requests.filter((r) => {
      if (
        q &&
        !r.request_code.toLowerCase().includes(q) &&
        !r.hospital_name.toLowerCase().includes(q) &&
        !r.patient_identifier.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (reqStatusFilter !== 'ALL' && r.status !== reqStatusFilter) return false;
      if (reqUrgencyFilter !== 'ALL' && r.urgency !== reqUrgencyFilter) return false;
      return true;
    });
  }, [requests, reqQuery, reqStatusFilter, reqUrgencyFilter]);

  const filteredHospitals = useMemo(() => {
    const q = hospitalQuery.trim().toLowerCase();
    if (!q) return hospitals;
    return hospitals.filter(
      (h) =>
        h.name.toLowerCase().includes(q) ||
        h.area.toLowerCase().includes(q) ||
        h.address.toLowerCase().includes(q)
    );
  }, [hospitals, hospitalQuery]);

  async function handleToggleUserStatus(target: AdminUserRow) {
    setBanner(null);
    try {
      await apiFetch(`/api/admin/users/${target.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: target.is_active !== 1 }),
      });
      setBanner({
        type: 'ok',
        text: `User ${target.full_name} ${target.is_active === 1 ? 'deactivated' : 'activated'}.`,
      });
      await loadAll();
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update user status.',
      });
    }
  }

  async function handleDonorQuickUpdate(
    userId: number,
    payload: {
      verificationStatus?: AdminDonorRow['verification_status'];
      availabilityStatus?: AdminDonorRow['availability_status'];
    }
  ) {
    setBanner(null);
    try {
      await apiFetch(`/api/admin/donors/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setBanner({ type: 'ok', text: 'Donor profile updated by administrator.' });
      await loadAll();
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update donor.',
      });
    }
  }

  async function handleVerificationDecision(recordId: number, decision: 'APPROVED' | 'REJECTED') {
    setBanner(null);
    try {
      await apiFetch(`/api/verification/${recordId}/review`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          reviewerNote: verNotes[recordId] || undefined,
        }),
      });
      setBanner({
        type: 'ok',
        text: `Verification submission #${recordId} marked ${decision}.`,
      });
      await loadAll();
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Verification review failed.',
      });
    }
  }

  async function handleRequestStatus(
    requestId: number,
    status: 'SEARCHING_DONORS' | 'COMPLETED' | 'CANCELLED'
  ) {
    setBanner(null);
    try {
      await apiFetch(`/api/admin/requests/${requestId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setBanner({ type: 'ok', text: `Request #${requestId} updated to ${status}.` });
      await loadAll();
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Request status update failed.',
      });
    }
  }

  async function handleAddHospital(e: FormEvent) {
    e.preventDefault();
    setBanner(null);
    try {
      await apiFetch('/api/admin/hospitals', {
        method: 'POST',
        body: JSON.stringify({
          name: newHospitalName,
          area: newHospitalArea,
          address: newHospitalAddress,
          contactPhone: newHospitalPhone || null,
          hasBloodBank: newHospitalHasBank,
          bloodBankVerified: newHospitalVerified,
          directoryNote: newHospitalNote || null,
        }),
      });
      setNewHospitalName('');
      setNewHospitalAddress('');
      setNewHospitalPhone('');
      setNewHospitalNote('');
      setNewHospitalVerified(false);
      setBanner({ type: 'ok', text: 'Hospital added to the Karachi directory.' });
      await loadAll();
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to add hospital.',
      });
    }
  }

  async function handleToggleHospitalVerified(h: AdminHospitalRow) {
    setBanner(null);
    try {
      await apiFetch(`/api/admin/hospitals/${h.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          bloodBankVerified: h.blood_bank_verified !== 1,
          directoryNote:
            h.blood_bank_verified !== 1
              ? 'Blood bank details confirmed by administrator.'
              : 'Directory reference listing — confirm directly with hospital.',
        }),
      });
      setBanner({
        type: 'ok',
        text: `${h.name} marked as ${h.blood_bank_verified !== 1 ? 'Verified' : 'Unverified Reference'}.`,
      });
      await loadAll();
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to update hospital.',
      });
    }
  }

  async function handleReportAction(
    reportId: number,
    status: 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED'
  ) {
    setBanner(null);
    try {
      await apiFetch(`/api/admin/reports/${reportId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          resolutionNote: reportNotes[reportId] || undefined,
          deactivateReportedUser: Boolean(deactivateOnResolve[reportId] && status === 'RESOLVED'),
        }),
      });
      setBanner({ type: 'ok', text: `Report #${reportId} updated to ${status}.` });
      await loadAll();
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to update report.',
      });
    }
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    setBanner(null);
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      });
      setBanner({ type: 'ok', text: 'Administrative platform settings saved.' });
      await loadAll();
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save settings.',
      });
    }
  }

  const navItems: Array<{
    id: AdminSection;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }> = [
    { id: 'OVERVIEW', label: 'Overview & Analytics', icon: LayoutDashboard },
    { id: 'USERS', label: 'Users', icon: Users, badge: overview?.summary.totalUsers },
    { id: 'DONORS', label: 'Donor Profiles', icon: Droplet, badge: overview?.summary.totalDonors },
    {
      id: 'VERIFICATIONS',
      label: 'Verifications',
      icon: FileCheck2,
      badge: overview?.summary.pendingVerifications || undefined,
    },
    { id: 'REQUESTS', label: 'Blood Requests', icon: Siren, badge: overview?.summary.pendingRequests },
    { id: 'HOSPITALS', label: 'Hospitals', icon: Building2, badge: overview?.summary.totalHospitals },
    {
      id: 'REPORTS',
      label: 'Reported Accounts',
      icon: Flag,
      badge: overview?.summary.openReports || undefined,
    },
    { id: 'ACTIVITY', label: 'Activity Logs', icon: Activity },
    { id: 'SETTINGS', label: 'Settings', icon: Settings },
  ];

  const maxBloodCount = Math.max(
    1,
    ...(overview?.bloodGroupDistribution.map((b) => b.count) || [1])
  );

  const inputClass =
    'px-3 py-1.5 rounded-xl border border-slate-700 bg-slate-950/80 text-white placeholder-slate-500 text-xs focus:outline-none focus:border-cyan-400';

  return (
    <div className="neo-grid-bg min-h-[calc(100vh-4rem)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="neo-glass-strong rounded-2xl p-5 sm:p-6 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-red-600 to-rose-900 text-white flex items-center justify-center neo-glow-red border border-red-400/35 shrink-0">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide bg-red-500/20 text-red-200 border border-red-400/35">
                  Protected Admin Console
                </span>
                <span className="text-xs text-cyan-300">Karachi Emergency Network</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-white mt-1">
                One Bag of Blood — Administration Panel
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                Signed in as {user?.fullName} ({user?.email})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadAll()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-cyan-400/35 bg-cyan-500/10 text-cyan-200 text-xs font-bold hover:bg-cyan-500/20 cursor-pointer self-start sm:self-center"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-cyan-300' : ''}`} />
            Refresh Live Database
          </button>
        </div>

        {banner && (
          <div
            role="alert"
            className={`mb-5 rounded-xl px-4 py-3 text-sm font-semibold flex items-center gap-2 border ${
              banner.type === 'ok'
                ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                : 'bg-red-500/15 border-red-400/35 text-red-200'
            }`}
          >
            {banner.type === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <aside className="lg:col-span-3">
            <nav
              aria-label="Admin sections"
              className="neo-glass rounded-2xl p-2.5 flex lg:flex-col gap-1 overflow-x-auto"
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSection(item.id)}
                    className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
                      active
                        ? 'bg-red-600 text-white neo-glow-red'
                        : 'text-slate-300 hover:bg-slate-800/70 hover:text-cyan-300'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0" />
                      {item.label}
                    </span>
                    {typeof item.badge === 'number' && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          active ? 'bg-white/20 text-white' : 'bg-slate-800 text-cyan-300'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="hidden lg:block mt-4 neo-glass rounded-2xl p-4 text-xs text-slate-300 space-y-2">
              <p className="font-bold text-white flex items-center gap-1.5">
                <ShieldAlert className="h-4 w-4 text-cyan-400" />
                Governance Safeguards
              </p>
              <p>
                Every admin action is validated server-side (`ADMIN` role) and written to the
                immutable activity audit log.
              </p>
              <p>
                Hospital blood bank status remains unverified until explicitly confirmed by an
                administrator.
              </p>
            </div>
          </aside>

          <div className="lg:col-span-9 space-y-6">
            {section === 'OVERVIEW' && overview && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <TiltCard3D glowColor="cyan" className="p-4">
                    <p className="text-xs font-semibold text-slate-400">Total Users</p>
                    <p className="text-2xl font-extrabold text-white mt-1">
                      <AnimatedCounter value={overview.summary.totalUsers} />
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">All roles</p>
                  </TiltCard3D>
                  <TiltCard3D glowColor="red" className="p-4">
                    <p className="text-xs font-semibold text-slate-400">Registered Donors</p>
                    <p className="text-2xl font-extrabold text-red-400 mt-1">
                      <AnimatedCounter value={overview.summary.totalDonors} />
                    </p>
                    <p className="text-[11px] text-emerald-300 font-semibold mt-1">
                      {overview.summary.availableDonors} available now
                    </p>
                  </TiltCard3D>
                  <TiltCard3D glowColor="cyan" className="p-4">
                    <p className="text-xs font-semibold text-slate-400">Blood Requests</p>
                    <p className="text-2xl font-extrabold text-cyan-300 mt-1">
                      <AnimatedCounter value={overview.summary.totalRequests} />
                    </p>
                    <p className="text-[11px] text-amber-300 font-semibold mt-1">
                      {overview.summary.pendingRequests} pending / active
                    </p>
                  </TiltCard3D>
                  <TiltCard3D glowColor="emerald" className="p-4">
                    <p className="text-xs font-semibold text-slate-400">Completed Requests</p>
                    <p className="text-2xl font-extrabold text-emerald-300 mt-1">
                      <AnimatedCounter value={overview.summary.completedRequests} />
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {overview.summary.cancelledRequests} cancelled
                    </p>
                  </TiltCard3D>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <button
                    type="button"
                    onClick={() => setSection('VERIFICATIONS')}
                    className="text-left neo-glass rounded-2xl p-4 hover:border-cyan-400/50 transition-colors cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-slate-400">Pending Verifications</p>
                    <p className="text-xl font-extrabold text-amber-300 mt-1">
                      {overview.summary.pendingVerifications}
                    </p>
                    <p className="text-xs text-cyan-300 font-semibold mt-1">Review Queue →</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('REPORTS')}
                    className="text-left neo-glass rounded-2xl p-4 hover:border-cyan-400/50 transition-colors cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-slate-400">Open Account Reports</p>
                    <p className="text-xl font-extrabold text-red-400 mt-1">
                      {overview.summary.openReports}
                    </p>
                    <p className="text-xs text-cyan-300 font-semibold mt-1">Inspect Reports →</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('HOSPITALS')}
                    className="text-left neo-glass rounded-2xl p-4 hover:border-cyan-400/50 transition-colors cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-slate-400">Karachi Hospitals</p>
                    <p className="text-xl font-extrabold text-white mt-1">
                      {overview.summary.totalHospitals}
                    </p>
                    <p className="text-xs text-emerald-300 mt-1">
                      {overview.summary.verifiedHospitals} blood-bank verified
                    </p>
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-7 neo-glass rounded-2xl p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-base font-bold text-white flex items-center gap-2">
                        <BarChart3 className="h-5 w-5 text-cyan-400" />
                        Donor Blood Group Distribution
                      </h2>
                      <span className="text-xs text-slate-400">
                        Total: {overview.summary.totalDonors} donors
                      </span>
                    </div>
                    <div className="space-y-3">
                      {overview.bloodGroupDistribution.map((row) => {
                        const pct = Math.round((row.count / maxBloodCount) * 100);
                        return (
                          <div key={row.bloodGroup} className="space-y-1">
                            <div className="flex items-center justify-between text-xs font-semibold">
                              <span className="text-white">{row.bloodGroup}</span>
                              <span className="text-cyan-300">{row.count} donor(s)</span>
                            </div>
                            <div className="h-3 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-red-600 to-cyan-400 transition-all"
                                style={{ width: `${row.count === 0 ? 0 : Math.max(8, pct)}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="lg:col-span-5 space-y-6">
                    <div className="neo-glass rounded-2xl p-6">
                      <h2 className="text-base font-bold text-white mb-3">
                        Request Lifecycle Breakdown
                      </h2>
                      {overview.requestStatusDistribution.length === 0 ? (
                        <p className="text-xs text-slate-400">No blood requests logged yet.</p>
                      ) : (
                        <div className="space-y-2">
                          {overview.requestStatusDistribution.map((item) => (
                            <div
                              key={item.status}
                              className="flex items-center justify-between rounded-xl bg-slate-900/70 border border-slate-800 px-3 py-2 text-xs"
                            >
                              <span className="font-semibold text-slate-200">
                                {item.status.replace(/_/g, ' ')}
                              </span>
                              <span className="font-bold text-cyan-300">{item.count}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="neo-glass rounded-2xl p-6">
                      <h2 className="text-base font-bold text-white mb-3">
                        Donor Availability Status
                      </h2>
                      <div className="space-y-2">
                        {overview.availabilityDistribution.map((item) => (
                          <div
                            key={item.status}
                            className="flex items-center justify-between rounded-xl bg-slate-900/70 border border-slate-800 px-3 py-2 text-xs"
                          >
                            <span className="font-semibold text-slate-200">
                              {item.status.replace(/_/g, ' ')}
                            </span>
                            <span className="font-bold text-red-400">{item.count}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="neo-glass rounded-2xl p-6">
                    <h2 className="text-base font-bold text-white mb-3">Recent Request Activity</h2>
                    {overview.recentRequestActivity.length === 0 ? (
                      <p className="text-xs text-slate-400">No recent request status changes.</p>
                    ) : (
                      <div className="space-y-2.5">
                        {overview.recentRequestActivity.slice(0, 6).map((ev) => (
                          <div
                            key={ev.id}
                            className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs"
                          >
                            <div className="flex items-center justify-between font-bold text-white">
                              <span>{ev.action.replace(/_/g, ' ')}</span>
                              <span className="text-[11px] font-normal text-slate-400">
                                {new Date(ev.created_at).toLocaleString()}
                              </span>
                            </div>
                            <p className="text-slate-300 mt-0.5">{ev.summary}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="neo-glass rounded-2xl p-6">
                    <h2 className="text-base font-bold text-white mb-3">
                      Recent Admin Audit Events
                    </h2>
                    {overview.recentAdminLogs.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        Administrative actions will appear here automatically.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {overview.recentAdminLogs.slice(0, 6).map((log) => (
                          <div
                            key={log.id}
                            className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs"
                          >
                            <div className="flex items-center justify-between font-bold text-white">
                              <span>{log.action.replace(/_/g, ' ')}</span>
                              <span className="text-[11px] font-normal text-slate-400">
                                {new Date(log.created_at).toLocaleString()}
                              </span>
                            </div>
                            <p className="text-slate-300 mt-0.5">{log.summary}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}

            {/* USERS MANAGEMENT */}
            {section === 'USERS' && (
              <section className="neo-glass-strong rounded-2xl p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h2 className="text-lg font-bold text-white">
                    User Accounts ({filteredUsers.length})
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    <div className="relative">
                      <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2" />
                      <input
                        type="text"
                        value={userQuery}
                        onChange={(e) => setUserQuery(e.target.value)}
                        placeholder="Search name or email..."
                        className={`${inputClass} pl-9`}
                      />
                    </div>
                    <select
                      aria-label="Filter users by role"
                      value={userRoleFilter}
                      onChange={(e) => setUserRoleFilter(e.target.value)}
                      className={inputClass}
                    >
                      <option value="ALL">All Roles</option>
                      <option value="DONOR">Donors</option>
                      <option value="REQUESTER">Requesters</option>
                      <option value="ADMIN">Admins</option>
                    </select>
                    <select
                      aria-label="Filter users by active status"
                      value={userStatusFilter}
                      onChange={(e) => setUserStatusFilter(e.target.value)}
                      className={inputClass}
                    >
                      <option value="ALL">All Status</option>
                      <option value="ACTIVE">Active</option>
                      <option value="INACTIVE">Deactivated</option>
                    </select>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 text-xs uppercase">
                        <th className="py-2.5 pr-4">User</th>
                        <th className="py-2.5 pr-4">Role</th>
                        <th className="py-2.5 pr-4">Status</th>
                        <th className="py-2.5 pr-4">Joined</th>
                        <th className="py-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {filteredUsers.map((u) => (
                        <tr key={u.id}>
                          <td className="py-3 pr-4">
                            <p className="font-bold text-white">{u.full_name}</p>
                            <p className="text-xs text-slate-400">{u.email}</p>
                          </td>
                          <td className="py-3 pr-4">
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-800 text-cyan-300 border border-slate-700">
                              {u.role}
                            </span>
                          </td>
                          <td className="py-3 pr-4">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                u.is_active === 1
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-red-500/20 text-red-300'
                              }`}
                            >
                              {u.is_active === 1 ? 'Active' : 'Deactivated'}
                            </span>
                          </td>
                          <td className="py-3 pr-4 text-xs text-slate-400">
                            {new Date(u.created_at).toLocaleDateString()}
                          </td>
                          <td className="py-3 text-right">
                            {u.id === user?.id ? (
                              <span className="text-[11px] text-slate-500">Current Admin</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void handleToggleUserStatus(u)}
                                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                                  u.is_active === 1
                                    ? 'border border-red-400/40 text-red-300 hover:bg-red-500/15'
                                    : 'bg-emerald-600 text-white hover:bg-emerald-500'
                                }`}
                              >
                                {u.is_active === 1 ? 'Deactivate' : 'Activate'}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* DONOR PROFILES MANAGEMENT */}
            {section === 'DONORS' && (
              <section className="neo-glass-strong rounded-2xl p-6 space-y-4">
                <div className="flex flex-col gap-3">
                  <h2 className="text-lg font-bold text-white">
                    Donor Profiles ({filteredDonors.length})
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <input
                      type="text"
                      value={donorQuery}
                      onChange={(e) => setDonorQuery(e.target.value)}
                      placeholder="Search donor or area..."
                      className={inputClass}
                    />
                    <select
                      aria-label="Filter donors by blood group"
                      value={donorGroupFilter}
                      onChange={(e) => setDonorGroupFilter(e.target.value)}
                      className={inputClass}
                    >
                      <option value="ALL">All Blood Groups</option>
                      {BLOOD_GROUPS.map((bg) => (
                        <option key={bg} value={bg}>
                          {bg}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Filter donors by availability"
                      value={donorAvailFilter}
                      onChange={(e) => setDonorAvailFilter(e.target.value)}
                      className={inputClass}
                    >
                      <option value="ALL">All Availability</option>
                      <option value="AVAILABLE">Available</option>
                      <option value="TEMPORARILY_UNAVAILABLE">Temp. Unavailable</option>
                      <option value="UNAVAILABLE">Unavailable</option>
                    </select>
                    <select
                      aria-label="Filter donors by verification status"
                      value={donorVerFilter}
                      onChange={(e) => setDonorVerFilter(e.target.value)}
                      className={inputClass}
                    >
                      <option value="ALL">All Verification</option>
                      <option value="VERIFIED">Verified</option>
                      <option value="PENDING">Pending</option>
                      <option value="UNVERIFIED">Unverified</option>
                      <option value="REJECTED">Rejected</option>
                    </select>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 uppercase">
                        <th className="py-2.5 pr-3">Donor</th>
                        <th className="py-2.5 pr-3">Group &amp; Area</th>
                        <th className="py-2.5 pr-3">Availability</th>
                        <th className="py-2.5 pr-3">Verification</th>
                        <th className="py-2.5 text-right">Quick Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {filteredDonors.map((d) => (
                        <tr key={d.user_id}>
                          <td className="py-3 pr-3">
                            <p className="font-bold text-white">{d.full_name}</p>
                            <p className="text-slate-400">{d.email}</p>
                          </td>
                          <td className="py-3 pr-3">
                            <span className="px-2 py-0.5 rounded bg-red-600 text-white font-bold mr-1.5">
                              {d.blood_group}
                            </span>
                            <span className="text-slate-300">{d.area}</span>
                          </td>
                          <td className="py-3 pr-3 font-semibold text-slate-200">
                            {d.availability_status.replace(/_/g, ' ')}
                          </td>
                          <td className="py-3 pr-3">
                            <span
                              className={`px-2 py-0.5 rounded-full font-bold ${
                                d.verification_status === 'VERIFIED'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : d.verification_status === 'PENDING'
                                    ? 'bg-amber-500/20 text-amber-200'
                                    : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              {d.verification_status}
                            </span>
                          </td>
                          <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                            {d.verification_status !== 'VERIFIED' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleDonorQuickUpdate(d.user_id, {
                                    verificationStatus: 'VERIFIED',
                                  })
                                }
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-500 cursor-pointer"
                              >
                                Mark Verified
                              </button>
                            )}
                            {d.availability_status === 'AVAILABLE' ? (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleDonorQuickUpdate(d.user_id, {
                                    availabilityStatus: 'UNAVAILABLE',
                                  })
                                }
                                className="px-2.5 py-1 rounded-lg border border-slate-700 text-slate-300 font-bold hover:bg-slate-800 cursor-pointer"
                              >
                                Set Unavailable
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleDonorQuickUpdate(d.user_id, {
                                    availabilityStatus: 'AVAILABLE',
                                  })
                                }
                                className="px-2.5 py-1 rounded-lg border border-emerald-400/40 text-emerald-300 font-bold hover:bg-emerald-500/15 cursor-pointer"
                              >
                                Set Available
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* VERIFICATION QUEUE */}
            {section === 'VERIFICATIONS' && (
              <section className="neo-glass-strong rounded-2xl p-6 space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-white">
                    Donor Verification Submissions ({verifications.length})
                  </h2>
                  <p className="text-xs text-slate-300 mt-1">
                    Donors are never automatically marked medically verified. Review submitted
                    documents/references before approving.
                  </p>
                </div>

                {verifications.length === 0 ? (
                  <p className="text-sm text-slate-400">No verification submissions yet.</p>
                ) : (
                  <div className="space-y-3">
                    {verifications.map((rec) => (
                      <div
                        key={rec.id}
                        className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 flex flex-col gap-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-white">
                              {rec.donor_name} ·{' '}
                              <span className="text-red-400">{rec.blood_group}</span> · {rec.area}
                            </p>
                            <p className="text-xs text-slate-400">
                              {rec.donor_email} · Document: <strong>{rec.document_type}</strong>
                            </p>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold self-start ${
                              rec.status === 'APPROVED'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : rec.status === 'REJECTED'
                                  ? 'bg-red-500/20 text-red-300'
                                  : 'bg-amber-500/20 text-amber-200'
                            }`}
                          >
                            {rec.status}
                          </span>
                        </div>

                        <p className="text-xs bg-slate-950/70 rounded-lg p-3 text-slate-200 border border-slate-800">
                          <strong>Submitted Reference:</strong> {rec.reference_note}
                        </p>

                        {rec.status === 'PENDING' ? (
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={verNotes[rec.id] || ''}
                              onChange={(e) =>
                                setVerNotes((prev) => ({ ...prev, [rec.id]: e.target.value }))
                              }
                              placeholder="Optional reviewer note..."
                              className={`flex-1 ${inputClass}`}
                            />
                            <button
                              type="button"
                              onClick={() => void handleVerificationDecision(rec.id, 'APPROVED')}
                              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-500 cursor-pointer"
                            >
                              Approve Verification
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleVerificationDecision(rec.id, 'REJECTED')}
                              className="px-3.5 py-1.5 rounded-xl border border-red-400/40 text-red-300 text-xs font-bold hover:bg-red-500/15 cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          rec.reviewer_note && (
                            <p className="text-xs text-slate-400">
                              <strong>Reviewer Note:</strong> {rec.reviewer_note}
                            </p>
                          )
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* BLOOD REQUESTS MANAGEMENT */}
            {section === 'REQUESTS' && (
              <section className="neo-glass-strong rounded-2xl p-6 space-y-4">
                <div className="flex flex-col gap-3">
                  <h2 className="text-lg font-bold text-white">
                    Emergency Blood Requests ({filteredRequests.length})
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={reqQuery}
                      onChange={(e) => setReqQuery(e.target.value)}
                      placeholder="Search code, hospital, patient..."
                      className={inputClass}
                    />
                    <select
                      aria-label="Filter requests by status"
                      value={reqStatusFilter}
                      onChange={(e) => setReqStatusFilter(e.target.value)}
                      className={inputClass}
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="PENDING">Pending</option>
                      <option value="SEARCHING_DONORS">Searching Donors</option>
                      <option value="DONOR_RESPONSE_RECEIVED">Donor Response Received</option>
                      <option value="CONTACT_ESTABLISHED">Contact Established</option>
                      <option value="COMPLETED">Completed</option>
                      <option value="CANCELLED">Cancelled</option>
                    </select>
                    <select
                      aria-label="Filter requests by urgency"
                      value={reqUrgencyFilter}
                      onChange={(e) => setReqUrgencyFilter(e.target.value)}
                      className={inputClass}
                    >
                      <option value="ALL">All Priorities</option>
                      <option value="CRITICAL">Critical</option>
                      <option value="URGENT">Urgent</option>
                      <option value="NORMAL">Normal</option>
                    </select>
                  </div>
                </div>

                {filteredRequests.length === 0 ? (
                  <p className="text-sm text-slate-400">No matching blood requests found.</p>
                ) : (
                  <div className="space-y-3">
                    {filteredRequests.map((r) => (
                      <div
                        key={r.id}
                        className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-cyan-300">
                              {r.request_code}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-red-600 text-white font-bold">
                              {r.required_blood_group} · {r.units_required}U
                            </span>
                            <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 font-bold">
                              {r.urgency}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-200 border border-cyan-400/30 font-semibold">
                              {r.status}
                            </span>
                          </div>
                          <p className="font-bold text-white mt-1.5">
                            {r.patient_identifier} · {r.hospital_name} ({r.hospital_area})
                          </p>
                          <p className="text-slate-400 mt-0.5">
                            Requester: {r.requester_name} ({r.requester_email}) · Notified:{' '}
                            {r.notified_count} · Accepted: {r.accepted_count}
                          </p>
                        </div>

                        {r.status !== 'COMPLETED' && r.status !== 'CANCELLED' && (
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleRequestStatus(r.id, 'COMPLETED')}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-500 cursor-pointer"
                            >
                              Complete
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleRequestStatus(r.id, 'CANCELLED')}
                              className="px-3 py-1.5 rounded-lg border border-red-400/40 text-red-300 font-bold hover:bg-red-500/15 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* HOSPITALS MANAGEMENT */}
            {section === 'HOSPITALS' && (
              <div className="space-y-6">
                <form
                  onSubmit={handleAddHospital}
                  className="neo-glass-strong rounded-2xl p-6 space-y-4"
                >
                  <h2 className="text-lg font-bold text-white">
                    Add Hospital to Karachi Directory
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <input
                      type="text"
                      required
                      value={newHospitalName}
                      onChange={(e) => setNewHospitalName(e.target.value)}
                      placeholder="Hospital Name *"
                      className={inputClass}
                    />
                    <select
                      aria-label="Hospital area"
                      value={newHospitalArea}
                      onChange={(e) => setNewHospitalArea(e.target.value)}
                      className={inputClass}
                    >
                      {KARACHI_AREAS.map((area) => (
                        <option key={area} value={area}>
                          {area}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      value={newHospitalAddress}
                      onChange={(e) => setNewHospitalAddress(e.target.value)}
                      placeholder="Street / Landmark Address *"
                      className={inputClass}
                    />
                    <input
                      type="text"
                      value={newHospitalPhone}
                      onChange={(e) => setNewHospitalPhone(e.target.value)}
                      placeholder="Hospital Contact Phone (Optional)"
                      className={inputClass}
                    />
                    <input
                      type="text"
                      value={newHospitalNote}
                      onChange={(e) => setNewHospitalNote(e.target.value)}
                      placeholder="Directory Note (Optional)"
                      className={`sm:col-span-2 ${inputClass}`}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex flex-wrap gap-4">
                      <label className="inline-flex items-center gap-2 font-semibold text-slate-300">
                        <input
                          type="checkbox"
                          checked={newHospitalHasBank}
                          onChange={(e) => setNewHospitalHasBank(e.target.checked)}
                          className="accent-cyan-400"
                        />
                        Reported to have Blood Bank
                      </label>
                      <label className="inline-flex items-center gap-2 font-semibold text-slate-300">
                        <input
                          type="checkbox"
                          checked={newHospitalVerified}
                          onChange={(e) => setNewHospitalVerified(e.target.checked)}
                          className="accent-cyan-400"
                        />
                        Admin Verified Blood Bank
                      </label>
                    </div>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-red-600 text-white font-bold hover:bg-red-500 neo-glow-red cursor-pointer"
                    >
                      Add Hospital
                    </button>
                  </div>
                </form>

                <section className="neo-glass rounded-2xl p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <h2 className="text-lg font-bold text-white">
                      Karachi Hospitals ({filteredHospitals.length})
                    </h2>
                    <input
                      type="text"
                      value={hospitalQuery}
                      onChange={(e) => setHospitalQuery(e.target.value)}
                      placeholder="Search hospitals..."
                      className={inputClass}
                    />
                  </div>
                  <div className="space-y-2.5">
                    {filteredHospitals.map((h) => (
                      <div
                        key={h.id}
                        className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-white text-sm">{h.name}</span>
                            <span
                              className={`px-2 py-0.5 rounded-full font-bold ${
                                h.blood_bank_verified === 1
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-amber-500/20 text-amber-200'
                              }`}
                            >
                              {h.blood_bank_verified === 1
                                ? 'Verified Blood Bank'
                                : 'Directory Reference Only'}
                            </span>
                          </div>
                          <p className="text-slate-300 mt-0.5">
                            {h.area} · {h.address} {h.contact_phone ? `· ${h.contact_phone}` : ''}
                          </p>
                          {h.directory_note && (
                            <p className="text-slate-400 mt-0.5">{h.directory_note}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleToggleHospitalVerified(h)}
                          className={`px-3 py-1.5 rounded-lg font-bold whitespace-nowrap cursor-pointer ${
                            h.blood_bank_verified === 1
                              ? 'border border-slate-700 text-slate-300 hover:bg-slate-800'
                              : 'bg-emerald-600 text-white hover:bg-emerald-500'
                          }`}
                        >
                          {h.blood_bank_verified === 1 ? 'Mark Unverified' : 'Verify Blood Bank'}
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {/* REPORTED ACCOUNTS */}
            {section === 'REPORTS' && (
              <section className="neo-glass-strong rounded-2xl p-6 space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-white">
                    Reported Accounts ({reports.length})
                  </h2>
                  <p className="text-xs text-slate-300 mt-1">
                    Review account safety reports submitted by users and take appropriate
                    moderation action.
                  </p>
                </div>

                {reports.length === 0 ? (
                  <p className="text-sm text-slate-400">
                    No reported accounts have been submitted.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {reports.map((rep) => (
                      <div
                        key={rep.id}
                        className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3 text-xs"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-white">
                              Reported: {rep.reported_name} ({rep.reported_role})
                            </p>
                            <p className="text-slate-400">
                              Reporter: {rep.reporter_name} · Reason:{' '}
                              <strong className="text-red-300">{rep.reason}</strong>
                            </p>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-bold self-start ${
                              rep.status === 'RESOLVED'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : rep.status === 'DISMISSED'
                                  ? 'bg-slate-800 text-slate-300'
                                  : 'bg-red-500/20 text-red-300'
                            }`}
                          >
                            {rep.status}
                          </span>
                        </div>

                        {rep.details && (
                          <p className="bg-slate-950/70 rounded-lg p-2.5 text-slate-200 border border-slate-800">
                            {rep.details}
                          </p>
                        )}

                        {rep.status === 'OPEN' || rep.status === 'UNDER_REVIEW' ? (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={reportNotes[rep.id] || ''}
                              onChange={(e) =>
                                setReportNotes((prev) => ({ ...prev, [rep.id]: e.target.value }))
                              }
                              placeholder="Resolution note..."
                              className={`w-full ${inputClass}`}
                            />
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <label className="inline-flex items-center gap-2 font-semibold text-red-300">
                                <input
                                  type="checkbox"
                                  checked={Boolean(deactivateOnResolve[rep.id])}
                                  onChange={(e) =>
                                    setDeactivateOnResolve((prev) => ({
                                      ...prev,
                                      [rep.id]: e.target.checked,
                                    }))
                                  }
                                  className="accent-red-500"
                                />
                                Also deactivate reported user on Resolve
                              </label>
                              <div className="flex flex-wrap gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void handleReportAction(rep.id, 'UNDER_REVIEW')}
                                  className="px-3 py-1.5 rounded-lg border border-amber-400/40 text-amber-200 font-bold hover:bg-amber-500/15 cursor-pointer"
                                >
                                  Under Review
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleReportAction(rep.id, 'RESOLVED')}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-500 cursor-pointer"
                                >
                                  Resolve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleReportAction(rep.id, 'DISMISSED')}
                                  className="px-3 py-1.5 rounded-lg border border-slate-700 text-slate-300 font-bold hover:bg-slate-800 cursor-pointer"
                                >
                                  <XCircle className="inline h-3.5 w-3.5 mr-1" />
                                  Dismiss
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          rep.resolution_note && (
                            <p className="text-slate-400">
                              <strong>Resolution Note:</strong> {rep.resolution_note}
                            </p>
                          )
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* ADMIN ACTIVITY LOGS */}
            {section === 'ACTIVITY' && (
              <section className="neo-glass-strong rounded-2xl p-6 space-y-4">
                <h2 className="text-lg font-bold text-white">
                  Administrator Audit Logs ({logs.length})
                </h2>
                {logs.length === 0 ? (
                  <p className="text-sm text-slate-400">No admin audit logs recorded yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400 uppercase">
                          <th className="py-2 pr-3">Timestamp</th>
                          <th className="py-2 pr-3">Administrator</th>
                          <th className="py-2 pr-3">Action</th>
                          <th className="py-2">Summary</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80">
                        {logs.map((l) => (
                          <tr key={l.id}>
                            <td className="py-2.5 pr-3 text-slate-400 whitespace-nowrap">
                              {new Date(l.created_at).toLocaleString()}
                            </td>
                            <td className="py-2.5 pr-3 font-semibold text-white">
                              {l.actor_name || 'System'}
                            </td>
                            <td className="py-2.5 pr-3">
                              <span className="px-2 py-0.5 rounded bg-slate-800 font-mono font-bold text-cyan-300">
                                {l.action}
                              </span>
                            </td>
                            <td className="py-2.5 text-slate-300">{l.summary}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            {/* ADMINISTRATIVE SETTINGS */}
            {section === 'SETTINGS' && (
              <form
                onSubmit={handleSaveSettings}
                className="neo-glass-strong rounded-2xl p-6 space-y-5"
              >
                <div>
                  <h2 className="text-lg font-bold text-white">Administrative Settings</h2>
                  <p className="text-xs text-slate-300 mt-1">
                    Configure operational defaults persisted in SQLite (`platform_settings`).
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <label
                      htmlFor="setting-dispatch-limit"
                      className="block text-xs font-bold text-slate-300 mb-1"
                    >
                      Auto-Notify Top Donors Limit
                    </label>
                    <input
                      id="setting-dispatch-limit"
                      type="number"
                      min={1}
                      max={25}
                      value={settings.auto_dispatch_limit}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, auto_dispatch_limit: e.target.value }))
                      }
                      className={`w-full py-2 ${inputClass}`}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="setting-reminder-days"
                      className="block text-xs font-bold text-slate-300 mb-1"
                    >
                      Default Availability Reminder (Days)
                    </label>
                    <input
                      id="setting-reminder-days"
                      type="number"
                      min={1}
                      max={90}
                      value={settings.default_availability_reminder_days}
                      onChange={(e) =>
                        setSettings((s) => ({
                          ...s,
                          default_availability_reminder_days: e.target.value,
                        }))
                      }
                      className={`w-full py-2 ${inputClass}`}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="setting-consent-policy"
                      className="block text-xs font-bold text-slate-300 mb-1"
                    >
                      Require Donor Consent Before Contact Sharing
                    </label>
                    <select
                      id="setting-consent-policy"
                      value={settings.require_consent_before_contact}
                      onChange={(e) =>
                        setSettings((s) => ({
                          ...s,
                          require_consent_before_contact: e.target.value,
                        }))
                      }
                      className={`w-full py-2 ${inputClass}`}
                    >
                      <option value="true">Required (Privacy Enforced)</option>
                      <option value="false">Optional</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="setting-notice"
                      className="block text-xs font-bold text-slate-300 mb-1"
                    >
                      Platform Operational Notice
                    </label>
                    <input
                      id="setting-notice"
                      type="text"
                      value={settings.maintenance_notice}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, maintenance_notice: e.target.value }))
                      }
                      placeholder="Optional notice banner..."
                      className={`w-full py-2 ${inputClass}`}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-red-600 text-white text-sm font-bold hover:bg-red-500 neo-glow-red cursor-pointer"
                >
                  Save Administrative Settings
                </button>
              </form>
            )}

            <MedicalNotice />
          </div>
        </div>
      </div>
    </div>
  );
}
