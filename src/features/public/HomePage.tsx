import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  CheckCircle2,
  Code2,
  GraduationCap,
  HeartPulse,
  Landmark,
  Layers,
  MapPin,
  Search,
  ShieldCheck,
  Sprout,
  Truck,
  Users,
  Wrench,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import type {
  City,
  Company,
  JobCategory,
  PageRoute,
  TrainingCourse,
} from '../../types/forssati';
import {
  CompanyCard,
  EmptyState,
  JobCard,
  type JobCardItem,
} from '../../components/UIPrimitives';
import heroImg from '../../assets/images/hero_forssati_morocco_1795896979440.jpg';
import companyImg from '../../assets/images/company_casablanca_hq_1795896982221.jpg';
import academyImg from '../../assets/images/academy_morocco_workshop_1795896980346.jpg';

interface HomePageProps {
  categories: JobCategory[];
  cities: City[];
  latestJobs: JobCardItem[];
  companies: Company[];
  courses: TrainingCourse[];
  stats: {
    publishedJobs: number;
    verifiedCompanies: number;
    publishedCourses: number;
    openGigs: number;
  };
  onSearchJobs: (filters: { q: string; categoryId?: string; cityId: string; contractType: string }) => void;
  onNavigate: (route: PageRoute, param?: string) => void;
  onApplyJob: (jobId: string) => void;
  onToggleSaveJob: (jobId: string) => void;
}

function pickCategoryIcon(slug: string) {
  if (slug.includes('hosp') || slug.includes('tour')) return Building2;
  if (slug.includes('tech') || slug.includes('digital')) return Code2;
  if (slug.includes('finance') || slug.includes('bank')) return Landmark;
  if (slug.includes('health') || slug.includes('edu')) return HeartPulse;
  if (slug.includes('agri')) return Sprout;
  if (slug.includes('logis') || slug.includes('trans')) return Truck;
  if (slug.includes('eng') || slug.includes('ind')) return Wrench;
  return Briefcase;
}

