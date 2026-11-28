import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { apiFetch, setAuthToken } from '../../lib/api';
import { useI18n } from '../../i18n/I18nContext';
import type { PageRoute, UserSession } from '../../types/forssati';

interface AuthPagesProps {
  mode: 'signin' | 'signup' | 'verify-email' | 'reset-password';
  defaultRole?: 'candidate' | 'employer' | 'training_provider';
  onAuthSuccess: (user: UserSession) => void;
  onNavigate: (route: PageRoute) => void;
  onNotify: (msg: string) => void;
}

export const AuthPages: React.FC<AuthPagesProps> = ({
  mode,
  defaultRole = 'candidate',
  onAuthSuccess,
  onNavigate,
  onNotify,
}) => {
  const { locale } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [role, setRole] = useState<'candidate' | 'employer' | 'training_provider'>(defaultRole);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Admin first-run bootstrap state
  const [adminClaimed, setAdminClaimed] = useState(true);
  const [showAdminBootstrap, setShowAdminBootstrap] = useState(false);

  // Verification / Reset tokens
  const [tokenInput, setTokenInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [previewNotice, setPreviewNotice] = useState('');

  useEffect(() => {
    apiFetch<{ adminClaimed: boolean }>('/api/auth/bootstrap-status')
      .then((d) => setAdminClaimed(d.adminClaimed))
      .catch(() => setAdminClaimed(true));
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch<{ token: string; user: UserSession }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setAuthToken(data.token);
      onAuthSuccess(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch<{
        token: string;
        verificationTokenPreview: string;
        user: UserSession;
      }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, fullName, role, locale, companyName }),
      });
      setAuthToken(data.token);
      onNotify(`Verification token issued: ${data.verificationTokenPreview}`);
      onAuthSuccess(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch<{ token: string; user: UserSession }>('/api/auth/admin-bootstrap', {
        method: 'POST',
        body: JSON.stringify({ email, password, fullName }),
      });
      setAuthToken(data.token);
      setAdminClaimed(true);
      onNotify('First administrator account created and claimed.');
      onAuthSuccess(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin setup failed');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ token: tokenInput }),
      });
      onNotify('Email verified successfully.');
      onNavigate('signin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const d = await apiFetch<{ resetTokenPreview?: string }>('/api/auth/request-reset', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      if (d.resetTokenPreview) {
        setPreviewNotice(`Reset token (preview): ${d.resetTokenPreview}`);
        setTokenInput(d.resetTokenPreview);
      } else {
        setPreviewNotice('If this email is registered, a reset token was generated.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  };

  const handleCompleteReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token: tokenInput, newPassword }),
      });
      onNotify('Password updated. Please sign in.');
      onNavigate('signin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed');
    }
  };

  if (mode === 'verify-email') {
    return (
      <div className="max-w-md mx-auto px-4 py-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h1 className="text-xl font-bold text-[#101D33]">Verify Email</h1>
          <form onSubmit={handleVerifyEmail} className="space-y-4">
            <input
              type="text"
              required
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="Paste verification token"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
            />
            {error && <p className="text-xs text-red-600">{error}</p>}
            <button type="submit" className="w-full py-2.5 rounded-lg bg-[#101D33] text-white text-sm font-semibold">
              Verify
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (mode === 'reset-password') {
    return (
      <div className="max-w-md mx-auto px-4 py-12 space-y-4">
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h1 className="text-xl font-bold text-[#101D33]">Password Reset</h1>
          <form onSubmit={handleRequestReset} className="space-y-3">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Your account email"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button type="submit" className="w-full py-2 rounded-lg border border-slate-300 text-xs font-semibold text-[#101D33]">
              Request Reset Token
            </button>
          </form>

          {previewNotice && <p className="text-xs text-emerald-700 font-mono break-all">{previewNotice}</p>}

          <form onSubmit={handleCompleteReset} className="space-y-3 pt-3 border-t border-slate-100">
            <input
              type="text"
              required
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="Reset token"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
            />
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New strong password (8+ chars & number)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {error && <p className="text-xs text-red-600">{error}</p>}
            <button type="submit" className="w-full py-2.5 rounded-lg bg-[#101D33] text-white text-sm font-semibold">
              Update Password
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (mode === 'signup') {
    return (
      <div className="max-w-md mx-auto px-4 py-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5">
          <div>
            <h1 className="text-2xl font-bold text-[#101D33]">
              {locale === 'ar' ? 'إنشاء حساب جديد' : locale === 'fr' ? 'Créer un compte' : 'Create FORSSATI Account'}
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              {locale === 'ar'
                ? 'التسجيل مجاني دائماً للمترشحين. الأدوار الإدارية تُمنح فقط من طرف الإدارة.'
                : 'Free for candidates. Privileged admin roles cannot be self-assigned.'}
            </p>
          </div>

          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {locale === 'ar' ? 'نوع الحساب' : 'Account Type'}
              </label>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#F1F5F9] rounded-lg">
                {(
                  [
                    { id: 'candidate', ar: 'مترشح', fr: 'Candidat', en: 'Candidate' },
                    { id: 'employer', ar: 'مشغّل', fr: 'Employeur', en: 'Employer' },
                    { id: 'training_provider', ar: 'مركز تكوين', fr: 'Formation', en: 'Academy' },
                  ] as const
                ).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRole(r.id)}
                    className={`py-2 px-2 rounded-md text-xs font-semibold ${
                      role === r.id ? 'bg-white text-[#101D33] shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {r[locale]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="signup-name" className="block text-xs font-semibold text-slate-700 mb-1">
                {locale === 'ar' ? 'الاسم الكامل' : 'Full Name'}
              </label>
              <input
                id="signup-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            {(role === 'employer' || role === 'training_provider') && (
              <div>
                <label htmlFor="signup-org" className="block text-xs font-semibold text-slate-700 mb-1">
                  {role === 'employer' ? 'Company Name' : 'Training Institute Name'}
                </label>
                <input
                  id="signup-org"
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}

            <div>
              <label htmlFor="signup-email" className="block text-xs font-semibold text-slate-700 mb-1">
                {locale === 'ar' ? 'البريد الإلكتروني' : locale === 'fr' ? 'Adresse e-mail' : 'Email'}
              </label>
              <input
                id="signup-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm min-h-[42px]"
              />
            </div>

            <div>
              <label htmlFor="signup-password" className="block text-xs font-semibold text-slate-700 mb-1">
                {locale === 'ar' ? 'كلمة المرور (8 أحرف + رقم)' : locale === 'fr' ? 'Mot de passe (8+ car. et un chiffre)' : 'Password (8+ chars with a number)'}
              </label>
              <div className="relative">
                <input
                  id="signup-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 pe-10 text-sm min-h-[42px]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 end-0 px-3 flex items-center text-slate-500 hover:text-[#101D33]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && <p className="text-xs text-red-600">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-[#101D33] text-white text-sm font-semibold hover:bg-[#1A2D4D]"
            >
              {loading ? '...' : locale === 'ar' ? 'إنشاء الحساب' : 'Create Account'}
            </button>
          </form>

          <p className="text-xs text-center text-slate-600">
            <button type="button" onClick={() => onNavigate('signin')} className="text-[#0D9488] font-semibold hover:underline">
              {locale === 'ar' ? 'لديك حساب بالفعل؟ تسجيل الدخول' : 'Already registered? Sign In'}
            </button>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-12 space-y-5">
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5">
        <h1 className="text-2xl font-bold text-[#101D33]">
          {locale === 'ar' ? 'تسجيل الدخول إلى فرصتي' : locale === 'fr' ? 'Connexion à FORSSATI' : 'Sign In to FORSSATI'}
        </h1>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label htmlFor="signin-email" className="block text-xs font-semibold text-slate-700 mb-1">
              {locale === 'ar' ? 'البريد الإلكتروني' : locale === 'fr' ? 'Adresse e-mail' : 'Email'}
            </label>
            <input
              id="signin-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm min-h-[42px]"
            />
          </div>

          <div>
            <label htmlFor="signin-password" className="block text-xs font-semibold text-slate-700 mb-1">
              {locale === 'ar' ? 'كلمة المرور' : locale === 'fr' ? 'Mot de passe' : 'Password'}
            </label>
            <div className="relative">
              <input
                id="signin-password"
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 pe-10 text-sm min-h-[42px]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 end-0 px-3 flex items-center text-slate-500 hover:text-[#101D33]"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && <p className="text-xs text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-[#101D33] text-white text-sm font-semibold hover:bg-[#1A2D4D]"
          >
            {loading ? '...' : locale === 'ar' ? 'دخول' : 'Sign In'}
          </button>
        </form>

        <div className="flex items-center justify-between text-xs">
          <button type="button" onClick={() => onNavigate('signup')} className="text-[#0D9488] font-semibold hover:underline">
            {locale === 'ar' ? 'حساب جديد' : 'Create account'}
          </button>
          <button type="button" onClick={() => onNavigate('reset-password')} className="text-slate-600 hover:underline">
            {locale === 'ar' ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
          </button>
          <button type="button" onClick={() => onNavigate('verify-email')} className="text-slate-600 hover:underline">
            {locale === 'ar' ? 'تفعيل البريد' : 'Verify email'}
          </button>
        </div>

        {/* Clearly labeled Demo Accounts quick-fill for non-privileged demo workflows */}
        <div className="pt-4 border-t border-slate-100 space-y-2">
          <p className="text-xs font-semibold text-slate-600">
            {locale === 'ar' ? 'حسابات تجريبية (Demo Accounts):' : 'Demo Quick-Fill Accounts:'}
          </p>
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: 'Candidate', mail: 'candidate@demo.forssati.ma' },
              { label: 'Employer', mail: 'employer@demo.forssati.ma' },
              { label: 'Academy', mail: 'academy@demo.forssati.ma' },
            ].map((demo) => (
              <button
                key={demo.mail}
                type="button"
                onClick={() => {
                  setEmail(demo.mail);
                  setPassword('Demo@Forssati2026');
                }}
                className="py-1.5 px-2 rounded-lg border border-slate-200 text-xs font-medium text-[#101D33] hover:bg-slate-50"
              >
                {demo.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* First-Run Admin Claim Section (only visible until first admin is claimed) */}
      {!adminClaimed && (
        <div className="rounded-xl border border-[#12B8A6] bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#12B8A6]" />
              <h2 className="text-sm font-bold text-[#101D33]">First-Run Admin Setup</h2>
            </div>
            <button
              type="button"
              onClick={() => setShowAdminBootstrap((v) => !v)}
              className="text-xs font-semibold text-[#0D9488]"
            >
              {showAdminBootstrap ? 'Hide' : 'Claim Super Admin'}
            </button>
          </div>
          <p className="text-xs text-slate-600">
            No administrator has been configured yet. Create the initial Super Admin account to lock this setup route.
          </p>
          {showAdminBootstrap && (
            <form onSubmit={handleAdminBootstrap} className="space-y-3 pt-2">
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Administrator Full Name"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@yourcompany.ma"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Strong Admin Password (8+ chars & number)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2 rounded-lg bg-[#12B8A6] text-[#101D33] text-xs font-bold"
              >
                Create & Claim Admin Account
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
};
