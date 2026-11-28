import React, { useEffect, useState } from 'react';
import { I18nProvider, useI18n } from './i18n/I18nContext';
import { apiFetch, setAuthToken } from './lib/api';
import type {
  City,
  Company,
  JobCategory,
  PageRoute,
  Region,
  TrainingCourse,
  UserSession,
} from './types/forssati';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { OfflineIndicator } from './components/PWAWidgets';
import type { JobCardItem } from './components/UIPrimitives';
import { HomePage } from './features/public/HomePage';
import { PublicInfoPages } from './features/public/PublicInfoPages';
import { JobsPage } from './features/jobs/JobsPage';
import { JobDetailPage } from './features/jobs/JobDetailPage';
import { CompaniesPage, CompanyDetailPage } from './features/companies/CompaniesPages';
import { AcademyPage, CourseDetailPage } from './features/academy/AcademyPages';
import { GigPage } from './features/gigs/GigPage';
import { AIAssistantPage } from './features/ai/AIAssistantPage';
import { AuthPages } from './features/auth/AuthPages';
import { CandidateDashboard } from './features/dashboards/CandidateDashboard';
import { EmployerDashboard } from './features/dashboards/EmployerDashboard';
import { ProviderDashboard } from './features/dashboards/ProviderDashboard';
import { AdminDashboard } from './features/dashboards/AdminDashboard';

