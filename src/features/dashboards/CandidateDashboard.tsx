import React, { useEffect, useState } from 'react';
import {
  Award,
  Bell,
  Bookmark,
  Briefcase,
  Calendar,
  CheckCircle2,
  Download,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Settings,
  Sparkles,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { apiFetch, downloadProtectedFile, getAuthToken } from '../../lib/api';
import { useI18n } from '../../i18n/I18nContext';
import type {
  City,
  Locale,
  PageRoute,
  Region,
  UserSession,
  VisibilityMode,
} from '../../types/forssati';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Input,
  LoadingRows,
  Select,
  StatusLabel,
  formatDateLabel,
} from '../../components/UIPrimitives';

interface CandidateDashboardProps {
  user: UserSession;
  regions: Region[];
  cities: City[];
  onNavigate: (route: PageRoute, param?: string) => void;
  onNotify: (msg: string) => void;
  onAccountDeleted: () => void;
}

type CandTab =
  | 'overview'
  | 'profile'
  | 'cv'
  | 'applications'
  | 'saved'
  | 'interviews'
  | 'recommended'
  | 'training'
  | 'notifications'
  | 'settings';

const PIPELINE_STEPS = [
  'submitted',
  'under_review',
  'shortlisted',
  'interview_scheduled',
  'offer_extended',
] as const;

function tr(locale: Locale, ar: string, fr: string, en: string): string {
  return locale === 'ar' ? ar : locale === 'fr' ? fr : en;
}

function statusLabel(status: string, locale: Locale): string {
  const map: Record<string, [string, string, string]> = {
    submitted: ['تم الإرسال', 'Envoyée', 'Submitted'],
    under_review: ['قيد الدراسة', 'En examen', 'Under Review'],
    shortlisted: ['القائمة المختصرة', 'Présélectionné', 'Shortlisted'],
    interview_scheduled: ['مقابلة مبرمجة', 'Entretien planifié', 'Interview Scheduled'],
    offer_extended: ['عرض عمل', 'Offre reçue', 'Offer Extended'],
    rejected: ['مرفوض', 'Refusée', 'Rejected'],
    withdrawn: ['تم السحب', 'Retirée', 'Withdrawn'],
  };
  const item = map[status];
  return item ? tr(locale, item[0], item[1], item[2]) : status;
}

function missingItemLabel(key: string, locale: Locale): string {
  const map: Record<string, [string, string, string]> = {
    headline: ['إضافة العنوان المهني', 'Ajouter un titre professionnel', 'Add professional headline'],
    bio: ['كتابة نبذة مهنية', 'Rédiger une bio professionnelle', 'Write professional summary'],
    city: ['تحديد المدينة', 'Sélectionner la ville', 'Select your city'],
    skills: ['إضافة المهارات الأساسية', 'Ajouter des compétences', 'Add core skills'],
    education: ['إضافة التكوين الأكاديمي', 'Ajouter une formation', 'Add education history'],
    experience: ['إضافة الخبرة المهنية', 'Ajouter une expérience', 'Add work experience'],
    resume: ['رفع السيرة الذاتية (PDF/DOCX)', 'Téléverser un CV (PDF/DOCX)', 'Upload a CV (PDF/DOCX)'],
    languages: ['تحديد اللغات المتقنة', 'Préciser les langues', 'Add spoken languages'],
  };
  const found = map[key];
  return found ? tr(locale, found[0], found[1], found[2]) : key;
}

