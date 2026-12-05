import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  LayoutGrid,
  List,
  RefreshCw,
  Folder,
  ChevronRight,
  ChevronDown,
  Image as ImageIcon,
  Film,
  Music,
  File as FileIcon,
  ShieldCheck,
  Ban,
  Copy,
  Check,
  Trash2,
  FolderInput,
  Upload,
  Database,
  Layers,
  X,
  CheckSquare,
  Square,
  HardDrive,
} from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';
import { useI18n } from '../lib/i18n';
import {
  buildFileUrl,
  buildPreviewUrl,
  copyToClipboard,
  formatBytes,
  formatShortDate,
  getChannelShortLabel,
  getFileSizeBytes,
  isAudioMime,
  isImageMime,
  isVideoMime,
} from '../lib/format';
import type { DirectoryNode, FileRecord } from '../types';
import { FileInspectorDrawer } from '../components/FileInspectorDrawer';

type FileTypeFilter = '' | 'image' | 'video' | 'audio' | 'other';
type ListTypeFilter = '' | 'White' | 'Block';

const PAGE_SIZE = 48;

export function GalleryPage() {
  const { userConfig, notify } = useApp();
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const searchRef = useRef<HTMLInputElement>(null);

  const [dir, setDir] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [fileType, setFileType] = useState<FileTypeFilter>('');
  const [listType, setListType] = useState<ListTypeFilter>('');
  const [channelFilter, setChannelFilter] = useState('');
  const [recursive, setRecursive] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const [files, setFiles] = useState<FileRecord[]>([]);
  const [directories, setDirectories] = useState<string[]>([]);
  const [dirTree, setDirTree] = useState<DirectoryNode | null>(null);
  const [totalCount, setTotalCount] = useState(0);
  const [directFileCount, setDirectFileCount] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeFile, setActiveFile] = useState<FileRecord | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [showBatchMove, setShowBatchMove] = useState(false);
  const [batchMoveDest, setBatchMoveDest] = useState('');
  const [batchBusy, setBatchBusy] = useState(false);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(0);
    }, 260);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Keyboard shortcut Cmd/Ctrl+K to focus search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const loadTree = useCallback(() => {
    api
      .getDirectoryTree()
      .then((res) => setDirTree(res.tree || null))
      .catch(() => {});
  }, []);

  const loadFiles = useCallback(async () => {
    setLoading(true);
    try {
      // Parse #tag and -#excludeTag syntax from search bar cleanly
      const tokens = debouncedSearch.split(/\s+/).filter(Boolean);
      const includeTags: string[] = [];
      const excludeTags: string[] = [];
      const plainTerms: string[] = [];
      for (const tok of tokens) {
        if (tok.startsWith('-#') && tok.length > 2) excludeTags.push(tok.slice(2));
        else if (tok.startsWith('#') && tok.length > 1) includeTags.push(tok.slice(1));
        else plainTerms.push(tok);
      }

      const res = await api.listFiles({
        dir,
        start: page * PAGE_SIZE,
        count: PAGE_SIZE,
        search: plainTerms.join(' ') || undefined,
        includeTags: includeTags.join(',') || undefined,
        excludeTags: excludeTags.join(',') || undefined,
        fileType: fileType || undefined,
        listType: listType || undefined,
        channel: channelFilter || undefined,
        recursive,
      });

      const nextFiles = res.files || [];
      const nextTotal = res.totalCount ?? nextFiles.length;
      const nextDirect = res.directFileCount ?? nextTotal;
      setFiles(nextFiles);
      setDirectories(res.directories || []);
      setTotalCount(nextTotal);
      setDirectFileCount(nextDirect);

      // Clamp page if out of range (e.g. after deletions or switching recursive off)
      const effective = recursive ? nextTotal : nextDirect;
      const maxPage = Math.max(0, Math.ceil(effective / PAGE_SIZE) - 1);
      if (page > maxPage) {
        setPage(maxPage);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : '加载列表失败', 'error');
    } finally {
      setLoading(false);
    }
  }, [dir, page, debouncedSearch, fileType, listType, channelFilter, recursive, notify]);

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  useEffect(() => {
    loadTree();
  }, [loadTree]);

  const navigateDir = (nextDir: string) => {
    setDir(nextDir.replace(/^\/+|\/+$/g, ''));
    setPage(0);
    setSelectedIds(new Set());
  };

  const toggleSelect = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === files.length && files.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(files.map((f) => f.name)));
    }
  };

  const handleQuickCopy = async (file: FileRecord, e: React.MouseEvent) => {
    e.stopPropagation();
    const url = buildFileUrl(file.name, userConfig.urlPrefix);
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopiedId(file.name);
      notify(t('copied'), 'success');
      setTimeout(() => setCopiedId((prev) => (prev === file.name ? null : prev)), 1400);
    }
  };

  const handleBatchCopy = async () => {
    const urls = Array.from(selectedIds).map((id) => buildFileUrl(id, userConfig.urlPrefix));
    if (!urls.length) return;
    const ok = await copyToClipboard(urls.join('\n'));
    notify(ok ? `${t('copied')} (${urls.length})` : t('copyFailed'), ok ? 'success' : 'error');
  };

  const handleBatchDelete = async () => {
    const ids = Array.from(selectedIds);
    if (!ids.length) return;
    if (!window.confirm(lang === 'zh-CN' ? `确定删除选中的 ${ids.length} 个文件？` : `Delete ${ids.length} selected files?`)) {
      return;
    }
    setBatchBusy(true);
    try {
      const res = await api.batchDeleteFiles(ids);
      notify(
        lang === 'zh-CN' ? `已删除 ${res.deleted?.length || ids.length} 个文件` : `Deleted ${res.deleted?.length || ids.length} files`,
        'success'
      );
      setSelectedIds(new Set());
      loadFiles();
      loadTree();
    } catch (err) {
      notify(err instanceof Error ? err.message : '批量删除失败', 'error');
    } finally {
      setBatchBusy(false);
    }
  };

  const handleBatchMove = async (e: React.FormEvent) => {
    e.preventDefault();
    const ids = Array.from(selectedIds);
    if (!ids.length) return;
    setBatchBusy(true);
    try {
      await Promise.all(ids.map((id) => api.moveFile(id, batchMoveDest.trim(), false)));
      notify(lang === 'zh-CN' ? `已移动 ${ids.length} 个文件` : `Moved ${ids.length} files`, 'success');
      setSelectedIds(new Set());
      setShowBatchMove(false);
      setBatchMoveDest('');
      loadFiles();
      loadTree();
    } catch (err) {
      notify(err instanceof Error ? err.message : '批量移动失败', 'error');
    } finally {
      setBatchBusy(false);
    }
  };

  const handleRebuildIndex = async () => {
    try {
      await api.rebuildIndex();
      notify(lang === 'zh-CN' ? '已触发索引重建，稍后刷新查看' : 'Index rebuild started', 'success');
      setTimeout(() => {
        loadFiles();
        loadTree();
      }, 1200);
    } catch (err) {
      notify(err instanceof Error ? err.message : '索引重建失败', 'error');
    }
  };

  const breadcrumbs = dir ? dir.split('/').filter(Boolean) : [];
  const effectiveCount = recursive ? totalCount : directFileCount;
  const totalPages = Math.max(1, Math.ceil(effectiveCount / PAGE_SIZE));

  const goPage = (nextPage: number) => {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-[1360px]">
      {/* Left Minimalist Sidebar */}
      <aside className="hidden lg:flex w-[228px] shrink-0 flex-col border-r border-zinc-950/[0.06] px-3 py-5 dark:border-white/[0.06]">
        <div className="space-y-0.5">
          <p className="px-2.5 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
            {lang === 'zh-CN' ? '媒体类型' : 'Library'}
          </p>
          <SidebarButton
            active={fileType === '' && listType === ''}
            icon={<Layers className="h-3.5 w-3.5" />}
            label={t('allFiles')}
            onClick={() => {
              setFileType('');
              setListType('');
              setPage(0);
            }}
          />
          <SidebarButton
            active={fileType === 'image'}
            icon={<ImageIcon className="h-3.5 w-3.5" />}
            label={t('images')}
            onClick={() => {
              setFileType('image');
              setListType('');
              setPage(0);
            }}
          />
          <SidebarButton
            active={fileType === 'video'}
            icon={<Film className="h-3.5 w-3.5" />}
            label={t('videos')}
            onClick={() => {
              setFileType('video');
              setListType('');
              setPage(0);
            }}
          />
          <SidebarButton
            active={fileType === 'audio'}
            icon={<Music className="h-3.5 w-3.5" />}
            label={t('audio')}
            onClick={() => {
              setFileType('audio');
              setListType('');
              setPage(0);
            }}
          />
          <SidebarButton
            active={fileType === 'other'}
            icon={<FileIcon className="h-3.5 w-3.5" />}
            label={t('others')}
            onClick={() => {
              setFileType('other');
              setListType('');
              setPage(0);
            }}
          />
        </div>

        <div className="mt-6 space-y-0.5">
          <p className="px-2.5 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
            {lang === 'zh-CN' ? '访问筛选' : 'Access'}
          </p>
          <SidebarButton
            active={listType === 'White'}
            icon={<ShieldCheck className="h-3.5 w-3.5" />}
            label={t('whitelisted')}
            onClick={() => {
              setListType(listType === 'White' ? '' : 'White');
              setPage(0);
            }}
          />
          <SidebarButton
            active={listType === 'Block'}
            icon={<Ban className="h-3.5 w-3.5" />}
            label={t('blocked')}
            onClick={() => {
              setListType(listType === 'Block' ? '' : 'Block');
              setPage(0);
            }}
          />
        </div>

        {/* Directory Tree */}
        <div className="mt-6 flex-1 overflow-y-auto">
          <p className="px-2.5 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
            {lang === 'zh-CN' ? '目录' : 'Folders'}
          </p>
          <SidebarButton
            active={dir === ''}
            icon={<HardDrive className="h-3.5 w-3.5" />}
            label={lang === 'zh-CN' ? '根目录' : 'Root'}
            onClick={() => navigateDir('')}
          />
          {dirTree?.children && dirTree.children.length > 0 && (
            <div className="mt-0.5 space-y-0.5">
              {dirTree.children.map((node) => (
                <FolderTreeItem key={node.path} node={node} currentDir={dir} onSelect={navigateDir} depth={0} />
              ))}
            </div>
          )}
        </div>
      </aside>

      {/* Main Workspace */}
      <main className="flex-1 min-w-0 px-4 py-5 sm:px-6">
        {/* Top Action & Filter Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-5">
          {/* Breadcrumb + Count */}
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              onClick={() => navigateDir('')}
              className={`rounded-lg px-2 py-1 text-[14px] font-semibold tracking-[-0.015em] transition-colors ${
                breadcrumbs.length === 0
                  ? 'text-zinc-950 dark:text-zinc-50'
                  : 'text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-white/[0.06] dark:hover:text-zinc-200'
              }`}
            >
              {lang === 'zh-CN' ? '全部文件' : 'Library'}
            </button>
            {breadcrumbs.map((seg, idx) => {
              const target = breadcrumbs.slice(0, idx + 1).join('/');
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <React.Fragment key={target}>
                  <ChevronRight className="h-3.5 w-3.5 text-zinc-300 dark:text-zinc-700 shrink-0" />
                  <button
                    onClick={() => navigateDir(target)}
                    className={`truncate max-w-[140px] rounded-lg px-2 py-1 text-[13.5px] font-medium transition-colors ${
                      isLast
                        ? 'text-zinc-950 dark:text-zinc-50'
                        : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    {seg}
                  </button>
                </React.Fragment>
              );
            })}
            <span className="ml-1 rounded-full bg-zinc-100 px-2 py-0.5 text-[11.5px] font-medium tabular-nums text-zinc-500 dark:bg-zinc-800/80 dark:text-zinc-400">
              {effectiveCount}
            </span>
            {!recursive && totalCount > directFileCount && (
              <button
                type="button"
                onClick={() => {
                  setRecursive(true);
                  setPage(0);
                }}
                className="ml-1 inline-flex items-center rounded-full border border-zinc-950/[0.08] bg-white px-2.5 py-0.5 text-[11.5px] font-medium tabular-nums text-zinc-500 transition-colors hover:border-zinc-950/20 hover:text-zinc-900 dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                {lang === 'zh-CN' ? `含子目录共 ${totalCount}` : `${totalCount} incl. subfolders`}
              </button>
            )}
          </div>

          {/* Search & Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Search */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                ref={searchRef}
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t('searchPlaceholder')}
                className="h-8.5 w-48 sm:w-60 rounded-full border border-zinc-950/[0.08] bg-white pl-8.5 pr-7 text-[12.5px] text-zinc-900 placeholder:text-zinc-400 transition-all focus:w-64 focus:border-zinc-950/25 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
              />
              {searchInput && (
                <button
                  onClick={() => setSearchInput('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Channel Filter */}
            <div className="relative flex items-center">
              <select
                value={channelFilter}
                onChange={(e) => {
                  setChannelFilter(e.target.value);
                  setPage(0);
                }}
                className="h-8.5 appearance-none rounded-full border border-zinc-950/[0.08] bg-white pl-3 pr-7 text-[12.5px] text-zinc-700 focus:border-zinc-950/25 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-200"
              >
                <option value="">{lang === 'zh-CN' ? '全部渠道' : 'All Channels'}</option>
                <option value="CloudflareR2">Cloudflare R2</option>
                <option value="S3">S3</option>
                <option value="TelegramNew">Telegram</option>
                <option value="Discord">Discord</option>
                <option value="HuggingFace">HuggingFace</option>
                <option value="WebDAV">WebDAV</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-zinc-400" />
            </div>

            {/* Recursive Toggle */}
            <button
              onClick={() => {
                setRecursive((v) => !v);
                setPage(0);
              }}
              className={`h-8.5 rounded-full border px-3 text-[12px] font-medium transition-colors ${
                recursive
                  ? 'border-zinc-950 bg-zinc-950 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                  : 'border-zinc-950/[0.08] bg-white text-zinc-600 hover:bg-zinc-50 dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-400'
              }`}
            >
              {t('recursive')}
            </button>

            {/* View Switcher */}
            <div className="inline-flex h-8.5 items-center rounded-full border border-zinc-950/[0.08] bg-white p-0.5 dark:border-white/[0.08] dark:bg-zinc-900">
              <button
                onClick={() => setViewMode('grid')}
                className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200'
                }`}
                title="Grid view"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                  viewMode === 'list'
                    ? 'bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200'
                }`}
                title="List view"
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Refresh & Rebuild */}
            <button
              onClick={() => {
                loadFiles();
                loadTree();
              }}
              className="flex h-8.5 w-8.5 items-center justify-center rounded-full border border-zinc-950/[0.08] bg-white text-zinc-500 hover:text-zinc-900 dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              title={t('refresh')}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <button
              onClick={handleRebuildIndex}
              className="hidden sm:flex h-8.5 w-8.5 items-center justify-center rounded-full border border-zinc-950/[0.08] bg-white text-zinc-500 hover:text-zinc-900 dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              title={t('rebuildIndex')}
            >
              <Database className="h-3.5 w-3.5" />
            </button>

            <button
              onClick={() => navigate('/')}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-full bg-zinc-950 px-3.5 text-[12.5px] font-medium text-white transition-all hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{t('upload')}</span>
            </button>
          </div>
        </div>

        {/* Subfolders Strip */}
        {directories.length > 0 && !recursive && (
          <div className="mb-5 flex flex-wrap gap-2">
            {directories.map((sub) => {
              const clean = sub.replace(/^\/+|\/+$/g, '');
              const label = clean.split('/').pop() || clean;
              return (
                <button
                  key={clean}
                  onClick={() => navigateDir(clean)}
                  className="group inline-flex items-center gap-2 rounded-xl border border-zinc-950/[0.08] bg-white px-3.5 py-2 text-[13px] font-medium text-zinc-700 transition-all hover:border-zinc-950/20 hover:bg-zinc-50 dark:border-white/[0.08] dark:bg-[#111113] dark:text-zinc-200 dark:hover:border-white/20"
                >
                  <Folder className="h-4 w-4 text-zinc-400 transition-colors group-hover:text-zinc-700 dark:group-hover:text-zinc-200" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Loading Skeletons */}
        {loading && files.length === 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-xl border border-zinc-950/[0.06] bg-white dark:border-white/[0.06] dark:bg-[#111113]"
              >
                <div className="aspect-[4/3] animate-pulse bg-zinc-100 dark:bg-zinc-900" />
                <div className="space-y-2 p-3">
                  <div className="h-3.5 w-3/4 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
                  <div className="h-2.5 w-1/2 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
                </div>
              </div>
            ))}
          </div>
        ) : files.length === 0 ? (
          /* Empty State */
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-950/10 bg-white/60 py-24 text-center dark:border-white/10 dark:bg-[#111113]/50">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-zinc-950/[0.07] bg-white text-zinc-400 dark:border-white/[0.08] dark:bg-zinc-900">
              <ImageIcon className="h-5 w-5" />
            </div>
            <p className="text-[14.5px] font-medium text-zinc-800 dark:text-zinc-200">{t('noFiles')}</p>
            <p className="mt-1 text-[13px] text-zinc-400">
              {!recursive && totalCount > 0
                ? lang === 'zh-CN'
                  ? `子目录中共有 ${totalCount} 个文件，可开启「含子目录」一次浏览`
                  : `${totalCount} files exist inside subfolders`
                : t('noFilesHint')}
            </p>
            {!recursive && totalCount > 0 ? (
              <button
                onClick={() => {
                  setRecursive(true);
                  setPage(0);
                }}
                className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-full bg-zinc-950 px-4 text-[13px] font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
              >
                <Layers className="h-3.5 w-3.5" />
                <span>{lang === 'zh-CN' ? `查看全部 ${totalCount} 个文件` : `View all ${totalCount} files`}</span>
              </button>
            ) : (
              <button
                onClick={() => navigate('/')}
                className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-full bg-zinc-950 px-4 text-[13px] font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{t('goUpload')}</span>
              </button>
            )}
          </div>
        ) : viewMode === 'grid' ? (
          /* Grid View */
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
            {files.map((file) => {
              const meta = file.metadata || {};
              const displayName = meta.FileName || file.name.split('/').pop() || file.name;
              const selected = selectedIds.has(file.name);
              const isImg = isImageMime(meta.FileType, file.name);
              const isVid = isVideoMime(meta.FileType, file.name);
              const isAud = isAudioMime(meta.FileType, file.name);

              return (
                <div
                  key={file.name}
                  onClick={() => setActiveFile(file)}
                  className={`group relative flex cursor-pointer flex-col overflow-hidden rounded-xl border bg-white transition-all duration-200 dark:bg-[#111113] ${
                    selected
                      ? 'border-zinc-950 ring-2 ring-zinc-950/15 dark:border-zinc-100 dark:ring-white/15'
                      : 'border-zinc-950/[0.07] hover:border-zinc-950/[0.16] hover:shadow-[0_8px_24px_-12px_rgba(0,0,0,0.12)] dark:border-white/[0.07] dark:hover:border-white/[0.18]'
                  }`}
                >
                  {/* Thumbnail Area */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-100/80 dark:bg-zinc-900">
                    {isImg ? (
                      <img
                        src={buildPreviewUrl(file.name)}
                        alt={displayName}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-zinc-400">
                        {isVid ? (
                          <Film className="h-7 w-7 stroke-[1.5]" />
                        ) : isAud ? (
                          <Music className="h-7 w-7 stroke-[1.5]" />
                        ) : (
                          <FileIcon className="h-7 w-7 stroke-[1.5]" />
                        )}
                        <span className="font-mono text-[10.5px] uppercase tracking-wider opacity-70">
                          {(displayName.split('.').pop() || 'FILE').slice(0, 6)}
                        </span>
                      </div>
                    )}

                    {/* Subtle gradient only on hover */}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/15 opacity-0 transition-opacity duration-200 group-hover:opacity-100" />

                    {/* Top-left Select Checkbox */}
                    <button
                      type="button"
                      onClick={(e) => toggleSelect(file.name, e)}
                      className={`absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-md transition-all ${
                        selected
                          ? 'bg-zinc-950 text-white opacity-100 dark:bg-zinc-100 dark:text-zinc-950'
                          : 'bg-black/35 text-white/90 opacity-0 backdrop-blur-sm hover:bg-black/55 group-hover:opacity-100'
                      }`}
                      aria-label="Select"
                    >
                      {selected ? <Check className="h-3.5 w-3.5 stroke-[2.5]" /> : <span className="h-3 w-3 rounded-[3px] border border-white/80" />}
                    </button>

                    {/* Top-right Quiet Channel Pill & Status Dot */}
                    <div className="absolute right-2 top-2 flex items-center gap-1">
                      {meta.ListType === 'White' && (
                        <span className="h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-black/25" title={t('whitelisted')} />
                      )}
                      {meta.ListType === 'Block' && (
                        <span className="h-2 w-2 rounded-full bg-rose-400 ring-2 ring-black/25" title={t('blocked')} />
                      )}
                      <span className="rounded-md bg-black/45 px-1.5 py-0.5 font-mono text-[10px] font-medium tracking-wide text-white/95 backdrop-blur-md">
                        {getChannelShortLabel(meta.Channel)}
                      </span>
                    </div>

                    {/* Bottom-right Quick Copy Button */}
                    <button
                      type="button"
                      onClick={(e) => handleQuickCopy(file, e)}
                      className={`absolute bottom-2 right-2 flex h-7 items-center gap-1 rounded-lg px-2 text-[11.5px] font-medium backdrop-blur-md transition-all ${
                        copiedId === file.name
                          ? 'bg-emerald-500 text-white opacity-100'
                          : 'bg-black/55 text-white opacity-0 hover:bg-black/75 group-hover:opacity-100'
                      }`}
                    >
                      {copiedId === file.name ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedId === file.name ? t('copied') : 'URL'}</span>
                    </button>
                  </div>

                  {/* Clean Caption Footer */}
                  <div className="px-3 py-2.5">
                    <p className="truncate text-[13px] font-medium text-zinc-900 dark:text-zinc-100" title={displayName}>
                      {displayName}
                    </p>
                    <div className="mt-1 flex items-center justify-between text-[11.5px] tabular-nums text-zinc-400 dark:text-zinc-500">
                      <span>{formatBytes(getFileSizeBytes(meta))}</span>
                      <span>{formatShortDate(meta.TimeStamp)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* List View */
          <div className="overflow-hidden rounded-xl border border-zinc-950/[0.08] bg-white dark:border-white/[0.08] dark:bg-[#111113]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-zinc-950/[0.06] text-[11.5px] font-medium text-zinc-400 dark:border-white/[0.06]">
                    <th className="w-10 px-3.5 py-2.5">
                      <button onClick={toggleSelectAll} className="text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100">
                        {selectedIds.size === files.length && files.length > 0 ? (
                          <CheckSquare className="h-4 w-4 text-zinc-900 dark:text-zinc-100" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                      </button>
                    </th>
                    <th className="px-2 py-2.5">{lang === 'zh-CN' ? '文件' : 'File'}</th>
                    <th className="hidden sm:table-cell px-3 py-2.5">{lang === 'zh-CN' ? '渠道' : 'Channel'}</th>
                    <th className="hidden md:table-cell px-3 py-2.5">{lang === 'zh-CN' ? '大小' : 'Size'}</th>
                    <th className="hidden lg:table-cell px-3 py-2.5">{lang === 'zh-CN' ? '上传时间' : 'Date'}</th>
                    <th className="w-20 px-3.5 py-2.5 text-right">{lang === 'zh-CN' ? '操作' : 'Action'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-950/[0.05] dark:divide-white/[0.05]">
                  {files.map((file) => {
                    const meta = file.metadata || {};
                    const displayName = meta.FileName || file.name.split('/').pop() || file.name;
                    const selected = selectedIds.has(file.name);
                    const isImg = isImageMime(meta.FileType, file.name);
                    return (
                      <tr
                        key={file.name}
                        onClick={() => setActiveFile(file)}
                        className={`cursor-pointer transition-colors ${
                          selected
                            ? 'bg-zinc-50 dark:bg-white/[0.04]'
                            : 'hover:bg-zinc-50/70 dark:hover:bg-white/[0.02]'
                        }`}
                      >
                        <td className="px-3.5 py-2.5" onClick={(e) => toggleSelect(file.name, e)}>
                          {selected ? (
                            <CheckSquare className="h-4 w-4 text-zinc-950 dark:text-zinc-100" />
                          ) : (
                            <Square className="h-4 w-4 text-zinc-300 dark:text-zinc-700" />
                          )}
                        </td>
                        <td className="px-2 py-2.5">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-950/[0.06] bg-zinc-100 dark:border-white/[0.06] dark:bg-zinc-900">
                              {isImg ? (
                                <img src={buildPreviewUrl(file.name)} alt={displayName} loading="lazy" className="h-full w-full object-cover" />
                              ) : (
                                <FileIcon className="h-4 w-4 text-zinc-400" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-medium text-zinc-900 dark:text-zinc-100 max-w-[240px] sm:max-w-[340px]">
                                {displayName}
                              </p>
                              <p className="truncate font-mono text-[11px] text-zinc-400 max-w-[240px] sm:max-w-[340px]">
                                {file.name}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="hidden sm:table-cell px-3 py-2.5">
                          <span className="inline-flex rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                            {getChannelShortLabel(meta.Channel)}
                          </span>
                        </td>
                        <td className="hidden md:table-cell px-3 py-2.5 font-mono text-[12px] tabular-nums text-zinc-500">
                          {formatBytes(getFileSizeBytes(meta))}
                        </td>
                        <td className="hidden lg:table-cell px-3 py-2.5 font-mono text-[12px] tabular-nums text-zinc-500">
                          {formatShortDate(meta.TimeStamp)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          <button
                            onClick={(e) => handleQuickCopy(file, e)}
                            className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[12px] font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-white/[0.07] dark:hover:text-zinc-100"
                          >
                            {copiedId === file.name ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Minimalist Pagination (Only shown when > 1 page) */}
        {totalPages > 1 && (
          <div className="mt-8 flex items-center justify-center gap-3">
            <button
              disabled={page === 0}
              onClick={() => goPage(Math.max(0, page - 1))}
              className="h-8 rounded-full border border-zinc-950/10 bg-white px-3.5 text-[12.5px] font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-300"
            >
              {lang === 'zh-CN' ? '上一页' : 'Prev'}
            </button>
            <span className="text-[12.5px] font-medium tabular-nums text-zinc-500">
              {page + 1} / {totalPages}
            </span>
            <button
              disabled={page + 1 >= totalPages}
              onClick={() => goPage(page + 1)}
              className="h-8 rounded-full border border-zinc-950/10 bg-white px-3.5 text-[12.5px] font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-300"
            >
              {lang === 'zh-CN' ? '下一页' : 'Next'}
            </button>
          </div>
        )}
      </main>

      {/* Floating Monochrome Batch Action Pill */}
      {selectedIds.size > 0 && (
        <div className="fixed bottom-6 left-1/2 z-40 -translate-x-1/2 animate-toast">
          <div className="flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-950/95 px-3 py-2 text-[12.5px] font-medium text-white shadow-2xl backdrop-blur-md dark:border-white/15 dark:bg-zinc-100/95 dark:text-zinc-950">
            <span className="px-2 tabular-nums">
              {t('selected')} {selectedIds.size}
            </span>
            <span className="h-3.5 w-px bg-white/15 dark:bg-black/15" />
            <button
              onClick={handleBatchCopy}
              className="inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 hover:bg-white/10 dark:hover:bg-black/10"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>{t('batchCopy')}</span>
            </button>
            <button
              onClick={() => setShowBatchMove((v) => !v)}
              className="inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 hover:bg-white/10 dark:hover:bg-black/10"
            >
              <FolderInput className="h-3.5 w-3.5" />
              <span>{t('batchMove')}</span>
            </button>
            <button
              disabled={batchBusy}
              onClick={handleBatchDelete}
              className="inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-rose-400 hover:bg-rose-500/20 dark:text-rose-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t('batchDelete')}</span>
            </button>
            <button
              onClick={() => setSelectedIds(new Set())}
              className="ml-0.5 flex h-7 w-7 items-center justify-center rounded-full opacity-60 hover:opacity-100"
              aria-label="Clear selection"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {showBatchMove && (
            <form
              onSubmit={handleBatchMove}
              className="mt-2 flex items-center gap-2 rounded-2xl border border-zinc-950/10 bg-white p-2 shadow-xl dark:border-white/10 dark:bg-zinc-900"
            >
              <input
                type="text"
                value={batchMoveDest}
                onChange={(e) => setBatchMoveDest(e.target.value)}
                placeholder={lang === 'zh-CN' ? '目标目录（留空=根目录）' : 'Target folder'}
                autoFocus
                className="h-8 flex-1 rounded-lg border border-zinc-950/10 bg-zinc-50 px-2.5 text-[12.5px] text-zinc-900 focus:outline-none dark:border-white/10 dark:bg-zinc-950 dark:text-zinc-100"
              />
              <button
                type="submit"
                disabled={batchBusy}
                className="h-8 rounded-lg bg-zinc-950 px-3 text-[12px] font-medium text-white dark:bg-zinc-100 dark:text-zinc-950"
              >
                {t('confirm')}
              </button>
            </form>
          )}
        </div>
      )}

      {/* Slide-over Inspector Drawer */}
      <FileInspectorDrawer
        file={activeFile}
        onClose={() => setActiveFile(null)}
        onUpdated={() => {
          loadFiles();
          loadTree();
        }}
        onDeleted={(deletedId) => {
          setFiles((prev) => prev.filter((f) => f.name !== deletedId));
          setTotalCount((c) => Math.max(0, c - 1));
          setDirectFileCount((c) => Math.max(0, c - 1));
          setSelectedIds((prev) => {
            const next = new Set(prev);
            next.delete(deletedId);
            return next;
          });
          loadTree();
        }}
      />
    </div>
  );
}

function SidebarButton({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
        active
          ? 'bg-zinc-950/[0.06] text-zinc-950 dark:bg-white/[0.09] dark:text-zinc-50'
          : 'text-zinc-600 hover:bg-zinc-950/[0.035] hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.04] dark:hover:text-zinc-200'
      }`}
    >
      <span className={active ? 'text-zinc-950 dark:text-zinc-100' : 'text-zinc-400'}>{icon}</span>
      <span className="truncate">{label}</span>
    </button>
  );
}

