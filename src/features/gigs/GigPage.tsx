import React, { useEffect, useState } from 'react';
import { Flag, Plus, ShieldAlert } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useI18n } from '../../i18n/I18nContext';
import type { City, PageRoute, UserSession } from '../../types/forssati';
import { EmptyState, LoadingRows, ReportModal } from '../../components/UIPrimitives';
import gigImg from '../../assets/images/gig_artisan_freelance_1795896981316.jpg';

interface GigPageProps {
  cities: City[];
  user: UserSession | null;
  onNavigate: (route: PageRoute) => void;
  onNotify: (msg: string) => void;
}

export const GigPage: React.FC<GigPageProps> = ({ cities, user, onNavigate, onNotify }) => {
  const { locale, t, pickLocalized } = useI18n();
  const [gigs, setGigs] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [cityId, setCityId] = useState('');

  const [applyTarget, setApplyTarget] = useState<Record<string, unknown> | null>(null);
  const [proposal, setProposal] = useState('');
  const [proposedBudgetMad, setProposedBudgetMad] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCategory, setNewCategory] = useState('Design & Digital');
  const [newCityId, setNewCityId] = useState('city-casablanca');
  const [newBudget, setNewBudget] = useState('1500');
  const [newDuration, setNewDuration] = useState('3 days');

  const [reportTarget, setReportTarget] = useState<{ id: string; title: string } | null>(null);

  const loadGigs = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (cityId) params.set('cityId', cityId);
      const d = await apiFetch<{ items: Array<Record<string, unknown>> }>(`/api/gigs?${params.toString()}`);
      setGigs(d.items);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGigs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cityId]);

  const handleApplyGig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyTarget) return;
    try {
      await apiFetch(`/api/gigs/${applyTarget.id}/apply`, {
        method: 'POST',
        body: JSON.stringify({
          proposal,
          proposedBudgetMad: proposedBudgetMad ? Number(proposedBudgetMad) : null,
        }),
      });
      onNotify(locale === 'ar' ? 'تم إرسال عرضك للمهمة.' : 'Proposal submitted.');
      setApplyTarget(null);
      setProposal('');
      setProposedBudgetMad('');
      loadGigs();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to apply');
    }
  };

  const handleCreateGig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/gigs', {
        method: 'POST',
        body: JSON.stringify({
          title: newTitle,
          description: newDesc,
          category: newCategory,
          cityId: newCityId,
          budgetMad: Number(newBudget),
          durationLabel: newDuration,
        }),
      });
      setShowCreate(false);
      setNewTitle('');
      setNewDesc('');
      onNotify(locale === 'ar' ? 'تم نشر المهمة بنجاح.' : 'Gig mission published.');
      loadGigs();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error creating gig');
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center bg-white rounded-xl border border-slate-200 p-6">
        <div className="lg:col-span-8 space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#101D33]">{t('nav.gigs')}</h1>
          <p className="text-sm text-slate-600">
            {locale === 'ar'
              ? 'مهام يومية، خدمات محلية، ومشاريع مستقلة قصيرة المدى في مدن المغرب.'
              : 'Short-term missions, local services, and freelance tasks across Morocco.'}
          </p>
          <p className="text-xs text-amber-800 flex items-center gap-1.5 pt-1">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>
              {locale === 'ar'
                ? 'تنبيه الشفافية: فرصتي لا تقدم وساطة مالية أو دفعاً إلكترونياً داخل المنصة؛ يتم الاتفاق المباشر بين الطرفين.'
                : 'Transparency notice: FORSSATI does not process escrow or on-platform payments; parties agree directly.'}
            </span>
          </p>
        </div>
        <div className="lg:col-span-4">
          <img
            src={gigImg}
            alt="Skilled Moroccan independent artisan and designer"
            referrerPolicy="no-referrer"
            className="w-full h-36 object-cover rounded-lg"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadGigs()}
            placeholder={locale === 'ar' ? 'ابحث عن مهمة...' : 'Search gig tasks...'}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <select
            aria-label={t('hero.allCities')}
            value={cityId}
            onChange={(e) => setCityId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">{t('hero.allCities')}</option>
            {cities.map((c) => (
              <option key={c.id} value={c.id}>
                {pickLocalized({ ar: c.nameAr, fr: c.nameFr, en: c.nameEn })}
              </option>
            ))}
          </select>
          <button type="button" onClick={loadGigs} className="px-4 py-2 rounded-lg bg-[#101D33] text-white text-xs font-semibold">
            {t('hero.searchButton')}
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!user) onNavigate('signin');
            else setShowCreate(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#12B8A6] text-[#101D33] text-xs font-bold"
        >
          <Plus className="w-4 h-4" />
          <span>{locale === 'ar' ? 'نشر مهمة قصيرة' : locale === 'fr' ? 'Publier une mission' : 'Post a Gig Task'}</span>
        </button>
      </div>

      {loading ? (
        <LoadingRows count={3} />
      ) : gigs.length === 0 ? (
        <EmptyState title={t('common.noResults')} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {gigs.map((g) => {
            const title = pickLocalized({
              ar: String(g.title_ar || ''),
              fr: String(g.title_fr || ''),
              en: String(g.title_en || ''),
            });
            const desc = pickLocalized({
              ar: String(g.description_ar || ''),
              fr: String(g.description_fr || ''),
              en: String(g.description_en || ''),
            });
            const city = pickLocalized({
              ar: String(g.city_ar || ''),
              fr: String(g.city_fr || ''),
              en: String(g.city_en || ''),
            });
            return (
              <article key={String(g.id)} className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-600 mb-1.5">
                    <span>{String(g.poster_name)} · {city} · {String(g.duration_label)}</span>
                    <span className="font-mono tabular-nums font-bold text-[#0D9488]">
                      {String(g.budget_mad)} {t('common.mad')}
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-[#101D33]">{title}</h2>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{desc}</p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (!user) onNavigate('signin');
                      else setApplyTarget(g);
                    }}
                    className="px-4 py-2 rounded-lg bg-[#101D33] text-white text-xs font-semibold hover:bg-[#1A2D4D]"
                  >
                    {locale === 'ar' ? 'تقديم عرض' : locale === 'fr' ? 'Proposer mes services' : 'Submit Proposal'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportTarget({ id: String(g.id), title })}
                    className="inline-flex items-center gap-1 text-xs text-red-700 hover:underline"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>{t('common.report')}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Apply Modal */}
      {applyTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#101D33]/60 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl bg-white p-6 border border-slate-200 shadow-lg">
            <h2 className="text-base font-bold text-[#101D33]">
              {locale === 'ar' ? 'تقديم عرض للمهمة' : 'Submit Gig Proposal'}
            </h2>
            <form onSubmit={handleApplyGig} className="mt-4 space-y-4">
              <div>
                <label htmlFor="gig-proposal" className="block text-xs font-semibold text-slate-700 mb-1">
                  {locale === 'ar' ? 'تفاصيل العرض والخبرة' : 'Proposal Details'}
                </label>
                <textarea
                  id="gig-proposal"
                  rows={3}
                  required
                  value={proposal}
                  onChange={(e) => setProposal(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="gig-budget" className="block text-xs font-semibold text-slate-700 mb-1">
                  {locale === 'ar' ? 'الميزانية المقترحة (درهم)' : 'Proposed Budget (MAD)'}
                </label>
                <input
                  id="gig-budget"
                  type="number"
                  value={proposedBudgetMad}
                  onChange={(e) => setProposedBudgetMad(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setApplyTarget(null)} className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50">
                  {locale === 'ar' ? 'إلغاء' : locale === 'fr' ? 'Annuler' : 'Cancel'}
                </button>
                <button type="submit" className="min-h-[40px] px-4 py-2 rounded-lg bg-[#101D33] text-white text-xs font-semibold hover:bg-[#1A2D4D]">
                  {locale === 'ar' ? 'إرسال العرض' : locale === 'fr' ? 'Envoyer' : 'Submit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Gig Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#101D33]/60 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl bg-white p-6 border border-slate-200 shadow-lg">
            <h2 className="text-base font-bold text-[#101D33]">
              {locale === 'ar' ? 'نشر مهمة جديدة' : locale === 'fr' ? 'Publier une mission' : 'Post a Gig Task'}
            </h2>
            <form onSubmit={handleCreateGig} className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={locale === 'ar' ? 'عنوان المهمة' : locale === 'fr' ? 'Titre de la mission' : 'Task title'}
                className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                rows={3}
                required
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder={locale === 'ar' ? 'وصف المهمة والمتطلبات' : locale === 'fr' ? 'Description de la mission' : 'Task description'}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <select value={newCityId} onChange={(e) => setNewCityId(e.target.value)} className="min-h-[40px] rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
                  {cities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {pickLocalized({ ar: c.nameAr, fr: c.nameFr, en: c.nameEn })}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  required
                  value={newBudget}
                  onChange={(e) => setNewBudget(e.target.value)}
                  placeholder={locale === 'ar' ? 'الميزانية (درهم)' : 'Budget MAD'}
                  className="min-h-[40px] rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  placeholder={locale === 'ar' ? 'التصنيف' : locale === 'fr' ? 'Catégorie' : 'Category'}
                  className="min-h-[40px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  value={newDuration}
                  onChange={(e) => setNewDuration(e.target.value)}
                  placeholder={locale === 'ar' ? 'المدة (مثال: 3 أيام)' : locale === 'fr' ? 'Durée (ex: 3 jours)' : 'Duration (e.g. 3 days)'}
                  className="min-h-[40px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowCreate(false)} className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50">
                  {locale === 'ar' ? 'إلغاء' : locale === 'fr' ? 'Annuler' : 'Cancel'}
                </button>
                <button type="submit" className="min-h-[40px] px-4 py-2 rounded-lg bg-[#101D33] text-white text-xs font-semibold hover:bg-[#1A2D4D]">
                  {locale === 'ar' ? 'نشر' : locale === 'fr' ? 'Publier' : 'Publish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {reportTarget && (
        <ReportModal
          targetType="gig"
          targetId={reportTarget.id}
          targetTitle={reportTarget.title}
          onClose={() => setReportTarget(null)}
          onSubmitted={() => onNotify('Report submitted')}
        />
      )}
    </div>
  );
};
