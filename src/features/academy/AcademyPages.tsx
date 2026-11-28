import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Award, GraduationCap } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useI18n } from '../../i18n/I18nContext';
import type { PageRoute, UserSession } from '../../types/forssati';
import { EmptyState, LoadingRows, StatusLabel } from '../../components/UIPrimitives';

export const AcademyPage: React.FC<{
  onNavigate: (route: PageRoute, param?: string) => void;
}> = ({ onNavigate }) => {
  const { locale, t, pickLocalized } = useI18n();
  const [courses, setCourses] = useState<Array<Record<string, unknown>>>([]);
  const [q, setQ] = useState('');
  const [freeOnly, setFreeOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (freeOnly) params.set('freeOnly', 'true');
      const d = await apiFetch<{ items: Array<Record<string, unknown>> }>(`/api/training?${params.toString()}`);
      setCourses(d.items);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [freeOnly]);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#101D33]">{t('nav.academy')}</h1>
          <p className="mt-1 text-sm text-slate-600">
            {locale === 'ar'
              ? 'تكوينات وورشات مهنية في المغرب — تُمنح الشهادات فقط عبر المراكز الموثقة.'
              : 'Professional training and workshops in Morocco. Certificates are issued solely by verified providers.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            placeholder={locale === 'ar' ? 'ابحث عن تكوين...' : 'Search training...'}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={() => setFreeOnly((v) => !v)}
            className={`px-3 py-2 rounded-lg text-xs font-semibold border ${
              freeOnly ? 'bg-[#101D33] text-white border-[#101D33]' : 'bg-white text-slate-700 border-slate-300'
            }`}
          >
            {t('common.free')}
          </button>
          <button
            type="button"
            onClick={load}
            className="px-4 py-2 rounded-lg bg-[#12B8A6] text-[#101D33] text-xs font-bold"
          >
            {t('hero.searchButton')}
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingRows count={3} />
      ) : courses.length === 0 ? (
        <EmptyState title={t('common.noResults')} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {courses.map((c) => {
            const title = pickLocalized({
              ar: String(c.title_ar || ''),
              fr: String(c.title_fr || ''),
              en: String(c.title_en || ''),
            });
            return (
              <button
                key={String(c.id)}
                type="button"
                onClick={() => onNavigate('course-detail', String(c.id))}
                className="text-start rounded-xl border border-slate-200 bg-white p-5 hover:border-[#12B8A6] flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-600 mb-2">
                    <span className="font-semibold text-[#101D33]">{String(c.provider_name)}</span>
                    <StatusLabel
                      tone={c.provider_verified ? 'success' : 'warning'}
                      label={c.provider_verified ? t('common.verified') : t('common.unverified')}
                    />
                  </div>
                  <h2 className="text-base font-bold text-[#101D33]">{title}</h2>
                  <p className="mt-2 text-xs text-slate-600">
                    {String(c.category)} · {String(c.delivery_mode)} · {String(c.duration_weeks)}{' '}
                    {locale === 'ar' ? 'أسابيع' : locale === 'fr' ? 'sem.' : 'wks'}
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-bold font-mono tabular-nums text-[#0D9488]">
                    {c.is_free ? t('common.free') : `${c.price_mad} ${t('common.mad')}`}
                  </span>
                  {Boolean(c.issues_certificate && c.provider_verified) && (
                    <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                      <Award className="w-3.5 h-3.5 text-[#12B8A6]" />
                      <span>{locale === 'ar' ? 'شهادة معتمدة' : 'Verified Certificate'}</span>
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const CourseDetailPage: React.FC<{
  courseId: string;
  user: UserSession | null;
  onNavigate: (route: PageRoute) => void;
  onNotify: (msg: string) => void;
}> = ({ courseId, user, onNavigate, onNotify }) => {
  const { locale, dir, t, pickLocalized } = useI18n();
  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;
  const [course, setCourse] = useState<Record<string, unknown> | null>(null);
  const [enrollment, setEnrollment] = useState<Record<string, unknown> | null>(null);
  const [motivation, setMotivation] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const d = await apiFetch<{ course: Record<string, unknown>; enrollment: Record<string, unknown> | null }>(
        `/api/training/${courseId}`
      );
      setCourse(d.course);
      setEnrollment(d.enrollment);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId, user?.id]);

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onNavigate('signin');
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch(`/api/training/${courseId}/enroll`, {
        method: 'POST',
        body: JSON.stringify({ motivation }),
      });
      onNotify(locale === 'ar' ? 'تم إرسال طلب التسجيل في التكوين.' : 'Enrollment request submitted.');
      await load();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="max-w-4xl mx-auto px-4 py-10"><LoadingRows count={2} /></div>;
  if (!course) return <div className="max-w-4xl mx-auto px-4 py-10">Course not found.</div>;

  const title = pickLocalized({
    ar: String(course.title_ar || ''),
    fr: String(course.title_fr || ''),
    en: String(course.title_en || ''),
  });
  const desc = pickLocalized({
    ar: String(course.description_ar || ''),
    fr: String(course.description_fr || ''),
    en: String(course.description_en || ''),
  });

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <button
        type="button"
        onClick={() => onNavigate('academy')}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#101D33] min-h-[36px]"
      >
        <BackIcon className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{t('nav.academy')}</span>
      </button>
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <GraduationCap className="w-4 h-4 text-[#12B8A6]" />
          <span className="font-semibold text-[#101D33]">{String(course.provider_name)}</span>
          <span aria-hidden="true">·</span>
          <StatusLabel
            tone={course.provider_verified ? 'success' : 'warning'}
            label={course.provider_verified ? t('common.verified') : t('common.unverified')}
          />
        </div>
        <h1 className="text-2xl font-bold text-[#101D33]">{title}</h1>
        <p className="text-sm text-slate-700 leading-relaxed">{desc}</p>
        <div className="text-xs font-mono tabular-nums text-slate-600">
          {course.is_free ? t('common.free') : `${course.price_mad} ${t('common.mad')}`} · {String(course.duration_weeks)}{' '}
          {locale === 'ar' ? 'أسابيع' : locale === 'fr' ? 'semaines' : 'weeks'} · {String(course.delivery_mode)}
        </div>

        {enrollment ? (
          <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800">
            Status: <strong>{String(enrollment.status)}</strong>
            {enrollment.certificate_code ? ` · Certificate: ${String(enrollment.certificate_code)}` : ''}
          </div>
        ) : (
          <form onSubmit={handleEnroll} className="pt-4 border-t border-slate-100 space-y-3">
            <label htmlFor="enroll-motivation" className="block text-xs font-semibold text-slate-700">
              {locale === 'ar' ? 'رسالة التسجيل (اختياري)' : 'Enrollment Note (optional)'}
            </label>
            <textarea
              id="enroll-motivation"
              rows={2}
              value={motivation}
              onChange={(e) => setMotivation(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-lg bg-[#101D33] text-white text-xs font-semibold hover:bg-[#1A2D4D]"
            >
              {locale === 'ar' ? 'طلب التسجيل في التكوين' : locale === 'fr' ? 'Demander l’inscription' : 'Request Enrollment'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
