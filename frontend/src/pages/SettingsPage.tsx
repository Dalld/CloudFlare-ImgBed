import React, { useState, useEffect, useCallback } from 'react';
import {
  Activity,
  Palette,
  HardDrive,
  Shield,
  KeyRound,
  Sliders,
  Save,
  RefreshCw,
  Database,
  Trash2,
  Plus,
  Copy,
  Check,
  Sparkles,
  Clock,
} from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';
import { useI18n } from '../lib/i18n';
import { copyToClipboard, formatBytes, formatDateTime } from '../lib/format';
import type { ApiTokenItem, IndexInfoResponse } from '../types';

type TabKey = 'overview' | 'page' | 'upload' | 'security' | 'tokens' | 'others';

interface PageConfigField {
  id: string;
  label: string;
  label_en?: string;
  placeholder?: string;
  tooltip?: string;
  tooltip_en?: string;
  type?: 'boolean' | 'select' | 'textarea' | 'number' | string;
  options?: { label: string; label_en?: string; value: string }[];
  default?: unknown;
  value?: unknown;
  category?: string;
  category_en?: string;
  fixed?: boolean;
}

export function SettingsPage() {
  const { notify, refreshConfig } = useApp();
  const { t, lang } = useI18n();
  const [tab, setTab] = useState<TabKey>('overview');

  const tabs: { key: TabKey; label: string; icon: React.ReactNode }[] = [
    { key: 'overview', label: t('overview'), icon: <Activity className="h-4 w-4" /> },
    { key: 'page', label: t('pageSettings'), icon: <Palette className="h-4 w-4" /> },
    { key: 'upload', label: t('storageSettings'), icon: <HardDrive className="h-4 w-4" /> },
    { key: 'security', label: t('securitySettings'), icon: <Shield className="h-4 w-4" /> },
    { key: 'tokens', label: t('apiTokens'), icon: <KeyRound className="h-4 w-4" /> },
    { key: 'others', label: t('otherSettings'), icon: <Sliders className="h-4 w-4" /> },
  ];

  return (
    <div className="mx-auto max-w-[1160px] px-4 py-8 sm:px-6">
      <div className="mb-8">
        <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-zinc-950 dark:text-zinc-50">
          {t('settings')}
        </h1>
        <p className="mt-1 text-[13.5px] text-zinc-500 dark:text-zinc-400">
          {lang === 'zh-CN' ? '管理图床外观、存储渠道、安全策略与系统索引' : 'Manage appearance, storage channels, security, and index health'}
        </p>
      </div>

      <div className="flex flex-col gap-8 md:flex-row">
        {/* Settings Nav */}
        <nav className="flex md:w-[210px] shrink-0 flex-row md:flex-col gap-1 overflow-x-auto pb-2 md:pb-0">
          {tabs.map((item) => (
            <button
              key={item.key}
              onClick={() => setTab(item.key)}
              className={`flex items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2 text-[13.5px] font-medium transition-colors ${
                tab === item.key
                  ? 'bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950'
                  : 'text-zinc-600 hover:bg-zinc-950/[0.04] hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-zinc-100'
              }`}
            >
              <span className={tab === item.key ? '' : 'text-zinc-400'}>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        {/* Active Panel */}
        <div className="flex-1 min-w-0">
          {tab === 'overview' && <OverviewSection notify={notify} lang={lang} t={t} />}
          {tab === 'page' && <PageConfigSection notify={notify} lang={lang} t={t} onSaved={refreshConfig} />}
          {tab === 'upload' && <UploadConfigSection notify={notify} lang={lang} t={t} />}
          {tab === 'security' && <SecurityConfigSection notify={notify} lang={lang} t={t} />}
          {tab === 'tokens' && <TokensSection notify={notify} lang={lang} t={t} />}
          {tab === 'others' && <OthersConfigSection notify={notify} lang={lang} t={t} />}
        </div>
      </div>
    </div>
  );
}

/* ==================== 1. Overview & Index ==================== */

function OverviewSection({
  notify,
  lang,
  t,
}: {
  notify: (msg: string, type?: 'default' | 'success' | 'error') => void;
  lang: string;
  t: (k: string) => string;
}) {
  const [info, setInfo] = useState<IndexInfoResponse | null>(null);
  const [expiredPending, setExpiredPending] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [idx, exp] = await Promise.allSettled([api.getIndexInfo(), api.getExpiryStatus()]);
      if (idx.status === 'fulfilled') setInfo(idx.value);
      if (exp.status === 'fulfilled') setExpiredPending(exp.value.pending || 0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const runAction = async (key: string, fn: () => Promise<unknown>, successMsg: string) => {
    setBusyAction(key);
    try {
      await fn();
      notify(successMsg, 'success');
      setTimeout(load, 800);
    } catch (err) {
      notify(err instanceof Error ? err.message : '操作失败', 'error');
    } finally {
      setBusyAction('');
    }
  };

  const channelEntries = Object.entries(info?.channelStats || {}).map(([name, val]) => ({
    name,
    count: typeof val === 'number' ? val : val?.count || 0,
  }));
  const directoryCount = Object.keys((info as Record<string, Record<string, number>> | null)?.directoryStats || {}).length;
  const maxChannelCount = Math.max(1, ...channelEntries.map((c) => c.count));

  return (
    <div className="space-y-6 animate-fade-up">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label={t('totalFiles')} value={loading ? '—' : String(info?.totalFiles ?? 0)} />
        <StatCard
          label={lang === 'zh-CN' ? '活跃渠道' : 'Active Channels'}
          value={loading ? '—' : String(channelEntries.length)}
        />
        <StatCard label={t('directories')} value={loading ? '—' : String(directoryCount)} />
        <StatCard label={t('expiredPending')} value={loading ? '—' : String(expiredPending)} />
      </div>

      {/* Channel Distribution */}
      {channelEntries.length > 0 && (
        <SettingsCard
          title={lang === 'zh-CN' ? '存储渠道分布' : 'Storage Distribution'}
          description={
            info?.lastUpdated
              ? `${lang === 'zh-CN' ? '索引更新于' : 'Last indexed'} ${formatDateTime(info.lastUpdated)}`
              : undefined
          }
        >
          <div className="space-y-3.5">
            {channelEntries.map((entry) => (
              <div key={entry.name} className="space-y-1.5">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="font-medium text-zinc-800 dark:text-zinc-200">{entry.name}</span>
                  <span className="font-mono text-[12px] tabular-nums text-zinc-500">{entry.count}</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                  <div
                    className="h-full rounded-full bg-zinc-950 dark:bg-zinc-100"
                    style={{ width: `${Math.max(4, (entry.count / maxChannelCount) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </SettingsCard>
      )}

      {/* Maintenance Actions */}
      <SettingsCard
        title={lang === 'zh-CN' ? '索引与清理维护' : 'Index & Maintenance'}
        description={lang === 'zh-CN' ? '当文件数量不同步或存在待清理过期文件时可手动触发' : 'Trigger index rebuilds or expire cleanup manually'}
      >
        <div className="flex flex-wrap gap-2.5">
          <button
            disabled={!!busyAction}
            onClick={() => runAction('rebuild', api.rebuildIndex, lang === 'zh-CN' ? '已启动索引重建' : 'Index rebuild started')}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-zinc-950/10 bg-white px-4 text-[13px] font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-50 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Database className="h-3.5 w-3.5" />
            <span>{t('rebuildIndex')}</span>
          </button>

          <button
            disabled={!!busyAction}
            onClick={() => runAction('merge', api.mergeOperations, lang === 'zh-CN' ? '已合并挂起操作' : 'Operations merged')}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-zinc-950/10 bg-white px-4 text-[13px] font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-50 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{t('mergeOps')}</span>
          </button>

          <button
            disabled={!!busyAction}
            onClick={() => runAction('cleanup', api.cleanupExpired, lang === 'zh-CN' ? '已完成到期文件清理' : 'Expired files cleaned')}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-zinc-950/10 bg-white px-4 text-[13px] font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-50 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Clock className="h-3.5 w-3.5" />
            <span>{t('cleanupNow')}</span>
          </button>
        </div>
      </SettingsCard>
    </div>
  );
}

/* ==================== 2. Page Settings ==================== */

function PageConfigSection({
  notify,
  lang,
  t,
  onSaved,
}: {
  notify: (msg: string, type?: 'default' | 'success' | 'error') => void;
  lang: string;
  t: (k: string) => string;
  onSaved: () => void;
}) {
  const [raw, setRaw] = useState<{ config: PageConfigField[]; [k: string]: unknown } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .getSysConfig<{ config: PageConfigField[] }>('page')
      .then((res) => setRaw(res))
      .catch((err) => notify(err.message, 'error'));
  }, [notify]);

  const updateField = (id: string, value: unknown) => {
    setRaw((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        config: prev.config.map((c) => (c.id === id ? { ...c, value } : c)),
      };
    });
  };

  const handleSave = async () => {
    if (!raw) return;
    setSaving(true);
    try {
      const saved = await api.saveSysConfig<{ config: PageConfigField[] }>('page', raw);
      setRaw(saved);
      onSaved();
      notify(t('saved'), 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : '保存失败', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!raw) return <LoadingBlock />;

  // Group by category
  const groups = new Map<string, PageConfigField[]>();
  for (const field of raw.config || []) {
    const cat = (lang === 'en' ? field.category_en : field.category) || field.category || 'General';
    if (!groups.has(cat)) groups.set(cat, []);
    groups.get(cat)!.push(field);
  }

  return (
    <div className="space-y-6 animate-fade-up">
      {Array.from(groups.entries()).map(([category, fields]) => (
        <SettingsCard key={category} title={category}>
          <div className="space-y-4">
            {fields.map((field) => {
              const label = (lang === 'en' ? field.label_en : field.label) || field.label || field.id;
              const tooltip = (lang === 'en' ? field.tooltip_en : field.tooltip) || field.tooltip;
              const currentVal = field.value !== undefined && field.value !== '' ? field.value : field.default ?? '';

              if (field.type === 'boolean') {
                const boolVal = currentVal === true || currentVal === 'true';
                return (
                  <div key={field.id} className="flex items-center justify-between gap-4 py-1">
                    <div>
                      <p className="text-[13.5px] font-medium text-zinc-900 dark:text-zinc-100">{label}</p>
                      {tooltip && <p className="text-[12px] text-zinc-400 mt-0.5">{tooltip}</p>}
                    </div>
                    <ToggleSwitch checked={boolVal} onChange={(v) => updateField(field.id, v)} />
                  </div>
                );
              }

              if (field.type === 'select' && field.options) {
                return (
                  <FieldRow key={field.id} label={label} hint={tooltip}>
                    <select
                      value={String(currentVal)}
                      onChange={(e) => updateField(field.id, e.target.value)}
                      className="input-base"
                    >
                      {field.options.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {(lang === 'en' ? opt.label_en : opt.label) || opt.label}
                        </option>
                      ))}
                    </select>
                  </FieldRow>
                );
              }

              return (
                <FieldRow key={field.id} label={label} hint={tooltip}>
                  <input
                    type="text"
                    value={typeof currentVal === 'object' ? JSON.stringify(currentVal) : String(currentVal)}
                    placeholder={field.placeholder || ''}
                    onChange={(e) => updateField(field.id, e.target.value)}
                    className="input-base"
                  />
                </FieldRow>
              );
            })}
          </div>
        </SettingsCard>
      ))}

      <SaveBar saving={saving} onSave={handleSave} label={t('save')} />
    </div>
  );
}

/* ==================== 3. Storage & Upload Settings ==================== */

type ChannelCategory = 'cfr2' | 's3' | 'telegram' | 'discord' | 'huggingface' | 'webdav';

function UploadConfigSection({
  notify,
  lang,
  t,
}: {
  notify: (msg: string, type?: 'default' | 'success' | 'error') => void;
  lang: string;
  t: (k: string) => string;
}) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [cfg, setCfg] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [addingType, setAddingType] = useState<ChannelCategory | null>(null);
  const [newChannel, setNewChannel] = useState<Record<string, string | boolean>>({});

  useEffect(() => {
    api
      .getSysConfig('upload')
      .then((res) => setCfg(res))
      .catch((err) => notify(err.message, 'error'));
  }, [notify]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const saved = await api.saveSysConfig('upload', cfg);
      setCfg(saved);
      notify(t('saved'), 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : '保存失败', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!cfg) return <LoadingBlock />;

  const categories: { key: ChannelCategory; label: string; fields: { k: string; l: string; placeholder?: string; secret?: boolean }[] }[] = [
    {
      key: 'cfr2',
      label: 'Cloudflare R2',
      fields: [
        { k: 'name', l: '渠道名称', placeholder: 'R2_custom' },
        { k: 'publicUrl', l: '公开访问域名 (可选)', placeholder: 'https://cdn.example.com' },
      ],
    },
    {
      key: 's3',
      label: 'S3 兼容存储',
      fields: [
        { k: 'name', l: '渠道名称', placeholder: 'MyS3' },
        { k: 'endpoint', l: 'Endpoint', placeholder: 'https://s3.amazonaws.com' },
        { k: 'bucketName', l: 'Bucket' },
        { k: 'region', l: 'Region', placeholder: 'auto' },
        { k: 'accessKeyId', l: 'Access Key ID' },
        { k: 'secretAccessKey', l: 'Secret Access Key', secret: true },
        { k: 'cdnDomain', l: 'CDN 域名 (可选)' },
      ],
    },
    {
      key: 'telegram',
      label: 'Telegram Bot',
      fields: [
        { k: 'name', l: '渠道名称', placeholder: 'TG_Main' },
        { k: 'botToken', l: 'Bot Token', secret: true },
        { k: 'chatId', l: 'Chat ID', placeholder: '-100xxxxxxxxxx' },
        { k: 'proxyUrl', l: '代理 URL (可选)' },
      ],
    },
    {
      key: 'discord',
      label: 'Discord',
      fields: [
        { k: 'name', l: '渠道名称' },
        { k: 'botToken', l: 'Bot Token', secret: true },
        { k: 'channelId', l: 'Channel ID' },
      ],
    },
    {
      key: 'huggingface',
      label: 'HuggingFace',
      fields: [
        { k: 'name', l: '渠道名称' },
        { k: 'repo', l: 'Dataset Repo', placeholder: 'user/dataset' },
        { k: 'token', l: 'Access Token', secret: true },
      ],
    },
    {
      key: 'webdav',
      label: 'WebDAV',
      fields: [
        { k: 'name', l: '渠道名称' },
        { k: 'endpoint', l: 'WebDAV URL' },
        { k: 'username', l: '用户名' },
        { k: 'password', l: '密码', secret: true },
        { k: 'publicUrl', l: '公开 URL (可选)' },
      ],
    },
  ];

  const toggleChannel = (cat: ChannelCategory, idx: number, enabled: boolean) => {
    setCfg((prev: Record<string, { channels: Record<string, unknown>[] }>) => ({
      ...prev,
      [cat]: {
        ...prev[cat],
        channels: prev[cat].channels.map((ch, i) => (i === idx ? { ...ch, enabled } : ch)),
      },
    }));
  };

  const removeChannel = (cat: ChannelCategory, idx: number) => {
    setCfg((prev: Record<string, { channels: Record<string, unknown>[] }>) => ({
      ...prev,
      [cat]: {
        ...prev[cat],
        channels: prev[cat].channels.filter((_, i) => i !== idx),
      },
    }));
  };

  const addChannel = (cat: ChannelCategory) => {
    if (!newChannel.name) {
      notify('请填写渠道名称', 'error');
      return;
    }
    setCfg((prev: Record<string, { channels: Record<string, unknown>[] }>) => ({
      ...prev,
      [cat]: {
        ...prev[cat],
        channels: [
          ...(prev[cat]?.channels || []),
          { ...newChannel, type: cat, enabled: true, savePath: 'database' },
        ],
      },
    }));
    setAddingType(null);
    setNewChannel({});
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {categories.map((cat) => {
        const list = cfg[cat.key]?.channels || [];
        return (
          <SettingsCard
            key={cat.key}
            title={cat.label}
            action={
              cat.key !== 'cfr2' && (
                <button
                  onClick={() => {
                    setAddingType(addingType === cat.key ? null : cat.key);
                    setNewChannel({});
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded-full border border-zinc-950/10 px-2.5 text-[12px] font-medium text-zinc-700 hover:bg-zinc-50 dark:border-white/10 dark:text-zinc-300 dark:hover:bg-white/[0.06]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{lang === 'zh-CN' ? '添加' : 'Add'}</span>
                </button>
              )
            }
          >
            {list.length === 0 && addingType !== cat.key ? (
              <p className="text-[13px] text-zinc-400">{lang === 'zh-CN' ? '暂未配置渠道' : 'No channels configured'}</p>
            ) : (
              <div className="divide-y divide-zinc-950/[0.06] dark:divide-white/[0.06]">
                {list.map((ch: Record<string, unknown>, idx: number) => (
                  <div key={String(ch.name) + idx} className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[13.5px] font-medium text-zinc-900 dark:text-zinc-100">
                          {String(ch.name)}
                        </span>
                        {ch.fixed ? (
                          <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10.5px] font-mono text-zinc-500 dark:bg-zinc-800">
                            ENV
                          </span>
                        ) : null}
                      </div>
                      <p className="truncate font-mono text-[11.5px] text-zinc-400">
                        {String(ch.endpoint || ch.repo || ch.chatId || ch.publicUrl || ch.savePath || '')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <ToggleSwitch
                        checked={ch.enabled !== false}
                        onChange={(v) => toggleChannel(cat.key, idx, v)}
                      />
                      {!ch.fixed && (
                        <button
                          onClick={() => removeChannel(cat.key, idx)}
                          className="text-zinc-400 hover:text-rose-500"
                          title={t('delete')}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {addingType === cat.key && (
              <div className="mt-4 space-y-3 rounded-xl border border-zinc-950/[0.08] bg-zinc-50/70 p-4 dark:border-white/[0.08] dark:bg-zinc-900/50">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {cat.fields.map((f) => (
                    <div key={f.k}>
                      <label className="mb-1 block text-[11.5px] font-medium text-zinc-500">{f.l}</label>
                      <input
                        type={f.secret ? 'password' : 'text'}
                        placeholder={f.placeholder || ''}
                        value={String(newChannel[f.k] || '')}
                        onChange={(e) => setNewChannel((p) => ({ ...p, [f.k]: e.target.value }))}
                        className="input-base"
                      />
                    </div>
                  ))}
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    onClick={() => setAddingType(null)}
                    className="h-8 rounded-lg px-3 text-[12.5px] text-zinc-500 hover:bg-zinc-200/60 dark:hover:bg-white/10"
                  >
                    {t('cancel')}
                  </button>
                  <button
                    onClick={() => addChannel(cat.key)}
                    className="h-8 rounded-lg bg-zinc-950 px-3.5 text-[12.5px] font-medium text-white dark:bg-zinc-100 dark:text-zinc-950"
                  >
                    {lang === 'zh-CN' ? '加入列表' : 'Add'}
                  </button>
                </div>
              </div>
            )}
          </SettingsCard>
        );
      })}

      {/* File Expiry */}
      <SettingsCard
        title={lang === 'zh-CN' ? '文件有效期' : 'File Expiry'}
        description={lang === 'zh-CN' ? '允许文件在指定时长后自动清理' : 'Automatically clean up expired files'}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[13.5px] font-medium text-zinc-900 dark:text-zinc-100">
              {lang === 'zh-CN' ? '启用文件有效期' : 'Enable File Expiry'}
            </span>
            <ToggleSwitch
              checked={!!cfg.fileExpiry?.enabled}
              onChange={(v) => setCfg({ ...cfg, fileExpiry: { ...(cfg.fileExpiry || {}), enabled: v } })}
            />
          </div>
          {cfg.fileExpiry?.enabled && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FieldRow label={lang === 'zh-CN' ? '默认有效期' : 'Default Expiry'}>
                <input
                  type="text"
                  value={cfg.fileExpiry.defaultExpire || 'forever'}
                  onChange={(e) =>
                    setCfg({ ...cfg, fileExpiry: { ...cfg.fileExpiry, defaultExpire: e.target.value } })
                  }
                  placeholder="forever / 7d / 24h"
                  className="input-base"
                />
              </FieldRow>
              <div className="flex items-center justify-between pt-5">
                <span className="text-[13px] text-zinc-700 dark:text-zinc-300">
                  {lang === 'zh-CN' ? '允许上传者自选' : 'Allow custom selection'}
                </span>
                <ToggleSwitch
                  checked={!!cfg.fileExpiry.allowCustom}
                  onChange={(v) => setCfg({ ...cfg, fileExpiry: { ...cfg.fileExpiry, allowCustom: v } })}
                />
              </div>
            </div>
          )}
        </div>
      </SettingsCard>

      <SaveBar saving={saving} onSave={handleSave} label={t('save')} />
    </div>
  );
}

/* ==================== 4. Security Settings ==================== */

function SecurityConfigSection({
  notify,
  lang,
  t,
}: {
  notify: (msg: string, type?: 'default' | 'success' | 'error') => void;
  lang: string;
  t: (k: string) => string;
}) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [cfg, setCfg] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .getSysConfig('security')
      .then((res) => setCfg(res))
      .catch((err) => notify(err.message, 'error'));
  }, [notify]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.saveSysConfig('security', cfg);
      notify(t('saved'), 'success');
      const reloaded = await api.getSysConfig('security');
      setCfg(reloaded);
    } catch (err) {
      notify(err instanceof Error ? err.message : '保存失败', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!cfg) return <LoadingBlock />;

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Credentials */}
      <SettingsCard
        title={lang === 'zh-CN' ? '认证管理' : 'Authentication'}
        description={lang === 'zh-CN' ? '密码留空表示保持不变；修改后将清除旧会话' : 'Leave password blank to keep current. Changing resets active sessions.'}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FieldRow
            label={lang === 'zh-CN' ? '用户端上传认证码' : 'User Upload Passcode'}
            hint={cfg.auth?.user?._hasPassword ? (lang === 'zh-CN' ? '已配置' : 'Configured') : lang === 'zh-CN' ? '未设置（开放上传）' : 'Open'}
          >
            <input
              type="password"
              value={cfg.auth?.user?.authCode || ''}
              placeholder={cfg.auth?.user?._hasPassword ? '••••••••' : ''}
              onChange={(e) =>
                setCfg({ ...cfg, auth: { ...cfg.auth, user: { ...cfg.auth.user, authCode: e.target.value } } })
              }
              className="input-base"
            />
          </FieldRow>

          <FieldRow label={lang === 'zh-CN' ? '管理员用户名' : 'Admin Username'}>
            <input
              type="text"
              value={cfg.auth?.admin?.adminUsername || ''}
              onChange={(e) =>
                setCfg({
                  ...cfg,
                  auth: { ...cfg.auth, admin: { ...cfg.auth.admin, adminUsername: e.target.value } },
                })
              }
              className="input-base"
            />
          </FieldRow>

          <FieldRow label={lang === 'zh-CN' ? '新管理员密码' : 'New Admin Password'}>
            <input
              type="password"
              value={cfg.auth?.admin?.adminPassword || ''}
              placeholder={cfg.auth?.admin?._hasPassword ? '••••••••' : ''}
              onChange={(e) =>
                setCfg({
                  ...cfg,
                  auth: { ...cfg.auth, admin: { ...cfg.auth.admin, adminPassword: e.target.value } },
                })
              }
              className="input-base"
            />
          </FieldRow>
        </div>
      </SettingsCard>

      {/* Access Control */}
      <SettingsCard title={lang === 'zh-CN' ? '访问与防盗链' : 'Access & Hotlink Protection'}>
        <div className="space-y-4">
          <FieldRow
            label={lang === 'zh-CN' ? '放行域名白名单' : 'Allowed Referer Domains'}
            hint={lang === 'zh-CN' ? '多个域名用英文逗号分隔，留空表示允许全部来源' : 'Comma-separated domains. Empty allows all.'}
          >
            <input
              type="text"
              value={cfg.access?.allowedDomains || ''}
              placeholder="example.com, img.example.com"
              onChange={(e) => setCfg({ ...cfg, access: { ...cfg.access, allowedDomains: e.target.value } })}
              className="input-base"
            />
          </FieldRow>

          <div className="flex items-center justify-between py-1">
            <div>
              <p className="text-[13.5px] font-medium text-zinc-900 dark:text-zinc-100">
                {lang === 'zh-CN' ? '白名单访问模式' : 'Whitelist-Only Mode'}
              </p>
              <p className="text-[12px] text-zinc-400">
                {lang === 'zh-CN' ? '开启后仅允许已加入白名单的文件被外部访问' : 'Only whitelisted assets are publicly accessible'}
              </p>
            </div>
            <ToggleSwitch
              checked={!!cfg.access?.whiteListMode}
              onChange={(v) => setCfg({ ...cfg, access: { ...cfg.access, whiteListMode: v } })}
            />
          </div>

          <div className="flex items-center justify-between py-1">
            <div>
              <p className="text-[13.5px] font-medium text-zinc-900 dark:text-zinc-100">
                {lang === 'zh-CN' ? '图片尺寸实时处理' : 'Dynamic Image Resizing'}
              </p>
              <p className="text-[12px] text-zinc-400">
                {lang === 'zh-CN' ? '支持 /file/xxx?width=640&fit=cover 参数缩放' : 'Allow width/height query transforms'}
              </p>
            </div>
            <ToggleSwitch
              checked={!!cfg.access?.imageTransformEnabled}
              onChange={(v) => setCfg({ ...cfg, access: { ...cfg.access, imageTransformEnabled: v } })}
            />
          </div>

          {cfg.access?.imageTransformEnabled && (
            <FieldRow
              label={lang === 'zh-CN' ? '允许的尺寸规格 (留空不限制)' : 'Allowed Dimensions'}
              hint="320xauto, autox480, 1280x720"
            >
              <input
                type="text"
                value={cfg.access?.imageTransformAllowedSizes || ''}
                onChange={(e) =>
                  setCfg({ ...cfg, access: { ...cfg.access, imageTransformAllowedSizes: e.target.value } })
                }
                className="input-base font-mono"
              />
            </FieldRow>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 pt-1">
            <FieldRow label={lang === 'zh-CN' ? '用户会话天数' : 'User Session (days)'}>
              <input
                type="number"
                min={1}
                max={365}
                value={cfg.access?.userSessionMaxAge ?? 14}
                onChange={(e) =>
                  setCfg({ ...cfg, access: { ...cfg.access, userSessionMaxAge: Number(e.target.value) } })
                }
                className="input-base"
              />
            </FieldRow>
            <FieldRow label={lang === 'zh-CN' ? '管理会话天数' : 'Admin Session (days)'}>
              <input
                type="number"
                min={1}
                max={365}
                value={cfg.access?.adminSessionMaxAge ?? 14}
                onChange={(e) =>
                  setCfg({ ...cfg, access: { ...cfg.access, adminSessionMaxAge: Number(e.target.value) } })
                }
                className="input-base"
              />
            </FieldRow>
            <div className="flex items-center justify-between pt-5">
              <span className="text-[13px] font-medium text-zinc-800 dark:text-zinc-200">Secure Cookie</span>
              <ToggleSwitch
                checked={!!cfg.access?.sessionSecure}
                onChange={(v) => setCfg({ ...cfg, access: { ...cfg.access, sessionSecure: v } })}
              />
            </div>
          </div>
        </div>
      </SettingsCard>

      <SaveBar saving={saving} onSave={handleSave} label={t('save')} />
    </div>
  );
}

/* ==================== 5. API Tokens ==================== */

function TokensSection({
  notify,
  lang,
  t,
}: {
  notify: (msg: string, type?: 'default' | 'success' | 'error') => void;
  lang: string;
  t: (k: string) => string;
}) {
  const [tokens, setTokens] = useState<ApiTokenItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [perms, setPerms] = useState<string[]>(['upload']);
  const [createdToken, setCreatedToken] = useState<string | null>(null);
  const [copiedNew, setCopiedNew] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api.listApiTokens();
      setTokens(Array.isArray(list) ? list : []);
    } catch (err) {
      notify(err instanceof Error ? err.message : '加载 Token 失败', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const togglePerm = (p: string) => {
    setPerms((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || perms.length === 0) return;
    try {
      const res = await api.createApiToken({
        name: name.trim(),
        owner: 'admin',
        permissions: perms,
        expiresAt: null,
        autoDelete: false,
      });
      setCreatedToken(res.token);
      setName('');
      notify(lang === 'zh-CN' ? 'Token 已创建，请立即保存' : 'Token created', 'success');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : '创建失败', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteApiToken(id);
      notify(lang === 'zh-CN' ? '已删除 Token' : 'Token deleted', 'success');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : '删除失败', 'error');
    }
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {/* One-time reveal banner */}
      {createdToken && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-50/70 p-4 dark:bg-emerald-500/10">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-emerald-800 dark:text-emerald-300">
                <Sparkles className="mr-1.5 inline h-3.5 w-3.5" />
                {lang === 'zh-CN' ? '新 Token（仅显示这一次）' : 'New Token (shown once)'}
              </p>
              <code className="mt-1.5 block truncate font-mono text-[12.5px] text-emerald-950 dark:text-emerald-200">
                {createdToken}
              </code>
            </div>
            <button
              onClick={async () => {
                await copyToClipboard(createdToken);
                setCopiedNew(true);
                notify(t('copied'), 'success');
                setTimeout(() => setCopiedNew(false), 1500);
              }}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-[12.5px] font-medium text-white hover:bg-emerald-700"
            >
              {copiedNew ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedNew ? t('copied') : 'Copy'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Create Form */}
      <SettingsCard title={t('createToken')} description="PicGo / CLI / Scripts">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={lang === 'zh-CN' ? 'Token 名称（例如 PicGo）' : 'Token name (e.g. PicGo)'}
              required
              className="input-base flex-1"
            />
            <button
              type="submit"
              className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-zinc-950 px-4 text-[13px] font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t('createToken')}</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {['upload', 'list', 'delete', 'manage'].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => togglePerm(p)}
                className={`rounded-full border px-3 py-1 font-mono text-[12px] transition-colors ${
                  perms.includes(p)
                    ? 'border-zinc-950 bg-zinc-950 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                    : 'border-zinc-950/10 text-zinc-600 hover:bg-zinc-50 dark:border-white/10 dark:text-zinc-400'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </form>
      </SettingsCard>

      {/* Token List */}
      <SettingsCard title={lang === 'zh-CN' ? '已有 Tokens' : 'Active Tokens'}>
        {loading ? (
          <p className="text-[13px] text-zinc-400">Loading…</p>
        ) : tokens.length === 0 ? (
          <p className="text-[13px] text-zinc-400">{lang === 'zh-CN' ? '暂无 API Token' : 'No API tokens yet'}</p>
        ) : (
          <div className="divide-y divide-zinc-950/[0.06] dark:divide-white/[0.06]">
            {tokens.map((tk) => (
              <div key={tk.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[13.5px] font-medium text-zinc-900 dark:text-zinc-100">{tk.name}</span>
                    <code className="font-mono text-[11.5px] text-zinc-400">{tk.token}</code>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    {(tk.permissions || []).map((p) => (
                      <span
                        key={p}
                        className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10.5px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                      >
                        {p}
                      </span>
                    ))}
                    <span className="text-[11px] text-zinc-400">· {formatDateTime(tk.createdAt)}</span>
                  </div>
                </div>
                <button
                  onClick={() => handleDelete(tk.id)}
                  className="text-zinc-400 hover:text-rose-500"
                  title={t('delete')}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </SettingsCard>
    </div>
  );
}

/* ==================== 6. Other Settings ==================== */

function OthersConfigSection({
  notify,
  lang,
  t,
}: {
  notify: (msg: string, type?: 'default' | 'success' | 'error') => void;
  lang: string;
  t: (k: string) => string;
}) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [cfg, setCfg] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .getSysConfig('others')
      .then((res) => setCfg(res))
      .catch((err) => notify(err.message, 'error'));
  }, [notify]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const saved = await api.saveSysConfig('others', cfg);
      setCfg(saved);
      notify(t('saved'), 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : '保存失败', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!cfg) return <LoadingBlock />;

  return (
    <div className="space-y-6 animate-fade-up">
      <SettingsCard title={lang === 'zh-CN' ? '隐私与遥测' : 'Privacy & Telemetry'}>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[13.5px] font-medium text-zinc-900 dark:text-zinc-100">
              {lang === 'zh-CN' ? '远端错误遥测 (Sentry)' : 'Remote Telemetry'}
            </p>
            <p className="text-[12px] text-zinc-400">
              {lang === 'zh-CN' ? '建议关闭以保护请求头与访问路径隐私' : 'Disable for strict privacy'}
            </p>
          </div>
          <ToggleSwitch
            checked={!!cfg.telemetry?.enabled}
            onChange={(v) => setCfg({ ...cfg, telemetry: { ...cfg.telemetry, enabled: v } })}
          />
        </div>
      </SettingsCard>

      <SettingsCard title={lang === 'zh-CN' ? '公开画廊 (/browse)' : 'Public Gallery (/browse)'}>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[13.5px] font-medium text-zinc-900 dark:text-zinc-100">
              {lang === 'zh-CN' ? '启用免登录公开画廊' : 'Enable Public Gallery'}
            </span>
            <ToggleSwitch
              checked={!!cfg.publicBrowse?.enabled}
              onChange={(v) => setCfg({ ...cfg, publicBrowse: { ...cfg.publicBrowse, enabled: v } })}
            />
          </div>
          {cfg.publicBrowse?.enabled && (
            <FieldRow
              label={lang === 'zh-CN' ? '允许公开的目录' : 'Allowed Directories'}
              hint={lang === 'zh-CN' ? '逗号分隔，留空或 * 允许全部' : 'Comma-separated or * for all'}
            >
              <input
                type="text"
                value={cfg.publicBrowse?.allowedDir || ''}
                onChange={(e) =>
                  setCfg({ ...cfg, publicBrowse: { ...cfg.publicBrowse, allowedDir: e.target.value } })
                }
                placeholder="public, wallpaper"
                className="input-base"
              />
            </FieldRow>
          )}
        </div>
      </SettingsCard>

      <SettingsCard title={lang === 'zh-CN' ? '随机图 API (/random)' : 'Random Image API (/random)'}>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[13.5px] font-medium text-zinc-900 dark:text-zinc-100">
              {lang === 'zh-CN' ? '启用随机图接口' : 'Enable Random API'}
            </span>
            <ToggleSwitch
              checked={!!cfg.randomImageAPI?.enabled}
              onChange={(v) => setCfg({ ...cfg, randomImageAPI: { ...cfg.randomImageAPI, enabled: v } })}
            />
          </div>
          {cfg.randomImageAPI?.enabled && (
            <FieldRow label={lang === 'zh-CN' ? '随机图目录范围' : 'Allowed Directories'}>
              <input
                type="text"
                value={cfg.randomImageAPI?.allowedDir || ''}
                onChange={(e) =>
                  setCfg({ ...cfg, randomImageAPI: { ...cfg.randomImageAPI, allowedDir: e.target.value } })
                }
                placeholder="wallpaper"
                className="input-base"
              />
            </FieldRow>
          )}
        </div>
      </SettingsCard>

      <SettingsCard title="WebDAV (/dav/)">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[13.5px] font-medium text-zinc-900 dark:text-zinc-100">
              {lang === 'zh-CN' ? '启用 WebDAV 服务' : 'Enable WebDAV'}
            </span>
            <ToggleSwitch
              checked={!!cfg.webDAV?.enabled}
              onChange={(v) => setCfg({ ...cfg, webDAV: { ...cfg.webDAV, enabled: v } })}
            />
          </div>
          {cfg.webDAV?.enabled && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FieldRow label={lang === 'zh-CN' ? 'WebDAV 用户名' : 'Username'}>
                <input
                  type="text"
                  value={cfg.webDAV?.username || ''}
                  onChange={(e) => setCfg({ ...cfg, webDAV: { ...cfg.webDAV, username: e.target.value } })}
                  className="input-base"
                />
              </FieldRow>
              <FieldRow label={lang === 'zh-CN' ? 'WebDAV 密码' : 'Password'}>
                <input
                  type="password"
                  value={cfg.webDAV?.password || ''}
                  onChange={(e) => setCfg({ ...cfg, webDAV: { ...cfg.webDAV, password: e.target.value } })}
                  className="input-base"
                />
              </FieldRow>
            </div>
          )}
        </div>
      </SettingsCard>

      <SaveBar saving={saving} onSave={handleSave} label={t('save')} />
    </div>
  );
}

/* ==================== Shared Primitives ==================== */

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-zinc-950/[0.08] bg-white p-4 dark:border-white/[0.08] dark:bg-[#111113]">
      <p className="text-[12px] font-medium text-zinc-500 dark:text-zinc-400">{label}</p>
      <p className="mt-1.5 text-[24px] font-semibold tracking-[-0.03em] tabular-nums text-zinc-950 dark:text-zinc-50">
        {value}
      </p>
    </div>
  );
}

function SettingsCard({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-zinc-950/[0.08] bg-white p-5 sm:p-6 dark:border-white/[0.08] dark:bg-[#111113]">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-zinc-950 dark:text-zinc-50">{title}</h2>
          {description && <p className="mt-0.5 text-[12.5px] text-zinc-400">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function FieldRow({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label className="text-[12.5px] font-medium text-zinc-700 dark:text-zinc-300">{label}</label>
        {hint && <span className="text-[11.5px] text-zinc-400">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

function ToggleSwitch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5.5 w-10 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
        checked ? 'bg-zinc-950 dark:bg-zinc-100' : 'bg-zinc-200 dark:bg-zinc-800'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform dark:bg-zinc-950 ${
          checked ? 'translate-x-5' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}

function SaveBar({ saving, onSave, label }: { saving: boolean; onSave: () => void; label: string }) {
  return (
    <div className="flex justify-end pt-2">
      <button
        onClick={onSave}
        disabled={saving}
        className="inline-flex h-10 items-center gap-2 rounded-full bg-zinc-950 px-5 text-[13.5px] font-medium text-white shadow-xs transition-all hover:bg-zinc-800 active:scale-[0.98] disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
      >
        <Save className="h-4 w-4" />
        <span>{saving ? '…' : label}</span>
      </button>
    </div>
  );
}

function LoadingBlock() {
  return (
    <div className="space-y-4">
      <div className="h-32 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-900" />
      <div className="h-48 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-900" />
    </div>
  );
}
