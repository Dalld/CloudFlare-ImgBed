import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Folder, ChevronRight, Copy, Check, X, Compass } from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';
import { useI18n } from '../lib/i18n';
import { buildFileUrl, buildPreviewUrl, copyToClipboard, isImageMime } from '../lib/format';

export function PublicBrowsePage() {
  const params = useParams();
  const navigate = useNavigate();
  const { userConfig, notify } = useApp();
  const { t, lang } = useI18n();

  const currentDir = (params['*'] || '').replace(/^\/+|\/+$/g, '');
  const [files, setFiles] = useState<{ id: string; metadata?: { FileType?: string; TimeStamp?: number; FileSize?: string } }[]>([]);
  const [directories, setDirectories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lightboxId, setLightboxId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError('');
    api
      .getPublicList(currentDir, false)
      .then((res) => {
        setFiles(res.files || []);
        setDirectories(res.directories || []);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to load public gallery');
        setFiles([]);
        setDirectories([]);
      })
      .finally(() => setLoading(false));
  }, [currentDir]);

  const crumbs = currentDir ? currentDir.split('/').filter(Boolean) : [];

  const handleCopy = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const ok = await copyToClipboard(buildFileUrl(id, userConfig.urlPrefix));
    if (ok) {
      setCopiedId(id);
      notify(t('copied'), 'success');
      setTimeout(() => setCopiedId((p) => (p === id ? null : p)), 1400);
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6">
      {/* Header & Breadcrumbs */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => navigate('/browse')}
            className="text-[20px] font-semibold tracking-[-0.025em] text-zinc-950 hover:opacity-75 dark:text-zinc-50"
          >
            {t('browse')}
          </button>
          {crumbs.map((c, idx) => {
            const path = crumbs.slice(0, idx + 1).join('/');
            return (
              <React.Fragment key={path}>
                <ChevronRight className="h-4 w-4 text-zinc-400" />
                <button
                  onClick={() => navigate(`/browse/${path}`)}
                  className="text-[16px] font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white"
                >
                  {c}
                </button>
              </React.Fragment>
            );
          })}
        </div>
        <span className="text-[12.5px] tabular-nums text-zinc-400">
          {files.length} {lang === 'zh-CN' ? '项' : 'items'}
        </span>
      </div>

      {/* Subfolders */}
      {directories.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-2">
          {directories.map((d) => {
            const clean = d.replace(/^\/+|\/+$/g, '');
            const label = clean.split('/').pop() || clean;
            return (
              <button
                key={clean}
                onClick={() => navigate(`/browse/${clean}`)}
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-950/[0.08] bg-white px-3.5 py-2 text-[13px] font-medium text-zinc-700 hover:border-zinc-950/20 dark:border-white/[0.08] dark:bg-[#111113] dark:text-zinc-200"
              >
                <Folder className="h-4 w-4 text-zinc-400" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="aspect-[4/3] animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-900" />
          ))}
        </div>
      ) : error || files.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-950/10 py-24 text-center dark:border-white/10">
          <Compass className="mb-3 h-7 w-7 text-zinc-300 dark:text-zinc-700" />
          <p className="text-[14px] font-medium text-zinc-600 dark:text-zinc-400">
            {error || t('publicGalleryEmpty')}
          </p>
        </div>
      ) : (
        <div className="columns-2 gap-4 space-y-4 sm:columns-3 lg:columns-4">
          {files.map((item) => {
            const name = item.id.split('/').pop() || item.id;
            const isImg = isImageMime(item.metadata?.FileType, item.id);
            if (!isImg) return null;
            return (
              <div
                key={item.id}
                onClick={() => setLightboxId(item.id)}
                className="group relative break-inside-avoid cursor-zoom-in overflow-hidden rounded-xl border border-zinc-950/[0.07] bg-zinc-100 dark:border-white/[0.08] dark:bg-zinc-900"
              >
                <img
                  src={buildPreviewUrl(item.id)}
                  alt={name}
                  loading="lazy"
                  className="w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                />
                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/60 via-black/20 to-transparent p-3 opacity-0 transition-opacity group-hover:opacity-100">
                  <span className="truncate text-[12px] font-medium text-white/95 pr-2">{name}</span>
                  <button
                    onClick={(e) => handleCopy(item.id, e)}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/20 text-white backdrop-blur-md hover:bg-white/30"
                  >
                    {copiedId === item.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {lightboxId && (
        <div
          onClick={() => setLightboxId(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-6 backdrop-blur-md"
        >
          <button
            onClick={() => setLightboxId(null)}
            className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={buildPreviewUrl(lightboxId)}
            alt={lightboxId}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-[92vw] rounded-lg object-contain"
          />
        </div>
      )}
    </div>
  );
}
