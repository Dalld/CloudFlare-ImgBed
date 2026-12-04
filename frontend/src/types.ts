export type LinkFormat = 'url' | 'markdown' | 'html' | 'bbcode';

export type UploadNameType = 'default' | 'index' | 'origin' | 'short';

export interface FileExpiryConfig {
  enabled: boolean;
  defaultExpire?: string;
  allowCustom?: boolean;
  options?: string[];
}

export interface UserConfig {
  siteTitle?: string;
  siteIcon?: string;
  ownerName?: string;
  logoUrl?: string;
  logoLink?: string;
  defaultLanguage?: 'zh-CN' | 'en';
  wallpaperEnabled?: boolean;
  showDirectorySuggestions?: boolean;
  defaultUploadChannel?: string;
  defaultChannelName?: string;
  defaultUploadFolder?: string;
  defaultUploadNameType?: UploadNameType;
  urlPrefix?: string;
  defaultConvertToWebp?: boolean;
  defaultCustomerCompress?: boolean;
  compressBar?: number;
  compressQuality?: number;
  disableFooter?: boolean;
  footerLink?: string;
  announcement?: string;
  announcementRefreshAt?: number;
  serverRuntime?: string;
  fileExpiry?: FileExpiryConfig;
  [key: string]: unknown;
}

export interface SessionInfo {
  valid: boolean;
  authType?: 'admin' | 'user';
  adminRequired: boolean;
  userRequired: boolean;
}

export interface ChannelItem {
  name: string;
  type: string;
}

export interface ChannelMap {
  telegram: ChannelItem[];
  cfr2: ChannelItem[];
  s3: ChannelItem[];
  discord: ChannelItem[];
  huggingface: ChannelItem[];
  webdav: ChannelItem[];
}

export interface DirectoryNode {
  name: string;
  path: string;
  count?: number;
  children?: DirectoryNode[];
}

export interface FileMetadata {
  FileName?: string;
  FileType?: string;
  FileSize?: string;
  FileSizeBytes?: number;
  Width?: number;
  Height?: number;
  Channel?: string;
  ChannelName?: string;
  UploadIP?: string;
  UploadAddress?: string;
  ListType?: 'None' | 'White' | 'Block' | string;
  Label?: string;
  TimeStamp?: number;
  Directory?: string;
  Tags?: string[];
  ExpiresAt?: number;
  S3Location?: string;
  S3CdnFileUrl?: string;
  HfFileUrl?: string;
  WebDAVPublicUrl?: string;
  [key: string]: unknown;
}

export interface FileRecord {
  name: string; // full fileId (including directory)
  metadata: FileMetadata;
}

export interface ListFilesResponse {
  files: FileRecord[];
  directories: string[];
  totalCount: number;
  directFileCount: number;
  directFolderCount: number;
  returnedCount: number;
  indexLastUpdated?: number;
  isIndexedResponse?: boolean;
}

export interface IndexInfoResponse {
  totalFiles?: number;
  totalSize?: number;
  lastUpdated?: number;
  channelStats?: Record<string, { count: number; size?: number } | number>;
  typeStats?: Record<string, number>;
  directoryCount?: number;
  pendingOperations?: number;
  [key: string]: unknown;
}

export interface ApiTokenItem {
  id: string;
  name: string;
  owner: string;
  permissions: string[];
  createdAt: string;
  updatedAt?: string;
  token: string;
  expiresAt: string | null;
  autoDelete: boolean;
}

export interface UploadQueueItem {
  id: string;
  file: File;
  name: string;
  size: number;
  previewUrl?: string;
  status: 'queued' | 'uploading' | 'done' | 'error';
  progress: number;
  url?: string;
  publicUrl?: string;
  error?: string;
  width?: number;
  height?: number;
}