export const HomePage: React.FC<HomePageProps> = ({
  categories,
  cities,
  latestJobs,
  companies,
  courses,
  stats,
  onSearchJobs,
  onNavigate,
  onApplyJob,
  onToggleSaveJob,
}) => {
  const { locale, dir, t, pickLocalized } = useI18n();
  const [q, setQ] = useState('');
  const [cityId, setCityId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [heroImgError, setHeroImgError] = useState(false);

  const ArrowIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchJobs({ q, categoryId, cityId, contractType: '' });
  };

  const kpis = [
    {
      value: stats.publishedJobs,
      accent: true,
      label: locale === 'ar' ? 'فرص عمل منشورة' : locale === 'fr' ? 'Offres publiées' : 'Published Jobs',
    },
    {
      value: stats.verifiedCompanies,
      accent: false,
      label: locale === 'ar' ? 'شركات موثقة' : locale === 'fr' ? 'Entreprises vérifiées' : 'Verified Companies',
    },
    {
      value: stats.publishedCourses,
      accent: false,
      label: locale === 'ar' ? 'برامج تكوين معتمدة' : locale === 'fr' ? 'Formations Academy' : 'Academy Courses',
    },
    {
      value: stats.openGigs,
      accent: false,
      label: locale === 'ar' ? 'مهام قصيرة متاحة' : locale === 'fr' ? 'Missions Gig ouvertes' : 'Open Gig Tasks',
    },
  ];

  // Prioritize verified/remote jobs for Featured spotlight, and render remaining/latest cleanly
  const featuredJobs = [...latestJobs]
    .sort((a, b) => Number(b.companyVerified) - Number(a.companyVerified))
    .slice(0, 2);

  const sortedCompanies = [...companies]
    .sort((a, b) => Number(Boolean((b as unknown as Record<string, unknown>).verified)) - Number(Boolean((a as unknown as Record<string, unknown>).verified)));

  const candidateBenefits =
    locale === 'ar'
      ? [
          'تقديم مجاني 100% على جميع الوظائف دون أي رسوم أو وساطة',
          'مطابقة شفافة للمهارات والخبرة والمدينة بنسبة مئوية واضحة',
          'إدارة خاصة للسيرة الذاتية وإعدادات الخصوصية الكاملة',
          'متابعة حالة الطلبات ومواعيد المقابلات لحظة بلحظة',
        ]
      : locale === 'fr'
        ? [
            'Accès et candidature 100 % gratuits sans jamais payer de frais',
            'Correspondance transparente des compétences, ville et contrat',
            'Gestion sécurisée du CV avec contrôle total de visibilité',
            'Suivi en temps réel des candidatures et entretiens planifiés',
          ]
        : [
            '100% free job discovery and applications with zero hidden fees',
            'Transparent skill, city, and experience matching breakdown',
            'Private CV vault with granular employer visibility settings',
            'Real-time application timeline and interview tracking',
          ];

  const employerBenefits =
    locale === 'ar'
      ? [
          'شارة موثوقية للشركات بعد مراجعة رقمي ICE وRC',
          'لوحة تتبع المترشحين ومراحل الفرز وجدولة المقابلات',
          'نشر وظائف دائمة ومؤقتة وتدريبات ومهام قصيرة',
          'بحث مباشر في قاعدة الكفاءات العمومية مع احترام الخصوصية',
        ]
      : locale === 'fr'
        ? [
            'Badge de confiance vérifié après contrôle des numéros ICE et RC',
            'Pipeline structuré des candidatures, présélection et entretiens',
            'Publication d’emplois, stages, missions et offres saisonnières',
            'Recherche directe de talents publics respectueuse des consentements',
          ]
        : [
            'Verified employer trust status after Moroccan ICE & RC review',
            'Structured applicant pipeline with shortlisting and interviews',
            'Publish permanent, temporary, internship, and remote roles',
            'Consent-first public talent search with direct CV access',
          ];

  return (
    <div className="space-y-16 pb-8">
      {/* 1. Hero & Large Job Search Interface */}
      <section className="bg-[#101D33] text-white">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-semibold text-[#12B8A6] tracking-wide mb-3">
              {t('hero.kicker')}
            </p>
            <h1 className="text-[clamp(2rem,3.6vw,3.25rem)] font-bold leading-[1.18] text-balance">
              {t('hero.title')}
            </h1>
            <p className="mt-4 text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
              {t('hero.subtitle')}
            </p>

            {/* Two-tier Search Dock: Job Title + City + Category */}
            <form
              onSubmit={handleSubmit}
              className="mt-7 bg-white rounded-xl p-2.5 text-[#101D33] shadow-xl shadow-[#08101E]/30 border border-white/10"
            >
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <div className="flex-1 min-w-0 flex items-center px-3 rounded-lg bg-[#F5F7FA] sm:bg-transparent">
                  <Search className="w-4 h-4 text-[#64748B] shrink-0 me-2.5" aria-hidden="true" />
                  <label htmlFor="hero-search-q" className="sr-only">
                    {t('hero.searchPlaceholder')}
                  </label>
                  <input
                    id="hero-search-q"
                    type="text"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder={t('hero.searchPlaceholder')}
                    className="w-full py-2.5 text-sm bg-transparent focus:outline-none min-w-0 placeholder:text-[#64748B]"
                  />
                </div>

                <button
                  type="submit"
                  className="shrink-0 rounded-lg bg-[#12B8A6] hover:bg-[#0E9F8F] text-[#0B1526] font-bold text-sm px-6 py-2.5 whitespace-nowrap min-h-[44px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#101D33]"
                >
                  {t('hero.searchButton')}
                </button>
              </div>

              <div className="mt-2 pt-2 border-t border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="flex items-center gap-2 px-3 py-1 rounded-lg hover:bg-[#F5F7FA]">
                  <MapPin className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
                  <label htmlFor="hero-search-city" className="sr-only">
                    {t('hero.allCities')}
                  </label>
                  <select
                    id="hero-search-city"
                    value={cityId}
                    onChange={(e) => setCityId(e.target.value)}
                    className="w-full py-1.5 text-xs sm:text-sm font-medium text-[#101D33] bg-transparent focus:outline-none cursor-pointer leading-relaxed"
                  >
                    <option value="">{t('hero.allCities')}</option>
                    {cities.map((c) => (
                      <option key={c.id} value={c.id}>
                        {pickLocalized({ ar: c.nameAr, fr: c.nameFr, en: c.nameEn })}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 px-3 py-1 rounded-lg hover:bg-[#F5F7FA] sm:border-s sm:border-[#E2E8F0]">
                  <Layers className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
                  <label htmlFor="hero-search-category" className="sr-only">
                    {locale === 'ar' ? 'كل القطاعات' : locale === 'fr' ? 'Tous les secteurs' : 'All categories'}
                  </label>
                  <select
                    id="hero-search-category"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full py-1.5 text-xs sm:text-sm font-medium text-[#101D33] bg-transparent focus:outline-none cursor-pointer leading-relaxed"
                  >
                    <option value="">
                      {locale === 'ar' ? 'كل القطاعات' : locale === 'fr' ? 'Tous les secteurs' : 'All categories'}
                    </option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {pickLocalized({ ar: cat.nameAr, fr: cat.nameFr, en: cat.nameEn })}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </form>

            {/* Primary Dual Registration CTAs */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('signup', 'candidate')}
                className="px-5 py-2.5 rounded-lg bg-white text-[#101D33] text-sm font-semibold hover:bg-slate-100 whitespace-nowrap min-h-[44px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12B8A6]"
              >
                {t('hero.candidateCta')}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('signup', 'employer')}
                className="px-5 py-2.5 rounded-lg border border-slate-500 text-white text-sm font-semibold hover:border-[#12B8A6] hover:text-[#12B8A6] whitespace-nowrap min-h-[44px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12B8A6]"
              >
                {t('hero.employerCta')}
              </button>
            </div>
          </div>

          {/* Right Editorial Photography */}
          <div className="lg:col-span-5">
            {!heroImgError ? (
              <div className="relative h-64 sm:h-80 lg:h-full min-h-[320px] rounded-xl overflow-hidden border border-white/15 bg-[#1A2D4D]">
                <img
                  src={heroImg}
                  alt="Moroccan professionals collaborating at a modern workspace in Casablanca"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B1526]/90 via-[#0B1526]/20 to-transparent flex items-end p-5">
                  <p className="text-xs font-medium text-slate-200">
                    {locale === 'ar'
                      ? 'الدار البيضاء · الرباط · طنجة · مراكش · 12 جهة مغربية'
                      : 'Casablanca · Rabat · Tanger · Marrakech · 12 Moroccan Regions'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="h-64 lg:h-full min-h-[320px] rounded-xl border border-slate-700 bg-[#1A2D4D] p-8 flex flex-col justify-end">
                <p className="text-lg font-bold text-white">FORSSATI · فرصتي</p>
                <p className="text-sm text-slate-300 mt-1">{t('hero.kicker')}</p>
              </div>
            )}
          </div>
        </div>

        {/* Full-width real database KPI strip */}
        <div className="border-t border-white/10 bg-[#0B1526]">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-0 md:divide-x md:divide-white/10 rtl:md:divide-x-reverse">
            {kpis.map((kpi, idx) => (
              <div key={idx} className="md:px-6 first:md:ps-0 last:md:pe-0">
                <p className={`text-2xl sm:text-3xl font-bold font-mono tabular-nums ${kpi.accent ? 'text-[#12B8A6]' : 'text-white'}`}>
                  {kpi.value}
                </p>
                <p className="text-xs text-slate-300 mt-1">{kpi.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Popular Categories */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between gap-4 mb-6">
          <h2 className="text-xl sm:text-2xl font-bold text-[#101D33]">{t('home.categoriesTitle')}</h2>
          <button
            type="button"
            onClick={() => onNavigate('jobs', 'clear')}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#0D9488] hover:text-[#101D33] whitespace-nowrap min-h-[36px]"
          >
            <span>{t('home.viewAllJobs')}</span>
            <ArrowIcon className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {categories.map((cat) => {
            const Icon = pickCategoryIcon(cat.slug);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSearchJobs({ q: '', categoryId: cat.id, cityId: '', contractType: '' })}
                className="group text-start rounded-xl border border-[#E2E8F0] bg-white p-4 sm:p-5 hover:border-[#12B8A6] transition-colors flex flex-col justify-between gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12B8A6]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="w-9 h-9 rounded-lg bg-[#F5F7FA] border border-[#E2E8F0] text-[#101D33] group-hover:bg-[#12B8A6]/15 group-hover:text-[#0D9488] flex items-center justify-center transition-colors">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <ArrowIcon className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#0D9488] transition-colors" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-semibold text-sm text-[#101D33] group-hover:text-[#0D9488] transition-colors">
                    {pickLocalized({ ar: cat.nameAr, fr: cat.nameFr, en: cat.nameEn })}
                  </p>
                  <p className="mt-1 text-xs text-[#64748B]">
                    <span className="font-mono tabular-nums font-semibold text-[#101D33]">{cat.jobCount ?? 0}</span>{' '}
                    {locale === 'ar' ? 'فرصة منشورة' : locale === 'fr' ? 'offres' : 'listings'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Featured Opportunities */}
      {featuredJobs.length > 0 && (
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#101D33]">
                {locale === 'ar' ? 'فرص مميزة من شركات موثقة' : locale === 'fr' ? 'Opportunités à la une' : 'Featured Opportunities'}
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[#64748B]">
                {locale === 'ar'
                  ? 'وظائف مراجعة من مؤسسات موثقة بشفافية كاملة في الأجر والشروط.'
                  : locale === 'fr'
                    ? 'Offres vérifiées publiées par des employeurs contrôlés.'
                    : 'Reviewed openings from verified employers across Morocco.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('jobs', 'clear')}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#0D9488] hover:text-[#101D33] whitespace-nowrap min-h-[36px]"
            >
              <span>{t('home.viewAllJobs')}</span>
              <ArrowIcon className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {featuredJobs.map((job) => (
              <JobCard
                key={`feat-${job.id}`}
                job={job}
                onOpen={(id) => onNavigate('job-detail', id)}
                onApply={onApplyJob}
                onToggleSave={onToggleSaveJob}
              />
            ))}
          </div>
        </section>
      )}

      {/* 4. Latest Jobs */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between gap-4 mb-6">
          <h2 className="text-xl sm:text-2xl font-bold text-[#101D33]">{t('home.latestJobsTitle')}</h2>
          <button
            type="button"
            onClick={() => onNavigate('jobs', 'clear')}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#0D9488] hover:text-[#101D33] whitespace-nowrap min-h-[36px]"
          >
            <span>{t('home.viewAllJobs')}</span>
            <ArrowIcon className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {latestJobs.length === 0 ? (
          <EmptyState
            title={t('common.noResults')}
            actionLabel={t('home.viewAllJobs')}
            onAction={() => onNavigate('jobs', 'clear')}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {latestJobs.slice(0, 4).map((job) => (
              <JobCard
                key={job.id}
                job={job}
                onOpen={(id) => onNavigate('job-detail', id)}
                onApply={onApplyJob}
                onToggleSave={onToggleSaveJob}
              />
            ))}
          </div>
        )}
      </section>

      {/* 5. Featured Verified Employers & Career Training */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-[#101D33]">{t('home.featuredCompaniesTitle')}</h2>
            <button
              type="button"
              onClick={() => onNavigate('companies')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D9488] hover:text-[#101D33] min-h-[36px]"
            >
              <span>{t('nav.companies')}</span>
              <ArrowIcon className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="rounded-xl overflow-hidden border border-[#E2E8F0] bg-white">
            <div className="relative h-44 bg-[#101D33]">
              <img
                src={companyImg}
                alt="Corporate office building in Casablanca Finance City"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#101D33]/80 via-transparent to-transparent" />
            </div>
            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {sortedCompanies.slice(0, 2).map((comp: unknown) => {
                const c = comp as Record<string, unknown>;
                return (
                  <CompanyCard
                    key={String(c.id)}
                    id={String(c.id)}
                    name={String(c.name)}
                    sector={String(c.sector)}
                    cityLabel={locale === 'ar' ? String(c.city_ar || '') : String(c.city_fr || '')}
                    verified={Boolean(c.verified)}
                    openJobsCount={Number(c.open_jobs_count || 0)}
                    onOpen={(id) => onNavigate('company-detail', id)}
                  />
                );
              })}
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-[#101D33]">{t('home.academyTitle')}</h2>
            <button
              type="button"
              onClick={() => onNavigate('academy')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D9488] hover:text-[#101D33] min-h-[36px]"
            >
              <span>{t('nav.academy')}</span>
              <ArrowIcon className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="rounded-xl overflow-hidden border border-[#E2E8F0] bg-white">
            <div className="relative h-44 bg-[#101D33]">
              <img
                src={academyImg}
                alt="Professional training workshop in Rabat Morocco"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#101D33]/80 via-transparent to-transparent" />
            </div>
            <div className="divide-y divide-slate-100">
              {courses.slice(0, 3).map((course: unknown) => {
                const tc = course as Record<string, unknown>;
                const title = pickLocalized({
                  ar: String(tc.title_ar || ''),
                  fr: String(tc.title_fr || ''),
                  en: String(tc.title_en || ''),
                });
                const durationUnit = locale === 'ar' ? 'أسابيع' : locale === 'fr' ? 'sem.' : 'wks';
                return (
                  <button
                    key={String(tc.id)}
                    type="button"
                    onClick={() => onNavigate('course-detail', String(tc.id))}
                    className="w-full text-start p-4 hover:bg-[#F5F7FA] flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="min-w-0 flex items-center gap-3">
                      <span className="w-9 h-9 rounded-lg bg-[#F5F7FA] border border-[#E2E8F0] text-[#101D33] flex items-center justify-center shrink-0">
                        <GraduationCap className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-[#101D33] truncate">{title}</p>
                        <p className="text-xs text-[#64748B] mt-0.5">
                          {String(tc.provider_name)} ·{' '}
                          <span className="font-mono tabular-nums">{String(tc.duration_weeks)}</span> {durationUnit}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold font-mono tabular-nums text-[#0D9488] shrink-0">
                      {tc.is_free ? t('common.free') : `${tc.price_mad} ${t('common.mad')}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 6. How FORSSATI Works */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6">
        <h2 className="text-xl sm:text-2xl font-bold text-[#101D33] mb-6">{t('home.howItWorksTitle')}</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            { num: '01.', title: t('home.step1Title'), desc: t('home.step1Desc') },
            { num: '02.', title: t('home.step2Title'), desc: t('home.step2Desc') },
            { num: '03.', title: t('home.step3Title'), desc: t('home.step3Desc') },
          ].map((step) => (
            <div key={step.num} className="rounded-xl border border-[#E2E8F0] bg-white p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
                  <p className="text-sm font-mono font-bold text-[#0D9488] tabular-nums">{step.num}</p>
                </div>
                <h3 className="text-base font-bold text-[#101D33]">{step.title}</h3>
                <p className="mt-2 text-sm text-[#64748B] leading-relaxed">{step.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 7. Candidate Benefits & Employer Benefits */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <span className="w-10 h-10 rounded-lg bg-[#12B8A6]/12 text-[#0D9488] flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" aria-hidden="true" />
              </span>
              <h2 className="text-xl font-bold text-[#101D33]">
                {locale === 'ar' ? 'مزايا المترشحين والباحثين عن عمل' : locale === 'fr' ? 'Avantages pour les candidats' : 'Candidate Benefits'}
              </h2>
            </div>
            <ul className="space-y-3 text-sm text-[#64748B]">
              {candidateBenefits.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate('signup', 'candidate')}
              className="min-h-[42px] px-5 py-2.5 rounded-lg bg-[#101D33] text-white text-xs sm:text-sm font-semibold hover:bg-[#1A2D4D]"
            >
              {t('hero.candidateCta')}
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <span className="w-10 h-10 rounded-lg bg-[#101D33]/8 text-[#101D33] flex items-center justify-center shrink-0">
                <Briefcase className="w-5 h-5" aria-hidden="true" />
              </span>
              <h2 className="text-xl font-bold text-[#101D33]">
                {locale === 'ar' ? 'مزايا الشركات والمشغلين' : locale === 'fr' ? 'Avantages pour les employeurs' : 'Employer Benefits'}
              </h2>
            </div>
            <ul className="space-y-3 text-sm text-[#64748B]">
              {employerBenefits.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#101D33] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate('signup', 'employer')}
              className="min-h-[42px] px-5 py-2.5 rounded-lg bg-[#12B8A6] text-[#0B1526] text-xs sm:text-sm font-bold hover:bg-[#0E9F8F]"
            >
              {t('hero.employerCta')}
            </button>
          </div>
        </div>
      </section>

      {/* 8. Trust & Safety + Strong CTA */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-start gap-4 max-w-2xl">
            <div className="p-3 rounded-lg bg-[#12B8A6]/12 text-[#0D9488] shrink-0">
              <ShieldCheck className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#101D33]">{t('home.safetyTitle')}</h2>
              <p className="mt-1.5 text-sm text-[#64748B] leading-relaxed">{t('home.safetyBody')}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('safety')}
              className="px-5 py-2.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#101D33] hover:bg-[#F5F7FA] hover:border-[#101D33] whitespace-nowrap min-h-[42px]"
            >
              {t('footer.safety')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('signup', 'candidate')}
              className="px-5 py-2.5 rounded-lg bg-[#101D33] text-white text-xs font-semibold hover:bg-[#1A2D4D] whitespace-nowrap min-h-[42px]"
            >
              {locale === 'ar' ? 'ابدأ مجاناً الآن' : locale === 'fr' ? 'Commencer gratuitement' : 'Get Started Free'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
