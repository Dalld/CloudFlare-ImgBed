import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Lock, ArrowRight, Shield, Upload, Eye, EyeOff } from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';
import { useI18n } from '../lib/i18n';
import { BrandMark } from '../components/BrandMark';

interface LoginPageProps {
  mode: 'user' | 'admin';
}

export function LoginPage({ mode }: LoginPageProps) {
  const { userConfig, session, refreshSession, notify } = useApp();
  const { t, lang } = useI18n();
  const navigate = useNavigate();

  const [authCode, setAuthCode] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!session) return;
    if (mode === 'user' && (!session.userRequired || session.valid)) {
      navigate('/', { replace: true });
    }
    if (mode === 'admin' && (!session.adminRequired || (session.valid && session.authType === 'admin'))) {
      navigate('/admin', { replace: true });
    }
  }, [session, mode, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'user') {
        await api.userLogin(authCode.trim());
        await refreshSession();
        notify(lang === 'zh-CN' ? '验证通过' : 'Signed in', 'success');
        navigate('/', { replace: true });
      } else {
        await api.adminLogin(username.trim(), password);
        await refreshSession();
        notify(lang === 'zh-CN' ? '欢迎回来' : 'Welcome back', 'success');
        navigate('/admin', { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败');
    } finally {
      setSubmitting(false);
    }
  };

  const brandName = userConfig.ownerName || userConfig.siteTitle || '爱在图床';

  return (
    <div className="relative flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-4 py-12 bg-subtle-grid">
      <div className="w-full max-w-[380px] animate-fade-up">
        <div className="rounded-2xl border border-zinc-950/[0.08] bg-white p-7 sm:p-8 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_16px_40px_-16px_rgba(0,0,0,0.08)] dark:border-white/[0.08] dark:bg-[#111113] dark:shadow-none">
          {/* Header */}
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl border border-zinc-950/[0.06] bg-zinc-50 dark:border-white/[0.08] dark:bg-zinc-900">
              {mode === 'admin' ? (
                <Shield className="h-5 w-5 text-zinc-800 dark:text-zinc-200" />
              ) : (
                <BrandMark logoUrl={userConfig.logoUrl} size={28} />
              )}
            </div>
            <h1 className="text-[20px] font-semibold tracking-[-0.025em] text-zinc-950 dark:text-zinc-50">
              {mode === 'admin' ? t('adminLoginTitle') : `${brandName}`}
            </h1>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
              {mode === 'admin' ? t('adminLoginSubtitle') : t('authCodeSubtitle')}
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="mt-6 space-y-3.5">
            {mode === 'user' ? (
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-zinc-600 dark:text-zinc-400">
                  {t('authCodeTitle')}
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={authCode}
                    onChange={(e) => setAuthCode(e.target.value)}
                    placeholder={t('authCodePlaceholder')}
                    autoFocus
                    required
                    className="h-10 w-full rounded-xl border border-zinc-950/10 bg-zinc-50/70 pl-10 pr-10 text-[14px] text-zinc-950 placeholder:text-zinc-400 transition-all focus:border-zinc-950/30 focus:bg-white focus:outline-none focus:ring-4 focus:ring-zinc-950/[0.05] dark:border-white/10 dark:bg-zinc-900/70 dark:text-zinc-50 dark:placeholder:text-zinc-500 dark:focus:border-white/25 dark:focus:bg-zinc-900 dark:focus:ring-white/[0.05]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                    tabIndex={-1}
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-zinc-600 dark:text-zinc-400">
                    {t('username')}
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="admin"
                    autoFocus
                    required
                    className="h-10 w-full rounded-xl border border-zinc-950/10 bg-zinc-50/70 px-3.5 text-[14px] text-zinc-950 placeholder:text-zinc-400 transition-all focus:border-zinc-950/30 focus:bg-white focus:outline-none focus:ring-4 focus:ring-zinc-950/[0.05] dark:border-white/10 dark:bg-zinc-900/70 dark:text-zinc-50 dark:placeholder:text-zinc-500 dark:focus:border-white/25 dark:focus:bg-zinc-900 dark:focus:ring-white/[0.05]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-zinc-600 dark:text-zinc-400">
                    {t('password')}
                  </label>
                  <div className="relative">
                    <input
                      type={showPass ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                      className="h-10 w-full rounded-xl border border-zinc-950/10 bg-zinc-50/70 pl-3.5 pr-10 text-[14px] text-zinc-950 placeholder:text-zinc-400 transition-all focus:border-zinc-950/30 focus:bg-white focus:outline-none focus:ring-4 focus:ring-zinc-950/[0.05] dark:border-white/10 dark:bg-zinc-900/70 dark:text-zinc-50 dark:placeholder:text-zinc-500 dark:focus:border-white/25 dark:focus:bg-zinc-900 dark:focus:ring-white/[0.05]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                      tabIndex={-1}
                    >
                      {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </>
            )}

            {error && (
              <p className="rounded-lg bg-rose-50 px-3 py-2 text-[12.5px] font-medium text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-zinc-950 px-4 text-[13.5px] font-medium text-white shadow-xs transition-all hover:bg-zinc-800 active:scale-[0.99] disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
            >
              <span>{submitting ? (lang === 'zh-CN' ? '验证中…' : 'Signing in…') : t('enter')}</span>
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          {/* Footer link */}
          <div className="mt-6 flex items-center justify-center border-t border-zinc-950/[0.06] pt-4 dark:border-white/[0.06]">
            {mode === 'user' ? (
              <Link
                to="/admin/login"
                className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-zinc-500 transition-colors hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                <Shield className="h-3.5 w-3.5" />
                <span>{t('switchToAdmin')}</span>
              </Link>
            ) : (
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-zinc-500 transition-colors hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{t('switchToUser')}</span>
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
