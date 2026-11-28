import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Clock,
  Flag,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useI18n } from '../i18n/I18nContext';
import type { Locale } from '../types/forssati';

// ==========================================
// FORMAT HELPERS
// ==========================================
export function formatDateLabel(dateStr: string | undefined | null, locale: Locale): string {
  if (!dateStr) return '';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) {
    return String(dateStr).slice(0, 10);
  }
  const intlLocale = locale === 'ar' ? 'ar-MA' : locale === 'fr' ? 'fr-MA' : 'en-US';
  return new Intl.DateTimeFormat(intlLocale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(parsed);
}

export function formatExperienceLabel(years: number | undefined | null, locale: Locale): string {
  const y = Number(years ?? 0);
  if (y <= 0) {
    return locale === 'ar' ? 'مبتدئ / بدون خبرة' : locale === 'fr' ? 'Débutant' : 'Entry level';
  }
  if (y === 1) {
    return locale === 'ar' ? 'سنة خبرة فأكثر' : locale === 'fr' ? '1+ an d’expérience' : '1+ yr exp.';
  }
  return locale === 'ar' ? `${y}+ سنوات خبرة` : locale === 'fr' ? `${y}+ ans d’exp.` : `${y}+ yrs exp.`;
}

// ==========================================
// DESIGN SYSTEM PRIMITIVES
// ==========================================
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'teal' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  className = '',
  disabled,
  children,
  type = 'button',
  ...rest
}) => {
  const variantClasses = {
    primary: 'bg-[#101D33] text-white hover:bg-[#1A2D4D] border border-transparent',
    teal: 'bg-[#12B8A6] text-[#0B1526] font-bold hover:bg-[#0E9F8F] border border-transparent',
    secondary: 'bg-white text-[#101D33] border border-[#E2E8F0] hover:bg-[#F5F7FA] hover:border-slate-300',
    ghost: 'bg-transparent text-[#64748B] hover:text-[#101D33] hover:bg-[#F5F7FA] border border-transparent',
    danger: 'bg-red-600 text-white hover:bg-red-700 border border-transparent',
  }[variant];

  const sizeClasses = {
    sm: 'min-h-[36px] px-3 py-1.5 text-xs',
    md: 'min-h-[42px] px-4 py-2 text-xs sm:text-sm',
    lg: 'min-h-[46px] px-6 py-2.5 text-sm',
  }[size];

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12B8A6] disabled:opacity-50 disabled:cursor-not-allowed ${variantClasses} ${sizeClasses} ${className}`}
      {...rest}
    >
      {loading ? '...' : children}
    </button>
  );
};

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input: React.FC<InputProps> = ({ label, error, id, className = '', ...rest }) => (
  <div className="w-full">
    {label && (
      <label htmlFor={id} className="block text-xs font-semibold text-[#101D33] mb-1.5">
        {label}
      </label>
    )}
    <input
      id={id}
      className={`w-full min-h-[42px] rounded-lg border bg-white px-3.5 py-2 text-sm text-[#101D33] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#12B8A6] focus:ring-2 focus:ring-[#12B8A6]/20 ${
        error ? 'border-red-500' : 'border-[#E2E8F0]'
      } ${className}`}
      {...rest}
    />
    {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
  </div>
);

export const SearchField: React.FC<{
  id?: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}> = ({ id, value, onChange, placeholder, ariaLabel, className = '' }) => (
  <div className={`relative flex items-center w-full ${className}`}>
    <Search className="w-4 h-4 text-[#64748B] absolute start-3.5 pointer-events-none" aria-hidden="true" />
    <input
      id={id}
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={ariaLabel || placeholder}
      className="w-full min-h-[42px] rounded-lg border border-[#E2E8F0] bg-white ps-10 pe-3.5 py-2 text-sm text-[#101D33] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#12B8A6] focus:ring-2 focus:ring-[#12B8A6]/20"
    />
  </div>
);

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
}

export const Select: React.FC<SelectProps> = ({ label, id, className = '', children, ...rest }) => (
  <div className="w-full">
    {label && (
      <label htmlFor={id} className="block text-xs font-semibold text-[#101D33] mb-1.5">
        {label}
      </label>
    )}
    <select
      id={id}
      className={`w-full min-h-[42px] rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm leading-relaxed text-[#101D33] focus:outline-none focus:border-[#12B8A6] focus:ring-2 focus:ring-[#12B8A6]/20 cursor-pointer ${className}`}
      {...rest}
    >
      {children}
    </select>
  </div>
);

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div className={`rounded-xl border border-[#E2E8F0] bg-white ${className}`}>{children}</div>
);

