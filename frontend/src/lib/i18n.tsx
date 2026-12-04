import React, { createContext, useContext, useState, useEffect } from 'react';

export type Lang = 'zh-CN' | 'en';

const dict: Record<Lang, Record<string, string>> = {
  'zh-CN': {
    upload: '上传',
    gallery: '图库',
    settings: '设置',
    browse: '画廊',
    signIn: '登录',
    adminLogin: '管理端',
    signOut: '退出',
    uploadHeadline: '爱在图床',
    uploadSubtitle: '拖拽、粘贴或选择文件，即刻生成直链与多种引用格式',
    dropTitle: '拖拽文件至此，或点击选择',
    dropHint: '支持 Ctrl+V 粘贴图片 / 链接、批量上传与文件夹递归上传',
    selectFiles: '选择文件',
    selectFolder: '文件夹',
    importUrl: 'URL 导入',
    folder: '上传目录',
    folderPlaceholder: '根目录 (可选)',
    channel: '存储渠道',
    naming: '命名规则',
    namingDefault: '默认 (前缀+原名)',
    namingOrigin: '仅原文件名',
    namingShort: '短链接',
    namingIndex: '仅前缀',
    options: '更多选项',
    convertWebp: '上传前转为 WebP',
    clientCompress: '客户端压缩大图',
    autoRetry: '失败自动切换渠道',
    expiry: '有效期',
    queueTitle: '已上传队列',
    copyAll: '全部复制',
    clearQueue: '清空',
    copied: '已复制',
    copyFailed: '复制失败',
    allFiles: '全部文件',
    images: '图片',
    videos: '视频',
    audio: '音频',
    others: '其他',
    whitelisted: '白名单',
    blocked: '已拦截',
    searchPlaceholder: '搜索文件名或 #标签…',
    recursive: '含子目录',
    rebuildIndex: '重建索引',
    refresh: '刷新',
    selected: '已选',
    batchCopy: '复制链接',
    batchMove: '移动',
    batchDelete: '删除',
    cancel: '取消',
    confirm: '确认',
    save: '保存更改',
    saved: '已保存',
    delete: '删除',
    rename: '重命名',
    move: '移动目录',
    download: '下载',
    openOriginal: '打开原图',
    noFiles: '当前目录暂无文件',
    noFilesHint: '前往上传页拖入图片，或切换目录查看',
    goUpload: '去上传',
    authCodeTitle: '访问验证',
    authCodeSubtitle: '请输入上传认证码以继续使用图床',
    authCodePlaceholder: '输入认证码',
    adminLoginTitle: '管理员登录',
    adminLoginSubtitle: '登录以管理文件、渠道配置与安全策略',
    username: '用户名',
    password: '密码',
    enter: '进入',
    switchToAdmin: '前往管理端登录',
    switchToUser: '返回用户上传页',
    overview: '概览与索引',
    pageSettings: '网页外观',
    storageSettings: '存储渠道',
    securitySettings: '安全与访问',
    apiTokens: 'API Tokens',
    otherSettings: '其他设置',
    totalFiles: '文件总数',
    totalSize: '总占用空间',
    directories: '目录数量',
    expiredPending: '待清理过期',
    cleanupNow: '立即清理',
    mergeOps: '合并挂起操作',
    createToken: '新建 Token',
    publicGalleryEmpty: '当前公开目录为空或未开启公开画廊',
  },
  en: {
    upload: 'Upload',
    gallery: 'Library',
    settings: 'Settings',
    browse: 'Gallery',
    signIn: 'Sign in',
    adminLogin: 'Admin',
    signOut: 'Sign out',
    uploadHeadline: 'Aizai ImgBed',
    uploadSubtitle: 'Drop, paste, or select files for instant direct links and embeds',
    dropTitle: 'Drop files here, or click to browse',
    dropHint: 'Supports Ctrl+V paste (images & URLs), batch & folder upload',
    selectFiles: 'Select Files',
    selectFolder: 'Folder',
    importUrl: 'From URL',
    folder: 'Folder',
    folderPlaceholder: 'Root (optional)',
    channel: 'Channel',
    naming: 'Naming',
    namingDefault: 'Default',
    namingOrigin: 'Original',
    namingShort: 'Short ID',
    namingIndex: 'Prefix only',
    options: 'Options',
    convertWebp: 'Convert to WebP',
    clientCompress: 'Compress large images',
    autoRetry: 'Auto-retry channels',
    expiry: 'Expiry',
    queueTitle: 'Uploads',
    copyAll: 'Copy All',
    clearQueue: 'Clear',
    copied: 'Copied',
    copyFailed: 'Copy failed',
    allFiles: 'All Files',
    images: 'Images',
    videos: 'Videos',
    audio: 'Audio',
    others: 'Others',
    whitelisted: 'Whitelisted',
    blocked: 'Blocked',
    searchPlaceholder: 'Search filename or #tag…',
    recursive: 'Subfolders',
    rebuildIndex: 'Rebuild Index',
    refresh: 'Refresh',
    selected: 'Selected',
    batchCopy: 'Copy Links',
    batchMove: 'Move',
    batchDelete: 'Delete',
    cancel: 'Cancel',
    confirm: 'Confirm',
    save: 'Save Changes',
    saved: 'Saved',
    delete: 'Delete',
    rename: 'Rename',
    move: 'Move',
    download: 'Download',
    openOriginal: 'Open Original',
    noFiles: 'No files in this directory',
    noFilesHint: 'Upload new media or browse another directory',
    goUpload: 'Upload Files',
    authCodeTitle: 'Access Required',
    authCodeSubtitle: 'Enter your upload passcode to continue',
    authCodePlaceholder: 'Passcode',
    adminLoginTitle: 'Admin Console',
    adminLoginSubtitle: 'Sign in to manage assets, storage channels, and security',
    username: 'Username',
    password: 'Password',
    enter: 'Continue',
    switchToAdmin: 'Admin Console',
    switchToUser: 'Back to Upload',
    overview: 'Overview',
    pageSettings: 'Appearance',
    storageSettings: 'Storage',
    securitySettings: 'Security',
    apiTokens: 'API Tokens',
    otherSettings: 'Others',
    totalFiles: 'Total Files',
    totalSize: 'Storage Used',
    directories: 'Directories',
    expiredPending: 'Expired Pending',
    cleanupNow: 'Clean Up',
    mergeOps: 'Merge Ops',
    createToken: 'New Token',
    publicGalleryEmpty: 'This gallery is empty or public browsing is disabled',
  },
};

interface I18nCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string) => string;
}

const I18nContext = createContext<I18nCtx>({
  lang: 'zh-CN',
  setLang: () => {},
  t: (k) => k,
});

export function I18nProvider({ children, defaultLang }: { children: React.ReactNode; defaultLang?: Lang }) {
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = localStorage.getItem('imgbed_lang');
    if (saved === 'en' || saved === 'zh-CN') return saved;
    return defaultLang || 'zh-CN';
  });

  useEffect(() => {
    const saved = localStorage.getItem('imgbed_lang');
    if (!saved && defaultLang) setLangState(defaultLang);
  }, [defaultLang]);

  const setLang = (l: Lang) => {
    setLangState(l);
    localStorage.setItem('imgbed_lang', l);
  };

  const t = (key: string) => dict[lang]?.[key] || dict['zh-CN']?.[key] || key;

  return <I18nContext.Provider value={{ lang, setLang, t }}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
