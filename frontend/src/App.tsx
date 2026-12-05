import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { LanguageProvider, useLanguage } from './context/LanguageContext.tsx';
import { ProtectedRoute } from './components/ProtectedRoute.tsx';
import { CinematicLoader } from './components/CinematicLoader.tsx';
import { NotificationToastCenter } from './components/NotificationToastCenter.tsx';
import { Navbar } from './components/Navbar.tsx';
import { Footer } from './components/Footer.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { EmergencyRequestPage } from './pages/EmergencyRequestPage.tsx';
import { DonorRegisterPage } from './pages/DonorRegisterPage.tsx';
import { DonorFinderPage } from './pages/DonorFinderPage.tsx';
import { KarachiMapPage } from './pages/KarachiMapPage.tsx';
import { HospitalsPage } from './pages/HospitalsPage.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { SignupPage } from './pages/SignupPage.tsx';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage.tsx';
import { DonorDashboardPage } from './pages/DonorDashboardPage.tsx';
import { RequesterDashboardPage } from './pages/RequesterDashboardPage.tsx';
import { AdminDashboardPage } from './pages/AdminDashboardPage.tsx';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

function AppShell() {
  const { t } = useLanguage();
  const { loading } = useAuth();
  const { pathname } = useLocation();

  return (
    <div className="min-h-screen flex flex-col bg-[#030712] text-slate-100 relative overflow-x-hidden">
      <CinematicLoader isAppReady={!loading} />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[130] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-red-600 focus:text-white focus:text-sm focus:font-bold"
      >
        {t.skipToContent}
      </a>
      <Navbar />
      <main id="main-content" key={pathname} className="flex-1 animate-neo-enter">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/request-blood" element={<EmergencyRequestPage />} />
          <Route path="/find-donors" element={<DonorFinderPage />} />
          <Route path="/map" element={<KarachiMapPage />} />
          <Route path="/hospitals" element={<HospitalsPage />} />
          <Route path="/register-donor" element={<DonorRegisterPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route
            path="/donor/dashboard"
            element={
              <ProtectedRoute allowedRoles={['DONOR']}>
                <DonorDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/requester/dashboard"
            element={
              <ProtectedRoute allowedRoles={['REQUESTER']}>
                <RequesterDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <NotificationToastCenter />
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter>
          <ScrollToTop />
          <AppShell />
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  );
}