export const Badge: React.FC<{
  tone?: 'navy' | 'teal' | 'success' | 'warning' | 'danger' | 'neutral';
  children: React.ReactNode;
}> = ({ tone = 'neutral', children }) => {
  const styles = {
    navy: 'bg-[#101D33] text-white',
    teal: 'bg-[#12B8A6]/12 text-[#0D9488] border border-[#12B8A6]/30',
    success: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
    warning: 'bg-amber-50 text-amber-800 border border-amber-200',
    danger: 'bg-red-50 text-red-700 border border-red-200',
    neutral: 'bg-[#F5F7FA] text-[#64748B] border border-[#E2E8F0]',
  }[tone];

  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${styles}`}>
      {children}
    </span>
  );
};

export const StatusLabel: React.FC<{
  tone: 'success' | 'warning' | 'danger' | 'neutral';
  label: string;
}> = ({ tone, label }) => {
  const styles = {
    success: 'text-emerald-700',
    warning: 'text-amber-700',
    danger: 'text-red-700',
    neutral: 'text-[#64748B]',
  }[tone];

  const Icon =
    tone === 'success'
      ? CheckCircle2
      : tone === 'warning'
        ? Clock
        : tone === 'danger'
          ? AlertTriangle
          : ShieldCheck;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${styles}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};

export const Tabs: React.FC<{
  tabs: Array<{ id: string; label: string }>;
  activeId: string;
  onChange: (id: string) => void;
  ariaLabel?: string;
}> = ({ tabs, activeId, onChange, ariaLabel = 'Tabs' }) => (
  <div role="tablist" aria-label={ariaLabel} className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[#F5F7FA] p-1 border border-[#E2E8F0]">
    {tabs.map((item) => {
      const active = item.id === activeId;
      return (
        <button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={active}
          onClick={() => onChange(item.id)}
          className={`min-h-[36px] px-3.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[#12B8A6] ${
            active ? 'bg-white text-[#101D33] shadow-xs' : 'text-[#64748B] hover:text-[#101D33]'
          }`}
        >
          {item.label}
        </button>
      );
    })}
  </div>
);

export const Modal: React.FC<{
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
}> = ({ title, onClose, children, maxWidthClass = 'max-w-lg' }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#101D33]/60 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className={`w-full ${maxWidthClass} rounded-xl bg-white p-6 border border-[#E2E8F0] shadow-xl`}>
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#E2E8F0]">
          <h3 className="text-base font-bold text-[#101D33]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-[#64748B] hover:bg-[#F5F7FA] hover:text-[#101D33] min-w-[36px] min-h-[36px] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="pt-4">{children}</div>
      </div>
    </div>
  );
};

export const ConfirmDialog: React.FC<{
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  tone?: 'danger' | 'primary';
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}> = ({
  title,
  description,
  confirmLabel,
  cancelLabel,
  tone = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}) => (
  <Modal title={title} onClose={onCancel} maxWidthClass="max-w-md">
    <p className="text-sm text-[#64748B] leading-relaxed">{description}</p>
    <div className="mt-6 flex justify-end gap-2">
      <Button variant="secondary" size="sm" onClick={onCancel} disabled={loading}>
        {cancelLabel}
      </Button>
      <Button
        variant={tone === 'danger' ? 'danger' : 'primary'}
        size="sm"
        loading={loading}
        onClick={onConfirm}
      >
        {confirmLabel}
      </Button>
    </div>
  </Modal>
);

