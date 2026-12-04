import React, { useState, useEffect } from 'react';
import {
  X,
  Copy,
  Check,
  ExternalLink,
  Download,
  Trash2,
  FolderInput,
  Pencil,
  Tag,
  Plus,
  Maximize2,
  ShieldCheck,
  Ban,
  Grid,
  File as FileIcon,
} from 'lucide-react';
import type { FileRecord, LinkFormat } from '../types';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';
import { useI18n } from '../lib/i18n';
import {
  buildFileUrl,
  buildPreviewUrl,
  copyToClipboard,
  formatBytes,
  formatDateTime,
  formatLink,
  getChannelShortLabel,
  getFileSizeBytes,
  isAudioMime,
  isImageMime,
  isVideoMime,
} from '../lib/format';

interface FileInspectorDrawerProps {
  file: FileRecord | null;
  onClose: () => void;
  onUpdated: () => void;
  onDeleted: (fileId: string) => void;
}

export function FileInspectorDrawer({ file, onClose, onUpdated, onDeleted }: FileInspectorDrawerProps) {
  const { userConfig, notify } = useApp();
  const { t, lang } = useI18n();

  const [linkFormat, setLinkFormat] = useState<LinkFormat>('url');
  const [copied, setCopied] = useState(false);
  const [checkerboard, setCheckerboard] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  const [editingRename, setEditingRename] = useState(false);
  const [newFileId, setNewFileId] = useState('');
  const [editingMove, setEditingMove] = useState(false);
  const [moveTarget, setMoveTarget] = useState('');

  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!file) return;
    setNewFileId(file.name);
    setMoveTarget((file.metadata?.Directory || '').replace(/\/+$/, ''));
    setTags(Array.isArray(file.metadata?.Tags) ? file.metadata.Tags : []);
    setEditingRename(false);
    setEditingMove(false);
    setConfirmDelete(false);
    setTagInput('');
  }, [file]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (fullscreen) setFullscreen(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen, onClose]);

  if (!file) return null;

  const meta = file.metadata || {};
  const fileName = meta.FileName || file.name.split('/').pop() || file.name;
  const fullUrl = buildFileUrl(file.name, userConfig.urlPrefix);
  const previewUrl = buildPreviewUrl(file.name);
  const formattedLink = formatLink(fullUrl, fileName, linkFormat);
  const isImage = isImageMime(meta.FileType, file.name);
  const isVideo = isVideoMime(meta.FileType, file.name);
  const isAudio = isAudioMime(meta.FileType, file.name);

  const handleCopy = async () => {
    const ok = await copyToClipboard(formattedLink);
    if (ok) {
      setCopied(true);
      notify(t('copied'), 'success');
      setTimeout(() => setCopied(false), 1500);
    }
  };

  const handleRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFileId.trim() || newFileId.trim() === file.name) {
      setEditingRename(false);
      return;
    }
    setBusy(true);
    try {
      await api.renameFile(file.name, newFileId.trim());
      notify(lang === 'zh-CN' ? '重命名成功' : 'Renamed', 'success');
      setEditingRename(false);
      onUpdated();
      onClose();
    } catch (err) {
      notify(err instanceof Error ? err.message : '重命名失败', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.moveFile(file.name, moveTarget.trim(), false);
      notify(lang === 'zh-CN' ? '移动成功' : 'Moved', 'success');
      setEditingMove(false);
      onUpdated();
      onClose();
    } catch (err) {
      notify(err instanceof Error ? err.message : '移动失败', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAddTag = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = tagInput.trim().replace(/^#/, '');
    if (!cleaned || tags.includes(cleaned)) {
      setTagInput('');
      return;
    }
    const nextTags = [...tags, cleaned];
    setBusy(true);
    try {
      const res = await api.updateTags(file.name, nextTags, 'set');
      setTags(res.tags || nextTags);
      setTagInput('');
      onUpdated();
    } catch (err) {
      notify(err instanceof Error ? err.message : '更新标签失败', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveTag = async (tagToRemove: string) => {
    const nextTags = tags.filter((tg) => tg !== tagToRemove);
    setBusy(true);
    try {
      const res = await api.updateTags(file.name, nextTags, 'set');
      setTags(res.tags || nextTags);
      onUpdated();
    } catch (err) {
      notify(err instanceof Error ? err.message : '移除标签失败', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAccessChange = async (type: 'white' | 'block') => {
    setBusy(true);
    try {
      if (type === 'white') await api.setWhitelist(file.name);
      else await api.setBlacklist(file.name);
      notify(lang === 'zh-CN' ? '访问状态已更新' : 'Status updated', 'success');
      onUpdated();
    } catch (err) {
      notify(err instanceof Error ? err.message : '操作失败', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setBusy(true);
    try {
      await api.deleteFile(file.name, false);
      notify(lang === 'zh-CN' ? '文件已删除' : 'File deleted', 'success');
      onDeleted(file.name);
      onClose();
    } catch (err) {
      notify(err instanceof Error ? err.message : '删除失败', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 z-50 bg-black/25 backdrop-blur-[2px] transition-opacity dark:bg-black/50"
      />

      {/* Slide-over Panel */}
      <aside className="fixed right-0 top-0 z-50 flex h-full w-full max-w-[440px] flex-col border-l border-zinc-950/[0.08] bg-white shadow-2xl dark:border-white/[0.08] dark:bg-[#111113]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-950/[0.06] px-5 py-3.5 dark:border-white/[0.06]">
          <div className="min-w-0 pr-3">
            <h2 className="truncate text-[14.5px] font-semibold tracking-[-0.015em] text-zinc-950 dark:text-zinc-50">
              {fileName}
            </h2>
            <p className="truncate font-mono text-[11.5px] text-zinc-400">{file.name}</p>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-white/[0.07] dark:hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* Media Preview Stage */}
          <div className="relative overflow-hidden rounded-xl border border-zinc-950/[0.08] bg-zinc-100/70 dark:border-white/[0.08] dark:bg-zinc-900/70">
            <div
              className={`flex min-h-[210px] max-h-[300px] items-center justify-center p-3 ${
                checkerboard ? 'bg-checkerboard' : ''
              }`}
            >
              {isImage ? (
                <img
                  src={previewUrl}
                  alt={fileName}
                  onClick={() => setFullscreen(true)}
                  className="max-h-[276px] max-w-full cursor-zoom-in rounded-lg object-contain"
                />
              ) : isVideo ? (
                <video src={previewUrl} controls className="max-h-[276px] w-full rounded-lg" />
              ) : isAudio ? (
                <audio src={previewUrl} controls className="w-full" />
              ) : (
                <div className="flex flex-col items-center gap-2 py-8 text-zinc-400">
                  <FileIcon className="h-10 w-10 stroke-[1.5]" />
                  <span className="text-[12px] font-mono">{meta.FileType || 'binary'}</span>
                </div>
              )}
            </div>

            {isImage && (
              <div className="absolute right-2.5 top-2.5 flex items-center gap-1">
                <button
                  onClick={() => setCheckerboard((v) => !v)}
                  className={`flex h-7 w-7 items-center justify-center rounded-lg backdrop-blur-md transition-colors ${
                    checkerboard
                      ? 'bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950'
                      : 'bg-black/40 text-white hover:bg-black/60'
                  }`}
                  title="Transparency grid"
                >
                  <Grid className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => setFullscreen(true)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg bg-black/40 text-white backdrop-blur-md hover:bg-black/60"
                  title="Fullscreen"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Direct Link Copy Box */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-medium text-zinc-500 dark:text-zinc-400">
                {lang === 'zh-CN' ? '引用链接' : 'Embed Link'}
              </span>
              <div className="inline-flex rounded-lg border border-zinc-950/[0.07] bg-zinc-50 p-0.5 dark:border-white/[0.08] dark:bg-zinc-900">
                {(['url', 'markdown', 'html', 'bbcode'] as LinkFormat[]).map((fmt) => (
                  <button
                    key={fmt}
                    onClick={() => setLinkFormat(fmt)}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium uppercase transition-all ${
                      linkFormat === fmt
                        ? 'bg-white text-zinc-950 shadow-2xs dark:bg-zinc-800 dark:text-zinc-50'
                        : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                    }`}
                  >
                    {fmt === 'markdown' ? 'MD' : fmt === 'bbcode' ? 'BBC' : fmt.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5 rounded-xl border border-zinc-950/[0.08] bg-zinc-50/70 p-1.5 pl-3 dark:border-white/[0.08] dark:bg-zinc-900/70">
              <code className="flex-1 truncate font-mono text-[12px] text-zinc-700 dark:text-zinc-300">
                {formattedLink}
              </code>
              <button
                onClick={handleCopy}
                className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-lg px-2.5 text-[12px] font-medium transition-all ${
                  copied
                    ? 'bg-emerald-600 text-white'
                    : 'bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950'
                }`}
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? t('copied') : 'Copy'}</span>
              </button>
            </div>
          </div>

          {/* Inline Rename / Move Forms */}
          {editingRename && (
            <form onSubmit={handleRename} className="rounded-xl border border-zinc-950/10 bg-zinc-50/70 p-3 dark:border-white/10 dark:bg-zinc-900/60 space-y-2">
              <label className="block text-[12px] font-medium text-zinc-600 dark:text-zinc-400">
                {lang === 'zh-CN' ? '新 File ID（含路径）' : 'New File ID'}
              </label>
              <input
                type="text"
                value={newFileId}
                onChange={(e) => setNewFileId(e.target.value)}
                autoFocus
                className="h-8 w-full rounded-lg border border-zinc-950/10 bg-white px-2.5 font-mono text-[12.5px] focus:border-zinc-950/30 focus:outline-none dark:border-white/10 dark:bg-zinc-950 dark:text-zinc-100"
              />
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setEditingRename(false)}
                  className="h-7 rounded-lg px-2.5 text-[12px] text-zinc-500 hover:bg-zinc-200/60 dark:hover:bg-white/10"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="h-7 rounded-lg bg-zinc-950 px-3 text-[12px] font-medium text-white dark:bg-zinc-100 dark:text-zinc-950"
                >
                  {t('confirm')}
                </button>
              </div>
            </form>
          )}

          {editingMove && (
            <form onSubmit={handleMove} className="rounded-xl border border-zinc-950/10 bg-zinc-50/70 p-3 dark:border-white/10 dark:bg-zinc-900/60 space-y-2">
              <label className="block text-[12px] font-medium text-zinc-600 dark:text-zinc-400">
                {lang === 'zh-CN' ? '目标目录（留空为根目录）' : 'Target Folder (empty for root)'}
              </label>
              <input
                type="text"
                value={moveTarget}
                onChange={(e) => setMoveTarget(e.target.value)}
                placeholder="photos/2026"
                autoFocus
                className="h-8 w-full rounded-lg border border-zinc-950/10 bg-white px-2.5 font-mono text-[12.5px] focus:border-zinc-950/30 focus:outline-none dark:border-white/10 dark:bg-zinc-950 dark:text-zinc-100"
              />
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setEditingMove(false)}
                  className="h-7 rounded-lg px-2.5 text-[12px] text-zinc-500 hover:bg-zinc-200/60 dark:hover:bg-white/10"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="h-7 rounded-lg bg-zinc-950 px-3 text-[12px] font-medium text-white dark:bg-zinc-100 dark:text-zinc-950"
                >
                  {t('confirm')}
                </button>
              </div>
            </form>
          )}

          {/* Metadata Table */}
          <div className="space-y-2">
            <span className="text-[12px] font-medium text-zinc-500 dark:text-zinc-400">
              {lang === 'zh-CN' ? '文件详情' : 'Metadata'}
            </span>
            <div className="divide-y divide-zinc-950/[0.06] rounded-xl border border-zinc-950/[0.07] bg-zinc-50/40 text-[12.5px] dark:divide-white/[0.06] dark:border-white/[0.07] dark:bg-zinc-900/30">
              <MetaRow label={lang === 'zh-CN' ? '大小' : 'Size'} value={formatBytes(getFileSizeBytes(meta))} mono />
              {meta.Width && meta.Height && (
                <MetaRow label={lang === 'zh-CN' ? '分辨率' : 'Dimensions'} value={`${meta.Width} × ${meta.Height}`} mono />
              )}
              <MetaRow label={lang === 'zh-CN' ? '类型' : 'MIME'} value={meta.FileType || '—'} mono />
              <MetaRow
                label={lang === 'zh-CN' ? '存储渠道' : 'Storage'}
                value={`${getChannelShortLabel(meta.Channel)}${meta.ChannelName ? ` · ${meta.ChannelName}` : ''}`}
              />
              <MetaRow label={lang === 'zh-CN' ? '上传时间' : 'Uploaded'} value={formatDateTime(meta.TimeStamp)} mono />
              {meta.UploadIP && (
                <MetaRow
                  label={lang === 'zh-CN' ? '上传来源' : 'Source IP'}
                  value={`${meta.UploadIP}${meta.UploadAddress && meta.UploadAddress !== '未知' ? ` (${meta.UploadAddress})` : ''}`}
                  mono
                />
              )}
              {meta.ExpiresAt && (
                <MetaRow label={lang === 'zh-CN' ? '到期时间' : 'Expires'} value={formatDateTime(meta.ExpiresAt)} mono />
              )}
            </div>
          </div>

          {/* Access Control */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-medium text-zinc-500 dark:text-zinc-400">
                {lang === 'zh-CN' ? '访问控制' : 'Access List'}
              </span>
              <span className="text-[11.5px] font-medium text-zinc-500">
                {meta.ListType === 'White' ? t('whitelisted') : meta.ListType === 'Block' ? t('blocked') : lang === 'zh-CN' ? '默认' : 'Default'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                disabled={busy}
                onClick={() => handleAccessChange('white')}
                className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border text-[12.5px] font-medium transition-all ${
                  meta.ListType === 'White'
                    ? 'border-emerald-500/40 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                    : 'border-zinc-950/[0.08] bg-white text-zinc-700 hover:bg-zinc-50 dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-300'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{t('whitelisted')}</span>
              </button>
              <button
                disabled={busy}
                onClick={() => handleAccessChange('block')}
                className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border text-[12.5px] font-medium transition-all ${
                  meta.ListType === 'Block'
                    ? 'border-rose-500/40 bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400'
                    : 'border-zinc-950/[0.08] bg-white text-zinc-700 hover:bg-zinc-50 dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-300'
                }`}
              >
                <Ban className="h-3.5 w-3.5" />
                <span>{t('blocked')}</span>
              </button>
            </div>
          </div>

          {/* Tags Editor */}
          <div className="space-y-2">
            <span className="text-[12px] font-medium text-zinc-500 dark:text-zinc-400">
              {lang === 'zh-CN' ? '标签' : 'Tags'}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {tags.map((tg) => (
                <span
                  key={tg}
                  className="inline-flex items-center gap-1 rounded-full border border-zinc-950/[0.08] bg-zinc-100/80 px-2.5 py-0.5 text-[12px] text-zinc-700 dark:border-white/[0.08] dark:bg-zinc-800 dark:text-zinc-200"
                >
                  <Tag className="h-3 w-3 text-zinc-400" />
                  <span>{tg}</span>
                  <button
                    onClick={() => handleRemoveTag(tg)}
                    className="ml-0.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              <form onSubmit={handleAddTag} className="inline-flex items-center">
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  placeholder={lang === 'zh-CN' ? '+ 添加标签' : '+ Add tag'}
                  className="h-7 w-28 rounded-full border border-dashed border-zinc-950/15 bg-transparent px-2.5 text-[12px] text-zinc-800 placeholder:text-zinc-400 focus:w-36 focus:border-zinc-950/35 focus:outline-none transition-all dark:border-white/15 dark:text-zinc-200"
                />
                {tagInput.trim() && (
                  <button
                    type="submit"
                    className="ml-1 flex h-6 w-6 items-center justify-center rounded-full bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                )}
              </form>
            </div>
          </div>
        </div>

        {/* Bottom Actions */}
        <div className="flex items-center justify-between gap-2 border-t border-zinc-950/[0.06] px-5 py-3.5 dark:border-white/[0.06]">
          <div className="flex items-center gap-1">
            <button
              onClick={() => {
                setEditingRename((v) => !v);
                setEditingMove(false);
              }}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-white/[0.07] dark:hover:text-zinc-100"
              title={t('rename')}
            >
              <Pencil className="h-4 w-4" />
            </button>
            <button
              onClick={() => {
                setEditingMove((v) => !v);
                setEditingRename(false);
              }}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-white/[0.07] dark:hover:text-zinc-100"
              title={t('move')}
            >
              <FolderInput className="h-4 w-4" />
            </button>
            <a
              href={previewUrl}
              download={fileName}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-white/[0.07] dark:hover:text-zinc-100"
              title={t('download')}
            >
              <Download className="h-4 w-4" />
            </a>
            <a
              href={fullUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-white/[0.07] dark:hover:text-zinc-100"
              title={t('openOriginal')}
            >
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>

          <button
            disabled={busy}
            onClick={handleDelete}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[12.5px] font-medium transition-all ${
              confirmDelete
                ? 'bg-rose-600 text-white hover:bg-rose-700'
                : 'text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10'
            }`}
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{confirmDelete ? (lang === 'zh-CN' ? '确认删除？' : 'Confirm?') : t('delete')}</span>
          </button>
        </div>
      </aside>

      {/* Fullscreen Lightbox */}
      {fullscreen && isImage && (
        <div
          onClick={() => setFullscreen(false)}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 p-6 backdrop-blur-md"
        >
          <button
            onClick={() => setFullscreen(false)}
            className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={previewUrl}
            alt={fileName}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] max-w-[94vw] rounded-lg object-contain"
          />
        </div>
      )}
    </>
  );
}

function MetaRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
      <span className="shrink-0 text-zinc-500 dark:text-zinc-400">{label}</span>
      <span className={`truncate text-right text-zinc-900 dark:text-zinc-100 ${mono ? 'font-mono text-[12px] tabular-nums' : ''}`}>
        {value}
      </span>
    </div>
  );
}
