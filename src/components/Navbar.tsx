import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { Locale, PageRoute, UserSession } from '../types/forssati';
import { PWAInstallButton } from './PWAWidgets';

interface NavbarProps {
  currentRoute: PageRoute;
  onNavigate: (route: PageRoute, param?: string) => void;
  user: UserSession | null;
  onSignOut: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentRoute,
  onNavigate,
  user,
  onSignOut,
}) => {
  const { locale, setLocale, t } = useI18n();
  const [mobileOpen, setMobileOpen] = useState(false);

  const dashboardRoute: PageRoute = (() => {
    if (!user) return 'signin';
    if (user.roles.includes('super_admin') || user.roles.includes('admin') || user.roles.includes('moderator')) {
      return 'admin-dashboard';
    }
    if (user.roles.includes('employer') || user.roles.includes('recruiter')) {
      return 'employer-dashboard';
    }
    if (user.roles.includes('training_provider')) {
      return 'provider-dashboard';
    }
    return 'candidate-dashboard';
  })();

  const navItems: Array<{ route: PageRoute; label: string }> = [
    { route: 'jobs', label: t('nav.jobs') },
    { route: 'gigs', label: t('nav.gigs') },
    { route: 'academy', label: t('nav.academy') },
    { route: 'companies', label: t('nav.companies') },
    { route: 'ai', label: t('nav.ai') },
  ];

  const handleNav = (route: PageRoute) => {
    setMobileOpen(false);
    onNavigate(route, route === 'jobs' ? 'clear' : '');
  };

  const isRouteActive = (itemRoute: PageRoute) => {
    if (currentRoute === itemRoute) return true;
    if (itemRoute === 'jobs' && currentRoute === 'job-detail') return true;
    if (itemRoute === 'companies' && currentRoute === 'company-detail') return true;
    if (itemRoute === 'academy' && currentRoute === 'course-detail') return true;
    return false;
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="inline-flex items-center gap-2.5 text-[#101D33] font-bold text-lg tracking-tight whitespace-nowrap shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12B8A6]"
        >
          <svg
            width="30"
            height="30"
            viewBox="0 0 512 512"
            fill="none"
            aria-hidden="true"
            className="shrink-0 rounded-lg"
          >
            <rect width="512" height="512" rx="112" fill="#101D33" />
            <path
              d="M136 168C136 150.327 150.327 136 168 136H344C361.673 136 376 150.327 376 168V204H208V244H324V304H208V376H136V168Z"
              fill="#FFFFFF"
            />
            <circle cx="336" cy="336" r="44" fill="#12B8A6" />
          </svg>
          <span className="hidden sm:inline">{locale === 'ar' ? 'فرصتي · FORSSATI' : 'FORSSATI · فرصتي'}</span>
          <span className="sm:hidden">{locale === 'ar' ? 'فرصتي' : 'FORSSATI'}</span>
        </button>

        {/* Zone 2: 5 concise single-line text links */}
        <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#64748B]">
          {navItems.map((item) => {
            const active = isRouteActive(item.route);
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                aria-current={active ? 'page' : undefined}
                className={`py-1.5 whitespace-nowrap shrink-0 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#12B8A6] ${
                  active
                    ? 'border-[#12B8A6] text-[#101D33] font-semibold'
                    : 'border-transparent hover:text-[#101D33] hover:border-[#E2E8F0]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Language Switch + Primary Action */}
        <div className="hidden lg:flex items-center gap-3 shrink-0">
          <div className="inline-flex items-center rounded-lg bg-[#F5F7FA] p-0.5 border border-[#E2E8F0]" role="group" aria-label="Language selector">
            {(['ar', 'fr', 'en'] as Locale[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLocale(code)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#12B8A6] ${
                  locale === code
                    ? 'bg-white text-[#101D33] shadow-xs'
                    : 'text-[#64748B] hover:text-[#101D33]'
                }`}
              >
                {code === 'ar' ? 'عربي' : code.toUpperCase()}
              </button>
            ))}
          </div>

          <PWAInstallButton />

          {user ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleNav(dashboardRoute)}
                className="px-4 py-2 rounded-lg bg-[#101D33] text-white text-xs font-semibold hover:bg-[#1A2D4D] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12B8A6]"
              >
                {t('nav.dashboard')}
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="px-3.5 py-2 rounded-lg border border-[#E2E8F0] text-xs font-medium text-[#101D33] hover:bg-[#F5F7FA] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12B8A6]"
              >
                {t('nav.signOut')}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('signin')}
              className="px-4 py-2 rounded-lg bg-[#101D33] text-white text-xs font-semibold hover:bg-[#1A2D4D] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12B8A6]"
            >
              {t('nav.signIn')}
            </button>
          )}
        </div>

        {/* Mobile menu trigger */}
        <div className="flex lg:hidden items-center gap-2 shrink-0">
          <div className="inline-flex items-center rounded-lg bg-[#F5F7FA] p-0.5 border border-[#E2E8F0] shrink-0" role="group" aria-label="Mobile language selector">
            {(['ar', 'fr', 'en'] as Locale[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLocale(code)}
                className={`px-2 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap min-h-[36px] ${
                  locale === code ? 'bg-white text-[#101D33] shadow-xs' : 'text-[#64748B]'
                }`}
              >
                {code === 'ar' ? 'ع' : code.toUpperCase()}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="p-2 rounded-lg border border-[#E2E8F0] text-[#101D33] hover:bg-[#F5F7FA] min-w-[44px] min-h-[44px] flex items-center justify-center"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-[#E2E8F0] bg-white px-4 py-4 space-y-1.5 shadow-lg">
          {navItems.map((item) => {
            const active = isRouteActive(item.route);
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                aria-current={active ? 'page' : undefined}
                className={`block w-full text-start px-3.5 py-3 rounded-lg text-sm font-medium min-h-[44px] ${
                  active
                    ? 'bg-[#F5F7FA] text-[#101D33] font-semibold'
                    : 'text-[#64748B] hover:bg-[#F5F7FA] hover:text-[#101D33]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="pt-3 mt-2 border-t border-slate-100 flex flex-col gap-2">
            <PWAInstallButton />
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => handleNav(dashboardRoute)}
                  className="w-full py-3 rounded-lg bg-[#101D33] text-white text-sm font-semibold min-h-[44px]"
                >
                  {t('nav.dashboard')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onSignOut();
                  }}
                  className="w-full py-3 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 min-h-[44px]"
                >
                  {t('nav.signOut')}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => handleNav('signin')}
                className="w-full py-3 rounded-lg bg-[#101D33] text-white text-sm font-semibold min-h-[44px]"
              >
                {t('nav.signIn')}
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
