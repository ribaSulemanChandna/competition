import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  LogOut,
  HeartHandshake,
  UserCheck,
  Shield,
  CheckCircle2,
  XCircle,
  FileCheck2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch, type UserRole } from '../lib/api.ts';

interface ProtectedAreaResponse {
  ok: true;
  area: UserRole;
  message: string;
  summary?: {
    totalUsers: number;
    totalDonors: number;
    totalRequests: number;
  };
}

interface PendingVerificationRow {
  id: number;
  donor_user_id: number;
  document_type: string;
  reference_note: string;
  status: string;
  reviewer_note: string | null;
  created_at: string;
  donor_name: string;
  donor_email: string;
  blood_group: string;
  area: string;
}

export function RoleDashboardPage({ expectedRole }: { expectedRole: UserRole }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [areaData, setAreaData] = useState<ProtectedAreaResponse | null>(null);
  const [verifications, setVerifications] = useState<PendingVerificationRow[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(() => {
    const endpoint =
      expectedRole === 'DONOR'
        ? '/api/protected/donor-area'
        : expectedRole === 'REQUESTER'
          ? '/api/protected/requester-area'
          : '/api/protected/admin-area';

    apiFetch<ProtectedAreaResponse>(endpoint)
      .then((data) => setAreaData(data))
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Unable to verify protected endpoint')
      );

    if (expectedRole === 'ADMIN') {
      apiFetch<{ ok: true; records: PendingVerificationRow[] }>('/api/verification/pending')
        .then((res) => setVerifications(res.records))
        .catch(() => {});
    }
  }, [expectedRole]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleReviewVerification = async (
    recordId: number,
    decision: 'APPROVED' | 'REJECTED'
  ) => {
    setFeedback(null);
    setError(null);
    try {
      await apiFetch(`/api/verification/${recordId}/review`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          reviewerNote:
            decision === 'APPROVED'
              ? 'Reviewed by administrator'
              : 'Insufficient reference details',
        }),
      });
      setFeedback(`Verification record #${recordId} marked ${decision}.`);
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to review verification.');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  if (!user) return null;

  const Icon =
    expectedRole === 'DONOR'
      ? HeartHandshake
      : expectedRole === 'REQUESTER'
        ? UserCheck
        : Shield;

  return (
    <section className="py-10 sm:py-14 bg-slate-50/70 min-h-[70vh]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-2xl bg-red-700 text-white flex items-center justify-center">
              <Icon className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                  {expectedRole === 'DONOR'
                    ? 'Donor Dashboard'
                    : expectedRole === 'REQUESTER'
                      ? 'Patient / Requester Dashboard'
                      : 'Administrator Dashboard'}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-800">
                  {user.role}
                </span>
              </div>
              <p className="text-sm text-slate-600 mt-0.5">
                Signed in as <strong>{user.fullName}</strong> ({user.email})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border border-slate-300 text-slate-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>

        {feedback && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-900">
            {feedback}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
              <span>Backend RBAC &amp; Session Status</span>
            </div>
            {areaData ? (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-900 space-y-2">
                <p className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                  {areaData.message}
                </p>
                {areaData.summary && (
                  <p className="text-xs text-emerald-800">
                    SQLite Totals — Users: {areaData.summary.totalUsers} · Donor Profiles:{' '}
                    {areaData.summary.totalDonors} · Requests: {areaData.summary.totalRequests}
                  </p>
                )}
              </div>
            ) : error ? (
              <p className="text-sm text-red-700">{error}</p>
            ) : (
              <p className="text-sm text-slate-500">Checking backend authorization...</p>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
            <h2 className="font-bold text-slate-900">Quick Navigation</h2>
            <p className="text-sm text-slate-600">
              Full Admin analytics, user management, and hospital management expand in Stage 9.
            </p>
            <div className="pt-2 flex flex-wrap gap-2">
              <Link
                to="/map"
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-red-700 text-white hover:bg-red-800"
              >
                Karachi Map
              </Link>
              <Link
                to="/hospitals"
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                Hospital Directory
              </Link>
            </div>
          </div>
        </div>

        {/* Admin Donor Verification Queue */}
        {expectedRole === 'ADMIN' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileCheck2 className="h-5 w-5 text-red-700" />
              Admin Donor Verification Queue
            </h2>
            {verifications.length === 0 ? (
              <p className="text-sm text-slate-600">
                No donor verification submissions found yet.
              </p>
            ) : (
              <div className="space-y-3">
                {verifications.map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
                  >
                    <div className="space-y-1">
                      <p className="font-bold text-slate-900">
                        {rec.donor_name} ({rec.blood_group}) · {rec.area}
                      </p>
                      <p className="text-slate-600">
                        <strong>{rec.document_type}:</strong> {rec.reference_note}
                      </p>
                      <p className="text-xs text-slate-500">
                        Status: <strong>{rec.status}</strong> · Submitted {rec.created_at}
                      </p>
                    </div>
                    {rec.status === 'PENDING' && (
                      <div className="flex gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleReviewVerification(rec.id, 'APPROVED')}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReviewVerification(rec.id, 'REJECTED')}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
