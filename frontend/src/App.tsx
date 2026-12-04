import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { I18nProvider } from './lib/i18n';
import { Navbar } from './components/Navbar';
import { ToastContainer } from './components/ToastContainer';
import { UploadPage } from './pages/UploadPage';
import { LoginPage } from './pages/LoginPage';
import { GalleryPage } from './pages/GalleryPage';
import { SettingsPage } from './pages/SettingsPage';
import { PublicBrowsePage } from './pages/PublicBrowsePage';

function RequireUser({ children }: { children: React.ReactNode }) {
  const { session, loadingAuth } = useApp();
  if (loadingAuth) return <PageSpinner />;
  if (session?.userRequired && !session.valid) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { session, loadingAuth } = useApp();
  if (loadingAuth) return <PageSpinner />;
  if (session?.adminRequired && !(session.valid && session.authType === 'admin')) {
    return <Navigate to="/admin/login" replace />;
  }
  return <>{children}</>;
}

function PageSpinner() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="h-5 w-5 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-950 dark:border-zinc-700 dark:border-t-zinc-100" />
    </div>
  );
}

function AppShell() {
  const { userConfig } = useApp();

  return (
    <I18nProvider defaultLang={userConfig.defaultLanguage}>
      <BrowserRouter>
        <div className="min-h-screen bg-[#fafafa] text-zinc-950 dark:bg-[#09090b] dark:text-zinc-50">
          <Navbar />
          <Routes>
            <Route
              path="/"
              element={
                <RequireUser>
                  <UploadPage />
                </RequireUser>
              }
            />
            <Route path="/login" element={<LoginPage mode="user" />} />
            <Route path="/adminLogin" element={<LoginPage mode="admin" />} />
            <Route path="/admin/login" element={<LoginPage mode="admin" />} />
            <Route
              path="/admin"
              element={
                <RequireAdmin>
                  <GalleryPage />
                </RequireAdmin>
              }
            />
            <Route
              path="/dashboard"
              element={
                <RequireAdmin>
                  <GalleryPage />
                </RequireAdmin>
              }
            />
            <Route
              path="/settings"
              element={
                <RequireAdmin>
                  <SettingsPage />
                </RequireAdmin>
              }
            />
            <Route path="/browse" element={<PublicBrowsePage />} />
            <Route path="/browse/*" element={<PublicBrowsePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <ToastContainer />
        </div>
      </BrowserRouter>
    </I18nProvider>
  );
}

export function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}

export default App;
