import React, { useEffect, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useI18n } from '../../i18n/I18nContext';
import type { City, JobCategory, PageRoute, Region } from '../../types/forssati';
import {
  Button,
  EmptyState,
  ErrorState,
  JobCard,
  LoadingRows,
  Select,
  type JobCardItem,
} from '../../components/UIPrimitives';

interface JobsPageProps {
  categories: JobCategory[];
  regions: Region[];
  cities: City[];
  initialFilters?: { q?: string; categoryId?: string; cityId?: string; contractType?: string };
  onNavigate: (route: PageRoute, param?: string) => void;
  onApplyJob: (jobId: string) => void;
  onToggleSaveJob: (jobId: string) => Promise<void>;
}

export const JobsPage: React.FC<JobsPageProps> = ({
  categories,
  regions,
  cities,
  initialFilters,
  onNavigate,
  onApplyJob,
  onToggleSaveJob,
}) => {
  const { locale, t, pickLocalized } = useI18n();
  const [q, setQ] = useState(initialFilters?.q || '');
  const [categoryId, setCategoryId] = useState(initialFilters?.categoryId || '');
  const [regionId, setRegionId] = useState('');
  const [cityId, setCityId] = useState(initialFilters?.cityId || '');
  const [contractType, setContractType] = useState(initialFilters?.contractType || '');
  const [experienceLevel, setExperienceLevel] = useState('');
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [salaryMin, setSalaryMin] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [items, setItems] = useState<JobCardItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const fetchJobs = async (targetPage = page) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (categoryId) params.set('categoryId', categoryId);
      if (regionId) params.set('regionId', regionId);
      if (cityId) params.set('cityId', cityId);
      if (contractType) params.set('contractType', contractType);
      if (experienceLevel) params.set('experienceLevel', experienceLevel);
      if (remoteOnly) params.set('remote', 'true');
      if (salaryMin) params.set('salaryMin', salaryMin);
      params.set('sort', sort);
      params.set('page', String(targetPage));
      params.set('pageSize', '8');

      const data = await apiFetch<{
        items: JobCardItem[];
        total: number;
        totalPages: number;
      }>(`/api/jobs?${params.toString()}`);
      setItems(data.items);
      setTotal(data.total);
      setTotalPages(data.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load opportunities');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, categoryId, regionId, cityId, contractType, experienceLevel, remoteOnly, sort]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchJobs(1);
  };

  const resetAll = () => {
    setQ('');
    setCategoryId('');
    setRegionId('');
    setCityId('');
    setContractType('');
    setExperienceLevel('');
    setRemoteOnly(false);
    setSalaryMin('');
    setSort('newest');
    setPage(1);
  };

  const handleSave = async (jobId: string) => {
    await onToggleSaveJob(jobId);
    await fetchJobs(page);
  };

  const activeFilterCount = [
    q.trim(),
    categoryId,
    regionId,
    cityId,
    contractType,
    experienceLevel,
    remoteOnly ? '1' : '',
    salaryMin,
  ].filter(Boolean).length;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Top Marketplace Search Header */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#101D33]">{t('nav.jobs')}</h1>
            <p className="mt-1 text-sm text-[#64748B]">
              <span className="font-mono tabular-nums font-semibold text-[#101D33]">{total}</span>{' '}
              {locale === 'ar' ? 'فرصة مطابقة' : locale === 'fr' ? 'offres trouvées' : 'matching opportunities'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              aria-expanded={mobileFiltersOpen}
              className="lg:hidden inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] px-3.5 py-2 text-xs font-semibold text-[#101D33] min-h-[42px]"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#12B8A6]" aria-hidden="true" />
              <span>
                {locale === 'ar' ? 'تصفية النتائج' : locale === 'fr' ? 'Filtres' : 'Filters'}
                {activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
              </span>
            </button>

            <label htmlFor="jobs-sort" className="text-xs font-semibold text-[#64748B]">
              {locale === 'ar' ? 'الترتيب:' : locale === 'fr' ? 'Trier :' : 'Sort:'}
            </label>
            <select
              id="jobs-sort"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#101D33] min-h-[42px] leading-relaxed"
            >
              <option value="newest">{locale === 'ar' ? 'الأحدث' : locale === 'fr' ? 'Plus récentes' : 'Newest'}</option>
              <option value="salary_desc">{locale === 'ar' ? 'الأعلى أجراً' : locale === 'fr' ? 'Salaire décroissant' : 'Highest salary'}</option>
            </select>
          </div>
        </div>

        {/* Modern Search Bar */}
        <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2 border-t border-slate-100">
          <div className="sm:col-span-6 relative flex items-center">
            <Search className="w-4 h-4 text-[#64748B] absolute start-3.5 pointer-events-none" aria-hidden="true" />
            <label htmlFor="jobs-top-q" className="sr-only">{t('hero.searchPlaceholder')}</label>
            <input
              id="jobs-top-q"
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t('hero.searchPlaceholder')}
              className="w-full min-h-[42px] rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] ps-10 pe-3.5 py-2 text-sm text-[#101D33] focus:bg-white focus:outline-none focus:border-[#12B8A6]"
            />
          </div>
          <div className="sm:col-span-4">
            <label htmlFor="jobs-top-city" className="sr-only">{t('hero.allCities')}</label>
            <select
              id="jobs-top-city"
              value={cityId}
              onChange={(e) => {
                setCityId(e.target.value);
                setPage(1);
              }}
              className="w-full min-h-[42px] rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] px-3 py-2 text-sm leading-relaxed text-[#101D33] focus:bg-white focus:outline-none focus:border-[#12B8A6]"
            >
              <option value="">{t('hero.allCities')}</option>
              {cities.map((c) => (
                <option key={c.id} value={c.id}>
                  {pickLocalized({ ar: c.nameAr, fr: c.nameFr, en: c.nameEn })}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" variant="teal" className="w-full">
              {t('hero.searchButton')}
            </Button>
          </div>
        </form>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Filter Sidebar */}
        <aside className={`${mobileFiltersOpen ? 'block' : 'hidden'} lg:block lg:col-span-4 lg:sticky lg:top-20 rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4`}>
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h2 className="text-sm font-bold text-[#101D33] flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#12B8A6]" aria-hidden="true" />
              <span>{locale === 'ar' ? 'تصفية النتائج' : locale === 'fr' ? 'Filtres avancés' : 'Filters'}</span>
            </h2>
            <button
              type="button"
              onClick={resetAll}
              className="text-xs font-semibold text-[#0D9488] hover:underline min-h-[32px]"
            >
              {t('common.resetFilters')}
            </button>
          </div>

          <div className="space-y-3.5">
            <Select
              id="jobs-filter-cat"
              label={locale === 'ar' ? 'القطاع' : locale === 'fr' ? 'Catégorie' : 'Category'}
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setPage(1);
              }}
            >
              <option value="">{locale === 'ar' ? 'الكل' : locale === 'fr' ? 'Toutes' : 'All'}</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {pickLocalized({ ar: cat.nameAr, fr: cat.nameFr, en: cat.nameEn })}
                </option>
              ))}
            </Select>

            <Select
              id="jobs-filter-region"
              label={locale === 'ar' ? 'الجهة' : locale === 'fr' ? 'Région' : 'Region'}
              value={regionId}
              onChange={(e) => {
                setRegionId(e.target.value);
                setCityId('');
                setPage(1);
              }}
            >
              <option value="">{locale === 'ar' ? 'كل الجهات' : locale === 'fr' ? 'Toutes les régions' : 'All regions'}</option>
              {regions.map((r) => (
                <option key={r.id} value={r.id}>
                  {pickLocalized({ ar: r.nameAr, fr: r.nameFr, en: r.nameEn })}
                </option>
              ))}
            </Select>

            <Select
              id="jobs-filter-contract"
              label={locale === 'ar' ? 'نوع العقد' : locale === 'fr' ? 'Type de contrat' : 'Employment Type'}
              value={contractType}
              onChange={(e) => {
                setContractType(e.target.value);
                setPage(1);
              }}
            >
              <option value="">{t('hero.allContracts')}</option>
              <option value="full_time">{t('contracts.full_time')}</option>
              <option value="part_time">{t('contracts.part_time')}</option>
              <option value="temporary">{t('contracts.temporary')}</option>
              <option value="seasonal">{t('contracts.seasonal')}</option>
              <option value="internship">{t('contracts.internship')}</option>
              <option value="remote">{t('contracts.remote')}</option>
              <option value="public_sector">{t('contracts.public_sector')}</option>
            </Select>

            <Select
              id="jobs-filter-exp"
              label={locale === 'ar' ? 'مستوى الخبرة' : locale === 'fr' ? 'Niveau d’expérience' : 'Experience Level'}
              value={experienceLevel}
              onChange={(e) => {
                setExperienceLevel(e.target.value);
                setPage(1);
              }}
            >
              <option value="">{locale === 'ar' ? 'كل المستويات' : locale === 'fr' ? 'Tous niveaux' : 'All levels'}</option>
              <option value="entry">{locale === 'ar' ? 'مبتدئ (0–1 سنة)' : locale === 'fr' ? 'Débutant (0–1 an)' : 'Entry level (0–1 yr)'}</option>
              <option value="mid">{locale === 'ar' ? 'متوسط (2–4 سنوات)' : locale === 'fr' ? 'Confirmé (2–4 ans)' : 'Mid level (2–4 yrs)'}</option>
              <option value="senior">{locale === 'ar' ? 'خبير (5+ سنوات)' : locale === 'fr' ? 'Senior (5+ ans)' : 'Senior (5+ yrs)'}</option>
            </Select>

            <div>
              <label htmlFor="jobs-filter-salary" className="block text-xs font-semibold text-[#101D33] mb-1.5">
                {locale === 'ar' ? 'الحد الأدنى للأجر (درهم)' : locale === 'fr' ? 'Salaire minimum (MAD)' : 'Minimum Salary (MAD)'}
              </label>
              <input
                id="jobs-filter-salary"
                type="number"
                min={0}
                step={500}
                value={salaryMin}
                onChange={(e) => setSalaryMin(e.target.value)}
                onBlur={() => {
                  setPage(1);
                  fetchJobs(1);
                }}
                placeholder="e.g. 6000"
                className="w-full min-h-[42px] rounded-lg border border-[#E2E8F0] px-3.5 py-2 text-sm font-mono tabular-nums focus:outline-none focus:border-[#12B8A6]"
              />
            </div>

            <label className="flex items-center gap-2.5 pt-1 text-sm text-[#101D33] cursor-pointer min-h-[36px]">
              <input
                type="checkbox"
                checked={remoteOnly}
                onChange={(e) => {
                  setRemoteOnly(e.target.checked);
                  setPage(1);
                }}
                className="w-4 h-4 accent-[#12B8A6]"
              />
              <span>{t('common.remoteBadge')}</span>
            </label>
          </div>
        </aside>

        {/* Results Grid */}
        <div className="lg:col-span-8 space-y-4">
          {loading ? (
            <LoadingRows count={4} />
          ) : error ? (
            <ErrorState message={error} onRetry={() => fetchJobs(page)} />
          ) : items.length === 0 ? (
            <EmptyState
              title={t('common.noResults')}
              actionLabel={t('common.resetFilters')}
              onAction={resetAll}
            />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4">
                {items.map((job) => (
                  <JobCard
                    key={job.id}
                    job={job}
                    onOpen={(id) => onNavigate('job-detail', id)}
                    onApply={onApplyJob}
                    onToggleSave={handleSave}
                  />
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="pt-4 flex items-center justify-between border-t border-[#E2E8F0]">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    {t('common.previous')}
                  </Button>
                  <span className="text-xs font-mono tabular-nums text-[#64748B]">
                    {page} / {totalPages}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    {t('common.next')}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