function ForssatiShell() {
  const { t } = useI18n();
  const [route, setRoute] = useState<PageRoute>('home');
  const [routeParam, setRouteParam] = useState<string>('');
  const [autoOpenApply, setAutoOpenApply] = useState(false);
  const [jobSearchInit, setJobSearchInit] = useState<{
    q?: string;
    categoryId?: string;
    cityId?: string;
    contractType?: string;
  }>({});

  const [user, setUser] = useState<UserSession | null>(null);
  const [regions, setRegions] = useState<Region[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [categories, setCategories] = useState<JobCategory[]>([]);
  const [stats, setStats] = useState({
    publishedJobs: 0,
    verifiedCompanies: 0,
    publishedCourses: 0,
    openGigs: 0,
  });

  const [latestJobs, setLatestJobs] = useState<JobCardItem[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [courses, setCourses] = useState<TrainingCourse[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const loadPublicData = async () => {
    try {
      const [meta, jobsRes, compRes, trainRes] = await Promise.all([
        apiFetch<{
          regions: Region[];
          cities: City[];
          categories: JobCategory[];
          stats: {
            publishedJobs: number;
            verifiedCompanies: number;
            publishedCourses: number;
            openGigs: number;
          };
        }>('/api/meta'),
        apiFetch<{ items: JobCardItem[] }>('/api/jobs?pageSize=6'),
        apiFetch<{ items: Company[] }>('/api/companies'),
        apiFetch<{ items: TrainingCourse[] }>('/api/training'),
      ]);
      setRegions(meta.regions);
      setCities(meta.cities);
      setCategories(meta.categories);
      setStats(meta.stats);
      setLatestJobs(jobsRes.items);
      setCompanies(compRes.items);
      setCourses(trainRes.items);
    } catch {
      // Keep graceful UI if offline
    }
  };

  useEffect(() => {
    loadPublicData();
  }, []);

  const navigate = (nextRoute: PageRoute, param = '') => {
    if (nextRoute === 'jobs' && param === 'clear') {
      setJobSearchInit({});
    }
    if (nextRoute !== 'job-detail') {
      setAutoOpenApply(false);
    }
    setRoute(nextRoute);
    setRouteParam(param);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleApplyFromCard = (jobId: string) => {
    if (!user) {
      navigate('signin');
      return;
    }
    setAutoOpenApply(true);
    setRoute('job-detail');
    setRouteParam(jobId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAuthSuccess = (authedUser: UserSession) => {
    setUser(authedUser);
    loadPublicData();
    if (
      authedUser.roles.includes('super_admin') ||
      authedUser.roles.includes('admin') ||
      authedUser.roles.includes('moderator')
    ) {
      navigate('admin-dashboard');
    } else if (authedUser.roles.includes('employer') || authedUser.roles.includes('recruiter')) {
      navigate('employer-dashboard');
    } else if (authedUser.roles.includes('training_provider')) {
      navigate('provider-dashboard');
    } else {
      navigate('candidate-dashboard');
    }
  };

  const handleSignOut = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setAuthToken(null);
    setUser(null);
    navigate('home');
  };

  const handleToggleSaveJob = async (jobId: string) => {
    if (!user) {
      navigate('signin');
      return;
    }
    const res = await apiFetch<{ saved: boolean }>(`/api/jobs/${jobId}/save`, { method: 'POST' });
    setLatestJobs((prev) =>
      prev.map((j) => (j.id === jobId ? { ...j, isSaved: res.saved } : j))
    );
    notify(res.saved ? t('common.saved') : 'Removed from saved');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA] text-[#101D33]">
      <Navbar
        currentRoute={route}
        onNavigate={navigate}
        user={user}
        onSignOut={handleSignOut}
      />

      <main className="flex-1">
        {route === 'home' && (
          <HomePage
            categories={categories}
            cities={cities}
            latestJobs={latestJobs}
            companies={companies}
            courses={courses}
            stats={stats}
            onSearchJobs={(filters) => {
              setJobSearchInit(filters);
              navigate('jobs');
            }}
            onNavigate={navigate}
            onApplyJob={handleApplyFromCard}
            onToggleSaveJob={handleToggleSaveJob}
          />
        )}

        {route === 'jobs' && (
          <JobsPage
            categories={categories}
            regions={regions}
            cities={cities}
            initialFilters={jobSearchInit}
            onNavigate={navigate}
            onApplyJob={handleApplyFromCard}
            onToggleSaveJob={handleToggleSaveJob}
          />
        )}

        {route === 'job-detail' && routeParam && (
          <JobDetailPage
            jobId={routeParam}
            user={user}
            autoOpenApply={autoOpenApply}
            onNavigate={navigate}
            onNotify={notify}
          />
        )}

        {route === 'companies' && <CompaniesPage onNavigate={navigate} />}

        {route === 'company-detail' && routeParam && (
          <CompanyDetailPage companyId={routeParam} onNavigate={navigate} />
        )}

        {route === 'academy' && <AcademyPage onNavigate={navigate} />}

        {route === 'course-detail' && routeParam && (
          <CourseDetailPage
            courseId={routeParam}
            user={user}
            onNavigate={(r) => navigate(r)}
            onNotify={notify}
          />
        )}

        {route === 'gigs' && (
          <GigPage
            cities={cities}
            user={user}
            onNavigate={(r) => navigate(r)}
            onNotify={notify}
          />
        )}

        {route === 'ai' && <AIAssistantPage />}

        {(route === 'about' ||
          route === 'contact' ||
          route === 'faq' ||
          route === 'privacy' ||
          route === 'terms' ||
          route === 'cookies' ||
          route === 'safety') && <PublicInfoPages route={route} onNavigate={navigate} />}

        {(route === 'signin' ||
          route === 'signup' ||
          route === 'verify-email' ||
          route === 'reset-password') && (
          <AuthPages
            mode={route}
            defaultRole={
              routeParam === 'employer' || routeParam === 'training_provider'
                ? routeParam
                : 'candidate'
            }
            onAuthSuccess={handleAuthSuccess}
            onNavigate={(r) => navigate(r)}
            onNotify={notify}
          />
        )}

        {route === 'candidate-dashboard' && user && (
          <CandidateDashboard
            user={user}
            regions={regions}
            cities={cities}
            onNavigate={navigate}
            onNotify={notify}
            onAccountDeleted={() => {
              setAuthToken(null);
              setUser(null);
              notify('Account deletion requested and sessions closed.');
              navigate('home');
            }}
          />
        )}

        {route === 'employer-dashboard' && user && (
          <EmployerDashboard
            user={user}
            categories={categories}
            regions={regions}
            cities={cities}
            onNotify={notify}
          />
        )}

        {route === 'provider-dashboard' && user && (
          <ProviderDashboard cities={cities} onNotify={notify} />
        )}

        {route === 'admin-dashboard' && user && (
          <AdminDashboard user={user} onNotify={notify} />
        )}
      </main>

      <Footer onNavigate={(r) => navigate(r)} />
      <OfflineIndicator />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 end-4 z-50 flex items-center gap-3 rounded-xl bg-[#101D33] text-white px-4 py-3 text-xs font-semibold shadow-xl border border-slate-700"
        >
          <span className="w-1.5 h-4 rounded-full bg-[#12B8A6]" aria-hidden="true" />
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-white ms-1"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <ForssatiShell />
    </I18nProvider>
  );
}
