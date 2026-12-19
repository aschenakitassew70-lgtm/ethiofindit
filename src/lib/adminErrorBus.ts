export interface AdminWriteErrorEvent {
  id: string;
  source: string;
  endpoint: string;
  method: string;
  status?: number;
  message: string;
  details?: string;
  timestamp: string;
}

type ErrorListener = (events: AdminWriteErrorEvent[]) => void;

const STORAGE_KEY = 'findit_admin_error_log_v1';
const MAX_ERRORS = 40;

let errorHistory: AdminWriteErrorEvent[] = [];
const listeners = new Set<ErrorListener>();

try {
  if (typeof window !== 'undefined') {
    const saved = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) || '[]');
    if (Array.isArray(saved)) {
      errorHistory = saved.slice(0, MAX_ERRORS);
    }
  }
} catch {
  // ignore sessionStorage read issues
}

function emit(): void {
  try {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(errorHistory.slice(0, MAX_ERRORS)));
    }
  } catch {
    // ignore sessionStorage write issues
  }
  const snapshot = [...errorHistory];
  listeners.forEach((fn) => fn(snapshot));
}

export function reportAdminWriteError(input: {
  source: string;
  endpoint: string;
  method?: string;
  status?: number;
  message: string;
  details?: string;
}): AdminWriteErrorEvent {
  const event: AdminWriteErrorEvent = {
    id: `err-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    source: input.source,
    endpoint: input.endpoint,
    method: input.method || 'WRITE',
    status: input.status,
    message: String(input.message || 'Database/API write failed').slice(0, 300),
    details: input.details ? String(input.details).slice(0, 600) : undefined,
    timestamp: new Date().toISOString(),
  };
  errorHistory = [event, ...errorHistory].slice(0, MAX_ERRORS);
  console.error('[FINDIT ADMIN WRITE ERROR]', event);
  emit();
  return event;
}

export function dismissAdminWriteError(id: string): void {
  errorHistory = errorHistory.filter((e) => e.id !== id);
  emit();
}

export function clearAdminWriteErrors(): void {
  errorHistory = [];
  emit();
}

export function subscribeAdminWriteErrors(listener: ErrorListener): () => void {
  listeners.add(listener);
  listener([...errorHistory]);
  return () => {
    listeners.delete(listener);
  };
}
