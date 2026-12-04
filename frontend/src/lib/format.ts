import type { FileMetadata, LinkFormat } from '../types';

export function formatBytes(bytes?: number | string | null): string {
  if (bytes === undefined || bytes === null || bytes === '') return '—';
  const num = typeof bytes === 'string' ? parseFloat(bytes) : bytes;
  if (!Number.isFinite(num) || num < 0) return '—';
  if (num === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let val = num;
  let i = 0;
  while (val >= 1024 && i < units.length - 1) {
    val /= 1024;
    i++;
  }
  return `${val >= 100 || i === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[i]}`;
}

export function getFileSizeBytes(meta?: FileMetadata): number {
  if (!meta) return 0;
  if (typeof meta.FileSizeBytes === 'number' && Number.isFinite(meta.FileSizeBytes)) {
    return meta.FileSizeBytes;
  }
  if (meta.FileSize !== undefined) {
    const mb = parseFloat(String(meta.FileSize));
    if (Number.isFinite(mb)) return Math.round(mb * 1024 * 1024);
  }
  return 0;
}

export function formatDateTime(ts?: number | string | null): string {
  if (!ts) return '—';
  const d = new Date(typeof ts === 'number' ? ts : ts);
  if (Number.isNaN(d.getTime())) return '—';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatShortDate(ts?: number | string | null): string {
  if (!ts) return '—';
  const d = new Date(typeof ts === 'number' ? ts : ts);
  if (Number.isNaN(d.getTime())) return '—';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
}

export function encodeFilePath(fileId: string): string {
  return fileId
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

export function buildFileUrl(fileId: string, urlPrefix?: string): string {
  const cleanId = fileId.replace(/^\/+/, '');
  const encoded = encodeFilePath(cleanId);
  if (urlPrefix && urlPrefix.trim()) {
    return `${urlPrefix.trim().replace(/\/+$/, '')}/${encoded}`;
  }
  return `${window.location.origin}/file/${encoded}`;
}

export function buildPreviewUrl(fileId: string): string {
  const cleanId = fileId.replace(/^\/+/, '');
  return `/file/${encodeFilePath(cleanId)}`;
}

export function formatLink(url: string, filename: string, format: LinkFormat): string {
  const safeName = filename.replace(/[[\]]/g, '');
  switch (format) {
    case 'markdown':
      return `![${safeName}](${url})`;
    case 'html':
      return `<img src="${url}" alt="${safeName}" />`;
    case 'bbcode':
      return `[img]${url}[/img]`;
    case 'url':
    default:
      return url;
  }
}

export function isImageMime(mime?: string, name?: string): boolean {
  if (mime && mime.toLowerCase().startsWith('image/')) return true;
  if (name) {
    return /\.(png|jpe?g|gif|webp|avif|svg|bmp|ico|heic|tiff?)$/i.test(name);
  }
  return false;
}

export function isVideoMime(mime?: string, name?: string): boolean {
  if (mime && mime.toLowerCase().startsWith('video/')) return true;
  if (name) {
    return /\.(mp4|webm|mov|mkv|avi|m4v|ogv)$/i.test(name);
  }
  return false;
}

export function isAudioMime(mime?: string, name?: string): boolean {
  if (mime && mime.toLowerCase().startsWith('audio/')) return true;
  if (name) {
    return /\.(mp3|wav|ogg|flac|aac|m4a|opus)$/i.test(name);
  }
  return false;
}

export function getChannelShortLabel(channel?: string): string {
  if (!channel) return 'FILE';
  const c = channel.toLowerCase();
  if (c.includes('r2')) return 'R2';
  if (c.includes('telegram')) return 'TG';
  if (c.includes('s3')) return 'S3';
  if (c.includes('discord')) return 'DC';
  if (c.includes('hugging')) return 'HF';
  if (c.includes('webdav')) return 'DAV';
  if (c.includes('external')) return 'EXT';
  return channel.slice(0, 4).toUpperCase();
}

export function getChannelKeyFromType(channelType: string): string {
  const c = channelType.toLowerCase();
  if (c.includes('r2')) return 'cfr2';
  if (c.includes('telegram')) return 'telegram';
  if (c.includes('s3')) return 's3';
  if (c.includes('discord')) return 'discord';
  if (c.includes('hugging')) return 'huggingface';
  if (c.includes('webdav')) return 'webdav';
  return c;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export async function processImageBeforeUpload(
  file: File,
  opts: { convertToWebp?: boolean; compress?: boolean; maxMB?: number; quality?: number }
): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif' || file.type === 'image/svg+xml') {
    return file;
  }
  const shouldWebp = !!opts.convertToWebp && file.type !== 'image/webp';
  const maxBytes = (opts.maxMB || 5) * 1024 * 1024;
  const shouldCompress = !!opts.compress && file.size > maxBytes;

  if (!shouldWebp && !shouldCompress) return file;

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0);
      const targetType = shouldWebp ? 'image/webp' : file.type === 'image/png' ? 'image/jpeg' : file.type;
      const quality = Math.min(1, Math.max(0.3, (opts.quality || 82) / 100));
      canvas.toBlob(
        (blob) => {
          if (!blob || (!shouldWebp && blob.size >= file.size)) {
            resolve(file);
            return;
          }
          const ext = targetType === 'image/webp' ? '.webp' : targetType === 'image/jpeg' ? '.jpg' : '';
          const newName = ext ? file.name.replace(/\.[^.]+$/, '') + ext : file.name;
          resolve(new File([blob], newName, { type: targetType, lastModified: Date.now() }));
        },
        targetType,
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}
