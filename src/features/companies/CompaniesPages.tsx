import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ExternalLink } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useI18n } from '../../i18n/I18nContext';
import type { PageRoute } from '../../types/forssati';
import { LoadingRows, StatusLabel } from '../../components/UIPrimitives';

export const CompaniesPage: React.FC<{
  onNavigate: (route: PageRoute, param?: string) => void;
}> = ({ onNavigate }) => {
  const { locale, dir, t } = useI18n();
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const ArrowIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  useEffect(() => {
    apiFetch<{ items: Array<Record<string, unknown>> }>('/api/companies')
      .then((d) => setItems(d.items))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#101D33]">{t('nav.companies')}</h1>
        <p className="mt-1 text-sm text-slate-600">
          {locale === 'ar'
            ? 'دليل المؤسسات والشركات المسجلة في المغرب مع حالة التوثيق الرسمية.'
            : locale === 'fr'
              ? 'Annuaire des entreprises enregistrées au Maroc avec leur statut de vérification officiel.'
              : 'Directory of registered employers in Morocco with transparent verification status.'}
        </p>
      </div>

      {loading ? (
        <LoadingRows count={3} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((c) => {
            const name = String(c.name || '');
            const initial = name.trim().charAt(0).toUpperCase() || 'C';
            return (
              <button
                key={String(c.id)}
                type="button"
                onClick={() => onNavigate('company-detail', String(c.id))}
                className="group text-start rounded-xl border border-slate-200 bg-white p-5 hover:border-[#12B8A6] transition-colors flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span
                      aria-hidden="true"
                      className="w-10 h-10 rounded-lg bg-[#F5F7FA] border border-[#E2E8F0] text-[#101D33] font-bold text-sm flex items-center justify-center"
                    >
                      {initial}
                    </span>
                    <StatusLabel
                      tone={c.verified ? 'success' : 'warning'}
                      label={c.verified ? t('common.verified') : t('common.unverified')}
                    />
                  </div>
                  <h2 className="text-base font-bold text-[#101D33] group-hover:text-[#0D9488] transition-colors">
                    {name}
                  </h2>
                  <p className="mt-1 text-xs text-slate-600">
                    {String(c.sector)} · {locale === 'ar' ? String(c.city_ar || '') : String(c.city_fr || '')}
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <p className="text-xs text-[#0D9488] font-semibold">
                    <span className="font-mono tabular-nums">{String(c.open_jobs_count || 0)}</span>{' '}
                    {locale === 'ar' ? 'وظائف مفتوحة' : locale === 'fr' ? 'postes ouverts' : 'open positions'}
                  </p>
                  <ArrowIcon className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#0D9488]" aria-hidden="true" />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const CompanyDetailPage: React.FC<{
  companyId: string;
  onNavigate: (route: PageRoute, param?: string) => void;
}> = ({ companyId, onNavigate }) => {
  const { locale, dir, t, pickLocalized } = useI18n();
  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;
  const [company, setCompany] = useState<Record<string, unknown> | null>(null);
  const [jobs, setJobs] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiFetch<{ company: Record<string, unknown>; jobs: Array<Record<string, unknown>> }>(`/api/companies/${companyId}`)
      .then((d) => {
        setCompany(d.company);
        setJobs(d.jobs);
      })
      .finally(() => setLoading(false));
  }, [companyId]);

  if (loading) return <div className="max-w-4xl mx-auto px-4 py-10"><LoadingRows count={2} /></div>;
  if (!company) return <div className="max-w-4xl mx-auto px-4 py-10">Company not found.</div>;

  const desc = pickLocalized({
    ar: String(company.description_ar || ''),
    fr: String(company.description_fr || ''),
    en: String(company.description_en || ''),
  });

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <button
        type="button"
        onClick={() => onNavigate('companies')}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#101D33] min-h-[36px]"
      >
        <BackIcon className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{t('nav.companies')}</span>
      </button>
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-[#101D33]">{String(company.name)}</h1>
          <StatusLabel
            tone={company.verified ? 'success' : 'warning'}
            label={company.verified ? t('common.verified') : t('common.unverified')}
          />
        </div>
        <p className="text-xs text-slate-600">
          {String(company.sector)} · {locale === 'ar' ? String(company.city_ar || '') : String(company.city_fr || '')}
          {company.ice_number ? ` · ICE: ${String(company.ice_number)}` : ''}
        </p>
        <p className="text-sm text-slate-700 leading-relaxed">{desc}</p>
        {Boolean(company.website) && (
          <a
            href={String(company.website)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D9488] hover:underline"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{String(company.website)}</span>
          </a>
        )}
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-bold text-[#101D33]">
          {locale === 'ar' ? 'الفرص المفتوحة لدى الشركة' : 'Open Opportunities'}
        </h2>
        {jobs.length === 0 ? (
          <p className="text-sm text-slate-500">No published openings currently.</p>
        ) : (
          jobs.map((j) => (
            <button
              key={String(j.id)}
              type="button"
              onClick={() => onNavigate('job-detail', String(j.id))}
              className="w-full text-start rounded-xl border border-slate-200 bg-white p-4 hover:border-[#12B8A6] flex items-center justify-between"
            >
              <div>
                <p className="font-bold text-sm text-[#101D33]">
                  {pickLocalized({
                    ar: String(j.title_ar || ''),
                    fr: String(j.title_fr || ''),
                    en: String(j.title_en || ''),
                  })}
                </p>
                <p className="text-xs text-slate-500 mt-1">{t(`contracts.${String(j.contract_type)}`)}</p>
              </div>
              <span className="text-xs font-semibold text-[#0D9488]">{t('common.apply')}</span>
            </button>
          ))
        )}
      </div>
    </div>
  );
};
