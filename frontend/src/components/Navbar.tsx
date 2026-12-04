import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { Sun, Moon, LogOut, Shield, Upload, Images, Settings, Globe, Compass } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../lib/i18n';
import { BrandMark } from './BrandMark';
import { api } from '../lib/api';

export function Navbar() {
  const { userConfig, session, theme, toggleTheme, refreshSession, notify } = useApp();
  const { lang, setLang, t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();

  const isAdmin = session?.valid && session.authType === 'admin';
  const adminUnlocked = !session?.adminRequired || isAdmin;
  const isLoggedIn = !!session?.valid;
  const brandName = userConfig.ownerName || userConfig.siteTitle || '爱在图床';

  const handleLogout = async () => {
    try {
      await api.logout();
      await refreshSession();
      notify(lang === 'zh-CN' ? '已退出登录' : 'Signed out', 'success');
      if (location.pathname.startsWith('/admin') || location.pathname.startsWith('/settings') || location.pathname.startsWith('/dashboard')) {
        navigate('/admin/login');
      } else {
        navigate('/login');
      }
    } catch {
      notify('退出失败', 'error');
    }
  };

  const navItemClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-all duration-150 ${
      isActive
        ? 'bg-zinc-950 text-white shadow-xs dark:bg-zinc-100 dark:text-zinc-950'
        : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100/80 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-white/6'
    }`;

  return (
    <header className="sticky top-0 z-40 h-14 w-full border-b border-zinc-950/[0.06] bg-[#fafafa]/80 backdrop-blur-xl dark:border-white/[0.07] dark:bg-[#09090b]/80">
      <div className="mx-auto flex h-full max-w-[1360px] items-center justify-between px-4 sm:px-6">
        {/* Brand */}
        <button
          onClick={() => navigate('/')}
          className="group flex items-center gap-2.5 text-left focus:outline-none"
        >
          <BrandMark logoUrl={userConfig.logoUrl} size={26} />
          <span className="text-[14.5px] font-semibold tracking-[-0.02em] text-zinc-950 dark:text-zinc-50">
            {brandName}
          </span>
        </button>

        {/* Center Segmented Nav */}
        <nav className="hidden md:flex items-center gap-1 rounded-full border border-zinc-950/[0.07] bg-white/75 p-1 shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:border-white/[0.08] dark:bg-zinc-900/70">
          <NavLink to="/" end className={navItemClass}>
            <Upload className="h-3.5 w-3.5" />
            <span>{t('upload')}</span>
          </NavLink>
          <NavLink to="/admin" className={navItemClass}>
            <Images className="h-3.5 w-3.5" />
            <span>{t('gallery')}</span>
          </NavLink>
          {adminUnlocked && (
            <NavLink to="/settings" className={navItemClass}>
              <Settings className="h-3.5 w-3.5" />
              <span>{t('settings')}</span>
            </NavLink>
          )}
          <NavLink to="/browse" className={navItemClass}>
            <Compass className="h-3.5 w-3.5" />
            <span>{t('browse')}</span>
          </NavLink>
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5">
          {/* Mobile quick links */}
          <div className="flex md:hidden items-center gap-1 mr-1">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `p-2 rounded-full transition-colors ${
                  isActive ? 'bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950' : 'text-zinc-500'
                }`
              }
              title={t('upload')}
            >
              <Upload className="h-4 w-4" />
            </NavLink>
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `p-2 rounded-full transition-colors ${
                  isActive ? 'bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950' : 'text-zinc-500'
                }`
              }
              title={t('gallery')}
            >
              <Images className="h-4 w-4" />
            </NavLink>
            {adminUnlocked && (
              <NavLink
                to="/settings"
                className={({ isActive }) =>
                  `p-2 rounded-full transition-colors ${
                    isActive ? 'bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950' : 'text-zinc-500'
                  }`
                }
                title={t('settings')}
              >
                <Settings className="h-4 w-4" />
              </NavLink>
            )}
          </div>

          <button
            onClick={() => setLang(lang === 'zh-CN' ? 'en' : 'zh-CN')}
            className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[12px] font-medium text-zinc-600 transition-colors hover:bg-zinc-950/[0.05] hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/[0.07] dark:hover:text-zinc-100"
            title="Switch Language"
          >
            <Globe className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{lang === 'zh-CN' ? 'EN' : '中'}</span>
          </button>

          <button
            onClick={toggleTheme}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-600 transition-colors hover:bg-zinc-950/[0.05] hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/[0.07] dark:hover:text-zinc-100"
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {!isAdmin && session?.adminRequired && (
            <button
              onClick={() => navigate('/admin/login')}
              className="ml-1 inline-flex h-8 items-center gap-1.5 rounded-full border border-zinc-950/10 bg-white px-3 text-[12.5px] font-medium text-zinc-800 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all hover:border-zinc-950/20 hover:bg-zinc-50 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Shield className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
              <span>{t('adminLogin')}</span>
            </button>
          )}

          {isLoggedIn && (
            <button
              onClick={handleLogout}
              className="ml-0.5 inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-zinc-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
              title={t('signOut')}
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