function FolderTreeItem({
  node,
  currentDir,
  onSelect,
  depth,
}: {
  node: DirectoryNode;
  currentDir: string;
  onSelect: (path: string) => void;
  depth: number;
}) {
  const cleanPath = (node.path || '').replace(/^\/+|\/+$/g, '');
  const isActive = currentDir === cleanPath;
  const hasChildren = !!(node.children && node.children.length > 0);
  const isAncestor = currentDir.startsWith(cleanPath + '/');
  const [expanded, setExpanded] = useState(isAncestor);

  useEffect(() => {
    if (isAncestor) setExpanded(true);
  }, [isAncestor]);

  return (
    <div>
      <div
        style={{ paddingLeft: `${6 + depth * 12}px` }}
        className={`flex w-full items-center gap-1 rounded-lg py-1 pr-2 text-[12.5px] font-medium transition-colors ${
          isActive
            ? 'bg-zinc-950/[0.06] text-zinc-950 dark:bg-white/[0.09] dark:text-zinc-50'
            : 'text-zinc-600 hover:bg-zinc-950/[0.035] hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.04]'
        }`}
      >
        {hasChildren ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setExpanded((v) => !v);
            }}
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
            aria-label="Toggle folder"
          >
            {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
          </button>
        ) : (
          <span className="h-5 w-5 shrink-0" />
        )}
        <button
          type="button"
          onClick={() => onSelect(cleanPath)}
          className="flex flex-1 min-w-0 items-center gap-2 py-0.5 text-left"
        >
          <Folder className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
          <span className="truncate">{node.name}</span>
        </button>
      </div>
      {hasChildren && expanded && (
        <div className="space-y-0.5">
          {node.children!.map((child) => (
            <FolderTreeItem key={child.path} node={child} currentDir={currentDir} onSelect={onSelect} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
}
