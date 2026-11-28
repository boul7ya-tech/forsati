import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  Building2,
  Calendar,
  Download,
  FileCheck2,
  LayoutDashboard,
  Plus,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { apiFetch, downloadProtectedFile } from '../../lib/api';
import { useI18n } from '../../i18n/I18nContext';
import type { City, JobCategory, Locale, Region, UserSession } from '../../types/forssati';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Input,
  LoadingRows,
  Modal,
  SearchField,
  Select,
  StatusLabel,
  formatDateLabel,
} from '../../components/UIPrimitives';

interface EmployerDashboardProps {
  user: UserSession;
  categories: JobCategory[];
  regions: Region[];
  cities: City[];
  onNotify: (msg: string) => void;
}

type EmpTab = 'overview' | 'jobs' | 'applications' | 'candidates' | 'company' | 'verification';

const PIPELINE_STAGES = [
  'submitted',
  'under_review',
  'shortlisted',
  'interview_scheduled',
  'offer_extended',
  'rejected',
] as const;

function tr(locale: Locale, ar: string, fr: string, en: string): string {
  return locale === 'ar' ? ar : locale === 'fr' ? fr : en;
}

function stageLabel(stage: string, locale: Locale): string {
  const map: Record<string, [string, string, string]> = {
    submitted: ['جديد', 'Reçue', 'Submitted'],
    under_review: ['قيد المراجعة', 'En examen', 'Under Review'],
    shortlisted: ['القائمة المختصرة', 'Présélection', 'Shortlisted'],
    interview_scheduled: ['مقابلة', 'Entretien', 'Interview'],
    offer_extended: ['عرض عمل', 'Offre', 'Offer'],
    rejected: ['مرفوض', 'Refusée', 'Rejected'],
    withdrawn: ['مسحوب', 'Retirée', 'Withdrawn'],
  };
  const found = map[stage];
  return found ? tr(locale, found[0], found[1], found[2]) : stage;
}

