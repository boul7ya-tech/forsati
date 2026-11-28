import React from 'react';
import { useI18n } from '../i18n/I18nContext';
import type { PageRoute } from '../types/forssati';

interface FooterProps {
  onNavigate: (route: PageRoute) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const { t } = useI18n();

  return (
    <footer className="bg-[#101D33] text-slate-300 border-t border-slate-800 mt-16">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div>
          <p className="text-white font-bold text-lg tracking-tight">FORSSATI · فرصتي</p>
          <p className="mt-3 text-sm text-slate-300 leading-relaxed">
            {t('home.safetyBody')}
          </p>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-white mb-3">{t('nav.jobs')}</h3>
          <ul className="space-y-2 text-sm">
            <li>
              <button type="button" onClick={() => onNavigate('jobs')} className="hover:text-[#12B8A6]">
                {t('nav.jobs')}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('gigs')} className="hover:text-[#12B8A6]">
                {t('nav.gigs')}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('academy')} className="hover:text-[#12B8A6]">
                {t('nav.academy')}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('companies')} className="hover:text-[#12B8A6]">
                {t('nav.companies')}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('ai')} className="hover:text-[#12B8A6]">
                {t('nav.ai')}
              </button>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-white mb-3">{t('footer.about')}</h3>
          <ul className="space-y-2 text-sm">
            <li>
              <button type="button" onClick={() => onNavigate('about')} className="hover:text-[#12B8A6]">
                {t('footer.about')}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('contact')} className="hover:text-[#12B8A6]">
                {t('footer.contact')}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('faq')} className="hover:text-[#12B8A6]">
                {t('footer.faq')}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('safety')} className="hover:text-[#12B8A6]">
                {t('footer.safety')}
              </button>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-white mb-3">{t('footer.privacy')}</h3>
          <ul className="space-y-2 text-sm">
            <li>
              <button type="button" onClick={() => onNavigate('privacy')} className="hover:text-[#12B8A6]">
                {t('footer.privacy')}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('terms')} className="hover:text-[#12B8A6]">
                {t('footer.terms')}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('cookies')} className="hover:text-[#12B8A6]">
                {t('footer.cookies')}
              </button>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-800/80 py-5 px-4 sm:px-6">
        <div className="max-w-[1280px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <p>{t('footer.copyright')}</p>
          <p>Morocco · 12 Regions · AR / FR / EN</p>
        </div>
      </div>
    </footer>
  );
};
