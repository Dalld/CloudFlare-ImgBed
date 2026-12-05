import type {
  ApiTokenItem,
  ChannelMap,
  DirectoryNode,
  IndexInfoResponse,
  ListFilesResponse,
  SessionInfo,
  UploadNameType,
  UserConfig,
} from '../types';
import { encodeFilePath } from './format';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    ...init,
    headers: {
      ...(init?.body && !(init.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers || {}),
    },
  });

  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const text = await res.text();
      if (text) {
        try {
          const parsed = JSON.parse(text);
          message = parsed.error?.message || parsed.error || parsed.message || text;
        } catch {
          message = text;
        }
      }
    } catch {
      // ignore
    }
    const err = new Error(message) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return (await res.json()) as T;
  }
  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    return text as unknown as T;
  }
}

export const api = {
  getUserConfig: () => requestJson<UserConfig>('/api/userConfig'),

  checkSession: () => requestJson<SessionInfo>('/api/auth/sessionCheck'),

  userLogin: async (authCode: string) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ authCode }),
    });
    if (!res.ok) {
      throw new Error(res.status === 401 ? '认证码错误' : `登录失败 (${res.status})`);
    }
    return true;
  },

  adminLogin: async (username: string, password: string) => {
    const res = await fetch('/api/auth/adminLogin', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    if (!res.ok) {
      throw new Error(res.status === 401 ? '用户名或密码错误' : `登录失败 (${res.status})`);
    }
    return res.json();
  },

  logout: async (authType?: 'admin' | 'user') => {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(authType ? { authType } : {}),
    });
  },

  getChannels: (includeDisabled = false) =>
    requestJson<ChannelMap>(`/api/channels${includeDisabled ? '?includeDisabled=true' : ''}`),

  getDirectoryTree: () => requestJson<{ tree: DirectoryNode }>('/api/directoryTree'),

  fetchRemoteUrlAsFile: async (targetUrl: string): Promise<File> => {
    const buildFileFromBlob = (blob: Blob): File => {
      const contentType = (blob.type || "").split(";")[0].trim().toLowerCase();
      if (contentType === "text/html" || contentType === "application/xhtml+xml") {
        throw new Error("目标链接返回的是网页而非文件，可能开启了防盗链或需要验证");
      }
      const urlPath = new URL(targetUrl).pathname;
      const rawName = decodeURIComponent(urlPath.split("/").pop() || "") || `remote_${Date.now()}`;
      const extMap: Record<string, string> = {
        "image/png": ".png",
        "image/jpeg": ".jpg",
        "image/webp": ".webp",
        "image/gif": ".gif",
        "image/avif": ".avif",
        "image/svg+xml": ".svg",
        "video/mp4": ".mp4",
        "video/webm": ".webm",
      };
      const fileName = /\.[a-z0-9]{2,5}$/i.test(rawName)
        ? rawName
        : `${rawName}${extMap[contentType] || ""}`;
      return new File([blob], fileName, { type: contentType || "application/octet-stream" });
    };

    // 1. Try direct browser CORS fetch first (avoids proxy overhead when origin permits CORS)
    try {
      const directRes = await fetch(targetUrl, { mode: "cors", credentials: "omit" });
      const ct = (directRes.headers.get("content-type") || "").toLowerCase();
      if (directRes.ok && !ct.includes("text/html")) {
        return buildFileFromBlob(await directRes.blob());
      }
    } catch {
      // CORS blocked or network error, fall through to backend proxy
    }

    // 2. Fallback to backend /api/fetchRes proxy
    const res = await fetch("/api/fetchRes", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: targetUrl }),
    });
    if (!res.ok) {
      const ct = (res.headers.get("content-type") || "").toLowerCase();
      const rawText = await res.text().catch(() => "");
      if (ct.includes("application/json")) {
        try {
          const parsed = JSON.parse(rawText);
          if (parsed?.error) throw new Error(String(parsed.error));
        } catch (e) {
          if (e instanceof Error && e.message) throw e;
        }
      }
      if (res.status === 401) throw new Error("未授权，请先登录");
      if (res.status === 403) throw new Error("目标站点拒绝拉取 (HTTP 403)，可能开启了防盗链或安全防护");
      if (res.status === 404) throw new Error("远程资源不存在 (HTTP 404)");
      const looksHtml = ct.includes("text/html") || /^\s*</.test(rawText);
      throw new Error(looksHtml || !rawText ? `远程拉取失败 (HTTP ${res.status})` : rawText.slice(0, 140));
    }
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    if (ct.includes("text/html")) {
      throw new Error("目标链接返回的是网页而非图片，可能被源站拦截");
    }
    return buildFileFromBlob(await res.blob());
  },

  uploadFile: (
    file: File,
    params: {
      uploadChannel?: string;
      channelName?: string;
      uploadFolder?: string;
      uploadNameType?: UploadNameType;
      autoRetry?: boolean;
      expire?: string;
      returnFormat?: 'full' | 'default';
    },
    onProgress?: (percent: number) => void
  ): Promise<{ src: string; publicUrl?: string }> => {
    return new Promise((resolve, reject) => {
      const query = new URLSearchParams();
      if (params.uploadChannel) query.set('uploadChannel', params.uploadChannel);
      if (params.channelName) query.set('channelName', params.channelName);
      if (params.uploadFolder) query.set('uploadFolder', params.uploadFolder);
      if (params.uploadNameType) query.set('uploadNameType', params.uploadNameType);
      if (params.expire) query.set('expire', params.expire);
      query.set('returnFormat', params.returnFormat || 'full');
      query.set('autoRetry', params.autoRetry === false ? 'false' : 'true');

      const xhr = new XMLHttpRequest();
      xhr.open('POST', `/upload?${query.toString()}`, true);
      xhr.withCredentials = true;

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && onProgress) {
          onProgress(Math.round((e.loaded / e.total) * 100));
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const parsed = JSON.parse(xhr.responseText);
            const item = Array.isArray(parsed) ? parsed[0] : parsed;
            if (item && item.src) {
              resolve(item);
            } else {
              reject(new Error('服务器返回格式异常'));
            }
          } catch {
            reject(new Error('解析上传结果失败'));
          }
        } else {
          let errMsg = xhr.responseText || `上传失败 (${xhr.status})`;
          try {
            const j = JSON.parse(xhr.responseText);
            errMsg = j.error || j.message || errMsg;
          } catch {
            // plain text
          }
          reject(new Error(errMsg));
        }
      };

      xhr.onerror = () => reject(new Error('网络错误，上传中断'));

      const form = new FormData();
      form.append('file', file, file.name);
      xhr.send(form);
    });
  },

  listFiles: (params: {
    start?: number;
    count?: number;
    dir?: string;
    search?: string;
    channel?: string;
    channelName?: string;
    listType?: string;
    accessStatus?: string;
    fileType?: string;
    includeTags?: string;
    excludeTags?: string;
    recursive?: boolean;
  }) => {
    const q = new URLSearchParams();
    if (params.start !== undefined) q.set('start', String(params.start));
    if (params.count !== undefined) q.set('count', String(params.count));
    if (params.dir) q.set('dir', params.dir);
    if (params.search) q.set('search', params.search);
    if (params.channel) q.set('channel', params.channel);
    if (params.channelName) q.set('channelName', params.channelName);
    if (params.listType) q.set('listType', params.listType);
    if (params.accessStatus) q.set('accessStatus', params.accessStatus);
    if (params.fileType) q.set('fileType', params.fileType);
    if (params.includeTags) q.set('includeTags', params.includeTags);
    if (params.excludeTags) q.set('excludeTags', params.excludeTags);
    if (params.recursive) q.set('recursive', 'true');
    return requestJson<ListFilesResponse>(`/api/manage/list?${q.toString()}`);
  },

  getIndexInfo: () =>
    requestJson<IndexInfoResponse>(
      `/api/manage/list?action=info&timezoneOffset=${new Date().getTimezoneOffset()}`
    ),

  rebuildIndex: () => requestJson<string>('/api/manage/list?action=rebuild'),

  mergeOperations: () => requestJson<string>('/api/manage/list?action=merge-operations'),

  deleteFile: (fileId: string, isFolder = false) =>
    requestJson<{ success?: boolean }>(
      `/api/manage/delete/${encodeFilePath(fileId)}${isFolder ? '?folder=true' : ''}`,
      { method: 'GET' }
    ),

  batchDeleteFiles: (fileIds: string[]) =>
    requestJson<{ success: boolean; deleted: string[]; failed: { fileId: string; error: string }[] }>(
      '/api/manage/delete/batch',
      {
        method: 'POST',
        body: JSON.stringify({ fileIds }),
      }
    ),

  moveFile: (fileId: string, dist: string, isFolder = false) => {
    const q = new URLSearchParams({ dist });
    if (isFolder) q.set('folder', 'true');
    return requestJson<{ success: boolean }>(
      `/api/manage/move/${encodeFilePath(fileId)}?${q.toString()}`
    );
  },

  renameFile: (fileId: string, newFileId: string) =>
    requestJson<{ success: boolean; newFileId?: string; message?: string }>(
      `/api/manage/rename/${encodeFilePath(fileId)}`,
      {
        method: 'POST',
        body: JSON.stringify({ newFileId }),
      }
    ),

  updateMetadata: (fileId: string, payload: { FileName?: string; FileType?: string; ExpiresAt?: number | null }) =>
    requestJson<{ success: boolean }>(
      `/api/manage/metadata/${encodeFilePath(fileId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    ),

  updateTags: (fileId: string, tags: string[], action: 'set' | 'add' | 'remove' = 'set') =>
    requestJson<{ success: boolean; tags: string[] }>(
      `/api/manage/tags/${encodeFilePath(fileId)}`,
      {
        method: 'POST',
        body: JSON.stringify({ tags, action }),
      }
    ),

  setWhitelist: (fileId: string) =>
    requestJson<{ success: boolean; listType: string }>(`/api/manage/white/${encodeFilePath(fileId)}`),

  setBlacklist: (fileId: string) =>
    requestJson<{ success: boolean; listType: string }>(`/api/manage/block/${encodeFilePath(fileId)}`),

  getExpiryStatus: () => requestJson<{ success: boolean; pending: number; pendingCapped?: boolean }>('/api/manage/expiry'),

  cleanupExpired: () => requestJson<{ success: boolean; pending: number; cleanup?: unknown }>('/api/manage/expiry', { method: 'POST' }),

  getSysConfig: <T = Record<string, unknown>>(section: 'page' | 'upload' | 'security' | 'others' | 'ai') =>
    requestJson<T>(`/api/manage/sysConfig/${section}`),

  saveSysConfig: <T = Record<string, unknown>>(section: 'page' | 'upload' | 'security' | 'others' | 'ai', body: unknown) =>
    requestJson<T>(`/api/manage/sysConfig/${section}`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  listApiTokens: () => requestJson<ApiTokenItem[]>('/api/manage/apiTokens'),

  createApiToken: (payload: {
    name: string;
    owner: string;
    permissions: string[];
    expiresAt: string | null;
    autoDelete: boolean;
  }) =>
    requestJson<ApiTokenItem>('/api/manage/apiTokens', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteApiToken: (id: string) =>
    requestJson<{ success: boolean }>(`/api/manage/apiTokens?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getPublicList: (dir = '', recursive = false) => {
    const q = new URLSearchParams();
    if (dir) q.set('dir', dir);
    if (recursive) q.set('recursive', 'true');
    return requestJson<{
      files: { id: string; metadata?: { FileType?: string; TimeStamp?: number; FileSize?: string } }[];
      directories: string[];
      totalCount: number;
    }>(`/api/public/list?${q.toString()}`);
  },
};