export const EmployerDashboard: React.FC<EmployerDashboardProps> = ({
  user,
  categories,
  regions,
  cities,
  onNotify,
}) => {
  const { locale, t, pickLocalized } = useI18n();
  const [tab, setTab] = useState<EmpTab>('overview');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [data, setData] = useState<Record<string, unknown> | null>(null);

  // New Job form
  const [titleAr, setTitleAr] = useState('');
  const [titleFr, setTitleFr] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [desc, setDesc] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || 'cat-tech');
  const [regionId, setRegionId] = useState(regions[0]?.id || 'reg-casa-settat');
  const [cityId, setCityId] = useState(cities[0]?.id || 'city-casablanca');
  const [contractType, setContractType] = useState('full_time');
  const [isRemote, setIsRemote] = useState(false);
  const [expYearsMin, setExpYearsMin] = useState('1');
  const [salaryMin, setSalaryMin] = useState('8000');
  const [salaryMax, setSalaryMax] = useState('14000');
  const [skillsCsv, setSkillsCsv] = useState('React, TypeScript, SQL');
  const [publishingJob, setPublishingJob] = useState(false);

  // Company profile form
  const [compName, setCompName] = useState('');
  const [compSector, setCompSector] = useState('');
  const [compRegionId, setCompRegionId] = useState(regions[0]?.id || 'reg-casa-settat');
  const [compCityId, setCompCityId] = useState(cities[0]?.id || 'city-casablanca');
  const [compWebsite, setCompWebsite] = useState('');
  const [compSize, setCompSize] = useState('10-50');
  const [compDescAr, setCompDescAr] = useState('');
  const [compDescFr, setCompDescFr] = useState('');
  const [compDescEn, setCompDescEn] = useState('');
  const [savingCompany, setSavingCompany] = useState(false);

  // Verification form
  const [iceNumber, setIceNumber] = useState('');
  const [rcNumber, setRcNumber] = useState('');
  const [verifNotes, setVerifNotes] = useState('');
  const [submittingVerif, setSubmittingVerif] = useState(false);

  // Candidate Search
  const [candQuery, setCandQuery] = useState('');
  const [publicCandidates, setPublicCandidates] = useState<Array<Record<string, unknown>>>([]);

  // Application filtering & Modals
  const [appStatusFilter, setAppStatusFilter] = useState('all');
  const [interviewAppId, setInterviewAppId] = useState<string | null>(null);
  const [scheduledAt, setScheduledAt] = useState('2026-12-10 10:00');
  const [ivMode, setIvMode] = useState<'video' | 'in_person' | 'phone'>('video');
  const [ivLink, setIvLink] = useState('https://meet.example.com/interview');
  const [ivNotes, setIvNotes] = useState('');

  // Confirmations
  const [expireJobTarget, setExpireJobTarget] = useState<string | null>(null);
  const [rejectAppTarget, setRejectAppTarget] = useState<string | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await apiFetch<Record<string, unknown>>('/api/employer/dashboard');
      setData(res);
      const comp = (res.company as Record<string, unknown>) || {};
      setIceNumber(String(comp.ice_number || ''));
      setRcNumber(String(comp.rc_number || ''));
      setCompName(String(comp.name || ''));
      setCompSector(String(comp.sector || ''));
      setCompRegionId(String(comp.region_id || regions[0]?.id || 'reg-casa-settat'));
      setCompCityId(String(comp.city_id || cities[0]?.id || 'city-casablanca'));
      setCompWebsite(String(comp.website || ''));
      setCompSize(String(comp.employee_count || '10-50'));
      setCompDescAr(String(comp.description_ar || ''));
      setCompDescFr(String(comp.description_fr || ''));
      setCompDescEn(String(comp.description_en || ''));
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : tr(locale, 'تعذر تحميل لوحة المشغل.', 'Impossible de charger l’espace employeur.', 'Unable to load employer dashboard.')
      );
    } finally {
      setLoading(false);
    }
  };

  const searchCandidates = async () => {
    try {
      const res = await apiFetch<{ items: Array<Record<string, unknown>> }>(
        `/api/employer/candidates?q=${encodeURIComponent(candQuery)}`
      );
      setPublicCandidates(res.items);
    } catch {
      // ignore initial search failure if user lacks permission
    }
  };

  useEffect(() => {
    load();
    searchCandidates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);

  const handlePublishJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setPublishingJob(true);
    try {
      const res = await apiFetch<{ status: string }>('/api/employer/jobs', {
        method: 'POST',
        body: JSON.stringify({
          titleAr: titleAr || titleFr || titleEn,
          titleFr: titleFr || titleEn || titleAr,
          titleEn: titleEn || titleFr || titleAr,
          descriptionAr: desc,
          descriptionFr: desc,
          descriptionEn: desc,
          categoryId,
          regionId,
          cityId,
          contractType,
          isRemote,
          experienceYearsMin: Number(expYearsMin || 0),
          salaryMinMad: salaryMin ? Number(salaryMin) : null,
          salaryMaxMad: salaryMax ? Number(salaryMax) : null,
          expiresAt: '2027-06-30',
          skills: skillsCsv.split(',').map((s) => s.trim()).filter(Boolean),
        }),
      });
      onNotify(
        tr(
          locale,
          `تم إرسال عرض العمل (${res.status}).`,
          `Offre soumise (${res.status}).`,
          `Job submitted (${res.status}).`
        )
      );
      setTitleAr('');
      setTitleFr('');
      setTitleEn('');
      setDesc('');
      await load();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to publish job');
    } finally {
      setPublishingJob(false);
    }
  };

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCompany(true);
    try {
      await apiFetch('/api/employer/company', {
        method: 'PUT',
        body: JSON.stringify({
          name: compName,
          sector: compSector,
          regionId: compRegionId,
          cityId: compCityId,
          website: compWebsite || null,
          employeeCount: compSize || null,
          descriptionAr: compDescAr,
          descriptionFr: compDescFr,
          descriptionEn: compDescEn,
        }),
      });
      onNotify(tr(locale, 'تم تحديث ملف الشركة بنجاح.', 'Profil entreprise enregistré.', 'Company profile updated.'));
      await load();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save company profile');
    } finally {
      setSavingCompany(false);
    }
  };

  const handleSubmitVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingVerif(true);
    try {
      await apiFetch('/api/employer/verification', {
        method: 'POST',
        body: JSON.stringify({ iceNumber, rcNumber, notes: verifNotes }),
      });
      onNotify(
        tr(
          locale,
          'تم إرسال ملف التوثيق للمراجعة الإدارية.',
          'Dossier de vérification soumis pour validation.',
          'Verification dossier submitted for moderator review.'
        )
      );
      setVerifNotes('');
      await load();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error');
    } finally {
      setSubmittingVerif(false);
    }
  };

  const handleUpdateAppStatus = async (appId: string, status: string, isShortlisted?: boolean) => {
    try {
      await apiFetch(`/api/employer/applications/${appId}/status`, {
        method: 'POST',
        body: JSON.stringify({ status, isShortlisted, note: `Employer marked ${status}` }),
      });
      onNotify(tr(locale, 'تم تحديث حالة الترشيح.', 'Statut mis à jour.', `Application updated to ${status}`));
      await load();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error updating application');
    }
  };

  const handleConfirmRejectApp = async () => {
    if (!rejectAppTarget) return;
    setConfirmLoading(true);
    try {
      await handleUpdateAppStatus(rejectAppTarget, 'rejected', false);
      setRejectAppTarget(null);
    } finally {
      setConfirmLoading(false);
    }
  };

  const handleConfirmExpireJob = async () => {
    if (!expireJobTarget) return;
    setConfirmLoading(true);
    try {
      await apiFetch(`/api/employer/jobs/${expireJobTarget}/expire`, { method: 'POST' });
      onNotify(tr(locale, 'تم إغلاق عرض العمل.', 'Offre clôturée.', 'Job marked expired.'));
      setExpireJobTarget(null);
      await load();
    } finally {
      setConfirmLoading(false);
    }
  };

  const handleScheduleInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!interviewAppId) return;
    try {
      await apiFetch(`/api/employer/applications/${interviewAppId}/interview`, {
        method: 'POST',
        body: JSON.stringify({ scheduledAt, mode: ivMode, locationOrLink: ivLink, notes: ivNotes }),
      });
      setInterviewAppId(null);
      setIvNotes('');
      onNotify(tr(locale, 'تمت برمجة المقابلة وإشعار المترشح.', 'Entretien planifié et candidat notifié.', 'Interview scheduled and candidate notified.'));
      await load();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to schedule interview');
    }
  };

  if (loading) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8">
        <LoadingRows count={4} />
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8">
        <ErrorState message={loadError || 'Unable to load employer workspace.'} onRetry={load} />
      </div>
    );
  }

  const company = (data.company as Record<string, unknown>) || {};
  const jobs = (data.jobs as Array<Record<string, unknown>>) || [];
  const applications = (data.applications as Array<Record<string, unknown>>) || [];
  const verifications = (data.verifications as Array<Record<string, unknown>>) || [];

  const publishedCount = jobs.filter((j) => j.status === 'published').length;
  const shortlistedCount = applications.filter((a) => Boolean(a.is_shortlisted) || a.status === 'shortlisted').length;
  const interviewCount = applications.filter((a) => a.status === 'interview_scheduled').length;

  const filteredApplications =
    appStatusFilter === 'all'
      ? applications
      : applications.filter((a) => String(a.status) === appStatusFilter);

  const empTabs: Array<{ id: EmpTab; label: string; count?: number; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: tr(locale, 'نظرة عامة والتحليلات', 'Vue générale & Analytique', 'Overview & Analytics'), icon: LayoutDashboard },
    { id: 'jobs', label: tr(locale, 'إدارة العروض', 'Gérer les offres', 'Manage Jobs'), count: jobs.length, icon: Briefcase },
    { id: 'applications', label: tr(locale, 'الترشيحات', 'Candidatures', 'Applications'), count: applications.length, icon: Users },
    { id: 'candidates', label: tr(locale, 'البحث عن الكفاءات', 'Recherche de talents', 'Talent Search'), icon: Search },
    { id: 'company', label: tr(locale, 'ملف الشركة', 'Profil entreprise', 'Company Profile'), icon: Building2 },
    { id: 'verification', label: tr(locale, 'توثيق الشركة', 'Vérification ICE/RC', 'Verification'), icon: ShieldCheck },
  ];

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Mobile Header + Tabs */}
      <div className="lg:hidden space-y-3">
        <Card className="p-4 flex items-center justify-between gap-3">
          <p className="text-sm font-bold text-[#101D33] truncate">{String(company.name || user.fullName)}</p>
          <StatusLabel
            tone={company.verified ? 'success' : 'warning'}
            label={company.verified ? t('common.verified') : String(company.verification_status || 'unverified')}
          />
        </Card>
        <nav aria-label="Employer dashboard tabs" className="flex overflow-x-auto gap-1.5 pb-1">
          {empTabs.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`shrink-0 inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  tab === item.id
                    ? 'bg-[#101D33] text-white'
                    : 'bg-white border border-[#E2E8F0] text-[#101D33] hover:bg-[#F5F7FA]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
                {item.count !== undefined && (
                  <span className="font-mono tabular-nums text-[11px] opacity-80">({item.count})</span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:block lg:col-span-3 lg:sticky lg:top-20 rounded-xl border border-[#E2E8F0] bg-white p-3.5 space-y-2">
        <div className="px-3 py-3 border-b border-[#E2E8F0] mb-1 space-y-1.5">
          <p className="text-sm font-bold text-[#101D33] truncate">{String(company.name || user.fullName)}</p>
          <p className="text-xs text-[#64748B] truncate">{String(company.sector || '')}</p>
          <StatusLabel
            tone={company.verified ? 'success' : 'warning'}
            label={company.verified ? tr(locale, 'شركة موثقة', 'Entreprise vérifiée', 'Verified Company') : String(company.verification_status || 'unverified')}
          />
        </div>
        <nav aria-label="Employer navigation" className="space-y-0.5">
          {empTabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center justify-between gap-2 text-start min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  active ? 'bg-[#101D33] text-white' : 'text-[#101D33] hover:bg-[#F5F7FA]'
                }`}
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#12B8A6]' : 'text-[#64748B]'}`} aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span className={`font-mono tabular-nums text-[11px] px-1.5 py-0.5 rounded ${active ? 'bg-white/15 text-white' : 'bg-[#F5F7FA] text-[#64748B]'}`}>
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content */}
      <div className="lg:col-span-9 space-y-6">
        {/* Welcome Banner */}
        <Card className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#0D9488]">
              {tr(locale, 'بوابة التوظيف والمشغلين', 'Portail Recruteur', 'Recruitment Workspace')}
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-[#101D33]">
              {String(company.name || tr(locale, 'لوحة تحكم المشغل', 'Espace Employeur', 'Employer Dashboard'))}
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B]">
              {tr(
                locale,
                'أدر عروض العمل، تتبع مسار المترشحين، وبرمج المقابلات بسهولة.',
                'Publiez vos offres, pilotez le pipeline candidats et planifiez vos entretiens.',
                'Manage active job listings, review candidate pipelines, and schedule interviews.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            {!company.verified && (
              <Button variant="secondary" size="sm" onClick={() => setTab('verification')}>
                {tr(locale, 'توثيق الشركة', 'Vérifier l’entreprise', 'Verify Company')}
              </Button>
            )}
            <Button variant="teal" size="sm" onClick={() => setTab('jobs')}>
              <Plus className="w-4 h-4" />
              <span>{tr(locale, 'نشر عرض عمل', 'Publier une offre', 'Post New Job')}</span>
            </Button>
          </div>
        </Card>

        {tab === 'overview' && (
          <div className="space-y-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <Card className="p-4">
                <p className="text-xs text-[#64748B]">{tr(locale, 'العروض المنشورة', 'Offres publiées', 'Published / Total')}</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#101D33] mt-1">
                  {publishedCount} / {jobs.length}
                </p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-[#64748B]">{tr(locale, 'إجمالي الترشيحات', 'Total candidatures', 'Total Applications')}</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#0D9488] mt-1">{applications.length}</p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-[#64748B]">{tr(locale, 'القائمة المختصرة', 'Présélectionnés', 'Shortlisted')}</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#101D33] mt-1">{shortlistedCount}</p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-[#64748B]">{tr(locale, 'مقابلات مبرمجة', 'Entretiens planifiés', 'Interviews')}</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#101D33] mt-1">{interviewCount}</p>
              </Card>
            </div>

            {/* Candidate Pipeline Analytics + Recent Applicants */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="p-5 sm:p-6 space-y-4">
                <h2 className="text-base font-bold text-[#101D33]">
                  {tr(locale, 'مسار المترشحين (Pipeline)', 'Pipeline des candidatures', 'Candidate Pipeline')}
                </h2>
                <div className="space-y-3">
                  {PIPELINE_STAGES.map((st) => {
                    const count = applications.filter((a) => String(a.status) === st).length;
                    const pct = applications.length > 0 ? Math.round((count / applications.length) * 100) : 0;
                    return (
                      <div key={st} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-[#101D33]">{stageLabel(st, locale)}</span>
                          <span className="font-mono tabular-nums font-semibold text-[#64748B]">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#F5F7FA] border border-[#E2E8F0] overflow-hidden">
                          <div
                            className={`h-full ${st === 'rejected' ? 'bg-red-400' : 'bg-[#12B8A6]'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>

              <Card className="p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-[#101D33]">
                    {tr(locale, 'أحدث المترشحين', 'Candidats récents', 'Recent Applicants')}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab('applications')}
                    className="text-xs font-semibold text-[#0D9488] hover:underline"
                  >
                    {tr(locale, 'عرض الكل', 'Tout voir', 'View all')}
                  </button>
                </div>
                {applications.length === 0 ? (
                  <p className="text-xs text-[#64748B]">
                    {tr(locale, 'لا توجد ترشيحات واردة بعد.', 'Aucune candidature reçue.', 'No applicants yet.')}
                  </p>
                ) : (
                  <div className="divide-y divide-[#E2E8F0]">
                    {applications.slice(0, 5).map((app) => (
                      <div key={String(app.id)} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#101D33] truncate">{String(app.candidateName)}</p>
                          <p className="text-xs text-[#64748B] truncate">
                            {pickLocalized({
                              ar: String(app.jobTitleAr || app.jobTitleFr || ''),
                              fr: String(app.jobTitleFr || ''),
                              en: String(app.jobTitleEn || app.jobTitleFr || ''),
                            })}
                          </p>
                        </div>
                        <Badge tone={app.status === 'rejected' ? 'danger' : app.status === 'shortlisted' || app.status === 'offer_extended' ? 'success' : 'neutral'}>
                          {stageLabel(String(app.status), locale)}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>

            {/* Active Job Listings Snapshot */}
            <Card className="p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[#101D33]">
                  {tr(locale, 'عروض العمل الحالية', 'Offres actives', 'Active Job Listings')}
                </h2>
                <button type="button" onClick={() => setTab('jobs')} className="text-xs font-semibold text-[#0D9488] hover:underline">
                  {tr(locale, 'إدارة الكل', 'Tout gérer', 'Manage All')}
                </button>
              </div>
              {jobs.length === 0 ? (
                <EmptyState title={tr(locale, 'لا توجد عروض منشورة', 'Aucune offre publiée', 'No jobs posted yet')} />
              ) : (
                <div className="divide-y divide-[#E2E8F0]">
                  {jobs.slice(0, 4).map((j) => (
                    <div key={String(j.id)} className="py-3 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-sm text-[#101D33]">
                          {pickLocalized({
                            ar: String(j.title_ar || j.title_fr || ''),
                            fr: String(j.title_fr || ''),
                            en: String(j.title_en || j.title_fr || ''),
                          })}
                        </p>
                        <p className="text-xs text-[#64748B]">
                          {pickLocalized({ ar: String(j.cityAr || ''), fr: String(j.cityFr || ''), en: String(j.cityEn || '') })} ·{' '}
                          <span className="font-mono tabular-nums">{String(j.applicationsCount)}</span>{' '}
                          {tr(locale, 'ترشيح', 'candidature(s)', 'applicant(s)')}
                        </p>
                      </div>
                      <StatusLabel
                        tone={j.status === 'published' ? 'success' : j.status === 'expired' || j.status === 'rejected' ? 'danger' : 'warning'}
                        label={String(j.status)}
                      />
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}

        {tab === 'jobs' && (
          <div className="space-y-6">
            <Card className="p-6">
              <form onSubmit={handlePublishJob} className="space-y-4">
                <div>
                  <h2 className="text-base font-bold text-[#101D33]">
                    {tr(locale, 'نشر فرصة عمل جديدة', 'Publier une nouvelle offre', 'Publish New Opportunity')}
                  </h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {tr(
                      locale,
                      'تخضع العروض الجديدة للمراجعة لضمان المصداقية وخلو الإعلانات من أي احتيال.',
                      'Les nouvelles offres passent par la modération pour garantir la sécurité des candidats.',
                      'New listings enter moderation review before appearing publicly.'
                    )}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Input
                    required
                    label={tr(locale, 'المسمى الوظيفي (FR)', 'Titre (FR)', 'Title (FR)')}
                    value={titleFr}
                    onChange={(e) => setTitleFr(e.target.value)}
                    placeholder="Développeur Full-Stack"
                  />
                  <Input
                    label={tr(locale, 'المسمى الوظيفي (AR)', 'Titre (AR)', 'Title (AR)')}
                    value={titleAr}
                    onChange={(e) => setTitleAr(e.target.value)}
                    placeholder="مطور برمجيات"
                  />
                  <Input
                    label={tr(locale, 'المسمى الوظيفي (EN)', 'Titre (EN)', 'Title (EN)')}
                    value={titleEn}
                    onChange={(e) => setTitleEn(e.target.value)}
                    placeholder="Full-Stack Developer"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Select
                    label={tr(locale, 'المجال', 'Catégorie', 'Category')}
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {pickLocalized({ ar: c.nameAr, fr: c.nameFr, en: c.nameEn })}
                      </option>
                    ))}
                  </Select>
                  <Select
                    label={tr(locale, 'الجهة', 'Région', 'Region')}
                    value={regionId}
                    onChange={(e) => setRegionId(e.target.value)}
                  >
                    {regions.map((r) => (
                      <option key={r.id} value={r.id}>
                        {pickLocalized({ ar: r.nameAr, fr: r.nameFr, en: r.nameEn })}
                      </option>
                    ))}
                  </Select>
                  <Select
                    label={tr(locale, 'المدينة', 'Ville', 'City')}
                    value={cityId}
                    onChange={(e) => setCityId(e.target.value)}
                  >
                    {cities.map((c) => (
                      <option key={c.id} value={c.id}>
                        {pickLocalized({ ar: c.nameAr, fr: c.nameFr, en: c.nameEn })}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <Select
                    label={tr(locale, 'نوع العقد', 'Type de contrat', 'Contract Type')}
                    value={contractType}
                    onChange={(e) => setContractType(e.target.value)}
                  >
                    <option value="full_time">{t('contracts.full_time')}</option>
                    <option value="part_time">{t('contracts.part_time')}</option>
                    <option value="temporary">{t('contracts.temporary')}</option>
                    <option value="seasonal">{t('contracts.seasonal')}</option>
                    <option value="internship">{t('contracts.internship')}</option>
                    <option value="remote">{t('contracts.remote')}</option>
                  </Select>
                  <Input
                    type="number"
                    min={0}
                    max={30}
                    label={tr(locale, 'سنوات الخبرة الدنيا', 'Expérience min. (ans)', 'Min Experience (yrs)')}
                    value={expYearsMin}
                    onChange={(e) => setExpYearsMin(e.target.value)}
                    className="font-mono tabular-nums"
                  />
                  <Input
                    type="number"
                    label={tr(locale, 'الحد الأدنى للأجر (درهم)', 'Salaire min (MAD)', 'Min Salary (MAD)')}
                    value={salaryMin}
                    onChange={(e) => setSalaryMin(e.target.value)}
                    className="font-mono tabular-nums"
                  />
                  <Input
                    type="number"
                    label={tr(locale, 'الحد الأقصى للأجر (درهم)', 'Salaire max (MAD)', 'Max Salary (MAD)')}
                    value={salaryMax}
                    onChange={(e) => setSalaryMax(e.target.value)}
                    className="font-mono tabular-nums"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  <Input
                    label={tr(locale, 'المهارات المطلوبة (مفصولة بفاصلة)', 'Compétences (séparées par virgules)', 'Skills (CSV)')}
                    value={skillsCsv}
                    onChange={(e) => setSkillsCsv(e.target.value)}
                  />
                  <label className="inline-flex items-center gap-2 min-h-[42px] text-xs font-semibold text-[#101D33] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isRemote}
                      onChange={(e) => setIsRemote(e.target.checked)}
                      className="rounded border-[#E2E8F0] text-[#12B8A6]"
                    />
                    <span>{t('contracts.remote')}</span>
                  </label>
                </div>

                <div>
                  <label htmlFor="emp-job-desc" className="block text-xs font-semibold text-[#101D33] mb-1.5">
                    {tr(locale, 'وصف الوظيفة والمسؤوليات', 'Description du poste', 'Role description & requirements')}
                  </label>
                  <textarea
                    id="emp-job-desc"
                    rows={3}
                    required
                    minLength={10}
                    value={desc}
                    onChange={(e) => setDesc(e.target.value)}
                    placeholder={tr(locale, 'تفاصيل المهام، شروط العمل، والمزايا...', 'Missions, profil recherché et localisation...', 'Role description, responsibilities, and location details...')}
                    className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm text-[#101D33] focus:outline-none focus:border-[#12B8A6] focus:ring-2 focus:ring-[#12B8A6]/20"
                  />
                </div>

                <Button type="submit" variant="teal" loading={publishingJob}>
                  {tr(locale, 'إرسال للمراجعة والنشر', 'Soumettre l’offre', 'Submit Job for Moderation')}
                </Button>
              </form>
            </Card>

            <Card className="divide-y divide-[#E2E8F0]">
              {jobs.length === 0 ? (
                <div className="p-6">
                  <EmptyState title={tr(locale, 'لا توجد عروض منشورة بعد', 'Aucune offre publiée', 'No job listings yet')} />
                </div>
              ) : (
                jobs.map((j) => (
                  <div key={String(j.id)} className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="font-bold text-sm text-[#101D33]">
                        {pickLocalized({
                          ar: String(j.title_ar || j.title_fr || ''),
                          fr: String(j.title_fr || ''),
                          en: String(j.title_en || j.title_fr || ''),
                        })}
                      </p>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        {String(j.status)} · <span className="font-mono tabular-nums">{String(j.applicationsCount)}</span>{' '}
                        {tr(locale, 'ترشيح', 'candidature(s)', 'applications')} ·{' '}
                        <span className="font-mono tabular-nums">{formatDateLabel(String(j.created_at), locale)}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusLabel
                        tone={j.status === 'published' ? 'success' : j.status === 'expired' || j.status === 'rejected' ? 'danger' : 'warning'}
                        label={String(j.status)}
                      />
                      {j.status !== 'expired' && (
                        <Button variant="secondary" size="sm" onClick={() => setExpireJobTarget(String(j.id))}>
                          {tr(locale, 'إنهاء العرض', 'Clôturer', 'Mark Expired')}
                        </Button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </Card>
          </div>
        )}

        {tab === 'applications' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-[#101D33]">
                {tr(locale, 'إدارة الترشيحات والمقابلات', 'Gestion des candidatures', 'Candidate Applications')}
              </h2>
              <div className="w-full sm:w-56">
                <Select
                  aria-label="Filter applications by stage"
                  value={appStatusFilter}
                  onChange={(e) => setAppStatusFilter(e.target.value)}
                >
                  <option value="all">{tr(locale, 'كل الحالات', 'Tous les statuts', 'All stages')}</option>
                  {PIPELINE_STAGES.map((st) => (
                    <option key={st} value={st}>
                      {stageLabel(st, locale)}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {filteredApplications.length === 0 ? (
              <EmptyState title={tr(locale, 'لا توجد ترشيحات مطابقة', 'Aucune candidature trouvée', 'No matching applications')} />
            ) : (
              filteredApplications.map((app) => (
                <Card key={String(app.id)} className="p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-sm text-[#101D33]">
                        {String(app.candidateName)} <span className="text-xs font-normal text-[#64748B]">({String(app.candidateEmail)})</span>
                      </p>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        {pickLocalized({
                          ar: String(app.jobTitleAr || app.jobTitleFr || ''),
                          fr: String(app.jobTitleFr || ''),
                          en: String(app.jobTitleEn || app.jobTitleFr || ''),
                        })}
                        {app.candidateHeadline ? ` · ${String(app.candidateHeadline)}` : ''}
                      </p>
                    </div>
                    <StatusLabel
                      tone={
                        app.status === 'rejected'
                          ? 'danger'
                          : app.status === 'shortlisted' || app.status === 'offer_extended' || app.status === 'interview_scheduled'
                            ? 'success'
                            : 'neutral'
                      }
                      label={stageLabel(String(app.status), locale)}
                    />
                  </div>
                  {Boolean(app.cover_letter) && (
                    <p className="text-xs text-[#101D33] bg-[#F5F7FA] border border-[#E2E8F0] p-3 rounded-lg leading-relaxed">
                      {String(app.cover_letter)}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button variant="teal" size="sm" onClick={() => handleUpdateAppStatus(String(app.id), 'shortlisted', true)}>
                      {tr(locale, 'إضافة للمختصرة', 'Présélectionner', 'Shortlist')}
                    </Button>
                    <Button variant="primary" size="sm" onClick={() => setInterviewAppId(String(app.id))}>
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{tr(locale, 'برمجة مقابلة', 'Planifier un entretien', 'Schedule Interview')}</span>
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => handleUpdateAppStatus(String(app.id), 'offer_extended', true)}>
                      {tr(locale, 'إرسال عرض عمل', 'Proposer une offre', 'Extend Offer')}
                    </Button>
                    {app.status !== 'rejected' && (
                      <Button variant="ghost" size="sm" onClick={() => setRejectAppTarget(String(app.id))} className="text-red-700 hover:bg-red-50">
                        {tr(locale, 'رفض', 'Refuser', 'Reject')}
                      </Button>
                    )}
                    {Boolean(app.resume_id) && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => downloadProtectedFile(`/api/resumes/${app.resume_id}/download`, String(app.resumeName || 'cv.pdf'))}
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{tr(locale, 'تحميل CV', 'Télécharger CV', 'Download CV')}</span>
                      </Button>
                    )}
                  </div>
                </Card>
              ))
            )}

            {interviewAppId && (
              <Modal
                title={tr(locale, 'برمجة مقابلة توظيف', 'Planifier un entretien', 'Schedule Interview')}
                onClose={() => setInterviewAppId(null)}
              >
                <form onSubmit={handleScheduleInterview} className="space-y-4">
                  <Input
                    required
                    label={tr(locale, 'التاريخ والساعة (YYYY-MM-DD HH:MM)', 'Date et heure', 'Date & Time (YYYY-MM-DD HH:MM)')}
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="font-mono tabular-nums"
                  />
                  <Select
                    label={tr(locale, 'طريقة المقابلة', 'Mode', 'Interview Mode')}
                    value={ivMode}
                    onChange={(e) => setIvMode(e.target.value as 'video' | 'in_person' | 'phone')}
                  >
                    <option value="video">{tr(locale, 'عن بُعد (فيديو)', 'Visioconférence', 'Video Call')}</option>
                    <option value="in_person">{tr(locale, 'حضوري', 'En présentiel', 'In Person')}</option>
                    <option value="phone">{tr(locale, 'هاتفي', 'Téléphone', 'Phone')}</option>
                  </Select>
                  <Input
                    required
                    label={tr(locale, 'رابط الاجتماع أو عنوان المكتب', 'Lien visio ou adresse', 'Meeting link or office address')}
                    value={ivLink}
                    onChange={(e) => setIvLink(e.target.value)}
                  />
                  <div>
                    <label htmlFor="iv-notes" className="block text-xs font-semibold text-[#101D33] mb-1.5">
                      {tr(locale, 'ملاحظات للمترشح', 'Notes (optionnel)', 'Notes (optional)')}
                    </label>
                    <textarea
                      id="iv-notes"
                      rows={2}
                      value={ivNotes}
                      onChange={(e) => setIvNotes(e.target.value)}
                      className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <Button variant="secondary" size="sm" onClick={() => setInterviewAppId(null)}>
                      {t('common.cancel')}
                    </Button>
                    <Button type="submit" variant="primary" size="sm">
                      {tr(locale, 'تأكيد الموعد', 'Confirmer', 'Confirm Interview')}
                    </Button>
                  </div>
                </form>
              </Modal>
            )}
          </div>
        )}

        {tab === 'candidates' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-2">
              <SearchField
                value={candQuery}
                onChange={setCandQuery}
                placeholder={tr(locale, 'ابحث عن الكفاءات بالاسم أو التخصص...', 'Rechercher par titre ou nom...', 'Search public candidates by headline or name...')}
              />
              <Button variant="primary" onClick={searchCandidates}>
                {t('hero.searchButton')}
              </Button>
            </div>
            <p className="text-xs text-[#64748B]">
              {tr(
                locale,
                'احترام الخصوصية: يظهر هنا فقط المترشحون الذين فعّلوا خيار الظهور العام.',
                'Respect de la vie privée : seuls les candidats ayant choisi un profil public apparaissent ici.',
                'Privacy enforcement: Only candidates who chose Public profile visibility appear here.'
              )}
            </p>
            {publicCandidates.length === 0 ? (
              <EmptyState title={t('common.noResults')} />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {publicCandidates.map((c) => (
                  <Card key={String(c.userId)} className="p-5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-sm text-[#101D33]">{String(c.fullName)}</p>
                        <p className="text-xs text-[#64748B] mt-0.5">{String(c.headline || 'Candidate')}</p>
                      </div>
                      <Badge tone="neutral">
                        <span className="font-mono tabular-nums">{String(c.yearsExperience ?? 0)}</span>{' '}
                        {tr(locale, 'سنة', 'ans', 'yrs')}
                      </Badge>
                    </div>
                    <p className="text-xs text-[#64748B]">
                      {pickLocalized({ ar: String(c.cityAr || ''), fr: String(c.cityFr || ''), en: String(c.cityEn || '') })}
                      {Boolean(c.openToRemote) && ` · ${t('contracts.remote')}`}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {((c.skills as string[]) || []).slice(0, 6).map((s) => (
                        <Badge key={s} tone="teal">
                          {s}
                        </Badge>
                      ))}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'company' && (
          <Card className="p-6">
            <form onSubmit={handleSaveCompany} className="space-y-4">
              <div>
                <h2 className="text-lg font-bold text-[#101D33]">
                  {tr(locale, 'الملف التعريفي للشركة', 'Profil de l’entreprise', 'Company Profile')}
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {tr(
                    locale,
                    'تظهر هذه المعلومات للمترشحين في دليل الشركات وصفحات عروض العمل.',
                    'Ces informations sont affichées publiquement dans l’annuaire et vos offres.',
                    'Displayed publicly in the Companies Directory and alongside your job postings.'
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  required
                  label={tr(locale, 'اسم الشركة', 'Nom de l’entreprise', 'Company Name')}
                  value={compName}
                  onChange={(e) => setCompName(e.target.value)}
                />
                <Input
                  required
                  label={tr(locale, 'القطاع', 'Secteur d’activité', 'Sector')}
                  value={compSector}
                  onChange={(e) => setCompSector(e.target.value)}
                />
                <Select
                  label={tr(locale, 'الجهة', 'Région', 'Region')}
                  value={compRegionId}
                  onChange={(e) => setCompRegionId(e.target.value)}
                >
                  {regions.map((r) => (
                    <option key={r.id} value={r.id}>
                      {pickLocalized({ ar: r.nameAr, fr: r.nameFr, en: r.nameEn })}
                    </option>
                  ))}
                </Select>
                <Select
                  label={tr(locale, 'المدينة', 'Ville', 'City')}
                  value={compCityId}
                  onChange={(e) => setCompCityId(e.target.value)}
                >
                  {cities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {pickLocalized({ ar: c.nameAr, fr: c.nameFr, en: c.nameEn })}
                    </option>
                  ))}
                </Select>
                <Input
                  type="url"
                  label={tr(locale, 'الموقع الإلكتروني', 'Site web', 'Website')}
                  value={compWebsite}
                  onChange={(e) => setCompWebsite(e.target.value)}
                  placeholder="https://..."
                />
                <Input
                  label={tr(locale, 'حجم الفريق', 'Taille de l’équipe', 'Team Size')}
                  value={compSize}
                  onChange={(e) => setCompSize(e.target.value)}
                  placeholder="10-50"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#101D33] mb-1">Description (AR)</label>
                  <textarea rows={3} value={compDescAr} onChange={(e) => setCompDescAr(e.target.value)} className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#101D33] mb-1">Description (FR)</label>
                  <textarea rows={3} value={compDescFr} onChange={(e) => setCompDescFr(e.target.value)} className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#101D33] mb-1">Description (EN)</label>
                  <textarea rows={3} value={compDescEn} onChange={(e) => setCompDescEn(e.target.value)} className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm" />
                </div>
              </div>

              <Button type="submit" variant="primary" loading={savingCompany}>
                {tr(locale, 'حفظ ملف الشركة', 'Enregistrer', 'Save Company Profile')}
              </Button>
            </form>
          </Card>
        )}

        {tab === 'verification' && (
          <div className="space-y-6">
            <Card className="p-6">
              <form onSubmit={handleSubmitVerification} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-[#101D33]">
                    {tr(locale, 'توثيق الشركة (ICE / RC)', 'Vérification de l’entreprise (ICE / RC)', 'Company Verification (ICE / RC)')}
                  </h2>
                  <StatusLabel
                    tone={company.verified ? 'success' : 'warning'}
                    label={company.verified ? t('common.verified') : String(company.verification_status || 'unverified')}
                  />
                </div>
                <p className="text-xs text-[#64748B]">
                  {tr(
                    locale,
                    'لا تحصل حسابات الشركات على التوثيق تلقائياً. قدّم رقم التعريف الموحد للمقاولة (ICE) والسجل التجاري (RC) للمراجعة.',
                    'Les entreprises ne sont jamais vérifiées automatiquement. Soumettez vos numéros ICE et RC pour validation.',
                    'Employer accounts never become verified automatically. Submit your Moroccan ICE and RC numbers for moderator review.'
                  )}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    required
                    label={tr(locale, 'رقم ICE (15 رقماً)', 'Numéro ICE (15 chiffres)', 'ICE Number')}
                    value={iceNumber}
                    onChange={(e) => setIceNumber(e.target.value)}
                    className="font-mono"
                  />
                  <Input
                    required
                    label={tr(locale, 'رقم السجل التجاري (RC)', 'Numéro RC', 'RC Number')}
                    value={rcNumber}
                    onChange={(e) => setRcNumber(e.target.value)}
                    className="font-mono"
                  />
                </div>
                <textarea
                  rows={2}
                  value={verifNotes}
                  onChange={(e) => setVerifNotes(e.target.value)}
                  placeholder={tr(locale, 'تفاصيل التسجيل أو ملاحظات للمراجع...', 'Notes complémentaires pour le modérateur...', 'Supporting company registration details...')}
                  className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
                />
                <Button type="submit" variant="primary" loading={submittingVerif}>
                  <FileCheck2 className="w-4 h-4" />
                  <span>{tr(locale, 'إرسال ملف التوثيق', 'Soumettre le dossier', 'Submit Verification Dossier')}</span>
                </Button>
              </form>
            </Card>

            {verifications.length > 0 && (
              <Card className="p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#101D33]">
                  {tr(locale, 'سجل طلبات التوثيق', 'Historique des demandes', 'Verification History')}
                </h3>
                <div className="divide-y divide-[#E2E8F0]">
                  {verifications.map((v) => (
                    <div key={String(v.id)} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="font-mono font-semibold text-[#101D33]">
                          ICE: {String(v.ice_number)} · RC: {String(v.rc_number)}
                        </p>
                        {Boolean(v.review_note) && <p className="text-[#64748B] mt-0.5">{String(v.review_note)}</p>}
                      </div>
                      <StatusLabel
                        tone={v.status === 'verified' ? 'success' : v.status === 'rejected' ? 'danger' : 'warning'}
                        label={String(v.status)}
                      />
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>
        )}
      </div>

      {/* Confirm Expire Job */}
      {expireJobTarget && (
        <ConfirmDialog
          title={tr(locale, 'إنهاء عرض العمل', 'Clôturer l’offre', 'Close Job Listing')}
          description={tr(
            locale,
            'سيتم إيقاف استقبال ترشيحات جديدة لهذا العرض.',
            'Cette offre n’acceptera plus de nouvelles candidatures.',
            'This job listing will be marked expired and stop accepting applications.'
          )}
          confirmLabel={tr(locale, 'إنهاء العرض', 'Clôturer', 'Mark Expired')}
          cancelLabel={t('common.cancel')}
          loading={confirmLoading}
          onConfirm={handleConfirmExpireJob}
          onCancel={() => setExpireJobTarget(null)}
        />
      )}

      {/* Confirm Reject Application */}
      {rejectAppTarget && (
        <ConfirmDialog
          title={tr(locale, 'رفض الترشيح', 'Refuser la candidature', 'Reject Application')}
          description={tr(
            locale,
            'سيتم تحديث حالة الترشيح وإشعار المترشح بذلك.',
            'Le statut passera à refusé et le candidat en sera informé.',
            'This application will be marked rejected and the candidate notified.'
          )}
          confirmLabel={tr(locale, 'رفض الترشيح', 'Confirmer le refus', 'Reject')}
          cancelLabel={t('common.cancel')}
          loading={confirmLoading}
          onConfirm={handleConfirmRejectApp}
          onCancel={() => setRejectAppTarget(null)}
        />
      )}
    </div>
  );
};