export const CandidateDashboard: React.FC<CandidateDashboardProps> = ({
  user,
  regions,
  cities,
  onNavigate,
  onNotify,
  onAccountDeleted,
}) => {
  const { locale, t, pickLocalized } = useI18n();
  const [tab, setTab] = useState<CandTab>('overview');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [data, setData] = useState<Record<string, unknown> | null>(null);

  // Editable profile states
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [regionId, setRegionId] = useState('');
  const [cityId, setCityId] = useState('');
  const [yearsExperience, setYearsExperience] = useState(0);
  const [openToRemote, setOpenToRemote] = useState(true);
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [visibilityMode, setVisibilityMode] = useState<VisibilityMode>('public');
  const [skillsText, setSkillsText] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Education & Experience inputs
  const [eduInst, setEduInst] = useState('');
  const [eduDeg, setEduDeg] = useState('');
  const [eduField, setEduField] = useState('');
  const [eduStart, setEduStart] = useState('2020');

  const [expComp, setExpComp] = useState('');
  const [expRole, setExpRole] = useState('');
  const [expStart, setExpStart] = useState('2023-01');
  const [expDesc, setExpDesc] = useState('');

  const [mfaEnabled, setMfaEnabled] = useState(user.mfaEnabled);

  // Confirmations
  const [withdrawTargetId, setWithdrawTargetId] = useState<string | null>(null);
  const [deleteCvTarget, setDeleteCvTarget] = useState<{ id: string; name: string } | null>(null);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const loadDashboard = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await apiFetch<Record<string, unknown>>('/api/candidate/dashboard');
      setData(res);
      const p = res.profile as Record<string, unknown>;
      setHeadline(String(p.headline || ''));
      setBio(String(p.bio || ''));
      setRegionId(String(p.regionId || ''));
      setCityId(String(p.cityId || ''));
      setYearsExperience(Number(p.yearsExperience || 0));
      setOpenToRemote(Boolean(p.openToRemote));
      setPortfolioUrl(String(p.portfolioUrl || ''));
      setVisibilityMode((p.visibilityMode as VisibilityMode) || 'public');
      setSkillsText(((p.skills as string[]) || []).join(', '));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : tr(locale, 'تعذر تحميل لوحة التحكم.', 'Impossible de charger le tableau de bord.', 'Unable to load dashboard.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await apiFetch('/api/candidate/profile', {
        method: 'PUT',
        body: JSON.stringify({
          headline,
          bio,
          regionId: regionId || null,
          cityId: cityId || null,
          yearsExperience,
          openToRemote,
          portfolioUrl,
          visibilityMode,
          languages: ['Arabic', 'French'],
          skills: skillsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      onNotify(tr(locale, 'تم تحديث الملف الشخصي بنجاح.', 'Profil mis à jour avec succès.', 'Profile saved successfully.'));
      await loadDashboard();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddEducation = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/candidate/education', {
        method: 'POST',
        body: JSON.stringify({
          institution: eduInst,
          degree: eduDeg,
          fieldOfStudy: eduField,
          startYear: Number(eduStart),
        }),
      });
      setEduInst('');
      setEduDeg('');
      setEduField('');
      onNotify(tr(locale, 'تمت إضافة التكوين.', 'Formation ajoutée.', 'Education added.'));
      loadDashboard();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleAddExperience = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/candidate/experience', {
        method: 'POST',
        body: JSON.stringify({
          companyName: expComp,
          roleTitle: expRole,
          startDate: expStart,
          description: expDesc,
        }),
      });
      setExpComp('');
      setExpRole('');
      setExpDesc('');
      onNotify(tr(locale, 'تمت إضافة الخبرة المهنية.', 'Expérience ajoutée.', 'Experience added.'));
      loadDashboard();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleUploadCV = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    try {
      const token = getAuthToken();
      const res = await fetch('/api/candidate/resumes', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Upload failed');
      onNotify(tr(locale, 'تم رفع السيرة الذاتية بأمان.', 'CV téléversé en toute sécurité.', 'CV uploaded securely.'));
      loadDashboard();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Upload failed');
    }
  };

  const confirmWithdraw = async () => {
    if (!withdrawTargetId) return;
    setConfirmLoading(true);
    try {
      await apiFetch(`/api/candidate/applications/${withdrawTargetId}/withdraw`, { method: 'POST' });
      onNotify(tr(locale, 'تم سحب الترشيح.', 'Candidature retirée.', 'Application withdrawn.'));
      setWithdrawTargetId(null);
      await loadDashboard();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error');
    } finally {
      setConfirmLoading(false);
    }
  };

  const confirmDeleteCv = async () => {
    if (!deleteCvTarget) return;
    setConfirmLoading(true);
    try {
      await apiFetch(`/api/candidate/resumes/${deleteCvTarget.id}`, { method: 'DELETE' });
      onNotify(tr(locale, 'تم حذف السيرة الذاتية.', 'CV supprimé.', 'CV deleted.'));
      setDeleteCvTarget(null);
      await loadDashboard();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error');
    } finally {
      setConfirmLoading(false);
    }
  };

  const handleToggleMfa = async () => {
    const next = !mfaEnabled;
    await apiFetch('/api/auth/mfa/toggle', { method: 'POST', body: JSON.stringify({ enabled: next }) });
    setMfaEnabled(next);
    onNotify(
      next
        ? tr(locale, 'تم تفعيل التحقق بخطوتين.', 'Authentification MFA activée.', 'MFA enabled.')
        : tr(locale, 'تم إيقاف التحقق بخطوتين.', 'Authentification MFA désactivée.', 'MFA disabled.')
    );
  };

  const handleConfirmDeleteAccount = async () => {
    setConfirmLoading(true);
    try {
      await apiFetch('/api/candidate/request-deletion', { method: 'POST' });
      setConfirmDeleteAccount(false);
      onAccountDeleted();
    } finally {
      setConfirmLoading(false);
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
        <ErrorState message={loadError || 'Unable to load candidate workspace.'} onRetry={loadDashboard} />
      </div>
    );
  }

  const profile = data.profile as Record<string, unknown>;
  const completion = data.completion as { percentage: number; missingItems: string[] };
  const applications = (data.applications as Array<Record<string, unknown>>) || [];
  const savedJobs = (data.savedJobs as Array<Record<string, unknown>>) || [];
  const interviews = (data.interviews as Array<Record<string, unknown>>) || [];
  const recommended = (data.recommended as Array<Record<string, unknown>>) || [];
  const enrollments = (data.enrollments as Array<Record<string, unknown>>) || [];
  const notifications = (data.notifications as Array<Record<string, unknown>>) || [];
  const resumes = (profile.resumes as Array<Record<string, unknown>>) || [];
  const education = (profile.education as Array<Record<string, unknown>>) || [];
  const experiences = (profile.experiences as Array<Record<string, unknown>>) || [];
  const certificates = (profile.certificates as Array<Record<string, unknown>>) || [];
  const parsedSkills = skillsText.split(',').map((s) => s.trim()).filter(Boolean);
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const tabs: Array<{ id: CandTab; label: string; count?: number; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: tr(locale, 'نظرة عامة', 'Vue générale', 'Overview'), icon: LayoutDashboard },
    { id: 'profile', label: tr(locale, 'الملف والمهارات', 'Profil & Compétences', 'Profile & Skills'), icon: User },
    { id: 'cv', label: tr(locale, 'السير الذاتية', 'Gestionnaire de CV', 'CV Manager'), count: resumes.length, icon: FileText },
    { id: 'applications', label: tr(locale, 'الترشيحات', 'Candidatures', 'Applications'), count: applications.length, icon: Briefcase },
    { id: 'saved', label: tr(locale, 'المحفوظة', 'Offres sauvegardées', 'Saved Jobs'), count: savedJobs.length, icon: Bookmark },
    { id: 'interviews', label: tr(locale, 'المقابلات', 'Entretiens', 'Interviews'), count: interviews.length, icon: Calendar },
    { id: 'recommended', label: tr(locale, 'فرص مقترحة', 'Recommandations', 'Recommended'), count: recommended.length, icon: Sparkles },
    { id: 'training', label: tr(locale, 'التكوين والشهادات', 'Formations & Certificats', 'Training'), count: enrollments.length, icon: GraduationCap },
    { id: 'notifications', label: tr(locale, 'الإشعارات', 'Notifications', 'Notifications'), count: unreadCount, icon: Bell },
    { id: 'settings', label: tr(locale, 'الخصوصية والحساب', 'Confidentialité & Compte', 'Settings'), icon: Settings },
  ];

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Mobile navigation header */}
      <div className="lg:hidden space-y-3">
        <Card className="p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#101D33] truncate">{user.fullName}</p>
            <p className="text-xs text-[#64748B] mt-0.5">
              {tr(locale, 'اكتمال الملف:', 'Profil :', 'Profile:')}{' '}
              <span className="font-mono tabular-nums font-bold text-[#0D9488]">{completion.percentage}%</span>
            </p>
          </div>
          <Button size="sm" variant="teal" onClick={() => onNavigate('jobs')}>
            {t('nav.jobs')}
          </Button>
        </Card>
        <nav aria-label="Candidate dashboard tabs" className="flex overflow-x-auto gap-1.5 pb-1">
          {tabs.map((item) => {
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
                {item.count !== undefined && item.count > 0 && (
                  <span className="font-mono tabular-nums text-[11px] opacity-80">({item.count})</span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Desktop sticky sidebar */}
      <aside className="hidden lg:block lg:col-span-3 lg:sticky lg:top-20 rounded-xl border border-[#E2E8F0] bg-white p-3.5 space-y-2">
        <div className="px-3 py-3 border-b border-[#E2E8F0] mb-1 space-y-2">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-lg bg-[#101D33] text-white font-bold text-sm flex items-center justify-center shrink-0">
              {user.fullName.trim().charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#101D33] truncate">{user.fullName}</p>
              <p className="text-xs text-[#64748B] truncate">{headline || tr(locale, 'مترشح على فرصتي', 'Candidat FORSSATI', 'FORSSATI Candidate')}</p>
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-[#64748B]">{tr(locale, 'اكتمال الملف', 'Profil complété', 'Profile Completion')}</span>
              <span className="font-mono tabular-nums font-bold text-[#0D9488]">{completion.percentage}%</span>
            </div>
            <div className="h-2 rounded-full bg-[#F5F7FA] border border-[#E2E8F0] overflow-hidden">
              <div className="h-full bg-[#12B8A6] transition-all" style={{ width: `${completion.percentage}%` }} />
            </div>
          </div>
        </div>
        <nav aria-label="Candidate navigation" className="space-y-0.5">
          {tabs.map((item) => {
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
                {item.count !== undefined && item.count > 0 && (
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
              {tr(locale, 'مساحة المترشح', 'Espace Candidat', 'Candidate Workspace')}
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-[#101D33]">
              {tr(locale, `مرحباً، ${user.fullName}`, `Bonjour, ${user.fullName}`, `Welcome back, ${user.fullName}`)}
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B]">
              {tr(
                locale,
                'تابع ترشيحاتك، طوّر ملفك المهني، واكتشف الفرص المتوافقة مع مهاراتك مجاناً.',
                'Suivez vos candidatures, enrichissez votre profil et explorez des offres vérifiées gratuitement.',
                'Track your applications, strengthen your profile, and explore verified opportunities at zero cost.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Button variant="secondary" size="sm" onClick={() => setTab('profile')}>
              {tr(locale, 'تعديل الملف', 'Modifier le profil', 'Edit Profile')}
            </Button>
            <Button variant="teal" size="sm" onClick={() => onNavigate('jobs')}>
              {t('nav.jobs')}
            </Button>
          </div>
        </Card>

        {tab === 'overview' && (
          <div className="space-y-6">
            {/* KPI Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <Card className="p-4">
                <p className="text-xs text-[#64748B]">{tr(locale, 'اكتمال الملف', 'Profil complété', 'Profile Completion')}</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#0D9488] mt-1">{completion.percentage}%</p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-[#64748B]">{tr(locale, 'الترشيحات', 'Candidatures', 'Applications')}</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#101D33] mt-1">{applications.length}</p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-[#64748B]">{tr(locale, 'المقابلات', 'Entretiens', 'Interviews')}</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#101D33] mt-1">{interviews.length}</p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-[#64748B]">{tr(locale, 'الوظائف المحفوظة', 'Offres sauvegardées', 'Saved Jobs')}</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#101D33] mt-1">{savedJobs.length}</p>
              </Card>
            </div>

            {/* Profile Completion Actionable Card */}
            {completion.percentage < 100 && completion.missingItems.length > 0 && (
              <Card className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-[#101D33]">
                      {tr(locale, 'أكمل ملفك الشخصي لرفع فرص القبول', 'Complétez votre profil pour maximiser vos chances', 'Complete Your Profile')}
                    </h2>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      {tr(
                        locale,
                        'الملف المكتمل يرفع دقة التوصيات ويزيد وضوحك للمشغلين الموثقين.',
                        'Un profil complet améliore le matching et votre visibilité auprès des recruteurs.',
                        'A complete profile improves job matching accuracy and recruiter visibility.'
                      )}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-lg font-bold text-[#0D9488]">{completion.percentage}%</span>
                </div>
                <div className="h-2.5 rounded-full bg-[#F5F7FA] border border-[#E2E8F0] overflow-hidden">
                  <div className="h-full bg-[#12B8A6]" style={{ width: `${completion.percentage}%` }} />
                </div>
                <div className="flex flex-wrap gap-2">
                  {completion.missingItems.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setTab(item === 'resume' ? 'cv' : 'profile')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] hover:border-[#12B8A6] px-3 py-1.5 text-xs font-medium text-[#101D33] transition-colors"
                    >
                      <span>+ {missingItemLabel(item, locale)}</span>
                    </button>
                  ))}
                </div>
              </Card>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Top Matched Opportunities */}
              <Card className="p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-[#101D33]">
                    {tr(locale, 'أفضل الفرص المناسبة لك', 'Meilleures opportunités pour vous', 'Top Matched Opportunities')}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab('recommended')}
                    className="text-xs font-semibold text-[#0D9488] hover:underline"
                  >
                    {tr(locale, 'عرض الكل', 'Tout voir', 'View all')}
                  </button>
                </div>
                {recommended.length === 0 ? (
                  <p className="text-xs text-[#64748B]">{t('common.noResults')}</p>
                ) : (
                  <div className="divide-y divide-[#E2E8F0]">
                    {recommended.slice(0, 4).map((rec) => {
                      const match = rec.match as { score: number; methodology: string };
                      return (
                        <div key={String(rec.id)} className="py-3 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => onNavigate('job-detail', String(rec.id))}
                              className="font-semibold text-sm text-[#101D33] hover:text-[#0D9488] text-start truncate block max-w-full"
                            >
                              {pickLocalized({
                                ar: String(rec.titleAr || ''),
                                fr: String(rec.titleFr || ''),
                                en: String(rec.titleEn || ''),
                              })}
                            </button>
                            <p className="text-xs text-[#64748B] truncate">{String(rec.companyName)}</p>
                          </div>
                          <Badge tone="teal">
                            <span className="font-mono tabular-nums">{match.score}%</span>
                          </Badge>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>

              {/* Recent Applications Snapshot */}
              <Card className="p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-[#101D33]">
                    {tr(locale, 'آخر الترشيحات', 'Candidatures récentes', 'Recent Applications')}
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
                  <EmptyState
                    title={tr(locale, 'لا توجد ترشيحات بعد', 'Aucune candidature', 'No applications yet')}
                    actionLabel={t('nav.jobs')}
                    onAction={() => onNavigate('jobs')}
                  />
                ) : (
                  <div className="divide-y divide-[#E2E8F0]">
                    {applications.slice(0, 4).map((app) => (
                      <div key={String(app.id)} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onNavigate('job-detail', String(app.jobId))}
                            className="font-semibold text-sm text-[#101D33] hover:text-[#0D9488] text-start truncate block max-w-full"
                          >
                            {pickLocalized({
                              ar: String(app.titleAr || ''),
                              fr: String(app.titleFr || ''),
                              en: String(app.titleEn || ''),
                            })}
                          </button>
                          <p className="text-xs text-[#64748B] truncate">{String(app.companyName)}</p>
                        </div>
                        <StatusLabel
                          tone={
                            app.status === 'rejected' || app.status === 'withdrawn'
                              ? 'danger'
                              : app.status === 'offer_extended' || app.status === 'shortlisted' || app.status === 'interview_scheduled'
                                ? 'success'
                                : 'warning'
                          }
                          label={statusLabel(String(app.status), locale)}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </div>
        )}

        {tab === 'profile' && (
          <div className="space-y-6">
            <Card className="p-6">
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <h2 className="text-lg font-bold text-[#101D33]">
                  {tr(locale, 'الملف المهني والمهارات', 'Profil professionnel & Compétences', 'Candidate Profile & Skills')}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    id="cand-headline"
                    label={tr(locale, 'العنوان المهني', 'Titre professionnel', 'Professional Headline')}
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                  />
                  <Input
                    id="cand-exp-years"
                    label={tr(locale, 'سنوات الخبرة', 'Années d’expérience', 'Years of Experience')}
                    type="number"
                    min={0}
                    max={60}
                    value={yearsExperience}
                    onChange={(e) => setYearsExperience(Number(e.target.value))}
                    className="font-mono tabular-nums"
                  />
                  <Select
                    id="cand-region"
                    label={tr(locale, 'الجهة', 'Région', 'Region')}
                    value={regionId}
                    onChange={(e) => setRegionId(e.target.value)}
                  >
                    <option value="">{tr(locale, 'اختر الجهة', 'Choisir une région', 'Select region')}</option>
                    {regions.map((r) => (
                      <option key={r.id} value={r.id}>
                        {pickLocalized({ ar: r.nameAr, fr: r.nameFr, en: r.nameEn })}
                      </option>
                    ))}
                  </Select>
                  <Select
                    id="cand-city"
                    label={tr(locale, 'المدينة', 'Ville', 'City')}
                    value={cityId}
                    onChange={(e) => setCityId(e.target.value)}
                  >
                    <option value="">{tr(locale, 'اختر المدينة', 'Choisir une ville', 'Select city')}</option>
                    {cities.map((c) => (
                      <option key={c.id} value={c.id}>
                        {pickLocalized({ ar: c.nameAr, fr: c.nameFr, en: c.nameEn })}
                      </option>
                    ))}
                  </Select>
                </div>

                <div>
                  <Input
                    id="cand-skills"
                    label={tr(locale, 'المهارات (مفصولة بفاصلة)', 'Compétences (séparées par des virgules)', 'Skills (comma separated)')}
                    value={skillsText}
                    onChange={(e) => setSkillsText(e.target.value)}
                  />
                  {parsedSkills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {parsedSkills.map((s) => (
                        <Badge key={s} tone="neutral">
                          {s}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                <Input
                  id="cand-portfolio"
                  label={tr(locale, 'رابط الأعمال / البورتفوليو', 'Lien Portfolio / LinkedIn', 'Portfolio URL')}
                  type="url"
                  value={portfolioUrl}
                  onChange={(e) => setPortfolioUrl(e.target.value)}
                  placeholder="https://..."
                />

                <div>
                  <label htmlFor="cand-bio" className="block text-xs font-semibold text-[#101D33] mb-1.5">
                    {tr(locale, 'نبذة مهنية', 'Résumé professionnel', 'Professional Bio')}
                  </label>
                  <textarea
                    id="cand-bio"
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm text-[#101D33] focus:outline-none focus:border-[#12B8A6] focus:ring-2 focus:ring-[#12B8A6]/20"
                  />
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#101D33] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={openToRemote}
                    onChange={(e) => setOpenToRemote(e.target.checked)}
                    className="rounded border-[#E2E8F0] text-[#12B8A6]"
                  />
                  <span>{tr(locale, 'منفتح على فرص العمل عن بُعد', 'Ouvert au télétravail', 'Open to remote opportunities')}</span>
                </label>

                <div className="pt-2">
                  <Button type="submit" variant="primary" loading={savingProfile}>
                    {tr(locale, 'حفظ الملف الشخصي', 'Enregistrer le profil', 'Save Profile')}
                  </Button>
                </div>
              </form>
            </Card>

            {/* Education & Experience */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card className="p-5 space-y-4">
                <h3 className="text-sm font-bold text-[#101D33]">
                  {tr(locale, 'التكوين والشهادات الأكاديمية', 'Formation & Diplômes', 'Education')}
                </h3>
                {education.length === 0 ? (
                  <p className="text-xs text-[#64748B]">{tr(locale, 'لا يوجد تكوين مضاف.', 'Aucune formation ajoutée.', 'No education entries yet.')}</p>
                ) : (
                  <ul className="space-y-2.5 text-xs">
                    {education.map((ed) => (
                      <li key={String(ed.id)} className="flex justify-between items-center border-b border-[#E2E8F0] pb-2.5 gap-3">
                        <div>
                          <p className="font-semibold text-[#101D33]">{String(ed.degree)} — {String(ed.fieldOfStudy)}</p>
                          <p className="text-[#64748B]">
                            {String(ed.institution)} (<span className="font-mono tabular-nums">{String(ed.startYear)}</span>)
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/candidate/education/${ed.id}`, { method: 'DELETE' });
                            loadDashboard();
                          }}
                          aria-label={`Delete education ${String(ed.institution)}`}
                          className="text-red-600 p-2 rounded-lg hover:bg-red-50 min-w-[36px] min-h-[36px] flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <form onSubmit={handleAddEducation} className="space-y-2.5 pt-2">
                  <Input
                    required
                    value={eduInst}
                    onChange={(e) => setEduInst(e.target.value)}
                    placeholder={tr(locale, 'المؤسسة / الجامعة', 'Établissement', 'Institution')}
                  />
                  <Input
                    required
                    value={eduDeg}
                    onChange={(e) => setEduDeg(e.target.value)}
                    placeholder={tr(locale, 'الشهادة / الدبلوم', 'Diplôme', 'Degree')}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      required
                      value={eduField}
                      onChange={(e) => setEduField(e.target.value)}
                      placeholder={tr(locale, 'التخصص', 'Filière', 'Field')}
                    />
                    <Input
                      type="number"
                      required
                      value={eduStart}
                      onChange={(e) => setEduStart(e.target.value)}
                      placeholder={tr(locale, 'السنة', 'Année', 'Year')}
                      className="font-mono tabular-nums"
                    />
                  </div>
                  <Button type="submit" variant="teal" size="sm">
                    {tr(locale, 'إضافة تكوين', 'Ajouter une formation', 'Add Education')}
                  </Button>
                </form>
              </Card>

              <Card className="p-5 space-y-4">
                <h3 className="text-sm font-bold text-[#101D33]">
                  {tr(locale, 'الخبرات المهنية', 'Expériences professionnelles', 'Work Experience')}
                </h3>
                {experiences.length === 0 ? (
                  <p className="text-xs text-[#64748B]">{tr(locale, 'لا توجد خبرة مضافة.', 'Aucune expérience ajoutée.', 'No experience entries yet.')}</p>
                ) : (
                  <ul className="space-y-2.5 text-xs">
                    {experiences.map((ex) => (
                      <li key={String(ex.id)} className="flex justify-between items-center border-b border-[#E2E8F0] pb-2.5 gap-3">
                        <div>
                          <p className="font-semibold text-[#101D33]">{String(ex.roleTitle)}</p>
                          <p className="text-[#64748B]">
                            {String(ex.companyName)} · <span className="font-mono tabular-nums">{String(ex.startDate)}</span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/candidate/experience/${ex.id}`, { method: 'DELETE' });
                            loadDashboard();
                          }}
                          aria-label={`Delete experience ${String(ex.companyName)}`}
                          className="text-red-600 p-2 rounded-lg hover:bg-red-50 min-w-[36px] min-h-[36px] flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <form onSubmit={handleAddExperience} className="space-y-2.5 pt-2">
                  <Input
                    required
                    value={expRole}
                    onChange={(e) => setExpRole(e.target.value)}
                    placeholder={tr(locale, 'المسمى الوظيفي', 'Intitulé du poste', 'Role Title')}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      required
                      value={expComp}
                      onChange={(e) => setExpComp(e.target.value)}
                      placeholder={tr(locale, 'الشركة', 'Entreprise', 'Company')}
                    />
                    <Input
                      required
                      value={expStart}
                      onChange={(e) => setExpStart(e.target.value)}
                      placeholder="2023-01"
                      className="font-mono tabular-nums"
                    />
                  </div>
                  <Input
                    value={expDesc}
                    onChange={(e) => setExpDesc(e.target.value)}
                    placeholder={tr(locale, 'ملخص المهام', 'Résumé des missions', 'Summary')}
                  />
                  <Button type="submit" variant="teal" size="sm">
                    {tr(locale, 'إضافة خبرة', 'Ajouter une expérience', 'Add Experience')}
                  </Button>
                </form>
              </Card>
            </div>
          </div>
        )}

        {tab === 'cv' && (
          <Card className="p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-[#101D33]">
                  {tr(locale, 'إدارة السير الذاتية الخاصة', 'Gestionnaire de CV privés', 'Private CV Manager')}
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {tr(
                    locale,
                    'الصيغ المقبولة: PDF أو DOCX (بحد أقصى 5 ميجابايت). التحقق الآمن من الملفات مفعّل.',
                    'Formats acceptés : PDF ou DOCX (max 5 Mo). Accès strictement réservé à vos candidatures.',
                    'Allowed formats: PDF or DOCX (max 5 MB). Verified by magic bytes and protected per application.'
                  )}
                </p>
              </div>
              <label className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-lg bg-[#101D33] text-white text-xs font-semibold cursor-pointer hover:bg-[#1A2D4D]">
                <Upload className="w-4 h-4" />
                <span>{tr(locale, 'رفع سيرة ذاتية', 'Téléverser un CV', 'Upload CV')}</span>
                <input type="file" accept=".pdf,.docx" onChange={handleUploadCV} className="sr-only" />
              </label>
            </div>

            {resumes.length === 0 ? (
              <EmptyState
                title={tr(locale, 'لم يتم رفع أي سيرة ذاتية بعد', 'Aucun CV téléversé', 'No CV uploaded yet')}
                description={tr(
                  locale,
                  'ارفع سيرتك الذاتية بصيغة PDF أو DOCX لإرفاقها مع طلبات التوظيف.',
                  'Importez votre CV au format PDF ou DOCX pour postuler rapidement.',
                  'Upload a PDF or DOCX resume to attach to job applications.'
                )}
              />
            ) : (
              <ul className="divide-y divide-[#E2E8F0]">
                {resumes.map((r) => (
                  <li key={String(r.id)} className="py-3.5 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-lg bg-[#F5F7FA] border border-[#E2E8F0] flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4 text-[#101D33]" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#101D33] truncate">{String(r.originalName)}</p>
                        <p className="text-xs text-[#64748B] font-mono tabular-nums">
                          {Math.max(1, Math.round(Number(r.sizeBytes) / 1024))} KB
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => downloadProtectedFile(`/api/resumes/${r.id}/download`, String(r.originalName))}
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{tr(locale, 'تحميل', 'Télécharger', 'Download')}</span>
                      </Button>
                      <button
                        type="button"
                        onClick={() => setDeleteCvTarget({ id: String(r.id), name: String(r.originalName) })}
                        aria-label={`Delete ${String(r.originalName)}`}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg min-w-[38px] min-h-[38px] flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

        {tab === 'applications' && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#101D33]">
              {tr(locale, 'الترشيحات ومراحل التتبع', 'Candidatures & Suivi de statut', 'Applications & Status Timeline')}
            </h2>
            {applications.length === 0 ? (
              <EmptyState
                title={tr(locale, 'لا توجد ترشيحات بعد', 'Aucune candidature pour le moment', 'No applications yet')}
                actionLabel={t('nav.jobs')}
                onAction={() => onNavigate('jobs')}
              />
            ) : (
              applications.map((app) => {
                const events = (app.events as Array<Record<string, unknown>>) || [];
                const currentStatus = String(app.status);
                const stepIdx = PIPELINE_STEPS.indexOf(currentStatus as (typeof PIPELINE_STEPS)[number]);
                return (
                  <Card key={String(app.id)} className="p-5 sm:p-6 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <button
                          type="button"
                          onClick={() => onNavigate('job-detail', String(app.jobId))}
                          className="text-base font-bold text-[#101D33] hover:text-[#0D9488] text-start"
                        >
                          {pickLocalized({ ar: String(app.titleAr || ''), fr: String(app.titleFr || ''), en: String(app.titleEn || '') })}
                        </button>
                        <p className="text-xs text-[#64748B] mt-0.5">{String(app.companyName)}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <StatusLabel
                          tone={
                            currentStatus === 'rejected' || currentStatus === 'withdrawn'
                              ? 'danger'
                              : currentStatus === 'offer_extended' || currentStatus === 'shortlisted' || currentStatus === 'interview_scheduled'
                                ? 'success'
                                : 'warning'
                          }
                          label={statusLabel(currentStatus, locale)}
                        />
                        {currentStatus !== 'withdrawn' && currentStatus !== 'rejected' && (
                          <Button variant="ghost" size="sm" onClick={() => setWithdrawTargetId(String(app.id))} className="text-red-700 hover:bg-red-50 hover:text-red-800">
                            {tr(locale, 'سحب الطلب', 'Retirer', 'Withdraw')}
                          </Button>
                        )}
                      </div>
                    </div>

                    {/* Visual Status Pipeline Steps */}
                    {currentStatus !== 'withdrawn' && currentStatus !== 'rejected' && (
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2">
                        {PIPELINE_STEPS.map((st, idx) => {
                          const completed = stepIdx >= idx;
                          const active = stepIdx === idx;
                          return (
                            <div
                              key={st}
                              className={`rounded-lg border px-2.5 py-2 text-[11px] font-semibold flex items-center gap-1.5 ${
                                active
                                  ? 'border-[#12B8A6] bg-[#12B8A6]/10 text-[#0D9488]'
                                  : completed
                                    ? 'border-[#E2E8F0] bg-[#F5F7FA] text-[#101D33]'
                                    : 'border-[#E2E8F0] bg-white text-[#64748B]'
                              }`}
                            >
                              <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${completed ? 'text-[#12B8A6]' : 'text-slate-300'}`} />
                              <span className="truncate">{statusLabel(st, locale)}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Chronological Events */}
                    <div className="pt-3 border-t border-[#E2E8F0] space-y-1.5">
                      {events.map((ev) => (
                        <div key={String(ev.id)} className="text-xs text-[#64748B] flex flex-wrap items-center gap-2">
                          <span className="font-mono tabular-nums text-[11px] text-[#64748B]">
                            {formatDateLabel(String(ev.createdAt), locale)}
                          </span>
                          <span className="font-semibold text-[#101D33]">{statusLabel(String(ev.status), locale)}</span>
                          <span>— {String(ev.note)}</span>
                        </div>
                      ))}
                    </div>
                  </Card>
                );
              })
            )}
          </div>
        )}

        {tab === 'saved' && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#101D33]">{tr(locale, 'الوظائف المحفوظة', 'Offres sauvegardées', 'Saved Jobs')}</h2>
            {savedJobs.length === 0 ? (
              <EmptyState
                title={tr(locale, 'لا توجد وظائف محفوظة', 'Aucune offre sauvegardée', 'No saved jobs')}
                actionLabel={t('nav.jobs')}
                onAction={() => onNavigate('jobs')}
              />
            ) : (
              savedJobs.map((sj) => (
                <Card key={String(sj.id)} className="p-4 sm:p-5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onNavigate('job-detail', String(sj.id))}
                      className="font-bold text-sm text-[#101D33] hover:text-[#0D9488] text-start"
                    >
                      {pickLocalized({ ar: String(sj.titleAr || ''), fr: String(sj.titleFr || ''), en: String(sj.titleEn || '') })}
                    </button>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      {String(sj.companyName)} · {pickLocalized({ ar: String(sj.cityAr || ''), fr: String(sj.cityFr || ''), en: String(sj.cityEn || '') })}
                    </p>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => onNavigate('job-detail', String(sj.id))}>
                    {tr(locale, 'عرض الفرصة', 'Voir l’offre', 'View')}
                  </Button>
                </Card>
              ))
            )}
          </div>
        )}

        {tab === 'interviews' && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#101D33]">{tr(locale, 'المقابلات المبرمجة', 'Entretiens planifiés', 'Scheduled Interviews')}</h2>
            {interviews.length === 0 ? (
              <EmptyState title={tr(locale, 'لا توجد مقابلات مبرمجة حالياً', 'Aucun entretien planifié', 'No interviews scheduled yet')} />
            ) : (
              interviews.map((iv) => (
                <Card key={String(iv.id)} className="p-5 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-bold text-sm text-[#101D33]">
                      {pickLocalized({
                        ar: String(iv.jobTitleAr || iv.jobTitleFr || ''),
                        fr: String(iv.jobTitleFr || ''),
                        en: String(iv.jobTitleEn || iv.jobTitleFr || ''),
                      })}{' '}
                      — {String(iv.companyName)}
                    </p>
                    <p className="text-xs text-[#64748B] mt-1">
                      <span className="font-mono tabular-nums">{String(iv.scheduled_at)}</span> · {String(iv.mode)} · {String(iv.location_or_link)}
                    </p>
                  </div>
                  <Badge tone="teal">{String(iv.mode)}</Badge>
                </Card>
              ))
            )}
          </div>
        )}

        {tab === 'recommended' && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#101D33]">
              {tr(locale, 'توصيات فرص العمل الشفافة', 'Recommandations d’emploi transparentes', 'Transparent Job Recommendations')}
            </h2>
            {recommended.length === 0 ? (
              <EmptyState title={t('common.noResults')} actionLabel={t('nav.jobs')} onAction={() => onNavigate('jobs')} />
            ) : (
              recommended.map((rec) => {
                const match = rec.match as { score: number; matchedSkills: string[]; missingSkills: string[]; methodology: string };
                return (
                  <Card key={String(rec.id)} className="p-5 flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1">
                      <button
                        type="button"
                        onClick={() => onNavigate('job-detail', String(rec.id))}
                        className="font-bold text-sm text-[#101D33] hover:text-[#0D9488] text-start"
                      >
                        {pickLocalized({ ar: String(rec.titleAr || ''), fr: String(rec.titleFr || ''), en: String(rec.titleEn || '') })}
                      </button>
                      <p className="text-xs text-[#64748B]">
                        {String(rec.companyName)} · {tr(locale, 'المهارات المطابقة:', 'Compétences :', 'Matched:')}{' '}
                        {match.matchedSkills.join(', ') || tr(locale, 'قيد التقييم', 'En cours', 'None')}
                      </p>
                      <p className="text-xs text-[#64748B]">{match.methodology}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-lg font-bold font-mono tabular-nums text-[#0D9488]">{match.score}%</span>
                      <Button variant="teal" size="sm" onClick={() => onNavigate('job-detail', String(rec.id))}>
                        {t('common.apply')}
                      </Button>
                    </div>
                  </Card>
                );
              })
            )}
          </div>
        )}

        {tab === 'training' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-[#101D33]">
                {tr(locale, 'التكوينات المسجلة والشهادات المعتمدة', 'Formations & Certificats vérifiés', 'Training Enrollments & Verified Certificates')}
              </h2>
              <Button variant="secondary" size="sm" onClick={() => onNavigate('academy')}>
                {t('nav.academy')}
              </Button>
            </div>
            {enrollments.length === 0 ? (
              <EmptyState
                title={tr(locale, 'لم تسجل في أي تكوين بعد', 'Aucune inscription en formation', 'No training enrollments yet')}
                actionLabel={t('nav.academy')}
                onAction={() => onNavigate('academy')}
              />
            ) : (
              enrollments.map((enr) => (
                <Card key={String(enr.id)} className="p-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-bold text-sm text-[#101D33]">
                      {pickLocalized({ ar: String(enr.titleAr || enr.titleFr || ''), fr: String(enr.titleFr || ''), en: String(enr.titleEn || enr.titleFr || '') })}
                    </p>
                    <p className="text-xs text-[#64748B]">{String(enr.providerName)}</p>
                  </div>
                  <StatusLabel
                    tone={enr.certificate_code ? 'success' : 'neutral'}
                    label={enr.certificate_code ? `Cert: ${String(enr.certificate_code)}` : String(enr.status)}
                  />
                </Card>
              ))
            )}
            {certificates.length > 0 && (
              <Card className="p-5 border-emerald-200 space-y-2">
                <h3 className="text-sm font-bold text-[#101D33] flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#12B8A6]" />
                  <span>{tr(locale, 'الشهادات المعتمدة', 'Certificats vérifiés', 'Verified Certificates')}</span>
                </h3>
                {certificates.map((cert) => (
                  <p key={String(cert.id)} className="text-xs text-[#101D33]">
                    {String(cert.title)} · {String(cert.issuer)} ·{' '}
                    <span className="font-mono font-semibold text-[#0D9488]">{String(cert.certificateCode)}</span>
                  </p>
                ))}
              </Card>
            )}
          </div>
        )}

        {tab === 'notifications' && (
          <Card className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#101D33]">{tr(locale, 'الإشعارات', 'Notifications', 'Notifications')}</h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={async () => {
                  await apiFetch('/api/candidate/notifications/read', { method: 'POST' });
                  loadDashboard();
                }}
              >
                {tr(locale, 'تحديد الكل كمقروء', 'Tout marquer comme lu', 'Mark all read')}
              </Button>
            </div>
            {notifications.length === 0 ? (
              <EmptyState title={tr(locale, 'لا توجد إشعارات جديدة', 'Aucune notification', 'No notifications')} />
            ) : (
              <ul className="divide-y divide-[#E2E8F0]">
                {notifications.map((n) => (
                  <li key={String(n.id)} className="py-3 flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#101D33]">{String(n.title)}</p>
                      <p className="text-xs text-[#64748B] mt-0.5">{String(n.body)}</p>
                    </div>
                    {!n.isRead && <Badge tone="teal">{tr(locale, 'جديد', 'Nouveau', 'New')}</Badge>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

        {tab === 'settings' && (
          <Card className="p-6 space-y-6">
            <div>
              <h2 className="text-lg font-bold text-[#101D33]">
                {tr(locale, 'الخصوصية وظهور الملف الشخصي', 'Confidentialité & Visibilité', 'Privacy & Visibility Settings')}
              </h2>
              <p className="text-xs text-[#64748B] mt-1">
                {tr(
                  locale,
                  'تحكم في إمكانية ظهور ملفك للمشغلين الموثقين في البحث عن الكفاءات.',
                  'Contrôlez qui peut découvrir votre profil dans la recherche de talents.',
                  'Control whether verified employers can discover your profile in Talent Search.'
                )}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {(['public', 'applied_only', 'hidden'] as VisibilityMode[]).map((vm) => (
                  <button
                    key={vm}
                    type="button"
                    onClick={async () => {
                      setVisibilityMode(vm);
                      await apiFetch('/api/candidate/profile', {
                        method: 'PUT',
                        body: JSON.stringify({ headline, bio, visibilityMode: vm, yearsExperience, openToRemote, portfolioUrl, languages: ['Arabic', 'French'] }),
                      });
                      onNotify(tr(locale, 'تم تحديث إعداد الخصوصية.', 'Visibilité mise à jour.', `Visibility updated to ${vm}`));
                    }}
                    className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                      visibilityMode === vm ? 'bg-[#101D33] text-white border-[#101D33]' : 'bg-white text-[#101D33] border-[#E2E8F0] hover:bg-[#F5F7FA]'
                    }`}
                  >
                    {vm}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm font-bold text-[#101D33]">
                  {tr(locale, 'المصادقة متعددة العوامل (MFA)', 'Authentification à deux facteurs (MFA)', 'Multi-Factor Authentication (MFA)')}
                </p>
                <p className="text-xs text-[#64748B]">
                  {tr(locale, 'حماية إضافية لتأمين حسابك.', 'Vérification supplémentaire pour la sécurité du compte.', 'Additional verification for account security.')}
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={handleToggleMfa}>
                {mfaEnabled
                  ? tr(locale, 'تعطيل MFA', 'Désactiver MFA', 'Disable MFA')
                  : tr(locale, 'تفعيل MFA', 'Activer MFA', 'Enable MFA')}
              </Button>
            </div>

            <div className="pt-4 border-t border-[#E2E8F0]">
              <p className="text-sm font-bold text-red-700">{tr(locale, 'حذف الحساب', 'Suppression du compte', 'Account Deletion')}</p>
              <p className="text-xs text-[#64748B] mt-1">
                {tr(
                  locale,
                  'إيقاف الحساب وإلغاء جميع الجلسات النشطة بشكل فوري.',
                  'Désactiver votre compte et révoquer toutes les sessions actives.',
                  'Deactivate your account and revoke all active sessions.'
                )}
              </p>
              <div className="mt-3">
                <Button variant="danger" size="sm" onClick={() => setConfirmDeleteAccount(true)}>
                  {tr(locale, 'طلب حذف الحساب', 'Demander la suppression', 'Request Account Deletion')}
                </Button>
              </div>
            </div>
          </Card>
        )}
      </div>

      {/* Confirm Withdraw Application */}
      {withdrawTargetId && (
        <ConfirmDialog
          title={tr(locale, 'تأكيد سحب الترشيح', 'Retirer la candidature', 'Withdraw Application')}
          description={tr(
            locale,
            'هل تريد سحب هذا الترشيح؟ سيتم إشعار المشغل بتغيير الحالة.',
            'Voulez-vous vraiment retirer cette candidature ?',
            'Are you sure you want to withdraw this application?'
          )}
          confirmLabel={tr(locale, 'سحب الترشيح', 'Confirmer le retrait', 'Withdraw')}
          cancelLabel={t('common.cancel')}
          loading={confirmLoading}
          onConfirm={confirmWithdraw}
          onCancel={() => setWithdrawTargetId(null)}
        />
      )}

      {/* Confirm Delete CV */}
      {deleteCvTarget && (
        <ConfirmDialog
          title={tr(locale, 'حذف السيرة الذاتية', 'Supprimer le CV', 'Delete Resume')}
          description={tr(
            locale,
            `هل تريد حذف الملف "${deleteCvTarget.name}" نهائياً؟`,
            `Supprimer définitivement "${deleteCvTarget.name}" ?`,
            `Permanently remove "${deleteCvTarget.name}"?`
          )}
          confirmLabel={tr(locale, 'حذف', 'Supprimer', 'Delete')}
          cancelLabel={t('common.cancel')}
          loading={confirmLoading}
          onConfirm={confirmDeleteCv}
          onCancel={() => setDeleteCvTarget(null)}
        />
      )}

      {/* Confirm Account Deletion */}
      {confirmDeleteAccount && (
        <ConfirmDialog
          title={tr(locale, 'تأكيد حذف الحساب', 'Confirmation de suppression', 'Confirm Account Deletion')}
          description={tr(
            locale,
            'سيؤدي هذا الإجراء إلى تعطيل حسابك وإغلاق كافة الجلسات النشطة فوراً.',
            'Cette action désactivera votre compte et fermera toutes les sessions actives.',
            'This will deactivate your account and revoke all active sessions immediately.'
          )}
          confirmLabel={tr(locale, 'تأكيد الحذف', 'Confirmer la suppression', 'Confirm Deletion')}
          cancelLabel={t('common.cancel')}
          loading={confirmLoading}
          onConfirm={handleConfirmDeleteAccount}
          onCancel={() => setConfirmDeleteAccount(false)}
        />
      )}
    </div>
  );
};