export const EmptyState: React.FC<{
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <div className="rounded-xl border border-[#E2E8F0] bg-white p-10 text-center">
    <p className="text-base font-semibold text-[#101D33]">{title}</p>
    {description && <p className="mt-1.5 text-sm text-[#64748B] max-w-md mx-auto">{description}</p>}
    {actionLabel && onAction && (
      <div className="mt-5">
        <Button variant="primary" size="md" onClick={onAction}>
          {actionLabel}
        </Button>
      </div>
    )}
  </div>
);

export const ErrorState: React.FC<{
  title?: string;
  message: string;
  onRetry?: () => void;
}> = ({ title, message, onRetry }) => {
  const { locale } = useI18n();
  const heading =
    title ||
    (locale === 'ar'
      ? 'تعذر تحميل البيانات'
      : locale === 'fr'
        ? 'Impossible de charger les données'
        : 'Unable to load data');
  const retryText =
    locale === 'ar' ? 'إعادة المحاولة' : locale === 'fr' ? 'Réessayer' : 'Retry';

  return (
    <div className="rounded-xl border border-red-200 bg-white p-8 text-center" role="alert">
      <AlertTriangle className="w-6 h-6 text-red-600 mx-auto mb-2" aria-hidden="true" />
      <p className="text-base font-semibold text-[#101D33]">{heading}</p>
      <p className="mt-1 text-sm text-[#64748B] max-w-md mx-auto">{message}</p>
      {onRetry && (
        <div className="mt-4">
          <Button variant="secondary" size="sm" onClick={onRetry}>
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{retryText}</span>
          </Button>
        </div>
      )}
    </div>
  );
};

export const LoadingRows: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div className="space-y-3" aria-busy="true" aria-label="Loading">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="h-32 rounded-xl border border-[#E2E8F0] bg-white p-5 animate-pulse flex flex-col justify-between"
      >
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-lg bg-slate-200 shrink-0" />
          <div className="space-y-2 flex-1">
            <div className="h-3 w-1/3 bg-slate-200 rounded" />
            <div className="h-4 w-2/3 bg-slate-200 rounded" />
          </div>
        </div>
        <div className="h-3 w-1/2 bg-slate-100 rounded" />
      </div>
    ))}
  </div>
);

