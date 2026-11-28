import React, { useState } from 'react';
import { ShieldAlert, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useI18n } from '../../i18n/I18nContext';
import type { PageRoute } from '../../types/forssati';

interface PublicInfoPageProps {
  route: Extract<PageRoute, 'about' | 'contact' | 'faq' | 'privacy' | 'terms' | 'cookies' | 'safety'>;
  onNavigate: (route: PageRoute) => void;
}

export const PublicInfoPages: React.FC<PublicInfoPageProps> = ({ route, onNavigate }) => {
  const { locale } = useI18n();
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [analyticsConsent, setAnalyticsConsent] = useState(() => {
    return typeof window !== 'undefined' && window.localStorage.getItem('forssati_consent_analytics') === 'true';
  });

  const handleContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/contact', {
        method: 'POST',
        body: JSON.stringify({ email, subject, message }),
      });
      setSent(true);
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message');
    }
  };

  if (route === 'contact') {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
        <h1 className="text-2xl font-bold text-[#101D33]">
          {locale === 'ar' ? 'اتصل بفريق فرصتي' : locale === 'fr' ? 'Contacter FORSSATI' : 'Contact FORSSATI'}
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {locale === 'ar'
            ? 'أرسل استفسارك أو طلب الدعم وسيتم تسجيله مباشرة في نظام التذاكر.'
            : locale === 'fr'
              ? 'Envoyez votre demande directement à notre équipe support.'
              : 'Send a message directly to our support team ticket queue.'}
        </p>

        {sent ? (
          <div className="mt-6 rounded-xl border border-emerald-200 bg-white p-6 flex items-center gap-3 text-emerald-800">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <p className="text-sm font-medium">
              {locale === 'ar' ? 'تم استلام رسالتك وتسجيل التذكرة بنجاح.' : 'Your support ticket has been recorded.'}
            </p>
          </div>
        ) : (
          <form onSubmit={handleContact} className="mt-6 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div>
              <label htmlFor="contact-email" className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input
                id="contact-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="contact-subject" className="block text-xs font-semibold text-slate-700 mb-1">
                {locale === 'ar' ? 'الموضوع' : locale === 'fr' ? 'Objet' : 'Subject'}
              </label>
              <input
                id="contact-subject"
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="contact-message" className="block text-xs font-semibold text-slate-700 mb-1">
                {locale === 'ar' ? 'الرسالة' : locale === 'fr' ? 'Message' : 'Message'}
              </label>
              <textarea
                id="contact-message"
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            {error && <p className="text-xs text-red-600">{error}</p>}
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-[#101D33] text-white text-sm font-semibold hover:bg-[#1A2D4D]"
            >
              {locale === 'ar' ? 'إرسال الرسالة' : locale === 'fr' ? 'Envoyer' : 'Send Message'}
            </button>
          </form>
        )}
      </div>
    );
  }

  if (route === 'cookies') {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <h1 className="text-2xl font-bold text-[#101D33]">
          {locale === 'ar' ? 'تفضيلات الخصوصية وملفات الارتباط' : 'Cookie & Privacy Preferences'}
        </h1>
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <p className="font-semibold text-sm text-[#101D33]">Essential Language & Security State</p>
              <p className="text-xs text-slate-500 mt-0.5">Always active for RTL/LTR preference and session security.</p>
            </div>
            <span className="text-xs font-semibold text-emerald-700">Required</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-sm text-[#101D33]">Aggregated Platform Diagnostics</p>
              <p className="text-xs text-slate-500 mt-0.5">Optional privacy-preserving search metrics.</p>
            </div>
            <input
              type="checkbox"
              aria-label="Toggle optional analytics consent"
              checked={analyticsConsent}
              onChange={(e) => {
                setAnalyticsConsent(e.target.checked);
                window.localStorage.setItem('forssati_consent_analytics', String(e.target.checked));
              }}
              className="w-5 h-5 accent-[#12B8A6]"
            />
          </div>
        </div>
      </div>
    );
  }

  if (route === 'safety') {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <div className="flex items-center gap-3">
          <ShieldAlert className="w-7 h-7 text-[#12B8A6]" />
          <h1 className="text-2xl font-bold text-[#101D33]">
            {locale === 'ar' ? 'دليل الأمان ومنع الاحتيال' : locale === 'fr' ? 'Sécurité & Prévention des Fraudes' : 'Safety & Anti-Fraud Guidelines'}
          </h1>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 text-sm text-slate-700 leading-relaxed">
          <p className="font-semibold text-[#101D33]">
            1. Zero Fees Policy: Job seekers must NEVER pay to view listings, submit applications, pass interviews, or receive job offers.
          </p>
          <p>
            2. Employer Verification: Look for the Verified Company indicator backed by Moroccan ICE and RC checks reviewed by platform moderators.
          </p>
          <p>
            3. Private CVs: Your resume files are stored privately and shared only with employers you explicitly apply to.
          </p>
          <p>
            4. Report Immediately: Use the Report button on any job, company, or gig task that requests upfront money or suspicious personal documents.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('contact')}
            className="mt-2 px-4 py-2 rounded-lg bg-[#101D33] text-white text-xs font-semibold"
          >
            {locale === 'ar' ? 'تواصل مع الدعم' : 'Contact Safety Support'}
          </button>
        </div>
      </div>
    );
  }

  const contentMap: Record<string, { title: string; paragraphs: string[] }> = {
    about: {
      title: locale === 'ar' ? 'عن منصة فرصتي (FORSSATI)' : locale === 'fr' ? 'À propos de FORSSATI' : 'About FORSSATI',
      paragraphs: [
        'FORSSATI (فرصتي) connects people across all 12 Moroccan regions with permanent employment, seasonal and temporary work, local gig missions, and accredited professional training.',
        'Our core principle: job seekers never pay to access opportunities or apply. Employers undergo moderation and corporate registration verification (ICE/RC) before receiving verified status.',
      ],
    },
    faq: {
      title: locale === 'ar' ? 'الأسئلة الشائعة' : 'Frequently Asked Questions',
      paragraphs: [
        'Is FORSSATI free for candidates? Yes, 100% free for browsing jobs, uploading CVs, and applying.',
        'How are companies verified? Companies submit their Moroccan ICE and RC identifiers for manual review by moderators and administrators.',
        'How does FORSSATI AI work? Our AI workspace provides CV drafting, cover letters, and interview practice with transparent disclaimers and never invents real job postings.',
      ],
    },
    privacy: {
      title: locale === 'ar' ? 'سياسة الخصوصية وحماية المعطيات' : 'Privacy Policy',
      paragraphs: [
        'Candidate CVs and personal contact details are protected by strict access rules. You choose whether your profile is Public to verified employers, visible only to companies you apply to, or Hidden.',
        'You can request account deletion at any time from your Candidate Dashboard Account Settings.',
      ],
    },
    terms: {
      title: locale === 'ar' ? 'شروط الاستخدام' : 'Terms of Use',
      paragraphs: [
        'Employers and gig posters must provide accurate, lawful opportunities in Morocco and must never request payments from job applicants.',
        'FORSSATI does not process on-platform escrow or financial transfers for gig tasks; parties agree directly and may report misconduct.',
      ],
    },
  };

  const doc = contentMap[route] || contentMap.about;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <h1 className="text-2xl font-bold text-[#101D33]">{doc.title}</h1>
      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 space-y-4 text-sm text-slate-700 leading-relaxed">
        {doc.paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
    </div>
  );
};
