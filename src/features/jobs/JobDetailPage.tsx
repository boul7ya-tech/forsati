import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Bookmark, Calendar, Flag, MapPin, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useI18n } from '../../i18n/I18nContext';
import type { MatchBreakdown, PageRoute, UserSession } from '../../types/forssati';
import {
  Button,
  ErrorState,
  LoadingRows,
  Modal,
  ReportModal,
  Select,
  StatusLabel,
  formatDateLabel,
  formatExperienceLabel,
} from '../../components/UIPrimitives';

interface JobDetailPageProps {
  jobId: string;
  user: UserSession | null;
  autoOpenApply?: boolean;
  onNavigate: (route: PageRoute, param?: string) => void;
  onNotify: (msg: string) => void;
}

export const JobDetailPage: React.FC<JobDetailPageProps> = ({
  jobId,
  user,
  autoOpenApply = false,
  onNavigate,
  onNotify,
}) => {
  const { locale, dir, t, pickLocalized } = useI18n();
  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [job, setJob] = useState<Record<string, unknown> | null>(null);
  const [matchBreakdown, setMatchBreakdown] = useState<MatchBreakdown | null>(null);
  const [related, setRelated] = useState<Array<Record<string, unknown>>>([]);
  const [resumes, setResumes] = useState<Array<{ id: string; originalName: string }>>([]);

  const [showApply, setShowApply] = useState(false);
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [coverLetter, setCoverLetter] = useState('');
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState('');
  const [showReport, setShowReport] = useState(false);

  const loadJob = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch<{
        job: Record<string, unknown>;
        matchBreakdown: MatchBreakdown | null;
        related: Array<Record<string, unknown>>;
      }>(`/api/jobs/${jobId}`);
      setJob(data.job);
      setMatchBreakdown(data.matchBreakdown);
      setRelated(data.related);
      if (autoOpenApply && user && !data.job.hasApplied) {
        setShowApply(true);
      }

      if (user?.roles.includes('candidate')) {
        try {
          const dash = await apiFetch<{ profile: { resumes: Array<{ id: string; originalName: string }> } }>(
            '/api/candidate/dashboard'
          );
          setResumes(dash.profile.resumes || []);
          if (dash.profile.resumes?.length > 0) {
            setSelectedResumeId(dash.profile.resumes[0].id);
          }
        } catch {
          // ignore if not candidate profile
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load job details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJob();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobId, user?.id]);

  const handleSave = async () => {
    if (!user) {
      onNavigate('signin');
      return;
    }
    const res = await apiFetch<{ saved: boolean }>(`/api/jobs/${jobId}/save`, { method: 'POST' });
    setJob((prev) => (prev ? { ...prev, isSaved: res.saved } : prev));
    onNotify(res.saved ? t('common.saved') : 'Removed from saved');
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    setApplying(true);
    setApplyError('');
    try {
      await apiFetch(`/api/jobs/${jobId}/apply`, {
        method: 'POST',
        body: JSON.stringify({
          resumeId: selectedResumeId || null,
          coverLetter,
        }),
      });
      setShowApply(false);
      setJob((prev) => (prev ? { ...prev, hasApplied: true } : prev));
      onNotify(t('common.applied'));
    } catch (err) {
      setApplyError(err instanceof Error ? err.message : 'Unable to submit application');
    } finally {
      setApplying(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
        <LoadingRows count={3} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
        <ErrorState message={error} onRetry={loadJob} />
      </div>
    );
  }

  if (!job) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
        <p className="text-sm text-[#64748B]">{t('common.noResults')}</p>
      </div>
    );
  }

  const title = pickLocalized({
    ar: String(job.titleAr || ''),
    fr: String(job.titleFr || ''),
    en: String(job.titleEn || ''),
  });
  const description = pickLocalized({
    ar: String(job.descriptionAr || ''),
    fr: String(job.descriptionFr || ''),
    en: String(job.descriptionEn || ''),
  });
  const cityNames = job.cityNames as { ar: string; fr: string; en: string };
  const skills = (job.skills as string[]) || [];
  const companyInitial = String(job.companyName || 'F').trim().charAt(0).toUpperCase();
  const publishedDate = formatDateLabel(String(job.createdAt || ''), locale);
  const expiresDate = formatDateLabel(String(job.expiresAt || ''), locale);
  const experienceText = formatExperienceLabel(Number(job.experienceYearsMin || 0), locale);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      <button
        type="button"
        onClick={() => onNavigate('jobs')}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#101D33] min-h-[36px]"
      >
        <BackIcon className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{t('nav.jobs')}</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Job Narrative */}
        <div className="lg:col-span-8 space-y-6">
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8 space-y-6">
            <div className="flex items-start gap-4">
              <div
                aria-hidden="true"
                className="w-12 h-12 rounded-xl bg-[#F5F7FA] border border-[#E2E8F0] text-[#101D33] font-bold text-base flex items-center justify-center shrink-0"
              >
                {companyInitial}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] mb-1.5">
                  <button
                    type="button"
                    onClick={() => onNavigate('company-detail', String(job.companyId))}
                    className="font-semibold text-[#101D33] hover:text-[#0D9488] hover:underline"
                  >
                    {String(job.companyName)}
                  </button>
                  <span aria-hidden="true">·</span>
                  <StatusLabel
                    tone={job.companyVerified ? 'success' : 'warning'}
                    label={job.companyVerified ? t('common.verified') : t('common.unverified')}
                  />
                  {Boolean(job.isDemo) && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{t('common.demoLabel')}</span>
                    </>
                  )}
                </div>

                <h1 className="text-2xl sm:text-3xl font-bold text-[#101D33] leading-snug">{title}</h1>

                <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[#64748B]">
                  <span className="inline-flex items-center gap-1 text-[#101D33] font-medium">
                    <MapPin className="w-3.5 h-3.5 text-[#12B8A6]" aria-hidden="true" />
                    <span>{pickLocalized(cityNames)}</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{t(`contracts.${String(job.contractType)}`)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{experienceText}</span>
                  {Boolean(job.isRemote) && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#0D9488] font-semibold">{t('common.remoteBadge')}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Transparent Match Score (shown when signed in as candidate) */}
            {matchBreakdown && (
              <div className="rounded-xl bg-[#F5F7FA] border border-[#E2E8F0] p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-[#101D33]">
                    {locale === 'ar'
                      ? 'نسبة التوافق الشفاف مع ملفك:'
                      : locale === 'fr'
                        ? 'Compatibilité transparente avec votre profil :'
                        : 'Transparent Profile Match:'}{' '}
                    <span className="font-mono tabular-nums text-[#0D9488]">{matchBreakdown.score}%</span>
                  </p>
                  <p className="text-xs text-[#64748B]">{matchBreakdown.methodology}</p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-slate-700">
                  {[
                    {
                      label: locale === 'ar' ? 'المهارات' : locale === 'fr' ? 'Compétences' : 'Skills',
                      val: matchBreakdown.skillsScore,
                      max: 50,
                    },
                    {
                      label: locale === 'ar' ? 'المدينة' : locale === 'fr' ? 'Localisation' : 'Location',
                      val: matchBreakdown.locationScore,
                      max: 20,
                    },
                    {
                      label: locale === 'ar' ? 'نوع العقد' : locale === 'fr' ? 'Contrat' : 'Contract',
                      val: matchBreakdown.contractScore,
                      max: 15,
                    },
                    {
                      label: locale === 'ar' ? 'الخبرة' : locale === 'fr' ? 'Expérience' : 'Experience',
                      val: matchBreakdown.experienceScore,
                      max: 15,
                    },
                  ].map((m) => (
                    <div key={m.label} className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-[#64748B]">{m.label}</span>
                        <span className="font-mono tabular-nums font-semibold text-[#101D33]">
                          {m.val}/{m.max}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#12B8A6]"
                          style={{ width: `${Math.min(100, Math.round((m.val / m.max) * 100))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="prose max-w-none text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
              {description}
            </div>

            {skills.length > 0 && (
              <div className="pt-4 border-t border-slate-100">
                <h2 className="text-xs font-semibold text-[#64748B] mb-2">
                  {locale === 'ar' ? 'المهارات المطلوبة' : locale === 'fr' ? 'Compétences requises' : 'Required Skills'}
                </h2>
                <p className="text-sm font-medium text-[#101D33]">{skills.join(' · ')}</p>
              </div>
            )}

            {/* Zero Fee Reminder & Fraud Report */}
            <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-[#64748B]">
                <ShieldCheck className="w-4 h-4 text-[#12B8A6] shrink-0" />
                <span>{t('home.safetyBody')}</span>
              </div>
              <button
                type="button"
                onClick={() => setShowReport(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 hover:underline shrink-0 min-h-[36px]"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>{t('common.report')}</span>
              </button>
            </div>
          </div>

          {/* Related Jobs */}
          {related.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-lg font-bold text-[#101D33]">
                {locale === 'ar' ? 'فرص مشابهة' : locale === 'fr' ? 'Offres similaires' : 'Related Opportunities'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {related.map((rj) => (
                  <button
                    key={String(rj.id)}
                    type="button"
                    onClick={() => onNavigate('job-detail', String(rj.id))}
                    className="text-start rounded-xl border border-[#E2E8F0] bg-white p-4 hover:border-[#12B8A6] transition-colors"
                  >
                    <p className="text-xs text-[#64748B] truncate">{String(rj.companyName)}</p>
                    <p className="mt-1 text-sm font-bold text-[#101D33] line-clamp-2">
                      {pickLocalized({
                        ar: String(rj.titleAr || ''),
                        fr: String(rj.titleFr || ''),
                        en: String(rj.titleEn || ''),
                      })}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Sticky Application & Summary Sidebar */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20 rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-5">
          <div className="space-y-3">
            {job.hasApplied ? (
              <div className="w-full py-3 px-4 rounded-lg bg-emerald-50 border border-emerald-200 text-center text-sm font-semibold text-emerald-800">
                {t('common.applied')}
              </div>
            ) : (
              <Button
                variant="teal"
                size="lg"
                className="w-full"
                onClick={() => {
                  if (!user) {
                    onNavigate('signin');
                    return;
                  }
                  setShowApply(true);
                }}
              >
                {t('common.apply')}
              </Button>
            )}

            <Button variant="secondary" size="md" className="w-full" onClick={handleSave}>
              <Bookmark className="w-4 h-4" fill={job.isSaved ? 'currentColor' : 'none'} />
              <span>{job.isSaved ? t('common.saved') : t('common.save')}</span>
            </Button>
          </div>

          <dl className="pt-4 border-t border-slate-100 space-y-3 text-xs">
            {Boolean(job.salaryMinMad || job.salaryMaxMad) && (
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#64748B]">
                  {locale === 'ar' ? 'الأجر الشهري' : locale === 'fr' ? 'Salaire mensuel' : 'Compensation'}
                </dt>
                <dd className="font-mono tabular-nums font-bold text-[#101D33]">
                  {String(job.salaryMinMad || '')}–{String(job.salaryMaxMad || '')} {t('common.mad')}
                </dd>
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#64748B]">
                {locale === 'ar' ? 'المدينة' : locale === 'fr' ? 'Ville' : 'Location'}
              </dt>
              <dd className="font-semibold text-[#101D33]">{pickLocalized(cityNames)}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#64748B]">
                {locale === 'ar' ? 'نوع العقد' : locale === 'fr' ? 'Contrat' : 'Employment'}
              </dt>
              <dd className="font-semibold text-[#101D33]">{t(`contracts.${String(job.contractType)}`)}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#64748B]">
                {locale === 'ar' ? 'الخبرة المطلوبة' : locale === 'fr' ? 'Expérience' : 'Experience'}
              </dt>
              <dd className="font-semibold text-[#101D33]">{experienceText}</dd>
            </div>
            {publishedDate && (
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#64748B] inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{locale === 'ar' ? 'تاريخ النشر' : locale === 'fr' ? 'Publiée le' : 'Published'}</span>
                </dt>
                <dd className="font-semibold text-[#101D33]">{publishedDate}</dd>
              </div>
            )}
            {expiresDate && (
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#64748B]">
                  {locale === 'ar' ? 'آخر أجل' : locale === 'fr' ? 'Expire le' : 'Closing date'}
                </dt>
                <dd className="font-semibold text-[#101D33]">{expiresDate}</dd>
              </div>
            )}
          </dl>

          <div className="pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => onNavigate('company-detail', String(job.companyId))}
              className="w-full text-start text-xs font-semibold text-[#0D9488] hover:underline"
            >
              {locale === 'ar' ? `عرض ملف ${String(job.companyName)}` : locale === 'fr' ? `Voir le profil ${String(job.companyName)}` : `View ${String(job.companyName)} profile`}
            </button>
          </div>
        </aside>
      </div>

      {/* Apply Form Modal */}
      {showApply && (
        <Modal title={`${t('common.apply')} — ${title}`} onClose={() => setShowApply(false)}>
          <form onSubmit={handleApply} className="space-y-4">
            <Select
              id="apply-cv"
              label={locale === 'ar' ? 'اختر السيرة الذاتية المرفوعة (اختياري)' : locale === 'fr' ? 'CV enregistré (optionnel)' : 'Select Uploaded CV (optional)'}
              value={selectedResumeId}
              onChange={(e) => setSelectedResumeId(e.target.value)}
            >
              <option value="">
                {locale === 'ar' ? 'بدون ملف مرفق (اعتماد الملف الشخصي)' : locale === 'fr' ? 'Utiliser mon profil candidat' : 'Use Candidate Profile only'}
              </option>
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.originalName}
                </option>
              ))}
            </Select>

            <div>
              <label htmlFor="apply-cover" className="block text-xs font-semibold text-[#101D33] mb-1.5">
                {locale === 'ar' ? 'رسالة تحفيزية مختصرة' : locale === 'fr' ? 'Message de motivation' : 'Cover Note'}
              </label>
              <textarea
                id="apply-cover"
                rows={4}
                value={coverLetter}
                onChange={(e) => setCoverLetter(e.target.value)}
                className="w-full rounded-lg border border-[#E2E8F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#12B8A6]"
                placeholder={locale === 'ar' ? 'اذكر باختصار ملاءمتك لهذا المنصب...' : 'Explain briefly why you fit this opportunity...'}
              />
            </div>

            {applyError && <p className="text-xs text-red-600">{applyError}</p>}

            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setShowApply(false)}>
                {locale === 'ar' ? 'إلغاء' : locale === 'fr' ? 'Annuler' : 'Cancel'}
              </Button>
              <Button type="submit" variant="primary" size="sm" loading={applying}>
                {t('common.apply')}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {showReport && (
        <ReportModal
          targetType="job"
          targetId={String(job.id)}
          targetTitle={title}
          onClose={() => setShowReport(false)}
          onSubmitted={() => onNotify(locale === 'ar' ? 'تم استلام البلاغ للمراجعة.' : 'Report submitted for moderation.')}
        />
      )}
    </div>
  );
};
