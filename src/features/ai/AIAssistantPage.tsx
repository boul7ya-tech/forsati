import React, { useState } from 'react';
import { AlertCircle, Check, Compass, Copy } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useI18n } from '../../i18n/I18nContext';
import type { Locale } from '../../types/forssati';

type FeatureKey =
  | 'cv_create'
  | 'cv_improve'
  | 'cover_letter'
  | 'job_explain'
  | 'interview_prep'
  | 'cv_translate'
  | 'skill_recommendations'
  | 'career_guidance';

export const AIAssistantPage: React.FC = () => {
  const { locale } = useI18n();
  const [feature, setFeature] = useState<FeatureKey>('cover_letter');
  const [targetLanguage, setTargetLanguage] = useState<Locale>('fr');
  const [jobContext, setJobContext] = useState('');
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState<{
    output: string;
    provider: string;
    model: string;
    disclaimer: string;
    remainingToday: number;
  } | null>(null);

  const features: Array<{ key: FeatureKey; ar: string; fr: string; en: string }> = [
    { key: 'cv_create', ar: 'إنشاء سيرة ذاتية', fr: 'Créer un CV', en: 'Create CV' },
    { key: 'cv_improve', ar: 'تحسين السيرة الذاتية', fr: 'Améliorer mon CV', en: 'Improve CV' },
    { key: 'cover_letter', ar: 'رسالة تحفيزية', fr: 'Lettre de motivation', en: 'Cover Letter' },
    { key: 'job_explain', ar: 'شرح عرض عمل', fr: 'Expliquer une offre', en: 'Explain Job' },
    { key: 'interview_prep', ar: 'التحضير للمقابلة', fr: 'Préparer l’entretien', en: 'Interview Prep' },
    { key: 'cv_translate', ar: 'ترجمة السيرة (AR/FR/EN)', fr: 'Traduire le CV', en: 'Translate CV' },
    { key: 'skill_recommendations', ar: 'توصيات المهارات', fr: 'Recommandations compétences', en: 'Skill Advice' },
    { key: 'career_guidance', ar: 'توجيه مهني', fr: 'Orientation carrière', en: 'Career Guidance' },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch<{
        output: string;
        provider: string;
        model: string;
        disclaimer: string;
        remainingToday: number;
      }>('/api/ai/assist', {
        method: 'POST',
        body: JSON.stringify({
          feature,
          locale,
          inputText,
          targetLanguage: feature === 'cv_translate' ? targetLanguage : undefined,
          jobContext: jobContext.trim() || undefined,
        }),
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate response');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!result?.output || typeof navigator === 'undefined' || !navigator.clipboard) return;
    await navigator.clipboard.writeText(result.output);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#101D33] flex items-center gap-2.5">
          <Compass className="w-6 h-6 text-[#12B8A6]" aria-hidden="true" />
          <span>FORSSATI AI</span>
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {locale === 'ar'
            ? 'مساعد ذكي لصياغة السيرة الذاتية ورسائل التحفيز والتحضير للمقابلات — بدون اختلاق عروض عمل.'
            : locale === 'fr'
              ? 'Assistant carrière pour rédiger votre CV, vos lettres et préparer vos entretiens en toute transparence.'
              : 'Career and skills assistant for CV drafting, cover letters, translation, and interview practice.'}
        </p>
      </div>

      {/* Feature Selector */}
      <div className="flex flex-wrap gap-1.5 p-1.5 bg-white rounded-xl border border-slate-200">
        {features.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFeature(f.key)}
            className={`px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
              feature === f.key
                ? 'bg-[#101D33] text-white'
                : 'text-slate-600 hover:bg-[#F1F5F9] hover:text-[#101D33]'
            }`}
          >
            {f[locale]}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          {(feature === 'cover_letter' || feature === 'interview_prep' || feature === 'job_explain') && (
            <div>
              <label htmlFor="ai-job-context" className="block text-xs font-semibold text-slate-700 mb-1">
                {locale === 'ar' ? 'المسمى الوظيفي أو اسم الشركة (اختياري)' : 'Target Role / Job Context (optional)'}
              </label>
              <input
                id="ai-job-context"
                type="text"
                value={jobContext}
                onChange={(e) => setJobContext(e.target.value)}
                placeholder="e.g. Full-Stack Engineer — Casablanca"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}

          {feature === 'cv_translate' && (
            <div>
              <label htmlFor="ai-target-lang" className="block text-xs font-semibold text-slate-700 mb-1">
                {locale === 'ar' ? 'اللغة المطلوبة' : 'Target Language'}
              </label>
              <select
                id="ai-target-lang"
                value={targetLanguage}
                onChange={(e) => setTargetLanguage(e.target.value as Locale)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="ar">العربية (Arabic)</option>
                <option value="fr">Français (French)</option>
                <option value="en">English</option>
              </select>
            </div>
          )}

          <div>
            <label htmlFor="ai-input" className="block text-xs font-semibold text-slate-700 mb-1">
              {locale === 'ar' ? 'أدخل بياناتك أو نص السيرة الذاتية' : 'Your Background, CV Text, or Question'}
            </label>
            <textarea
              id="ai-input"
              rows={7}
              required
              minLength={3}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={
                locale === 'ar'
                  ? 'مثال: مهندسة برمجيات بخبرة 3 سنوات في React وTypeScript بالدار البيضاء...'
                  : 'Example: 3 years experience in React, TypeScript, SQL in Casablanca...'
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          {error && (
            <p className="text-xs text-red-600 flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-[#12B8A6] text-[#101D33] text-sm font-bold hover:bg-[#0D9488] disabled:opacity-60"
          >
            {loading ? '...' : locale === 'ar' ? 'توليد المقترح' : locale === 'fr' ? 'Générer' : 'Generate Draft'}
          </button>
        </form>

        <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 min-h-[320px] flex flex-col justify-between gap-4">
          {result ? (
            <>
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 border-b border-slate-100 pb-2.5">
                  <span>
                    {result.provider === 'gemini' ? 'Gemini Server Adapter' : 'Structured Fallback'} · {result.model}
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="font-mono tabular-nums">
                      {locale === 'ar' ? `المتبقي اليوم: ${result.remainingToday}` : `Remaining today: ${result.remainingToday}`}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-[#101D33] hover:bg-slate-50"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? (locale === 'ar' ? 'تم النسخ' : 'Copied') : (locale === 'ar' ? 'نسخ' : 'Copy')}</span>
                    </button>
                  </div>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-sm text-[#101D33] leading-relaxed">
                  {result.output}
                </pre>
              </div>
              <p className="text-xs text-slate-500 border-t border-slate-100 pt-3">{result.disclaimer}</p>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center text-slate-500 py-12">
              <p className="text-sm font-medium text-[#101D33]">
                {locale === 'ar' ? 'النتيجة ستظهر هنا' : 'Your AI-assisted draft will appear here'}
              </p>
              <p className="mt-1 text-xs max-w-sm">
                {locale === 'ar'
                  ? 'تُعالج الطلبات عبر الخادم بأمان دون كشف أي مفاتيح برمجية.'
                  : 'All requests run through the server-side adapter with daily usage controls.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
