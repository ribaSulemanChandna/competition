import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Droplet,
  Menu,
  X,
  Siren,
  UserPlus,
  LogIn,
  LogOut,
  LayoutDashboard,
  Languages,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useLanguage } from '../context/LanguageContext.tsx';
import { getDashboardPathForRole } from '../lib/api.ts';
import { NotificationBell } from './NotificationBell.tsx';

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { lang, toggleLang, t } = useLanguage();

  const handleSectionClick = (hashId: string) => {
    setMobileOpen(false);
    if (location.pathname !== '/') {
      navigate('/');
      setTimeout(() => {
        document.getElementById(hashId)?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
      return;
    }
    document.getElementById(hashId)?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleLogout = async () => {
    setMobileOpen(false);
    await logout();
    navigate('/login');
  };

  const navLinkClass = (path: string) =>
    `relative py-1 transition-colors ${
      location.pathname === path
        ? 'text-cyan-300 font-semibold after:content-[""] after:absolute after:inset-x-0 after:-bottom-1 after:h-0.5 after:rounded-full after:bg-gradient-to-r after:from-red-500 after:to-cyan-400'
        : 'text-slate-300 hover:text-cyan-300'
    }`;

  return (
    <header className="sticky top-0 z-50 bg-[#040918]/85 backdrop-blur-xl border-b border-slate-800/80 shadow-[0_8px_32px_rgba(0,0,0,0.45)]">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-3">
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2 group min-w-0 shrink"
        >
          <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-gradient-to-br from-red-600 via-red-700 to-rose-900 text-white flex items-center justify-center neo-glow-red group-hover:scale-105 transition-transform border border-red-400/30 shrink-0">
            <Droplet className="h-4 w-4 sm:h-5 sm:w-5 fill-current" />
          </div>
          <div className="leading-tight min-w-0">
            <span className="block text-xs sm:text-sm xl:text-base font-bold tracking-tight text-white truncate">
              {t.brandName}
            </span>
            <span className="hidden sm:block text-[10px] font-semibold uppercase tracking-wider text-cyan-300/90 truncate">
              {t.heroBadge}
            </span>
          </div>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-3.5 xl:gap-5 text-xs xl:text-sm font-medium whitespace-nowrap"
        >
          <button
            type="button"
            onClick={() => handleSectionClick('how-it-works')}
            className="text-slate-300 hover:text-cyan-300 transition-colors cursor-pointer"
          >
            {t.navHowItWorks}
          </button>
          <button
            type="button"
            onClick={() => handleSectionClick('compatibility')}
            className="text-slate-300 hover:text-cyan-300 transition-colors cursor-pointer"
          >
            {t.navCompatibility}
          </button>
          <Link to="/find-donors" className={navLinkClass('/find-donors')}>
            {t.navFindDonors}
          </Link>
          <Link to="/map" className={navLinkClass('/map')}>
            {t.navKarachiMap}
          </Link>
          <Link to="/hospitals" className={navLinkClass('/hospitals')}>
            {t.navHospitals}
          </Link>
        </nav>

        <div className="hidden lg:flex items-center gap-1.5 xl:gap-2 whitespace-nowrap shrink-0">
          <button
            type="button"
            onClick={toggleLang}
            aria-label={lang === 'en' ? 'Switch interface to Urdu' : 'Switch interface to English'}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-bold border border-slate-700/80 bg-slate-900/70 text-slate-200 hover:border-cyan-400/60 hover:text-cyan-300 cursor-pointer transition-colors"
          >
            <Languages className="h-3.5 w-3.5 text-cyan-400" />
            {lang === 'en' ? 'اردو' : 'EN'}
          </button>

          {user ? (
            <>
              <NotificationBell />
              <Link
                to={getDashboardPathForRole(user.role)}
                className="inline-flex items-center gap-1.5 px-2.5 xl:px-3 py-2 rounded-xl text-xs font-semibold border border-slate-700/80 bg-slate-900/70 text-slate-100 hover:border-cyan-400/60 transition-colors"
              >
                <LayoutDashboard className="h-4 w-4 text-cyan-400" />
                <span>{user.fullName.split(' ')[0]}</span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-400/30">
                  {user.role}
                </span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-red-300 hover:bg-red-500/10 transition-colors cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden xl:inline">{t.navSignOut}</span>
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-200 hover:text-cyan-300 hover:bg-slate-800/70 transition-colors"
              >
                <LogIn className="h-4 w-4" />
                {t.navSignIn}
              </Link>
              <Link
                to="/signup"
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold border border-cyan-400/35 text-cyan-200 bg-cyan-500/10 hover:bg-cyan-500/20 transition-colors"
              >
                <UserPlus className="h-4 w-4" />
                {t.navSignUp}
              </Link>
            </>
          )}

          <Link
            to="/request-blood"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-red-600 to-rose-700 text-white hover:from-red-500 hover:to-rose-600 neo-glow-red neo-btn-magnetic border border-red-400/30"
          >
            <Siren className="h-4 w-4" />
            {t.navRequestBlood}
          </Link>
        </div>

        {/* Mobile & Tablet Bar */}
        <div className="lg:hidden flex items-center gap-1 sm:gap-1.5 shrink-0">
          {user && <NotificationBell />}
          <button
            type="button"
            onClick={toggleLang}
            aria-label="Toggle language"
            className="px-2 py-1.5 rounded-lg text-[11px] font-bold border border-slate-700 bg-slate-900/70 text-slate-200"
          >
            {lang === 'en' ? 'اردو' : 'EN'}
          </button>
          <Link
            to="/request-blood"
            onClick={() => setMobileOpen(false)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-red-600 text-white hover:bg-red-500 neo-glow-red whitespace-nowrap"
          >
            <Siren className="h-3.5 w-3.5" />
            Request
          </Link>
          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="p-1.5 rounded-xl text-slate-200 hover:bg-slate-800/80 transition-colors"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-800 bg-[#050b1d]/95 backdrop-blur-xl px-4 py-4 space-y-3 shadow-2xl">
          <div className="flex flex-col gap-1 text-sm font-medium text-slate-200">
            <button
              type="button"
              onClick={() => handleSectionClick('how-it-works')}
              className="text-start px-3 py-2 rounded-lg hover:bg-slate-800/70 hover:text-cyan-300"
            >
              {t.navHowItWorks}
            </button>
            <button
              type="button"
              onClick={() => handleSectionClick('compatibility')}
              className="text-start px-3 py-2 rounded-lg hover:bg-slate-800/70 hover:text-cyan-300"
            >
              {t.navCompatibility}
            </button>
            <Link
              to="/find-donors"
              onClick={() => setMobileOpen(false)}
              className="text-start px-3 py-2 rounded-lg hover:bg-slate-800/70 hover:text-cyan-300"
            >
              {t.navFindDonors}
            </Link>
            <Link
              to="/map"
              onClick={() => setMobileOpen(false)}
              className="text-start px-3 py-2 rounded-lg hover:bg-slate-800/70 hover:text-cyan-300"
            >
              {t.navKarachiMap}
            </Link>
            <Link
              to="/hospitals"
              onClick={() => setMobileOpen(false)}
              className="text-start px-3 py-2 rounded-lg hover:bg-slate-800/70 hover:text-cyan-300"
            >
              {t.navHospitals}
            </Link>
          </div>

          <div className="pt-2 border-t border-slate-800 flex flex-col gap-2">
            <Link
              to="/request-blood"
              onClick={() => setMobileOpen(false)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-red-600 text-white hover:bg-red-500 neo-glow-red"
            >
              <Siren className="h-4 w-4" />
              {t.navRequestBlood}
            </Link>
            {user ? (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to={getDashboardPathForRole(user.role)}
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold border border-cyan-400/40 text-cyan-200 bg-cyan-500/10"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Dashboard
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold border border-slate-700 text-slate-200"
                >
                  <LogOut className="h-4 w-4" />
                  {t.navSignOut}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/signup"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold border border-cyan-400/40 text-cyan-200 bg-cyan-500/10"
                >
                  <UserPlus className="h-4 w-4" />
                  {t.navSignUp}
                </Link>
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold border border-slate-700 text-slate-200"
                >
                  <LogIn className="h-4 w-4" />
                  {t.navSignIn}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
