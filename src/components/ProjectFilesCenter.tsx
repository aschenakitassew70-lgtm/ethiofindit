import {
  Activity,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Database,
  Download,
  Eye,
  File as FileIcon,
  FileCode,
  FileImage,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  Globe,
  HardDrive,
  Lock,
  Move,
  Pencil,
  RefreshCw,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MarketplaceUser } from '../types/marketplace';

interface ProjectFilesCenterProps {
  user: MarketplaceUser | null;
  authToken: string | null;
  onOpenAuth: () => void;
  onBackToMarketplace: () => void;
  onNotify: (msg: string) => void;
}

interface PfFolder {
  id: number;
  name: string;
  parent_id: number | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

interface PfFile {
  id: number;
  original_name: string;
  folder_id: number | null;
  mime_type: string;
  extension: string;
  size_bytes: number;
  sha256: string;
  is_admin_private: number;
  uploaded_by: string;
  created_at: string;
  updated_at: string;
}

interface SourceNode {
  name: string;
  path: string;
  type: 'dir' | 'file';
  size?: number;
  mtime?: string;
  extension?: string;
  children?: SourceNode[];
}

interface SourceFilePayload {
  path: string;
  name: string;
  extension: string;
  sizeBytes: number;
  mtime: string;
  lines: number;
  redacted: boolean;
  content: string;
}

interface ProjectStatusPayload {
  checkedAt: string;
  deployment: {
    environment: string;
    serviceName: string | null;
    nodeVersion: string;
    uptimeSeconds: number;
    memoryMb: number;
    buildPresent: boolean;
    lastBuildAt: string | null;
  };
  domain: {
    primary: string;
    secondary: string;
    latestCheck: {
      connection_status?: string;
      ssl_status?: string;
      ssl_expires_at?: string;
      checked_at?: string;
    } | null;
  };
  firebase: {
    configured: boolean;
    projectId: string | null;
    firestoreDatabaseId: string | null;
    authDomain: string | null;
    storageBucket: string | null;
  };
  databases: {
    count: number;
    allHealthy: boolean;
    items: Array<{ name: string; sizeBytes: number; mtime: string; status: string }>;
  };
  storage: {
    privateFiles: number;
    privateFolders: number;
    privateBytes: number;
    productUploadsCount: number;
  };
  source: {
    totalFiles: number;
    totalDirs: number;
    latestUpdates: Array<{ path: string; name: string; mtime: string; size: number }>;
  };
  diagnostics: Array<{ level: 'ok' | 'warn'; message: string }>;
}

interface ActivityPayload {
  events: Array<{
    id: number;
    action: string;
    target_type: string;
    target_name: string;
    details: string;
    actor_email: string;
    created_at: string;
  }>;
  recentProductImages: Array<{ name: string; sizeBytes: number; mtime: string; url: string }>;
}

type ActiveSection = 'files' | 'source' | 'status' | 'activity';

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const normalized = iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatUptime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${sec % 60}s`;
}

function fileIcon(ext: string) {
  const lower = (ext || '').toLowerCase();
  if (/\.(png|jpe?g|webp|gif)$/.test(lower)) return FileImage;
  if (/\.(ts|tsx|js|jsx|mjs|cjs|css|json|html|xml|rules|yml|yaml)$/.test(lower)) return FileCode;
  if (/\.(pdf|txt|md|csv|doc|docx)$/.test(lower)) return FileText;
  return FileIcon;
}

export function ProjectFilesCenter({
  user,
  authToken,
  onOpenAuth,
  onBackToMarketplace,
  onNotify,
}: ProjectFilesCenterProps) {
  const isAdmin = Boolean(user && user.role === 'admin' && authToken);
  const [section, setSection] = useState<ActiveSection>('files');

  // Private Files Explorer State
  const [folders, setFolders] = useState<PfFolder[]>([]);
  const [files, setFiles] = useState<PfFile[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<'root' | 'all' | number>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [storageStats, setStorageStats] = useState({ totalFiles: 0, totalBytes: 0, totalFolders: 0, maxUploadBytes: 10 * 1024 * 1024 });
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [renameTarget, setRenameTarget] = useState<{ type: 'file' | 'folder'; id: number; name: string } | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [moveTarget, setMoveTarget] = useState<{ type: 'file' | 'folder'; id: number; name: string; currentFolderId: number | null } | null>(null);
  const [moveDest, setMoveDest] = useState<string>('root');
  const [previewFile, setPreviewFile] = useState<{ file: PfFile; blobUrl?: string; textContent?: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Project Source State
  const [sourceTree, setSourceTree] = useState<SourceNode[]>([]);
  const [sourceStats, setSourceStats] = useState<{ totalFiles: number; totalDirs: number } | null>(null);
  const [sourceSearch, setSourceSearch] = useState('');
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(() => new Set(['src', 'src/components', 'src/server']));
  const [activeSource, setActiveSource] = useState<SourceFilePayload | null>(null);
  const [loadingSource, setLoadingSource] = useState(false);
  const [copiedSource, setCopiedSource] = useState(false);
  const [excludedPatterns, setExcludedPatterns] = useState<string[]>([]);

  // Live Status & Activity State
  const [statusData, setStatusData] = useState<ProjectStatusPayload | null>(null);
  const [activityData, setActivityData] = useState<ActivityPayload | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);

  const authHeaders = useMemo<Record<string, string>>(() => {
    const headers: Record<string, string> = {};
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    return headers;
  }, [authToken]);

  const loadFiles = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingFiles(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) {
        params.set('q', searchQuery.trim());
      } else {
        params.set('folderId', String(selectedFolderId));
      }
      const res = await fetch(`/api/admin/project-files/browse?${params.toString()}`, {
        headers: authHeaders,
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        onNotify(d.error || 'Could not load project files.');
        return;
      }
      const data = await res.json();
      setFolders(data.folders || []);
      setFiles(data.files || []);
      if (data.storage) setStorageStats(data.storage);
    } finally {
      setLoadingFiles(false);
    }
  }, [isAdmin, searchQuery, selectedFolderId, authHeaders, onNotify]);

  const loadSourceTree = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingSource(true);
    try {
      const res = await fetch('/api/admin/project-files/source-tree', { headers: authHeaders });
      if (!res.ok) return;
      const data = await res.json();
      setSourceTree(data.tree || []);
      setSourceStats(data.stats || null);
      setExcludedPatterns(data.excludedPatterns || []);
    } finally {
      setLoadingSource(false);
    }
  }, [isAdmin, authHeaders]);

  const loadStatus = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingStatus(true);
    try {
      const [statusRes, actRes] = await Promise.all([
        fetch('/api/admin/project-files/status', { headers: authHeaders }),
        fetch('/api/admin/project-files/activity', { headers: authHeaders }),
      ]);
      if (statusRes.ok) setStatusData(await statusRes.json());
      if (actRes.ok) setActivityData(await actRes.json());
    } finally {
      setLoadingStatus(false);
    }
  }, [isAdmin, authHeaders]);

  useEffect(() => {
    if (!isAdmin) return;
    if (section === 'files') loadFiles();
    if (section === 'source' && sourceTree.length === 0) loadSourceTree();
    if (section === 'status' || section === 'activity') loadStatus();
  }, [isAdmin, section, loadFiles, loadSourceTree, loadStatus, sourceTree.length]);

  useEffect(() => {
    return () => {
      if (previewFile?.blobUrl) URL.revokeObjectURL(previewFile.blobUrl);
    };
  }, [previewFile]);

  async function handleCreateFolder() {
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    const res = await fetch('/api/admin/project-files/folders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({
        name: trimmed,
        parentId: typeof selectedFolderId === 'number' ? selectedFolderId : null,
      }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      onNotify(d.error || 'Could not create folder.');
      return;
    }
    setNewFolderName('');
    setNewFolderOpen(false);
    onNotify(`Folder "${d.folder?.name || trimmed}" created.`);
    loadFiles();
  }

  async function handleUploadFiles(list: FileList | null) {
    if (!list || list.length === 0) return;
    setUploading(true);
    let okCount = 0;
    try {
      for (const file of Array.from(list)) {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Read failed'));
          reader.readAsDataURL(file);
        });
        const res = await fetch('/api/admin/project-files/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders },
          body: JSON.stringify({
            fileName: file.name,
            contentBase64: base64,
            folderId: typeof selectedFolderId === 'number' ? selectedFolderId : null,
          }),
        });
        const d = await res.json().catch(() => ({}));
        if (!res.ok) {
          onNotify(d.error || `Failed to upload ${file.name}.`);
        } else {
          okCount += 1;
        }
      }
      if (okCount > 0) {
        onNotify(`Uploaded ${okCount} ${okCount === 1 ? 'file' : 'files'} to private storage.`);
        loadFiles();
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleConfirmRename() {
    if (!renameTarget || !renameDraft.trim()) return;
    const url =
      renameTarget.type === 'folder'
        ? `/api/admin/project-files/folders/${renameTarget.id}`
        : `/api/admin/project-files/files/${renameTarget.id}`;
    const res = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ name: renameDraft.trim() }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      onNotify(d.error || 'Rename failed.');
      return;
    }
    setRenameTarget(null);
    setRenameDraft('');
    onNotify('Renamed successfully.');
    loadFiles();
  }

  async function handleConfirmMove() {
    if (!moveTarget) return;
    const url =
      moveTarget.type === 'folder'
        ? `/api/admin/project-files/folders/${moveTarget.id}`
        : `/api/admin/project-files/files/${moveTarget.id}`;
    const body =
      moveTarget.type === 'folder'
        ? { parentId: moveDest === 'root' ? null : Number(moveDest) }
        : { folderId: moveDest === 'root' ? null : Number(moveDest) };
    const res = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify(body),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      onNotify(d.error || 'Move failed.');
      return;
    }
    setMoveTarget(null);
    onNotify('Moved successfully.');
    loadFiles();
  }

  async function handleDeleteFile(file: PfFile) {
    const res = await fetch(`/api/admin/project-files/files/${file.id}`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    if (!res.ok) {
      onNotify('Could not delete file.');
      return;
    }
    if (previewFile?.file.id === file.id) setPreviewFile(null);
    onNotify(`Deleted "${file.original_name}".`);
    loadFiles();
  }

  async function handleDeleteFolder(folder: PfFolder) {
    const res = await fetch(`/api/admin/project-files/folders/${folder.id}`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    if (!res.ok) {
      onNotify('Could not delete folder.');
      return;
    }
    if (selectedFolderId === folder.id) setSelectedFolderId('all');
    onNotify(`Removed folder "${folder.name}" (files kept in Root).`);
    loadFiles();
  }

  async function handlePreviewFile(file: PfFile) {
    const res = await fetch(`/api/admin/project-files/files/${file.id}/content`, {
      headers: authHeaders,
    });
    if (!res.ok) {
      onNotify('Could not load file preview.');
      return;
    }
    if (file.mime_type.startsWith('text/') || file.mime_type.includes('json') || file.mime_type.includes('csv')) {
      const text = await res.text();
      setPreviewFile({ file, textContent: text });
    } else {
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      setPreviewFile({ file, blobUrl });
    }
  }

  async function handleDownloadFile(file: PfFile) {
    const res = await fetch(`/api/admin/project-files/files/${file.id}/content?download=1`, {
      headers: authHeaders,
    });
    if (!res.ok) {
      onNotify('Download failed.');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.original_name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function handleOpenSourceFile(filePath: string) {
    const res = await fetch(`/api/admin/project-files/source-file?path=${encodeURIComponent(filePath)}`, {
      headers: authHeaders,
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      onNotify(d.error || 'Could not preview source file.');
      return;
    }
    setActiveSource(d as SourceFilePayload);
  }

  const toggleDir = (dirPath: string) => {
    setExpandedDirs((prev) => {
      const next = new Set(prev);
      if (next.has(dirPath)) next.delete(dirPath);
      else next.add(dirPath);
      return next;
    });
  };

  function filterSourceNodes(nodes: SourceNode[], q: string): SourceNode[] {
    if (!q.trim()) return nodes;
    const term = q.trim().toLowerCase();
    const out: SourceNode[] = [];
    for (const n of nodes) {
      if (n.type === 'file') {
        if (n.path.toLowerCase().includes(term) || n.name.toLowerCase().includes(term)) out.push(n);
      } else {
        const filteredKids = filterSourceNodes(n.children || [], term);
        if (filteredKids.length > 0 || n.name.toLowerCase().includes(term)) {
          out.push({ ...n, children: filteredKids });
        }
      }
    }
    return out;
  }

  const displayedSourceTree = useMemo(
    () => filterSourceNodes(sourceTree, sourceSearch),
    [sourceTree, sourceSearch]
  );

  function renderTree(nodes: SourceNode[], depth = 0) {
    return nodes.map((node) => {
      if (node.type === 'dir') {
        const isOpen = sourceSearch.trim().length > 0 || expandedDirs.has(node.path);
        return (
          <div key={node.path}>
            <button
              type="button"
              onClick={() => toggleDir(node.path)}
              style={{ paddingLeft: `${8 + depth * 12}px` }}
              className="w-full py-1.5 pr-2 flex items-center gap-1.5 text-left text-xs font-medium text-[#161A18] dark:text-[#E4DED2] hover:bg-[#EFEAE0] dark:hover:bg-[#1C2A23] rounded-md cursor-pointer"
            >
              {isOpen ? (
                <ChevronDown className="w-3.5 h-3.5 shrink-0 text-[#6B736E]" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#6B736E]" />
              )}
              {isOpen ? (
                <FolderOpen className="w-3.5 h-3.5 shrink-0 text-[#C59B38]" />
              ) : (
                <Folder className="w-3.5 h-3.5 shrink-0 text-[#C59B38]" />
              )}
              <span className="truncate">{node.name}</span>
            </button>
            {isOpen && node.children && <div>{renderTree(node.children, depth + 1)}</div>}
          </div>
        );
      }

      const Icon = fileIcon(node.extension || '');
      const active = activeSource?.path === node.path;
      return (
        <button
          key={node.path}
          type="button"
          onClick={() => handleOpenSourceFile(node.path)}
          style={{ paddingLeft: `${22 + depth * 12}px` }}
          className={`w-full py-1.5 pr-2 flex items-center gap-1.5 text-left text-xs rounded-md cursor-pointer transition-colors ${
            active
              ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] font-semibold'
              : 'text-[#424B45] dark:text-[#B5C4BC] hover:bg-[#EFEAE0] dark:hover:bg-[#1C2A23]'
          }`}
        >
          <Icon className="w-3.5 h-3.5 shrink-0 opacity-80" />
          <span className="truncate flex-1">{node.name}</span>
        </button>
      );
    });
  }

  // Strict admin-only gate
  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto my-12 px-4">
        <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-8 text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-[#0F291E] text-[#E2BC5B] flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#0F291E] dark:text-[#FAF8F3]">
            PROJECT FILES — Administrator Only
          </h1>
          <p className="text-sm text-[#5A635D] dark:text-[#A3B1A8]">
            {user
              ? 'Source code, private documents, and live deployment diagnostics are restricted strictly to authenticated FINDIT ETHIO administrators.'
              : 'Sign in with your administrator account to access Project Files, source browser, live diagnostics, and activity logs.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {!user && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-5 py-2.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] text-sm font-semibold hover:opacity-95 cursor-pointer"
              >
                Sign In as Administrator
              </button>
            )}
            <button
              type="button"
              onClick={onBackToMarketplace}
              className="px-5 py-2.5 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] text-sm font-medium text-[#161A18] dark:text-[#FAF8F3] hover:bg-[#F3EFE6] dark:hover:bg-[#1B2621] cursor-pointer"
            >
              Back to Marketplace
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-5 space-y-5">
      {/* Header */}
      <div className="bg-[#0F291E] text-[#FAF8F3] rounded-2xl p-4 sm:p-5 border border-[#C59B38]/35 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#E2BC5B]">
            <Lock className="w-3.5 h-3.5" />
            <span>Admin-Only Workspace · ethiofindit.com · {user?.email}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Project Files &amp; Workspace Center
          </h1>
          <p className="text-xs sm:text-sm text-[#C8D4CD]">
            Manage persistent private files, browse actual application source code, inspect live deployment health, and monitor real activity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (section === 'files') loadFiles();
              else if (section === 'source') loadSourceTree();
              else loadStatus();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C59B38] hover:bg-[#D5AB47] text-[#0B110E] text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{uploading ? 'Uploading...' : 'Upload Files'}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => handleUploadFiles(e.target.files)}
          />
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-[#EFEAE0] dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl overflow-x-auto">
        {(
          [
            ['files', 'Project Files', HardDrive],
            ['source', 'Project Source', Code2],
            ['status', 'Live Project Status', Server],
            ['activity', 'Live Activity', Activity],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSection(id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              section === id
                ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] shadow-xs'
                : 'text-[#4D5550] dark:text-[#A9B4AD] hover:text-[#0F291E] dark:hover:text-white'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* ================================================================= */}
      {/* TAB 1: PRIVATE PERSISTENT FILES & FOLDER MANAGER                  */}
      {/* ================================================================= */}
      {section === 'files' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Folder Sidebar */}
          <aside className="lg:col-span-3 bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-3 space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-bold uppercase tracking-wider text-[#5A635D] dark:text-[#98A69D]">
                Folders
              </span>
              <button
                type="button"
                onClick={() => setNewFolderOpen((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F291E] dark:text-[#E2BC5B] hover:underline cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>New</span>
              </button>
            </div>

            {newFolderOpen && (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreateFolder();
                  }}
                  placeholder="Folder name..."
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg bg-[#FAF8F3] dark:bg-[#0B110E] border border-[#DDD5C4] dark:border-[#24342C] outline-none"
                />
                <button
                  type="button"
                  onClick={handleCreateFolder}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] text-xs font-semibold cursor-pointer"
                >
                  Add
                </button>
              </div>
            )}

            <div className="space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedFolderId('all');
                }}
                className={`w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center justify-between cursor-pointer ${
                  selectedFolderId === 'all' && !searchQuery
                    ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] font-semibold'
                    : 'hover:bg-[#EFEAE0] dark:hover:bg-[#1C2A23]'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <HardDrive className="w-3.5 h-3.5" />
                  <span>All Files</span>
                </span>
                <span className="font-mono text-[10px] opacity-80">{storageStats.totalFiles}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedFolderId('root');
                }}
                className={`w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center justify-between cursor-pointer ${
                  selectedFolderId === 'root' && !searchQuery
                    ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] font-semibold'
                    : 'hover:bg-[#EFEAE0] dark:hover:bg-[#1C2A23]'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Folder className="w-3.5 h-3.5 text-[#C59B38]" />
                  <span>Root (Unfiled)</span>
                </span>
              </button>

              {folders.map((folder) => (
                <div key={folder.id} className="group flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedFolderId(folder.id);
                    }}
                    className={`flex-1 min-w-0 px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-2 text-left cursor-pointer ${
                      selectedFolderId === folder.id && !searchQuery
                        ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] font-semibold'
                        : 'hover:bg-[#EFEAE0] dark:hover:bg-[#1C2A23]'
                    }`}
                  >
                    <Folder className="w-3.5 h-3.5 shrink-0 text-[#C59B38]" />
                    <span className="truncate">{folder.name}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRenameTarget({ type: 'folder', id: folder.id, name: folder.name });
                      setRenameDraft(folder.name);
                    }}
                    title="Rename folder"
                    className="p-1 rounded text-[#78827C] hover:text-[#0F291E] dark:hover:text-[#E2BC5B] cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteFolder(folder)}
                    title="Delete folder (files kept in root)"
                    className="p-1 rounded text-[#78827C] hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-[#EAE4D8] dark:border-[#24342C] text-[10px] font-mono text-[#6B736E] dark:text-[#98A69D] space-y-0.5 px-1">
              <p>Stored: {formatBytes(storageStats.totalBytes)}</p>
              <p>Limit: {formatBytes(storageStats.maxUploadBytes)} / file</p>
              <p className="text-emerald-700 dark:text-emerald-400">Private admin-only disk</p>
            </div>
          </aside>

          {/* Main File Table & Upload Dropzone */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleUploadFiles(e.dataTransfer.files);
            }}
            className="lg:col-span-9 bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl overflow-hidden"
          >
            {/* Search & Action Bar */}
            <div className="p-3 sm:p-4 border-b border-[#EAE4D8] dark:border-[#24342C] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="relative flex-1 max-w-md">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#78827C]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search uploaded files & formats..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-[#FAF8F3] dark:bg-[#0B110E] border border-[#DDD5C4] dark:border-[#24342C] outline-none"
                />
              </div>

              <div className="flex items-center gap-2 text-xs text-[#5A635D] dark:text-[#A3B1A8]">
                <span className="truncate font-medium">
                  {searchQuery
                    ? `Search results (${files.length})`
                    : selectedFolderId === 'all'
                      ? `All files (${files.length})`
                      : selectedFolderId === 'root'
                        ? `Root (${files.length})`
                        : folders.find((f) => f.id === selectedFolderId)?.name || 'Folder'}
                </span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] text-[11px] font-semibold cursor-pointer shrink-0"
                >
                  <Upload className="w-3 h-3" />
                  <span>Add File</span>
                </button>
              </div>
            </div>

            {loadingFiles ? (
              <div className="p-10 text-center text-xs text-[#6B736E]">Loading project files...</div>
            ) : files.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#F3EFE6] dark:bg-[#1C2A23] flex items-center justify-center mx-auto text-[#9E7823]">
                  <Upload className="w-5 h-5" />
                </div>
                <p className="text-sm font-semibold text-[#0F291E] dark:text-[#FAF8F3]">
                  No files in this folder yet
                </p>
                <p className="text-xs text-[#5A635D] dark:text-[#A3B1A8] max-w-sm mx-auto">
                  Drag and drop images, PDFs, spreadsheets, documents, or JSON reports here—or click Upload Files to save them permanently to private admin storage.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF8F3] dark:bg-[#0E1612] text-[#5A635D] dark:text-[#98A69D] border-b border-[#EAE4D8] dark:border-[#24342C]">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">Name</th>
                      <th className="py-2.5 px-3 font-semibold hidden sm:table-cell">Format</th>
                      <th className="py-2.5 px-3 font-semibold hidden md:table-cell">Size</th>
                      <th className="py-2.5 px-3 font-semibold hidden lg:table-cell">Last Modified</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EBE0] dark:divide-[#1E2B24]">
                    {files.map((file) => {
                      const Icon = fileIcon(file.extension);
                      return (
                        <tr key={file.id} className="hover:bg-[#FAF8F3] dark:hover:bg-[#18221D]">
                          <td className="py-2.5 px-4">
                            <button
                              type="button"
                              onClick={() => handlePreviewFile(file)}
                              className="inline-flex items-center gap-2 font-medium text-[#161A18] dark:text-[#FAF8F3] hover:text-[#0F291E] dark:hover:text-[#E2BC5B] text-left cursor-pointer"
                            >
                              <Icon className="w-4 h-4 shrink-0 text-[#9E7823] dark:text-[#E2BC5B]" />
                              <span className="truncate max-w-[180px] sm:max-w-[260px]">{file.original_name}</span>
                            </button>
                          </td>
                          <td className="py-2.5 px-3 font-mono uppercase text-[10px] text-[#5A635D] dark:text-[#A3B1A8] hidden sm:table-cell">
                            {file.extension.replace('.', '') || 'file'}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] tabular-nums hidden md:table-cell">
                            {formatBytes(file.size_bytes)}
                          </td>
                          <td className="py-2.5 px-3 text-[11px] text-[#5A635D] dark:text-[#A3B1A8] hidden lg:table-cell">
                            {formatDate(file.updated_at)}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => handlePreviewFile(file)}
                                title="Preview"
                                className="p-1.5 rounded-lg hover:bg-[#EFEAE0] dark:hover:bg-[#24342C] cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDownloadFile(file)}
                                title="Download"
                                className="p-1.5 rounded-lg hover:bg-[#EFEAE0] dark:hover:bg-[#24342C] cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRenameTarget({ type: 'file', id: file.id, name: file.original_name });
                                  setRenameDraft(file.original_name);
                                }}
                                title="Rename"
                                className="p-1.5 rounded-lg hover:bg-[#EFEAE0] dark:hover:bg-[#24342C] cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setMoveTarget({ type: 'file', id: file.id, name: file.original_name, currentFolderId: file.folder_id });
                                  setMoveDest(file.folder_id ? String(file.folder_id) : 'root');
                                }}
                                title="Move to folder"
                                className="p-1.5 rounded-lg hover:bg-[#EFEAE0] dark:hover:bg-[#24342C] cursor-pointer"
                              >
                                <Move className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteFile(file)}
                                title="Delete"
                                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: PROJECT SOURCE (Actual Repository Files, Secret-Protected) */}
      {/* ================================================================= */}
      {section === 'source' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <aside className="lg:col-span-4 xl:col-span-3 bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-3 space-y-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#78827C]" />
              <input
                type="text"
                value={sourceSearch}
                onChange={(e) => setSourceSearch(e.target.value)}
                placeholder="Filter source files..."
                className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg bg-[#FAF8F3] dark:bg-[#0B110E] border border-[#DDD5C4] dark:border-[#24342C] outline-none"
              />
            </div>

            <div className="max-h-[520px] overflow-y-auto pr-1 space-y-0.5">
              {loadingSource ? (
                <p className="text-xs text-[#6B736E] p-3">Reading workspace source tree...</p>
              ) : (
                renderTree(displayedSourceTree)
              )}
            </div>

            <div className="pt-2 border-t border-[#EAE4D8] dark:border-[#24342C] text-[10px] text-[#6B736E] dark:text-[#98A69D] space-y-1">
              <p className="font-mono font-semibold">
                {sourceStats ? `${sourceStats.totalFiles} source files · ${sourceStats.totalDirs} folders` : 'Loading...'}
              </p>
              <p className="text-emerald-700 dark:text-emerald-400">
                Protected exclusions: {excludedPatterns.slice(0, 5).join(', ')}
              </p>
            </div>
          </aside>

          <div className="lg:col-span-8 xl:col-span-9 bg-[#0C1410] text-[#E4DED2] border border-[#24342C] rounded-2xl overflow-hidden min-h-[460px] flex flex-col">
            {activeSource ? (
              <>
                <div className="px-4 py-3 bg-[#101C16] border-b border-[#24342C] flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-bold text-[#E2BC5B] truncate">{activeSource.path}</p>
                    <p className="text-[10px] font-mono text-[#9CB0A5]">
                      {activeSource.lines} lines · {formatBytes(activeSource.sizeBytes)} · Updated {formatDate(activeSource.mtime)}
                      {activeSource.redacted && ' · Sensitive literals redacted'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(activeSource.content).catch(() => {});
                      setCopiedSource(true);
                      setTimeout(() => setCopiedSource(false), 1800);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold cursor-pointer"
                  >
                    {copiedSource ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedSource ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <div className="flex-1 overflow-auto max-h-[560px]">
                  <pre className="p-4 text-[11px] sm:text-xs font-mono leading-relaxed whitespace-pre text-[#DCE6E0]">
                    {activeSource.content}
                  </pre>
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-2">
                <Code2 className="w-8 h-8 text-[#C59B38]" />
                <p className="text-sm font-semibold text-[#FAF8F3]">Select any real source file to inspect</p>
                <p className="text-xs text-[#9CB0A5] max-w-md">
                  Displays actual React components, TypeScript files, CSS, configuration files, and server code from your authorized workspace. Environment secrets, keys, and raw databases are always excluded.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: LIVE PROJECT STATUS                                        */}
      {/* ================================================================= */}
      {section === 'status' && (
        <div className="space-y-4">
          {loadingStatus && !statusData ? (
            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-8 text-center text-xs text-[#6B736E]">
              Checking live runtime, databases, domain, and build diagnostics...
            </div>
          ) : statusData ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl p-4 space-y-1">
                  <p className="text-[11px] font-semibold uppercase text-[#5A635D] dark:text-[#98A69D] flex items-center gap-1.5">
                    <Server className="w-3.5 h-3.5 text-[#C59B38]" />
                    <span>Deployment</span>
                  </p>
                  <p className="text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                    {statusData.deployment.environment}
                  </p>
                  <p className="text-[11px] font-mono text-[#6B736E] dark:text-[#A3B1A8]">
                    Node {statusData.deployment.nodeVersion} · Up {formatUptime(statusData.deployment.uptimeSeconds)} · {statusData.deployment.memoryMb} MB
                  </p>
                </div>

                <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl p-4 space-y-1">
                  <p className="text-[11px] font-semibold uppercase text-[#5A635D] dark:text-[#98A69D] flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Custom Domain</span>
                  </p>
                  <p className="text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3]">ethiofindit.com</p>
                  <p className="text-[11px] text-[#6B736E] dark:text-[#A3B1A8]">
                    SSL: {String(statusData.domain.latestCheck?.ssl_status || 'Check Domain Control')}
                  </p>
                </div>

                <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl p-4 space-y-1">
                  <p className="text-[11px] font-semibold uppercase text-[#5A635D] dark:text-[#98A69D] flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Databases</span>
                  </p>
                  <p className={`text-sm font-bold ${statusData.databases.allHealthy ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700'}`}>
                    {statusData.databases.count} DBs · {statusData.databases.allHealthy ? 'All Healthy' : 'Check Needed'}
                  </p>
                  <p className="text-[11px] font-mono text-[#6B736E] dark:text-[#A3B1A8]">
                    Last build: {formatDate(statusData.deployment.lastBuildAt)}
                  </p>
                </div>

                <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl p-4 space-y-1">
                  <p className="text-[11px] font-semibold uppercase text-[#5A635D] dark:text-[#98A69D] flex items-center gap-1.5">
                    <HardDrive className="w-3.5 h-3.5 text-[#C59B38]" />
                    <span>Storage &amp; Firebase</span>
                  </p>
                  <p className="text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                    {statusData.firebase.configured ? statusData.firebase.projectId : 'Not configured'}
                  </p>
                  <p className="text-[11px] font-mono text-[#6B736E] dark:text-[#A3B1A8]">
                    {statusData.storage.privateFiles} private · {statusData.storage.productUploadsCount} uploads
                  </p>
                </div>
              </div>

              {/* Diagnostics */}
              <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-4 sm:p-5 space-y-2.5">
                <h2 className="font-display text-base font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                  Build &amp; System Diagnostics
                </h2>
                <div className="space-y-1.5">
                  {statusData.diagnostics.map((d, idx) => (
                    <div key={idx} className="flex items-start gap-2 text-xs">
                      {d.level === 'ok' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      )}
                      <span className="text-[#424B45] dark:text-[#D4DED8]">{d.message}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Database Table */}
                <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#EAE4D8] dark:border-[#24342C] font-display text-sm font-bold">
                    SQLite Database Health ({statusData.databases.count})
                  </div>
                  <div className="divide-y divide-[#F0EBE0] dark:divide-[#1E2B24] max-h-72 overflow-y-auto">
                    {statusData.databases.items.map((db) => (
                      <div key={db.name} className="px-4 py-2 flex items-center justify-between text-xs gap-2">
                        <span className="font-mono truncate">{db.name}</span>
                        <span className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-[10px] text-[#6B736E]">{formatBytes(db.sizeBytes)}</span>
                          <span className={`font-semibold ${db.status === 'ok' ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700'}`}>
                            {db.status}
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Latest Modified Source Files */}
                <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#EAE4D8] dark:border-[#24342C] font-display text-sm font-bold">
                    Latest Project Updates ({statusData.source.totalFiles} source files)
                  </div>
                  <div className="divide-y divide-[#F0EBE0] dark:divide-[#1E2B24] max-h-72 overflow-y-auto">
                    {statusData.source.latestUpdates.map((item) => (
                      <button
                        key={item.path}
                        type="button"
                        onClick={() => {
                          setSection('source');
                          handleOpenSourceFile(item.path);
                        }}
                        className="w-full px-4 py-2 flex items-center justify-between text-xs hover:bg-[#FAF8F3] dark:hover:bg-[#18221D] text-left gap-2 cursor-pointer"
                      >
                        <span className="font-mono truncate">{item.path}</span>
                        <span className="inline-flex items-center gap-1 text-[10px] text-[#6B736E] shrink-0">
                          <span>{formatDate(item.mtime)}</span>
                          <ArrowRight className="w-3 h-3" />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: LIVE ACTIVITY                                              */}
      {/* ================================================================= */}
      {section === 'activity' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#EAE4D8] dark:border-[#24342C] font-display text-sm font-bold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#C59B38]" />
              <span>Admin File &amp; System Events</span>
            </div>
            <div className="divide-y divide-[#F0EBE0] dark:divide-[#1E2B24] max-h-[480px] overflow-y-auto">
              {(activityData?.events || []).map((ev) => (
                <div key={ev.id} className="px-4 py-2.5 text-xs space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#0F291E] dark:text-[#FAF8F3]">{ev.target_name}</span>
                    <span className="font-mono text-[10px] text-[#6B736E] shrink-0">{formatDate(ev.created_at)}</span>
                  </div>
                  <p className="text-[11px] text-[#5A635D] dark:text-[#A3B1A8]">
                    {ev.action.replace(/_/g, ' ')} · {ev.details} · {ev.actor_email}
                  </p>
                </div>
              ))}
              {(!activityData || activityData.events.length === 0) && (
                <p className="p-6 text-xs text-[#6B736E] text-center">No activity events recorded yet.</p>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#EAE4D8] dark:border-[#24342C] font-display text-sm font-bold flex items-center gap-2">
              <FileImage className="w-4 h-4 text-emerald-600" />
              <span>Recent Product Image Uploads</span>
            </div>
            <div className="divide-y divide-[#F0EBE0] dark:divide-[#1E2B24] max-h-[480px] overflow-y-auto">
              {(activityData?.recentProductImages || []).map((img) => (
                <div key={img.name} className="px-4 py-2 flex items-center gap-3 text-xs">
                  <img
                    src={img.url}
                    alt={img.name}
                    loading="lazy"
                    className="w-10 h-10 rounded-lg object-cover bg-[#F3EFE6] shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[11px] truncate text-[#161A18] dark:text-[#FAF8F3]">{img.name}</p>
                    <p className="text-[10px] text-[#6B736E]">
                      {formatBytes(img.sizeBytes)} · {formatDate(img.mtime)}
                    </p>
                  </div>
                </div>
              ))}
              {(!activityData || activityData.recentProductImages.length === 0) && (
                <p className="p-6 text-xs text-[#6B736E] text-center">No uploaded product images found in /uploads yet.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Rename Modal */}
      {renameTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 w-full max-w-sm space-y-3">
            <h3 className="font-display text-base font-bold">
              Rename {renameTarget.type === 'folder' ? 'Folder' : 'File'}
            </h3>
            <input
              type="text"
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleConfirmRename();
              }}
              className="w-full px-3 py-2 text-xs rounded-lg bg-[#FAF8F3] dark:bg-[#0B110E] border border-[#DDD5C4] dark:border-[#24342C] outline-none"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRenameTarget(null)} className="px-3 py-1.5 text-xs rounded-lg border border-[#DDD5C4] dark:border-[#24342C] cursor-pointer">
                Cancel
              </button>
              <button type="button" onClick={handleConfirmRename} className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] cursor-pointer">
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Move Modal */}
      {moveTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 w-full max-w-sm space-y-3">
            <h3 className="font-display text-base font-bold">Move &ldquo;{moveTarget.name}&rdquo;</h3>
            <select
              value={moveDest}
              onChange={(e) => setMoveDest(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg bg-[#FAF8F3] dark:bg-[#0B110E] border border-[#DDD5C4] dark:border-[#24342C] outline-none"
            >
              <option value="root">Root (Unfiled)</option>
              {folders.map((f) => (
                <option key={f.id} value={String(f.id)}>
                  {f.name}
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setMoveTarget(null)} className="px-3 py-1.5 text-xs rounded-lg border border-[#DDD5C4] dark:border-[#24342C] cursor-pointer">
                Cancel
              </button>
              <button type="button" onClick={handleConfirmMove} className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] cursor-pointer">
                Move Here
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewFile && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-[#EAE4D8] dark:border-[#24342C] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold truncate">{previewFile.file.original_name}</p>
                <p className="text-[10px] font-mono text-[#6B736E]">
                  {formatBytes(previewFile.file.size_bytes)} · {previewFile.file.mime_type}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDownloadFile(previewFile.file)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewFile(null)}
                  className="p-1.5 rounded-lg hover:bg-[#EFEAE0] dark:hover:bg-[#24342C] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-4 bg-[#FAF8F3] dark:bg-[#0B110E] flex items-center justify-center">
              {previewFile.textContent !== undefined ? (
                <pre className="w-full text-xs font-mono whitespace-pre-wrap break-words text-[#161A18] dark:text-[#E4DED2] self-start">
                  {previewFile.textContent}
                </pre>
              ) : previewFile.blobUrl && previewFile.file.mime_type.startsWith('image/') ? (
                <img
                  src={previewFile.blobUrl}
                  alt={previewFile.file.original_name}
                  className="max-h-[65vh] rounded-lg object-contain"
                />
              ) : previewFile.blobUrl && previewFile.file.mime_type === 'application/pdf' ? (
                <iframe
                  src={previewFile.blobUrl}
                  title={previewFile.file.original_name}
                  className="w-full h-[65vh] rounded-lg bg-white"
                />
              ) : (
                <div className="text-center space-y-2 py-8">
                  <FileIcon className="w-10 h-10 mx-auto text-[#9E7823]" />
                  <p className="text-xs text-[#5A635D] dark:text-[#A3B1A8]">
                    Inline preview is not available for this format. Use Download to open locally.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
