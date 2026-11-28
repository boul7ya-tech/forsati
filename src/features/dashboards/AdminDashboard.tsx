import React, { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Briefcase,
  Building2,
  Download,
  Flag,
  GraduationCap,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { apiFetch, downloadProtectedFile } from '../../lib/api';
import { ALL_ROLES } from '../../lib/domain';
import { useI18n } from '../../i18n/I18nContext';
import type { Locale, UserRole, UserSession } from '../../types/forssati';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Input,
  LoadingRows,
  SearchField,
  Select,
  StatusLabel,
  formatDateLabel,
} from '../../components/UIPrimitives';

interface AdminDashboardProps {
  user: UserSession;
  onNotify: (msg: string) => void;
}

type AdminTab =
  | 'overview'
  | 'companies'
  | 'jobs'
  | 'users'
  | 'reports'
  | 'training'
  | 'analytics'
  | 'audit'
  | 'settings';

function tr(locale: Locale, ar: string, fr: string, en: string): string {
  return locale === 'ar' ? ar : locale === 'fr' ? fr : en;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ user, onNotify }) => {
  const { locale, dir, t, pickLocalized } = useI18n();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [data, setData] = useState<Record<string, unknown> | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [jobStatusFilter, setJobStatusFilter] = useState('all');
  const [selectedJobIds, setSelectedJobIds] = useState<string[]>([]);
  const [bulkConfirmStatus, setBulkConfirmStatus] = useState<'published' | 'rejected' | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  // New category input
  const [catAr, setCatAr] = useState('');
  const [catFr, setCatFr] = useState('');
  const [catEn, setCatEn] = useState('');

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await apiFetch<Record<string, unknown>>('/api/admin/overview');
      setData(res);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : tr(locale, 'تعذر تحميل لوحة الإدارة.', 'Impossible de charger la console admin.', 'Unable to load admin control center.')
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleVerifyCompany = async (companyId: string, decision: 'verified' | 'rejected') => {
    await apiFetch(`/api/admin/companies/${companyId}/verify`, {
      method: 'POST',
      body: JSON.stringify({ decision, note: `Reviewed by ${user.email}` }),
    });
    onNotify(tr(locale, `تم تحديث حالة الشركة (${decision}).`, `Entreprise : ${decision}.`, `Company ${decision}.`));
    load();
  };

  const handleModerateJob = async (jobId: string, status: 'published' | 'rejected' | 'archived') => {
    await apiFetch(`/api/admin/jobs/${jobId}/moderate`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    });
    onNotify(tr(locale, `تم تحديث حالة العرض (${status}).`, `Offre marquée ${status}.`, `Job marked ${status}.`));
    load();
  };

  const confirmBulkModerate = async () => {
    if (!bulkConfirmStatus || selectedJobIds.length === 0) return;
    setConfirmLoading(true);
    try {
      await apiFetch('/api/admin/jobs/bulk-moderate', {
        method: 'POST',
        body: JSON.stringify({ jobIds: selectedJobIds, status: bulkConfirmStatus }),
      });
      setSelectedJobIds([]);
      onNotify(tr(locale, 'تم التحديث الجماعي للعروض.', 'Mise à jour groupée effectuée.', `Bulk updated to ${bulkConfirmStatus}.`));
      setBulkConfirmStatus(null);
      await load();
    } finally {
      setConfirmLoading(false);
    }
  };

  const handleAssignRole = async (userId: string, role: UserRole) => {
    await apiFetch(`/api/admin/users/${userId}/roles`, {
      method: 'POST',
      body: JSON.stringify({ roles: [role] }),
    });
    onNotify(tr(locale, `تم تحديث دور المستخدم إلى ${role}.`, `Rôle mis à jour : ${role}.`, `Updated user role to ${role}.`));
    load();
  };

  const handleResolveReport = async (reportId: string, status: 'resolved' | 'dismissed') => {
    await apiFetch(`/api/admin/reports/${reportId}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ status, note: 'Reviewed by moderator/admin' }),
    });
    onNotify(tr(locale, `تم تحديث التبليغ (${status}).`, `Signalement ${status}.`, `Report ${status}.`));
    load();
  };

  const handleCourseStatus = async (courseId: string, status: 'published' | 'archived') => {
    await apiFetch(`/api/admin/courses/${courseId}/status`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    });
    onNotify(tr(locale, `تم تحديث حالة الدورة (${status}).`, `Formation marquée ${status}.`, `Course marked ${status}.`));
    load();
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/admin/taxonomies/category', {
      method: 'POST',
      body: JSON.stringify({ nameAr: catAr, nameFr: catFr, nameEn: catEn }),
    });
    setCatAr('');
    setCatFr('');
    setCatEn('');
    onNotify(tr(locale, 'تمت إضافة التصنيف الجديد.', 'Catégorie ajoutée.', 'Category added.'));
    load();
  };

  const handleToggleSetting = async (key: string, currentValue: string) => {
    const nextValue = currentValue === 'true' ? 'false' : 'true';
    await apiFetch('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({ key, value: nextValue }),
    });
    onNotify(tr(locale, 'تم تحديث الإعداد.', 'Paramètre mis à jour.', `Updated ${key} = ${nextValue}`));
    load();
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
        <ErrorState message={loadError || 'Unable to load admin overview.'} onRetry={load} />
      </div>
    );
  }

  const indicators = data.indicators as Record<string, number>;
  const users = (data.users as Array<Record<string, unknown>>) || [];
  const companies = (data.companies as Array<Record<string, unknown>>) || [];
  const jobs = (data.jobs as Array<Record<string, unknown>>) || [];
  const providers = (data.providers as Array<Record<string, unknown>>) || [];
  const courses = (data.courses as Array<Record<string, unknown>>) || [];
  const reports = (data.reports as Array<Record<string, unknown>>) || [];
  const tickets = (data.tickets as Array<Record<string, unknown>>) || [];
  const auditLogs = (data.auditLogs as Array<Record<string, unknown>>) || [];
  const securityEvents = (data.securityEvents as Array<Record<string, unknown>>) || [];
  const aiUsage = (data.aiUsage as Array<Record<string, unknown>>) || [];
  const categoryDist = (data.categoryDistribution as Array<{ name: string; count: number }>) || [];
  const regionDist = (data.regionDistribution as Array<{ name: string; count: number }>) || [];
  const settings = (data.settings as Array<{ key: string; value: string }>) || [];

  const filteredUsers = users.filter(
    (u) =>
      !searchTerm.trim() ||
      String(u.email).toLowerCase().includes(searchTerm.toLowerCase()) ||
      String(u.fullName).toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredJobs =
    jobStatusFilter === 'all' ? jobs : jobs.filter((j) => String(j.status) === jobStatusFilter);

  const adminTabs: Array<{
    id: AdminTab;
    label: string;
    count?: number;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'overview', label: tr(locale, 'المؤشرات العامة', 'Vue générale', 'Overview'), icon: LayoutDashboard },
    { id: 'companies', label: tr(locale, 'الشركات والتوثيق', 'Entreprises', 'Employers & Verification'), count: companies.filter((c) => !c.verified).length, icon: Building2 },
    { id: 'jobs', label: tr(locale, 'مراجعة العروض', 'Modération offres', 'Jobs Moderation'), count: indicators.pendingJobs, icon: Briefcase },
    { id: 'users', label: tr(locale, 'المستخدمون والأدوار', 'Utilisateurs & Rôles', 'Users & Roles'), count: indicators.totalUsers, icon: Users },
    { id: 'reports', label: tr(locale, 'التبليغات والدعم', 'Signalements & Support', 'Reports & Support'), count: indicators.reportedContent, icon: Flag },
    { id: 'training', label: tr(locale, 'إدارة التكوين', 'Formations', 'Training Management'), count: courses.length, icon: GraduationCap },
    { id: 'analytics', label: tr(locale, 'التحليلات', 'Analytique', 'Platform Analytics'), icon: BarChart3 },
    { id: 'audit', label: tr(locale, 'سجل التدقيق والأمان', 'Audit & Sécurité', 'Audit Logs'), icon: Activity },
    { id: 'settings', label: tr(locale, 'الإعدادات والتصنيفات', 'Paramètres', 'System Settings'), icon: Settings },
  ];

  const CollapseIcon = sidebarCollapsed
    ? dir === 'rtl'
      ? PanelLeftClose
      : PanelLeftOpen
    : dir === 'rtl'
      ? PanelLeftOpen
      : PanelLeftClose;

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8">
      {/* Mobile Header + Tabs */}
      <div className="lg:hidden space-y-3 mb-6">
        <Card className="p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-[#101D33]">
              {tr(locale, 'مركز إدارة فرصتي', 'Console Admin FORSSATI', 'Admin Control Center')}
            </p>
            <p className="text-xs text-[#64748B] font-mono">{user.roles.join(', ')}</p>
          </div>
          <Badge tone="navy">RBAC</Badge>
        </Card>
        <nav aria-label="Admin dashboard tabs" className="flex overflow-x-auto gap-1.5 pb-1">
          {adminTabs.map((item) => {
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

      {/* Desktop Collapsible Sidebar Layout */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <aside
          className={`hidden lg:flex flex-col shrink-0 lg:sticky lg:top-20 rounded-xl border border-[#E2E8F0] bg-white p-3 space-y-2 transition-all duration-200 ${
            sidebarCollapsed ? 'w-[72px]' : 'w-64'
          }`}
        >
          <div className="flex items-center justify-between gap-2 px-2 py-2 border-b border-[#E2E8F0]">
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#101D33] truncate">
                  {tr(locale, 'مركز الإدارة', 'Console Admin', 'Control Center')}
                </p>
                <p className="text-[11px] text-[#64748B] font-mono truncate">{user.roles.join(', ')}</p>
              </div>
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="p-2 rounded-lg text-[#64748B] hover:text-[#101D33] hover:bg-[#F5F7FA] min-w-[36px] min-h-[36px] flex items-center justify-center mx-auto lg:mx-0"
            >
              <CollapseIcon className="w-4 h-4" />
            </button>
          </div>

          <nav aria-label="Admin navigation" className="space-y-0.5">
            {adminTabs.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  title={item.label}
                  className={`w-full flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between'} gap-2 text-start min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    active ? 'bg-[#101D33] text-white' : 'text-[#101D33] hover:bg-[#F5F7FA]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#12B8A6]' : 'text-[#64748B]'}`} aria-hidden="true" />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!sidebarCollapsed && item.count !== undefined && (
                    <span
                      className={`font-mono tabular-nums text-[11px] px-1.5 py-0.5 rounded ${
                        active ? 'bg-white/15 text-white' : 'bg-[#F5F7FA] text-[#64748B]'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Workspace */}
        <div className="flex-1 min-w-0 w-full space-y-6">
          {tab === 'overview' && (
            <div className="space-y-6">
              <Card className="p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#0D9488]">
                    {tr(locale, 'مؤشرات المنصة الحية', 'Indicateurs temps réel', 'Real-Time Database Indicators')}
                  </p>
                  <h1 className="text-xl sm:text-2xl font-bold text-[#101D33]">
                    {tr(locale, 'لوحة المراقبة والإدارة', 'Centre de pilotage FORSSATI', 'FORSSATI Administration Overview')}
                  </h1>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => downloadProtectedFile('/api/admin/export/jobs', 'forssati-jobs.csv')}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{tr(locale, 'تصدير الوظائف CSV', 'Exporter Offres CSV', 'Export Jobs CSV')}</span>
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => downloadProtectedFile('/api/admin/export/companies', 'forssati-companies.csv')}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{tr(locale, 'تصدير الشركات CSV', 'Exporter Entreprises CSV', 'Export Companies CSV')}</span>
                  </Button>
                </div>
              </Card>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
                {[
                  [tr(locale, 'إجمالي المستخدمين', 'Utilisateurs', 'Total Users'), indicators.totalUsers],
                  [tr(locale, 'المترشحون', 'Candidats', 'Candidates'), indicators.activeCandidates],
                  [tr(locale, 'الشركات المسجلة', 'Entreprises', 'Companies'), indicators.registeredCompanies],
                  [tr(locale, 'شركات موثقة', 'Entreprises vérifiées', 'Verified Co.'), indicators.verifiedCompanies],
                  [tr(locale, 'الوظائف المنشورة', 'Offres publiées', 'Published Jobs'), indicators.publishedJobs],
                  [tr(locale, 'عروض بانتظار المراجعة', 'Offres en attente', 'Pending Jobs'), indicators.pendingJobs],
                  [tr(locale, 'الترشيحات', 'Candidatures', 'Applications'), indicators.applications],
                  [tr(locale, 'الدورات التكوينية', 'Formations', 'Training Courses'), indicators.trainingListings],
                  [tr(locale, 'تبليغات مفتوحة', 'Signalements ouverts', 'Open Reports'), indicators.reportedContent],
                  [tr(locale, 'مسجلون جدد (7 أيام)', 'Nouveaux (7j)', 'New Users (7d)'), indicators.newRegistrations7d],
                ].map(([label, val]) => (
                  <Card key={String(label)} className="p-4">
                    <p className="text-xs text-[#64748B] truncate">{String(label)}</p>
                    <p className="text-2xl font-bold font-mono tabular-nums text-[#101D33] mt-1">{String(val)}</p>
                  </Card>
                ))}
              </div>

              {/* Action Queues Preview */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#64748B]">{tr(locale, 'توثيق الشركات', 'Vérifications', 'Pending Companies')}</span>
                    <ShieldCheck className="w-4 h-4 text-[#12B8A6]" />
                  </div>
                  <p className="text-2xl font-bold font-mono tabular-nums text-[#101D33]">
                    {companies.filter((c) => !c.verified).length}
                  </p>
                  <Button variant="secondary" size="sm" onClick={() => setTab('companies')}>
                    {tr(locale, 'مراجعة الملفات', 'Examiner', 'Review Dossiers')}
                  </Button>
                </Card>
                <Card className="p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#64748B]">{tr(locale, 'مراجعة العروض', 'Modération offres', 'Pending Jobs')}</span>
                    <Briefcase className="w-4 h-4 text-[#12B8A6]" />
                  </div>
                  <p className="text-2xl font-bold font-mono tabular-nums text-[#101D33]">
                    {indicators.pendingJobs}
                  </p>
                  <Button variant="secondary" size="sm" onClick={() => setTab('jobs')}>
                    {tr(locale, 'فتح قائمة المراجعة', 'Modérer', 'Open Queue')}
                  </Button>
                </Card>
                <Card className="p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#64748B]">{tr(locale, 'التبليغات والدعم', 'Signalements', 'Open Reports')}</span>
                    <Flag className="w-4 h-4 text-[#12B8A6]" />
                  </div>
                  <p className="text-2xl font-bold font-mono tabular-nums text-[#101D33]">
                    {indicators.reportedContent}
                  </p>
                  <Button variant="secondary" size="sm" onClick={() => setTab('reports')}>
                    {tr(locale, 'معالجة التبليغات', 'Traiter', 'Handle Reports')}
                  </Button>
                </Card>
              </div>
            </div>
          )}

          {tab === 'companies' && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#101D33]">
                {tr(locale, 'المشغلون وطلبات توثيق الشركات', 'Entreprises & Vérifications ICE/RC', 'Employers & Company Verification')}
              </h2>
              <Card className="divide-y divide-[#E2E8F0]">
                {companies.length === 0 ? (
                  <div className="p-6">
                    <EmptyState title={t('common.noResults')} />
                  </div>
                ) : (
                  companies.map((c) => (
                    <div key={String(c.id)} className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="font-bold text-sm text-[#101D33]">{String(c.name)}</p>
                        <p className="text-xs text-[#64748B] font-mono mt-0.5">
                          ICE: {String(c.ice_number || 'N/A')} · RC: {String(c.rc_number || 'N/A')} · {String(c.cityName || '')}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusLabel tone={c.verified ? 'success' : 'warning'} label={String(c.verification_status)} />
                        {!c.verified && (
                          <Button variant="teal" size="sm" onClick={() => handleVerifyCompany(String(c.id), 'verified')}>
                            {tr(locale, 'توثيق الشركة', 'Vérifier', 'Verify Company')}
                          </Button>
                        )}
                        {c.verification_status === 'pending' && (
                          <Button variant="ghost" size="sm" onClick={() => handleVerifyCompany(String(c.id), 'rejected')} className="text-red-700 hover:bg-red-50">
                            {tr(locale, 'رفض', 'Refuser', 'Reject')}
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </Card>
            </div>
          )}

          {tab === 'jobs' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-[#101D33]">
                  {tr(locale, 'مراقبة ومراجعة عروض العمل', 'Modération des offres d’emploi', 'Job Moderation Queue')}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="w-44">
                    <Select
                      aria-label="Filter jobs by status"
                      value={jobStatusFilter}
                      onChange={(e) => setJobStatusFilter(e.target.value)}
                    >
                      <option value="all">{tr(locale, 'كل الحالات', 'Tous les statuts', 'All statuses')}</option>
                      <option value="pending_moderation">pending_moderation</option>
                      <option value="published">published</option>
                      <option value="rejected">rejected</option>
                      <option value="expired">expired</option>
                    </Select>
                  </div>
                  {selectedJobIds.length > 0 && (
                    <>
                      <Button variant="teal" size="sm" onClick={() => setBulkConfirmStatus('published')}>
                        {tr(locale, `نشر المحدد (${selectedJobIds.length})`, `Publier (${selectedJobIds.length})`, `Bulk Approve (${selectedJobIds.length})`)}
                      </Button>
                      <Button variant="danger" size="sm" onClick={() => setBulkConfirmStatus('rejected')}>
                        {tr(locale, 'رفض المحدد', 'Rejeter', 'Bulk Reject')}
                      </Button>
                    </>
                  )}
                </div>
              </div>

              <Card className="divide-y divide-[#E2E8F0]">
                {filteredJobs.length === 0 ? (
                  <div className="p-6">
                    <EmptyState title={t('common.noResults')} />
                  </div>
                ) : (
                  filteredJobs.map((j) => (
                    <div key={String(j.id)} className="p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          aria-label={`Select ${String(j.title_fr)}`}
                          checked={selectedJobIds.includes(String(j.id))}
                          onChange={(e) => {
                            const id = String(j.id);
                            setSelectedJobIds((prev) => (e.target.checked ? [...prev, id] : prev.filter((x) => x !== id)));
                          }}
                          className="mt-1 rounded border-[#E2E8F0]"
                        />
                        <div>
                          <p className="font-bold text-sm text-[#101D33]">
                            {pickLocalized({
                              ar: String(j.title_ar || j.title_fr || ''),
                              fr: String(j.title_fr || ''),
                              en: String(j.title_en || j.title_fr || ''),
                            })}
                          </p>
                          <p className="text-xs text-[#64748B] mt-0.5">
                            {String(j.companyName)} · {String(j.cityName)} ·{' '}
                            <span className="font-mono">{String(j.status)}</span>
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {j.status !== 'published' && (
                          <Button variant="teal" size="sm" onClick={() => handleModerateJob(String(j.id), 'published')}>
                            {tr(locale, 'اعتماد ونشر', 'Approuver', 'Approve & Publish')}
                          </Button>
                        )}
                        {j.status !== 'rejected' && (
                          <Button variant="ghost" size="sm" onClick={() => handleModerateJob(String(j.id), 'rejected')} className="text-red-700 hover:bg-red-50">
                            {tr(locale, 'رفض', 'Rejeter', 'Reject')}
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </Card>
            </div>
          )}

          {tab === 'users' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-[#101D33]">
                  {tr(locale, 'المستخدمون وصلاحيات الوصول (RBAC)', 'Utilisateurs & Rôles RBAC', 'Users & RBAC Permissions')}
                </h2>
                <div className="w-full sm:w-72">
                  <SearchField
                    value={searchTerm}
                    onChange={setSearchTerm}
                    placeholder={tr(locale, 'بحث بالاسم أو البريد...', 'Rechercher par email ou nom...', 'Search by email or name...')}
                  />
                </div>
              </div>
              <Card className="overflow-x-auto">
                <table className="w-full text-xs text-start">
                  <thead className="bg-[#F5F7FA] text-[#64748B] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="p-3.5 text-start font-semibold">{tr(locale, 'المستخدم', 'Utilisateur', 'User')}</th>
                      <th className="p-3.5 text-start font-semibold">{tr(locale, 'الأدوار الحالية', 'Rôles', 'Roles')}</th>
                      <th className="p-3.5 text-start font-semibold">{tr(locale, 'تعيين الدور', 'Attribuer un rôle', 'Assign Role')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {filteredUsers.map((u) => (
                      <tr key={String(u.id)}>
                        <td className="p-3.5">
                          <p className="font-semibold text-[#101D33]">{String(u.fullName)}</p>
                          <p className="text-[#64748B] font-mono text-[11px]">{String(u.email)}</p>
                        </td>
                        <td className="p-3.5">
                          <div className="flex flex-wrap gap-1">
                            {((u.roles as string[]) || []).map((r) => (
                              <Badge key={r} tone="neutral">
                                {r}
                              </Badge>
                            ))}
                          </div>
                        </td>
                        <td className="p-3.5 w-48">
                          <Select
                            aria-label={`Assign role for ${String(u.email)}`}
                            defaultValue={((u.roles as string[]) || [])[0] || 'candidate'}
                            onChange={(e) => handleAssignRole(String(u.id), e.target.value as UserRole)}
                          >
                            {ALL_ROLES.filter((r) => r !== 'visitor').map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </Select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            </div>
          )}

          {tab === 'reports' && (
            <div className="space-y-6">
              <Card className="p-5 sm:p-6 space-y-3">
                <h2 className="text-base font-bold text-[#101D33]">
                  {tr(locale, `تبليغات الاحتيال والمحتوى (${reports.length})`, `Signalements (${reports.length})`, `Fraud & Abuse Reports (${reports.length})`)}
                </h2>
                {reports.length === 0 ? (
                  <p className="text-xs text-[#64748B]">{tr(locale, 'لا توجد تبليغات مسجلة.', 'Aucun signalement.', 'No reports filed.')}</p>
                ) : (
                  <div className="divide-y divide-[#E2E8F0]">
                    {reports.map((rep) => (
                      <div key={String(rep.id)} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="font-bold text-[#101D33]">
                            {String(rep.reason)} <span className="font-mono text-[#64748B]">({String(rep.target_type)})</span>
                          </p>
                          <p className="text-[#64748B] mt-0.5">{String(rep.details)}</p>
                        </div>
                        {rep.status === 'open' ? (
                          <div className="flex gap-2">
                            <Button variant="primary" size="sm" onClick={() => handleResolveReport(String(rep.id), 'resolved')}>
                              {tr(locale, 'حل', 'Résoudre', 'Resolve')}
                            </Button>
                            <Button variant="secondary" size="sm" onClick={() => handleResolveReport(String(rep.id), 'dismissed')}>
                              {tr(locale, 'تجاهل', 'Rejeter', 'Dismiss')}
                            </Button>
                          </div>
                        ) : (
                          <StatusLabel tone="success" label={String(rep.status)} />
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="p-5 sm:p-6 space-y-3">
                <h2 className="text-base font-bold text-[#101D33]">
                  {tr(locale, `تذاكر الدعم (${tickets.length})`, `Tickets Support (${tickets.length})`, `Support Tickets (${tickets.length})`)}
                </h2>
                {tickets.length === 0 ? (
                  <p className="text-xs text-[#64748B]">{tr(locale, 'لا توجد تذاكر دعم.', 'Aucun ticket support.', 'No support tickets.')}</p>
                ) : (
                  <div className="divide-y divide-[#E2E8F0]">
                    {tickets.map((tk) => (
                      <div key={String(tk.id)} className="py-3 text-xs flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="font-bold text-[#101D33]">
                            {String(tk.subject)} — <span className="font-mono text-[#64748B]">{String(tk.email)}</span>
                          </p>
                          <p className="text-[#64748B] mt-0.5">{String(tk.message)}</p>
                        </div>
                        {tk.status === 'open' ? (
                          <Button
                            variant="teal"
                            size="sm"
                            onClick={async () => {
                              await apiFetch(`/api/admin/tickets/${tk.id}/reply`, {
                                method: 'POST',
                                body: JSON.stringify({ reply: 'Reviewed and handled by FORSSATI Support.' }),
                              });
                              load();
                            }}
                          >
                            {tr(locale, 'إغلاق التذكرة', 'Clôturer', 'Mark Resolved')}
                          </Button>
                        ) : (
                          <StatusLabel tone="success" label="resolved" />
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          )}

          {tab === 'training' && (
            <div className="space-y-6">
              <Card className="p-5 sm:p-6 space-y-4">
                <h2 className="text-base font-bold text-[#101D33]">
                  {tr(locale, 'مراكز التكوين المعتمدة', 'Organismes de formation', 'Training Providers')}
                </h2>
                {providers.length === 0 ? (
                  <EmptyState title={t('common.noResults')} />
                ) : (
                  <div className="divide-y divide-[#E2E8F0]">
                    {providers.map((tp) => (
                      <div key={String(tp.id)} className="py-3.5 flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-bold text-sm text-[#101D33]">{String(tp.name)}</p>
                            <StatusLabel tone={tp.verified ? 'success' : 'warning'} label={tp.verified ? t('common.verified') : t('common.unverified')} />
                          </div>
                          <p className="text-xs text-[#64748B] mt-0.5">{String(tp.description)}</p>
                        </div>
                        <Button
                          variant={tp.verified ? 'secondary' : 'teal'}
                          size="sm"
                          onClick={async () => {
                            await apiFetch(`/api/admin/providers/${tp.id}/verify`, {
                              method: 'POST',
                              body: JSON.stringify({ verified: !tp.verified }),
                            });
                            load();
                          }}
                        >
                          {tp.verified
                            ? tr(locale, 'إلغاء التوثيق', 'Révoquer', 'Revoke Verification')
                            : tr(locale, 'توثيق المركز', 'Vérifier le centre', 'Verify Provider')}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="p-5 sm:p-6 space-y-4">
                <h2 className="text-base font-bold text-[#101D33]">
                  {tr(locale, `الدورات التكوينية (${courses.length})`, `Catalogue des formations (${courses.length})`, `Training Courses (${courses.length})`)}
                </h2>
                {courses.length === 0 ? (
                  <EmptyState title={t('common.noResults')} />
                ) : (
                  <div className="divide-y divide-[#E2E8F0]">
                    {courses.map((c) => (
                      <div key={String(c.id)} className="py-3.5 flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <p className="font-bold text-sm text-[#101D33]">
                            {pickLocalized({
                              ar: String(c.title_ar || c.title_fr || ''),
                              fr: String(c.title_fr || ''),
                              en: String(c.title_en || c.title_fr || ''),
                            })}
                          </p>
                          <p className="text-xs text-[#64748B] mt-0.5">
                            {String(c.providerName)} · {String(c.delivery_mode)} ·{' '}
                            <span className="font-mono tabular-nums">
                              {c.is_free ? t('common.free') : `${String(c.price_mad)} ${t('common.mad')}`}
                            </span>
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusLabel
                            tone={c.status === 'published' ? 'success' : 'neutral'}
                            label={String(c.status)}
                          />
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => handleCourseStatus(String(c.id), c.status === 'published' ? 'archived' : 'published')}
                          >
                            {c.status === 'published'
                              ? tr(locale, 'أرشفة', 'Archiver', 'Archive')
                              : tr(locale, 'نشر', 'Publier', 'Publish')}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          )}

          {tab === 'analytics' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card className="p-5 sm:p-6 space-y-3">
                <h2 className="text-sm font-bold text-[#101D33]">
                  {tr(locale, 'توزيع الفرص حسب المجال', 'Offres par catégorie', 'Jobs by Category (DB Query)')}
                </h2>
                {categoryDist.map((item) => (
                  <div key={item.name} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-[#101D33]">{item.name}</span>
                      <span className="font-mono tabular-nums font-bold text-[#101D33]">{item.count}</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#F5F7FA] border border-[#E2E8F0] overflow-hidden">
                      <div className="h-full bg-[#12B8A6]" style={{ width: `${Math.min(100, item.count * 20)}%` }} />
                    </div>
                  </div>
                ))}
              </Card>

              <Card className="p-5 sm:p-6 space-y-3">
                <h2 className="text-sm font-bold text-[#101D33]">
                  {tr(locale, 'توزيع الفرص حسب الجهة', 'Offres par région', 'Jobs by Moroccan Region (DB Query)')}
                </h2>
                {regionDist.map((item) => (
                  <div key={item.name} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-[#101D33]">{item.name}</span>
                      <span className="font-mono tabular-nums font-bold text-[#101D33]">{item.count}</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#F5F7FA] border border-[#E2E8F0] overflow-hidden">
                      <div className="h-full bg-[#101D33]" style={{ width: `${Math.min(100, item.count * 20)}%` }} />
                    </div>
                  </div>
                ))}
              </Card>

              <Card className="md:col-span-2 p-5 sm:p-6">
                <h2 className="text-sm font-bold text-[#101D33] mb-3">
                  {tr(locale, 'استخدام مساعد الذكاء الاصطناعي', 'Utilisation de l’assistant IA', 'FORSSATI AI Usage Breakdown')}
                </h2>
                {aiUsage.length === 0 ? (
                  <p className="text-xs text-[#64748B]">
                    {tr(locale, 'لم يتم تسجيل أي طلبات ذكاء اصطناعي بعد.', 'Aucune requête IA enregistrée.', 'No AI requests recorded yet.')}
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
                    {aiUsage.map((row, idx) => (
                      <div key={idx} className="p-3 rounded-lg bg-[#F5F7FA] border border-[#E2E8F0]">
                        <p className="font-semibold text-[#101D33]">{String(row.feature)}</p>
                        <p className="text-[#64748B] mt-0.5">
                          {String(row.provider)}: {String(row.total)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          )}

          {tab === 'audit' && (
            <div className="space-y-6">
              <Card className="p-5 sm:p-6 space-y-3">
                <h2 className="text-base font-bold text-[#101D33]">{tr(locale, 'سجل التدقيق الإداري', 'Journaux d’audit', 'Audit Logs')}</h2>
                <div className="max-h-72 overflow-y-auto divide-y divide-[#E2E8F0] text-xs font-mono">
                  {auditLogs.map((log) => (
                    <div key={String(log.id)} className="py-2.5">
                      <span className="text-[#64748B] tabular-nums">{formatDateLabel(String(log.created_at), locale)}</span> ·{' '}
                      <strong className="text-[#101D33]">{String(log.action)}</strong> ·{' '}
                      <span>{String(log.actorEmail || 'system')}</span> · {String(log.target_type)}
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-5 sm:p-6 space-y-3">
                <h2 className="text-base font-bold text-[#101D33]">{tr(locale, 'أحداث الأمان', 'Événements de sécurité', 'Security Events')}</h2>
                <div className="max-h-60 overflow-y-auto divide-y divide-[#E2E8F0] text-xs font-mono">
                  {securityEvents.length === 0 ? (
                    <p className="py-2 text-[#64748B]">No security events logged.</p>
                  ) : (
                    securityEvents.map((ev) => (
                      <div key={String(ev.id)} className="py-2.5">
                        <span className="text-[#64748B] tabular-nums">{formatDateLabel(String(ev.created_at), locale)}</span> ·{' '}
                        <strong className="text-[#101D33]">{String(ev.event_type)}</strong> ({String(ev.severity)}) — {String(ev.details)}
                      </div>
                    ))
                  )}
                </div>
              </Card>
            </div>
          )}

          {tab === 'settings' && (
            <div className="space-y-6">
              <Card className="p-5 sm:p-6">
                <form onSubmit={handleAddCategory} className="space-y-4">
                  <h2 className="text-base font-bold text-[#101D33]">
                    {tr(locale, 'إضافة تصنيف وظيفي جديد', 'Ajouter une catégorie', 'Add Job Category')}
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Input required value={catAr} onChange={(e) => setCatAr(e.target.value)} placeholder="الاسم بالعربية" />
                    <Input required value={catFr} onChange={(e) => setCatFr(e.target.value)} placeholder="Nom (FR)" />
                    <Input required value={catEn} onChange={(e) => setCatEn(e.target.value)} placeholder="Name (EN)" />
                  </div>
                  <Button type="submit" variant="primary" size="sm">
                    {tr(locale, 'إضافة التصنيف', 'Ajouter', 'Add Category')}
                  </Button>
                </form>
              </Card>

              <Card className="p-5 sm:p-6 space-y-3">
                <h2 className="text-base font-bold text-[#101D33]">
                  {tr(locale, 'إعدادات المنصة', 'Paramètres de la plateforme', 'Platform Settings')}
                </h2>
                <div className="divide-y divide-[#E2E8F0]">
                  {settings.map((s) => (
                    <div key={s.key} className="flex flex-wrap items-center justify-between gap-3 text-xs py-3">
                      <span className="font-mono font-semibold text-[#101D33]">{s.key}</span>
                      <div className="flex items-center gap-3">
                        <Badge tone={s.value === 'true' ? 'teal' : 'neutral'}>{s.value}</Badge>
                        {(s.value === 'true' || s.value === 'false') && (
                          <Button variant="secondary" size="sm" onClick={() => handleToggleSetting(s.key, s.value)}>
                            {tr(locale, 'تبديل', 'Basculer', 'Toggle')}
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}
        </div>
      </div>

      {/* Confirm Bulk Moderation */}
      {bulkConfirmStatus && (
        <ConfirmDialog
          title={tr(locale, 'تأكيد الإجراء الجماعي', 'Confirmation groupée', 'Confirm Bulk Moderation')}
          description={tr(
            locale,
            `هل تريد تحديث ${selectedJobIds.length} عرض عمل إلى "${bulkConfirmStatus}"؟`,
            `Confirmer le statut "${bulkConfirmStatus}" pour ${selectedJobIds.length} offres ?`,
            `Apply "${bulkConfirmStatus}" to ${selectedJobIds.length} selected job listings?`
          )}
          confirmLabel={tr(locale, 'تأكيد', 'Confirmer', 'Confirm')}
          cancelLabel={t('common.cancel')}
          tone={bulkConfirmStatus === 'rejected' ? 'danger' : 'primary'}
          loading={confirmLoading}
          onConfirm={confirmBulkModerate}
          onCancel={() => setBulkConfirmStatus(null)}
        />
      )}
    </div>
  );
};
