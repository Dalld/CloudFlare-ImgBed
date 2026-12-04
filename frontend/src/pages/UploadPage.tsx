import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowUpFromLine,
  FolderUp,
  Link2,
  SlidersHorizontal,
  Copy,
  Check,
  Trash2,
  ExternalLink,
  RefreshCw,
  Folder,
  File as FileIcon,
  X,
  HardDrive,
  Sparkles,
  Clock,
  AlertCircle,
  ChevronDown,
} from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';
import { useI18n } from '../lib/i18n';
import {
  copyToClipboard,
  formatBytes,
  formatLink,
  getChannelShortLabel,
  isImageMime,
  processImageBeforeUpload,
} from '../lib/format';
import type { ChannelMap, DirectoryNode, LinkFormat, UploadNameType, UploadQueueItem } from '../types';

interface FlatChannel {
  key: string; // cfr2, telegram, s3, discord, huggingface, webdav
  name: string;
  type: string;
}

function flattenDirectoryPaths(node?: DirectoryNode, out: string[] = []): string[] {
  if (!node) return out;
  if (node.path) out.push(node.path.replace(/^\/+|\/+$/g, ''));
  if (node.children) {
    for (const child of node.children) flattenDirectoryPaths(child, out);
  }
  return out;
}

export function UploadPage() {
  const { userConfig, session, notify } = useApp();
  const { t, lang } = useI18n();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const [dragging, setDragging] = useState(false);
  const [channels, setChannels] = useState<FlatChannel[]>([]);
  const [selectedChannelKey, setSelectedChannelKey] = useState<string>('');
  const [selectedChannelName, setSelectedChannelName] = useState<string>('');
  const [folder, setFolder] = useState<string>('');
  const [folderSuggestions, setFolderSuggestions] = useState<string[]>([]);
  const [showFolderDropdown, setShowFolderDropdown] = useState(false);
  const [nameType, setNameType] = useState<UploadNameType>('default');
  const [convertWebp, setConvertWebp] = useState(false);
  const [clientCompress, setClientCompress] = useState(false);
  const [autoRetry, setAutoRetry] = useState(true);
  const [expire, setExpire] = useState<string>('');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [showUrlImport, setShowUrlImport] = useState(false);
  const [remoteUrl, setRemoteUrl] = useState('');
  const [fetchingUrl, setFetchingUrl] = useState(false);

  const [queue, setQueue] = useState<UploadQueueItem[]>([]);
  const [linkFormat, setLinkFormat] = useState<LinkFormat>('url');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [showAnnouncement, setShowAnnouncement] = useState(true);

  // Sync defaults from userConfig
  useEffect(() => {
    if (userConfig.defaultUploadFolder) setFolder(userConfig.defaultUploadFolder);
    if (userConfig.defaultUploadNameType) setNameType(userConfig.defaultUploadNameType);
    if (typeof userConfig.defaultConvertToWebp === 'boolean') setConvertWebp(userConfig.defaultConvertToWebp);
    if (typeof userConfig.defaultCustomerCompress === 'boolean') setClientCompress(userConfig.defaultCustomerCompress);
    if (userConfig.fileExpiry?.enabled && userConfig.fileExpiry.defaultExpire) {
      setExpire(userConfig.fileExpiry.defaultExpire);
    }
  }, [userConfig]);

  // Fetch available channels & directory suggestions
  useEffect(() => {
    api
      .getChannels()
      .then((map: ChannelMap) => {
        const list: FlatChannel[] = [];
        const keys: (keyof ChannelMap)[] = ['cfr2', 's3', 'telegram', 'discord', 'huggingface', 'webdav'];
        for (const k of keys) {
          for (const ch of map[k] || []) {
            list.push({ key: k, name: ch.name, type: ch.type });
          }
        }
        setChannels(list);
        if (list.length > 0) {
          const defKey = (userConfig.defaultUploadChannel || '').toLowerCase();
          const defName = userConfig.defaultChannelName || '';
          const matched =
            list.find((c) => c.key === defKey && (!defName || c.name === defName)) ||
            list.find((c) => c.type.toLowerCase() === defKey) ||
            list[0];
          setSelectedChannelKey(matched.key);
          setSelectedChannelName(matched.name);
        }
      })
      .catch(() => {});

    if (userConfig.showDirectorySuggestions !== false) {
      api
        .getDirectoryTree()
        .then((res) => {
          const paths = Array.from(new Set(flattenDirectoryPaths(res.tree).filter(Boolean))).sort();
          setFolderSuggestions(paths);
        })
        .catch(() => {});
    }
  }, [userConfig.defaultUploadChannel, userConfig.defaultChannelName, userConfig.showDirectorySuggestions, session?.valid]);

  const performUpload = useCallback(
    async (item: UploadQueueItem, overrideFolder?: string) => {
      setQueue((prev) =>
        prev.map((q) => (q.id === item.id ? { ...q, status: 'uploading', progress: 8, error: undefined } : q))
      );

      try {
        const processed = await processImageBeforeUpload(item.file, {
          convertToWebp: convertWebp,
          compress: clientCompress,
          maxMB: userConfig.compressBar || 5,
          quality: userConfig.compressQuality || 82,
        });

        const result = await api.uploadFile(
          processed,
          {
            uploadChannel: selectedChannelKey || undefined,
            channelName: selectedChannelName || undefined,
            uploadFolder: overrideFolder !== undefined ? overrideFolder : folder.trim() || undefined,
            uploadNameType: nameType,
            autoRetry,
            expire: userConfig.fileExpiry?.enabled && expire ? expire : undefined,
            returnFormat: 'full',
          },
          (percent) => {
            setQueue((prev) => prev.map((q) => (q.id === item.id ? { ...q, progress: Math.max(10, percent) } : q)));
          }
        );

        const resolvedUrl = result.publicUrl || (result.src.startsWith('http') ? result.src : `${window.location.origin}${result.src}`);
        setQueue((prev) =>
          prev.map((q) =>
            q.id === item.id
              ? { ...q, status: 'done', progress: 100, url: resolvedUrl, publicUrl: result.publicUrl }
              : q
          )
        );
      } catch (err) {
        setQueue((prev) =>
          prev.map((q) =>
            q.id === item.id
              ? { ...q, status: 'error', error: err instanceof Error ? err.message : 'Upload failed' }
              : q
          )
        );
      }
    },
    [
      convertWebp,
      clientCompress,
      userConfig.compressBar,
      userConfig.compressQuality,
      userConfig.fileExpiry?.enabled,
      selectedChannelKey,
      selectedChannelName,
      folder,
      nameType,
      autoRetry,
      expire,
    ]
  );

  const enqueueFiles = useCallback(
    (files: File[], relativePaths?: string[]) => {
      if (!files.length) return;
      const newItems: { item: UploadQueueItem; targetFolder?: string }[] = files.map((file, idx) => {
        const previewUrl = isImageMime(file.type, file.name) ? URL.createObjectURL(file) : undefined;
        let subFolder: string | undefined;
        const rel = relativePaths?.[idx] || (file as File & { webkitRelativePath?: string }).webkitRelativePath || '';
        if (rel && rel.includes('/')) {
          const dirPart = rel.split('/').slice(0, -1).join('/');
          subFolder = folder.trim() ? `${folder.trim().replace(/\/+$/, '')}/${dirPart}` : dirPart;
        }
        return {
          item: {
            id: `${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`,
            file,
            name: file.name,
            size: file.size,
            previewUrl,
            status: 'queued',
            progress: 0,
          },
          targetFolder: subFolder,
        };
      });

      setQueue((prev) => [...newItems.map((x) => x.item), ...prev]);

      // Upload with mild concurrency (3 at a time)
      let cursor = 0;
      const runWorker = async () => {
        while (cursor < newItems.length) {
          const current = newItems[cursor++];
          await performUpload(current.item, current.targetFolder);
        }
      };
      const concurrency = Math.min(3, newItems.length);
      for (let i = 0; i < concurrency; i++) runWorker();
    },
    [folder, performUpload]
  );

  // Global paste listener (images or direct URLs)
  useEffect(() => {
    const onPaste = async (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      const items = e.clipboardData?.items;
      if (!items) return;

      const files: File[] = [];
      for (const item of Array.from(items)) {
        if (item.kind === 'file') {
          const f = item.getAsFile();
          if (f) files.push(f);
        }
      }
      if (files.length > 0) {
        e.preventDefault();
        enqueueFiles(files);
        return;
      }

      const text = e.clipboardData?.getData('text/plain')?.trim();
      if (text && /^https?:\/\/\S+$/i.test(text)) {
        e.preventDefault();
        try {
          notify(lang === 'zh-CN' ? '正在拉取剪贴板链接…' : 'Fetching pasted URL…');
          const file = await api.fetchRemoteUrlAsFile(text);
          enqueueFiles([file]);
        } catch (err) {
          notify(err instanceof Error ? err.message : '拉取失败', 'error');
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [enqueueFiles, notify, lang]);

  // Drag & drop (including folders via webkitGetAsEntry)
  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);

    const items = e.dataTransfer.items;
    const collectedFiles: File[] = [];
    const collectedPaths: string[] = [];

    const readEntry = async (entry: FileSystemEntry, prefix = ''): Promise<void> => {
      if (entry.isFile) {
        const file = await new Promise<File>((resolve, reject) =>
          (entry as FileSystemFileEntry).file(resolve, reject)
        );
        collectedFiles.push(file);
        collectedPaths.push(prefix ? `${prefix}/${file.name}` : file.name);
      } else if (entry.isDirectory) {
        const reader = (entry as FileSystemDirectoryEntry).createReader();
        const entries = await new Promise<FileSystemEntry[]>((resolve, reject) =>
          reader.readEntries(resolve, reject)
        );
        for (const child of entries) {
          await readEntry(child, prefix ? `${prefix}/${entry.name}` : entry.name);
        }
      }
    };

    if (items && items.length > 0 && typeof items[0].webkitGetAsEntry === 'function') {
      for (const item of Array.from(items)) {
        const entry = item.webkitGetAsEntry();
        if (entry) {
          try {
            await readEntry(entry);
          } catch {
            // ignore unreadable
          }
        }
      }
      if (collectedFiles.length > 0) {
        enqueueFiles(collectedFiles, collectedPaths);
        return;
      }
    }

    const fallbackFiles = Array.from(e.dataTransfer.files || []);
    if (fallbackFiles.length > 0) enqueueFiles(fallbackFiles);
  };

  const handleImportUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = remoteUrl.trim();
    if (!url) return;
    setFetchingUrl(true);
    try {
      const file = await api.fetchRemoteUrlAsFile(url);
      enqueueFiles([file]);
      setRemoteUrl('');
      setShowUrlImport(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : '导入失败', 'error');
    } finally {
      setFetchingUrl(false);
    }
  };

  const handleCopyItem = async (item: UploadQueueItem) => {
    if (!item.url) return;
    const formatted = formatLink(item.url, item.name, linkFormat);
    const ok = await copyToClipboard(formatted);
    if (ok) {
      setCopiedId(item.id);
      notify(t('copied'), 'success');
      setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1500);
    } else {
      notify(t('copyFailed'), 'error');
    }
  };

  const handleCopyAll = async () => {
    const doneItems = queue.filter((q) => q.status === 'done' && q.url);
    if (!doneItems.length) return;
    const text = doneItems.map((q) => formatLink(q.url!, q.name, linkFormat)).join('\n');
    const ok = await copyToClipboard(text);
    notify(ok ? `${t('copied')} (${doneItems.length})` : t('copyFailed'), ok ? 'success' : 'error');
  };

  const doneCount = queue.filter((q) => q.status === 'done').length;
  const filteredFolders = folderSuggestions.filter((f) =>
    f.toLowerCase().includes(folder.trim().toLowerCase())
  );

  return (
    <div className="relative min-h-[calc(100vh-3.5rem)] bg-subtle-grid">
      <div className="mx-auto max-w-[780px] px-4 pt-12 pb-20 sm:px-6 sm:pt-16">
        {/* Optional Announcement */}
        {userConfig.announcement && showAnnouncement && (
          <div className="mb-8 flex items-center justify-between gap-3 rounded-xl border border-zinc-950/[0.07] bg-white/90 px-4 py-2.5 text-[13px] text-zinc-600 shadow-[0_1px_2px_rgba(0,0,0,0.02)] dark:border-white/[0.08] dark:bg-zinc-900/80 dark:text-zinc-300">
            <div
              className="prose-sm truncate"
              dangerouslySetInnerHTML={{ __html: userConfig.announcement }}
            />
            <button
              onClick={() => setShowAnnouncement(false)}
              className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Quiet Editorial Header */}
        <div className="mb-9 text-center">
          <h1 className="text-[28px] sm:text-[36px] font-semibold tracking-[-0.032em] text-zinc-950 dark:text-zinc-50 leading-tight">
            {userConfig.ownerName || t('uploadHeadline')}
          </h1>
          <p className="mt-2.5 text-[14.5px] text-zinc-500 dark:text-zinc-400">
            {t('uploadSubtitle')}
          </p>
        </div>

        {/* Zone 1: Signature Minimalist Dropzone Card */}
        <div
          className={`overflow-hidden rounded-2xl border bg-white transition-all duration-200 dark:bg-[#131316] ${
            dragging
              ? 'border-zinc-950 ring-4 ring-zinc-950/[0.06] dark:border-zinc-100 dark:ring-white/[0.08] scale-[1.005]'
              : 'border-zinc-950/[0.09] shadow-[0_2px_6px_rgba(0,0,0,0.03),0_20px_48px_-24px_rgba(0,0,0,0.10)] dark:border-white/[0.09] dark:shadow-none'
          }`}
          onDragOver={(e) => {
            e.preventDefault();
            if (!dragging) setDragging(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              setDragging(false);
            }
          }}
          onDrop={handleDrop}
        >
          {/* Drop Zone */}
          <div
            onClick={() => fileInputRef.current?.click()}
            className={`group relative flex cursor-pointer flex-col items-center justify-center px-6 py-14 sm:py-16 text-center transition-colors ${
              dragging ? 'bg-zinc-50/90 dark:bg-zinc-900/60' : 'hover:bg-zinc-50/45 dark:hover:bg-white/[0.015]'
            }`}
          >
            {/* Subtle inner dashed architectural frame */}
            <div
              className={`pointer-events-none absolute inset-3.5 rounded-xl border border-dashed transition-colors ${
                dragging
                  ? 'border-zinc-950/40 dark:border-white/40'
                  : 'border-zinc-950/[0.13] group-hover:border-zinc-950/[0.24] dark:border-white/[0.12] dark:group-hover:border-white/[0.22]'
              }`}
            />

            <div className="relative z-10 mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-950/[0.08] bg-zinc-50 text-zinc-800 shadow-[0_2px_8px_-2px_rgba(0,0,0,0.05)] transition-transform duration-200 group-hover:-translate-y-0.5 dark:border-white/[0.09] dark:bg-zinc-900 dark:text-zinc-100 dark:shadow-none">
              <ArrowUpFromLine className="h-5 w-5 stroke-[1.75]" />
            </div>

            <p className="relative z-10 text-[15.5px] font-medium tracking-[-0.015em] text-zinc-900 dark:text-zinc-100">
              {t('dropTitle')}
            </p>
            <p className="relative z-10 mt-1.5 text-[13px] text-zinc-400 dark:text-zinc-500">
              {t('dropHint')}
            </p>

            {/* Action buttons */}
            <div
              className="relative z-10 mt-6 flex flex-wrap items-center justify-center gap-2"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-zinc-950 px-4 text-[13px] font-medium text-white shadow-xs transition-all hover:bg-zinc-800 active:scale-[0.98] dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
              >
                <ArrowUpFromLine className="h-3.5 w-3.5" />
                <span>{t('selectFiles')}</span>
              </button>
              <button
                type="button"
                onClick={() => folderInputRef.current?.click()}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-zinc-950/10 bg-white px-3.5 text-[13px] font-medium text-zinc-700 transition-colors hover:border-zinc-950/20 hover:bg-zinc-50 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <FolderUp className="h-3.5 w-3.5 text-zinc-400" />
                <span>{t('selectFolder')}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowUrlImport((v) => !v)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition-colors ${
                  showUrlImport
                    ? 'border-zinc-950/25 bg-zinc-100 text-zinc-950 dark:border-white/25 dark:bg-zinc-800 dark:text-zinc-50'
                    : 'border-zinc-950/10 bg-white text-zinc-700 hover:border-zinc-950/20 hover:bg-zinc-50 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                }`}
              >
                <Link2 className="h-3.5 w-3.5 text-zinc-400" />
                <span>{t('importUrl')}</span>
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) enqueueFiles(Array.from(e.target.files));
                e.target.value = '';
              }}
            />
            <input
              ref={folderInputRef}
              type="file"
              multiple
              {...({ webkitdirectory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
              className="hidden"
              onChange={(e) => {
                if (e.target.files) enqueueFiles(Array.from(e.target.files));
                e.target.value = '';
              }}
            />
          </div>

          {/* Inline Remote URL Import Bar */}
          {showUrlImport && (
            <form
              onSubmit={handleImportUrl}
              className="flex items-center gap-2 border-t border-zinc-950/[0.07] bg-zinc-50/80 px-5 py-3 dark:border-white/[0.07] dark:bg-zinc-900/60"
            >
              <Link2 className="h-4 w-4 text-zinc-400 shrink-0" />
              <input
                type="url"
                value={remoteUrl}
                onChange={(e) => setRemoteUrl(e.target.value)}
                placeholder="https://example.com/photo.jpg"
                autoFocus
                required
                className="h-8 flex-1 bg-transparent text-[13px] text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100"
              />
              <button
                type="submit"
                disabled={fetchingUrl}
                className="inline-flex h-7 items-center rounded-full bg-zinc-950 px-3.5 text-[12px] font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950"
              >
                {fetchingUrl ? (lang === 'zh-CN' ? '拉取中…' : 'Fetching…') : lang === 'zh-CN' ? '导入上传' : 'Import'}
              </button>
            </form>
          )}
        </div>

        {/* Zone 2: Separate Recessed Upload Configuration Dock */}
        <div className="mt-5 rounded-2xl border border-zinc-950/[0.08] bg-zinc-100/75 dark:border-white/[0.07] dark:bg-zinc-900/55">
          {/* Config Dock Header */}
          <div className="flex items-center justify-between border-b border-zinc-950/[0.06] px-4 py-2.5 sm:px-5 dark:border-white/[0.06]">
            <div className="flex items-center gap-2">
              <span className="text-[12px] font-semibold tracking-wide text-zinc-600 dark:text-zinc-300">
                {lang === 'zh-CN' ? '上传配置' : 'Upload Settings'}
              </span>
              {(convertWebp || clientCompress) && (
                <div className="hidden sm:flex items-center gap-1">
                  {convertWebp && (
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10.5px] font-medium text-zinc-600 ring-1 ring-zinc-950/[0.07] dark:bg-zinc-800 dark:text-zinc-300 dark:ring-white/[0.08]">
                      WebP
                    </span>
                  )}
                  {clientCompress && (
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10.5px] font-medium text-zinc-600 ring-1 ring-zinc-950/[0.07] dark:bg-zinc-800 dark:text-zinc-300 dark:ring-white/[0.08]">
                      {lang === 'zh-CN' ? '压缩' : 'Compress'}
                    </span>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className={`inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium transition-colors ${
                showAdvanced
                  ? 'bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950'
                  : 'text-zinc-500 hover:bg-white/80 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.07] dark:hover:text-zinc-100'
              }`}
            >
              <SlidersHorizontal className="h-3 w-3" />
              <span>{t('options')}</span>
              {!showAdvanced && (convertWebp || clientCompress) && (
                <span className="h-1.5 w-1.5 rounded-full bg-zinc-950 dark:bg-zinc-100" />
              )}
            </button>
          </div>

          {/* 3-Column Labeled Fields */}
          <div className="grid grid-cols-1 gap-3.5 p-4 sm:grid-cols-3 sm:px-5 sm:py-4">
            {/* Channel Selector */}
            <div className="space-y-1.5">
              <label className="block text-[11.5px] font-medium text-zinc-500 dark:text-zinc-400">
                {t('channel')}
              </label>
              <div className="relative flex items-center">
                <HardDrive className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-zinc-400" />
                <select
                  value={`${selectedChannelKey}::${selectedChannelName}`}
                  disabled={channels.length === 0}
                  onChange={(e) => {
                    const [k, n] = e.target.value.split('::');
                    setSelectedChannelKey(k);
                    setSelectedChannelName(n);
                  }}
                  className="h-9 w-full appearance-none rounded-xl border border-zinc-950/[0.09] bg-white pl-8.5 pr-8 text-[13px] font-medium text-zinc-800 shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-colors focus:border-zinc-950/30 focus:outline-none disabled:opacity-60 dark:border-white/[0.09] dark:bg-[#131316] dark:text-zinc-100 dark:shadow-none"
                >
                  {channels.length === 0 ? (
                    <option value="">{lang === 'zh-CN' ? '默认渠道' : 'Default'}</option>
                  ) : (
                    channels.map((ch) => (
                      <option key={`${ch.key}::${ch.name}`} value={`${ch.key}::${ch.name}`}>
                        {getChannelShortLabel(ch.type)} · {ch.name}
                      </option>
                    ))
                  )}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-zinc-400" />
              </div>
            </div>

            {/* Folder Input with suggestions */}
            <div className="space-y-1.5">
              <label className="block text-[11.5px] font-medium text-zinc-500 dark:text-zinc-400">
                {t('folder')}
              </label>
              <div className="relative">
                <Folder className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  value={folder}
                  onFocus={() => setShowFolderDropdown(true)}
                  onBlur={() => setTimeout(() => setShowFolderDropdown(false), 150)}
                  onChange={(e) => setFolder(e.target.value)}
                  placeholder={t('folderPlaceholder')}
                  className="h-9 w-full rounded-xl border border-zinc-950/[0.09] bg-white pl-8.5 pr-3 text-[13px] text-zinc-800 placeholder:text-zinc-400 shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-colors focus:border-zinc-950/30 focus:outline-none dark:border-white/[0.09] dark:bg-[#131316] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:shadow-none"
                />
                {showFolderDropdown && filteredFolders.length > 0 && (
                  <div className="absolute left-0 top-full z-30 mt-1.5 max-h-48 w-full overflow-auto rounded-xl border border-zinc-950/10 bg-white p-1 shadow-lg dark:border-white/10 dark:bg-zinc-900">
                    {filteredFolders.slice(0, 12).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setFolder(p);
                          setShowFolderDropdown(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12.5px] text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-white/[0.07]"
                      >
                        <Folder className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                        <span className="truncate">{p}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Naming Rule */}
            <div className="space-y-1.5">
              <label className="block text-[11.5px] font-medium text-zinc-500 dark:text-zinc-400">
                {t('naming')}
              </label>
              <div className="relative flex items-center">
                <select
                  value={nameType}
                  onChange={(e) => setNameType(e.target.value as UploadNameType)}
                  className="h-9 w-full appearance-none rounded-xl border border-zinc-950/[0.09] bg-white pl-3 pr-8 text-[13px] text-zinc-800 shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-colors focus:border-zinc-950/30 focus:outline-none dark:border-white/[0.09] dark:bg-[#131316] dark:text-zinc-100 dark:shadow-none"
                >
                  <option value="default">{t('namingDefault')}</option>
                  <option value="origin">{t('namingOrigin')}</option>
                  <option value="short">{t('namingShort')}</option>
                  <option value="index">{t('namingIndex')}</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-zinc-400" />
              </div>
            </div>
          </div>

          {/* Collapsible Advanced Drawer */}
          {showAdvanced && (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-zinc-950/[0.06] px-4 py-3.5 text-[12.5px] sm:px-5 dark:border-white/[0.06]">
              <label className="inline-flex cursor-pointer items-center gap-2 text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={convertWebp}
                  onChange={(e) => setConvertWebp(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-zinc-950 dark:accent-zinc-100"
                />
                <Sparkles className="h-3.5 w-3.5 text-zinc-400" />
                <span>{t('convertWebp')}</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={clientCompress}
                  onChange={(e) => setClientCompress(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-zinc-950 dark:accent-zinc-100"
                />
                <span>{t('clientCompress')}</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={autoRetry}
                  onChange={(e) => setAutoRetry(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-zinc-950 dark:accent-zinc-100"
                />
                <span>{t('autoRetry')}</span>
              </label>

              {userConfig.fileExpiry?.enabled && userConfig.fileExpiry.options && (
                <div className="inline-flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300">
                  <Clock className="h-3.5 w-3.5 text-zinc-400" />
                  <span>{t('expiry')}</span>
                  <select
                    value={expire}
                    onChange={(e) => setExpire(e.target.value)}
                    disabled={!userConfig.fileExpiry.allowCustom}
                    className="h-7 rounded-lg border border-zinc-950/10 bg-white px-2 text-[12px] dark:border-white/10 dark:bg-zinc-950"
                  >
                    {userConfig.fileExpiry.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Upload Queue & Instant Copy List (Only shown when non-empty) */}
        {queue.length > 0 && (
          <div className="mt-8 animate-fade-up overflow-hidden rounded-2xl border border-zinc-950/[0.08] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:border-white/[0.08] dark:bg-[#111113]">
            {/* Queue Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-950/[0.06] px-4 py-3 dark:border-white/[0.06]">
              <div className="flex items-center gap-2.5">
                <span className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">
                  {t('queueTitle')}
                </span>
                <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11.5px] font-medium tabular-nums text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  {doneCount} / {queue.length}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {/* Format switcher */}
                <div className="inline-flex rounded-lg border border-zinc-950/[0.07] bg-zinc-50 p-0.5 dark:border-white/[0.08] dark:bg-zinc-900">
                  {(['url', 'markdown', 'html', 'bbcode'] as LinkFormat[]).map((fmt) => (
                    <button
                      key={fmt}
                      onClick={() => setLinkFormat(fmt)}
                      className={`rounded-md px-2.5 py-1 text-[11.5px] font-medium uppercase tracking-wide transition-all ${
                        linkFormat === fmt
                          ? 'bg-white text-zinc-950 shadow-2xs dark:bg-zinc-800 dark:text-zinc-50'
                          : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                      }`}
                    >
                      {fmt === 'markdown' ? 'MD' : fmt === 'bbcode' ? 'BBC' : fmt.toUpperCase()}
                    </button>
                  ))}
                </div>

                {doneCount > 0 && (
                  <button
                    onClick={handleCopyAll}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-zinc-950/10 bg-white px-2.5 text-[12px] font-medium text-zinc-700 hover:bg-zinc-50 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    <Copy className="h-3 w-3" />
                    <span>{t('copyAll')}</span>
                  </button>
                )}

                <button
                  onClick={() => {
                    queue.forEach((q) => q.previewUrl && URL.revokeObjectURL(q.previewUrl));
                    setQueue([]);
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[12px] text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-white/[0.06] dark:hover:text-zinc-200"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Queue Items */}
            <div className="divide-y divide-zinc-950/[0.06] dark:divide-white/[0.06]">
              {queue.map((item) => {
                const formatted = item.url ? formatLink(item.url, item.name, linkFormat) : '';
                return (
                  <div
                    key={item.id}
                    className="flex items-center gap-3.5 px-4 py-3 transition-colors hover:bg-zinc-50/60 dark:hover:bg-white/[0.015]"
                  >
                    {/* Thumbnail */}
                    <button
                      type="button"
                      onClick={() => (item.url || item.previewUrl) && isImageMime(item.file.type, item.name) && setLightboxUrl(item.url || item.previewUrl || null)}
                      className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-950/[0.07] bg-zinc-100/70 dark:border-white/[0.08] dark:bg-zinc-900"
                    >
                      {item.previewUrl ? (
                        <img src={item.previewUrl} alt={item.name} className="h-full w-full object-cover" />
                      ) : (
                        <FileIcon className="h-4 w-4 text-zinc-400" />
                      )}
                    </button>

                    {/* Details & Link */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[13.5px] font-medium text-zinc-900 dark:text-zinc-100">
                          {item.name}
                        </span>
                        <span className="shrink-0 text-[11.5px] tabular-nums text-zinc-400">
                          {formatBytes(item.size)}
                        </span>
                      </div>

                      {item.status === 'uploading' || item.status === 'queued' ? (
                        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                          <div
                            className="h-full rounded-full bg-zinc-950 transition-all duration-200 dark:bg-zinc-100"
                            style={{ width: `${item.progress}%` }}
                          />
                        </div>
                      ) : item.status === 'error' ? (
                        <div className="mt-1 flex items-center gap-1.5 text-[12px] text-rose-500">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{item.error}</span>
                        </div>
                      ) : (
                        <div className="mt-1 flex items-center gap-1.5">
                          <code className="block truncate rounded bg-zinc-100/80 px-1.5 py-0.5 font-mono text-[11.5px] text-zinc-600 dark:bg-zinc-800/80 dark:text-zinc-300">
                            {formatted}
                          </code>
                        </div>
                      )}
                    </div>

                    {/* Row Actions */}
                    <div className="flex shrink-0 items-center gap-1">
                      {item.status === 'done' && item.url && (
                        <>
                          <button
                            onClick={() => handleCopyItem(item)}
                            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium transition-all ${
                              copiedId === item.id
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                                : 'bg-zinc-950/[0.04] text-zinc-700 hover:bg-zinc-950 hover:text-white dark:bg-white/[0.06] dark:text-zinc-200 dark:hover:bg-zinc-100 dark:hover:text-zinc-950'
                            }`}
                          >
                            {copiedId === item.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                            <span className="hidden sm:inline">{copiedId === item.id ? t('copied') : 'Copy'}</span>
                          </button>
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-white/[0.06] dark:hover:text-zinc-200"
                            title={t('openOriginal')}
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </>
                      )}

                      {item.status === 'error' && (
                        <button
                          onClick={() => performUpload(item)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-zinc-100 px-2.5 text-[12px] font-medium text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span>{lang === 'zh-CN' ? '重试' : 'Retry'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Quiet Footer */}
        {!userConfig.disableFooter && (
          <footer className="mt-16 text-center text-[12px] text-zinc-400 dark:text-zinc-600">
            <span>{userConfig.ownerName || '爱在图床'}</span>
            <span className="mx-2">·</span>
            <span>{userConfig.serverRuntime ? `Runtime: ${userConfig.serverRuntime}` : 'Minimal Image Hosting'}</span>
          </footer>
        )}
      </div>

      {/* Simple Lightbox Preview */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6 backdrop-blur-md"
        >
          <button
            onClick={() => setLightboxUrl(null)}
            className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Preview"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] max-w-[92vw] rounded-xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