export const ReportModal: React.FC<{
  targetType: 'job' | 'company' | 'gig' | 'user' | 'course';
  targetId: string;
  targetTitle: string;
  onClose: () => void;
  onSubmitted: () => void;
}> = ({ targetType, targetId, targetTitle, onClose, onSubmitted }) => {
  const { locale } = useI18n();
  const [reason, setReason] = useState('Suspicious fee request or fraud');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await apiFetch('/api/reports', {
        method: 'POST',
        body: JSON.stringify({ targetType, targetId, reason, details }),
      });
      onSubmitted();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={locale === 'ar' ? 'الإبلاغ عن مخالفة أو احتيال' : locale === 'fr' ? 'Signaler un abus' : 'Report Fraud or Abuse'}
      onClose={onClose}
      maxWidthClass="max-w-md"
    >
      <p className="text-xs text-[#64748B] truncate mb-4">{targetTitle}</p>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Select
          id="report-reason"
          label={locale === 'ar' ? 'السبب' : locale === 'fr' ? 'Motif' : 'Reason'}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        >
          <option value="Suspicious fee request or fraud">
            {locale === 'ar' ? 'طلب رسوم مالية أو احتيال' : locale === 'fr' ? 'Demande de frais / fraude' : 'Suspicious fee request or fraud'}
          </option>
          <option value="Misleading or fake job details">
            {locale === 'ar' ? 'تفاصيل مضللة أو غير حقيقية' : locale === 'fr' ? 'Offre trompeuse ou fausse' : 'Misleading or fake job details'}
          </option>
          <option value="Discriminatory or abusive content">
            {locale === 'ar' ? 'محتوى مسيء أو تمييزي' : locale === 'fr' ? 'Contenu abusif ou discriminatoire' : 'Discriminatory or abusive content'}
          </option>
        </Select>

        <div>
          <label htmlFor="report-details" className="block text-xs font-semibold text-[#101D33] mb-1.5">
            {locale === 'ar' ? 'تفاصيل إضافية' : locale === 'fr' ? 'Détails' : 'Additional details'}
          </label>
          <textarea
            id="report-details"
            rows={3}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            className="w-full rounded-lg border border-[#E2E8F0] px-3.5 py-2 text-sm text-[#101D33] focus:outline-none focus:border-[#12B8A6]"
            placeholder={locale === 'ar' ? 'اشرح ما لاحظته لمساعدة فريق المراجعة...' : 'Describe the issue for our moderation team...'}
          />
        </div>

        {error && <p className="text-xs text-red-600">{error}</p>}

        <div className="flex justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={onClose}>
            {locale === 'ar' ? 'إلغاء' : locale === 'fr' ? 'Annuler' : 'Cancel'}
          </Button>
          <Button type="submit" variant="danger" size="sm" loading={submitting}>
            {locale === 'ar' ? 'إرسال البلاغ' : locale === 'fr' ? 'Envoyer' : 'Submit Report'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export interface JobCardItem {
  id: string;
  companyName: string;
  companyVerified: boolean;
  titleAr: string;
  titleFr: string;
  titleEn: string;
  cityNames?: { ar: string; fr: string; en: string };
  categoryNames?: { ar: string; fr: string; en: string };
  contractType: string;
  isRemote: boolean;
  experienceYearsMin?: number | null;
  salaryMinMad?: number | null;
  salaryMaxMad?: number | null;
  createdAt?: string | null;
  isDemo: boolean;
  skills: string[];
  isSaved?: boolean;
  hasApplied?: boolean;
}

export const JobCard: React.FC<{
  job: JobCardItem;
  onOpen: (id: string) => void;
  onApply?: (id: string) => void;
  onToggleSave?: (id: string) => void;
}> = ({ job, onOpen, onApply, onToggleSave }) => {
  const { locale, dir, t, pickLocalized } = useI18n();
  const title = pickLocalized({ ar: job.titleAr, fr: job.titleFr, en: job.titleEn });
  const city = job.cityNames ? pickLocalized(job.cityNames) : '';
  const category = job.categoryNames ? pickLocalized(job.categoryNames) : '';
  const ArrowIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;
  const companyInitial = (job.companyName || 'F').trim().charAt(0).toUpperCase();
  const publishedDate = formatDateLabel(job.createdAt, locale);
  const experienceText = formatExperienceLabel(job.experienceYearsMin, locale);

  return (
    <article className="group rounded-xl border border-[#E2E8F0] bg-white p-5 hover:border-[#12B8A6] transition-colors flex flex-col justify-between gap-4">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3.5 min-w-0">
            <div
              aria-hidden="true"
              className="w-11 h-11 rounded-lg bg-[#F5F7FA] border border-[#E2E8F0] text-[#101D33] font-bold text-sm flex items-center justify-center shrink-0 mt-0.5 group-hover:border-[#12B8A6]/50 transition-colors"
            >
              {companyInitial}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#64748B] mb-1">
                <span className="font-semibold text-[#101D33] truncate">{job.companyName}</span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <StatusLabel
                  tone={job.companyVerified ? 'success' : 'warning'}
                  label={job.companyVerified ? t('common.verified') : t('common.unverified')}
                />
                {job.isDemo && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="text-[#64748B]">{t('common.demoLabel')}</span>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => onOpen(job.id)}
                className="text-start text-base font-bold text-[#101D33] group-hover:text-[#0D9488] transition-colors leading-snug focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12B8A6] rounded"
              >
                {title}
              </button>
            </div>
          </div>

          {onToggleSave && (
            <button
              type="button"
              onClick={() => onToggleSave(job.id)}
              aria-label={job.isSaved ? `${t('common.saved')} ${title}` : `${t('common.save')} ${title}`}
              className={`p-2.5 rounded-lg border shrink-0 min-w-[40px] min-h-[40px] flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12B8A6] ${
                job.isSaved
                  ? 'border-[#12B8A6] bg-[#12B8A6]/10 text-[#0D9488]'
                  : 'border-[#E2E8F0] text-[#64748B] hover:text-[#101D33] hover:border-slate-300'
              }`}
            >
              <Bookmark className="w-4 h-4" fill={job.isSaved ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>

        {/* Zero-pill metadata line */}
        <div className="mt-3.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#64748B]">
          {city && <span className="font-medium text-[#101D33]">{city}</span>}
          {category && (
            <>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>{category}</span>
            </>
          )}
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>{t(`contracts.${job.contractType}`)}</span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>{experienceText}</span>
          {job.isRemote && (
            <>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="text-[#0D9488] font-semibold">{t('common.remoteBadge')}</span>
            </>
          )}
          {(job.salaryMinMad || job.salaryMaxMad) && (
            <>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="font-mono tabular-nums text-[#101D33] font-semibold">
                {job.salaryMinMad?.toLocaleString(locale === 'ar' ? 'ar-MA' : 'fr-MA')}
                {job.salaryMaxMad ? `–${job.salaryMaxMad.toLocaleString(locale === 'ar' ? 'ar-MA' : 'fr-MA')}` : '+'}{' '}
                {t('common.mad')}
              </span>
            </>
          )}
        </div>

        {job.skills.length > 0 && (
          <p className="mt-2 text-xs text-[#64748B] truncate">
            {job.skills.join(' · ')}
          </p>
        )}
      </div>

      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-xs text-[#64748B]">
          <button
            type="button"
            onClick={() => onOpen(job.id)}
            className="inline-flex items-center gap-1.5 font-semibold text-[#101D33] hover:text-[#0D9488] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12B8A6] rounded min-h-[36px]"
          >
            <span>
              {locale === 'ar' ? 'عرض التفاصيل' : locale === 'fr' ? 'Voir l’offre' : 'View Details'}
            </span>
            <ArrowIcon className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          {publishedDate && (
            <>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>{publishedDate}</span>
            </>
          )}
        </div>

        {job.hasApplied ? (
          <StatusLabel tone="success" label={t('common.applied')} />
        ) : onApply ? (
          <button
            type="button"
            onClick={() => onApply(job.id)}
            className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#12B8A6]/12 text-[#0D9488] hover:bg-[#12B8A6] hover:text-[#0B1526] text-xs font-bold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12B8A6]"
          >
            {t('common.apply')}
          </button>
        ) : null}
      </div>
    </article>
  );
};

export const CompanyCard: React.FC<{
  id: string;
  name: string;
  sector: string;
  cityLabel: string;
  verified: boolean;
  openJobsCount: number;
  onOpen: (id: string) => void;
}> = ({ id, name, sector, cityLabel, verified, openJobsCount, onOpen }) => {
  const { locale, dir, t } = useI18n();
  const ArrowIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;
  const initial = (name || 'C').trim().charAt(0).toUpperCase();

  return (
    <button
      type="button"
      onClick={() => onOpen(id)}
      className="group text-start rounded-xl border border-[#E2E8F0] bg-white p-5 hover:border-[#12B8A6] transition-colors flex flex-col justify-between gap-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12B8A6]"
    >
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <span
            aria-hidden="true"
            className="w-10 h-10 rounded-lg bg-[#F5F7FA] border border-[#E2E8F0] text-[#101D33] font-bold text-sm flex items-center justify-center shrink-0"
          >
            {initial}
          </span>
          <StatusLabel
            tone={verified ? 'success' : 'warning'}
            label={verified ? t('common.verified') : t('common.unverified')}
          />
        </div>
        <h3 className="text-base font-bold text-[#101D33] group-hover:text-[#0D9488] transition-colors truncate">
          {name}
        </h3>
        <p className="mt-1 text-xs text-[#64748B] truncate">
          {sector}
          {cityLabel ? ` · ${cityLabel}` : ''}
        </p>
      </div>
      <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
        <p className="text-xs text-[#0D9488] font-semibold">
          <span className="font-mono tabular-nums">{openJobsCount}</span>{' '}
          {locale === 'ar' ? 'وظائف مفتوحة' : locale === 'fr' ? 'postes ouverts' : 'open positions'}
        </p>
        <ArrowIcon className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#0D9488]" aria-hidden="true" />
      </div>
    </button>
  );
};
