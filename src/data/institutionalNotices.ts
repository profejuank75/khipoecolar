export type NoticePriority = 'normal' | 'urgente';

export interface InstitutionalNotice {
  id: string;
  title: string;
  body: string;
  date: string; // YYYY-MM-DD
  priority: NoticePriority;
  authorName: string;
  authorRole: string;
  createdAt: string;
}

const NOTICES_STORAGE_KEY = 'khipuescolar_avisos_secretaria_v1';
const NOTICES_CHANNEL_NAME = 'khipuescolar_avisos_secretaria_sync_v1';

export function loadInstitutionalNotices(): InstitutionalNotice[] {
  try {
    const raw = window.localStorage.getItem(NOTICES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is InstitutionalNotice =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        typeof item.body === 'string' &&
        typeof item.date === 'string' &&
        (item.priority === 'normal' || item.priority === 'urgente')
    );
  } catch {
    return [];
  }
}

export function saveInstitutionalNotices(notices: InstitutionalNotice[]): void {
  try {
    window.localStorage.setItem(NOTICES_STORAGE_KEY, JSON.stringify(notices));
  } catch {
    // Ignore storage quota or private mode failures
  }
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(NOTICES_CHANNEL_NAME);
      channel.postMessage({ type: 'NOTICES_UPDATED', notices });
      channel.close();
    }
  } catch {
    // Ignore BroadcastChannel errors
  }
  try {
    window.dispatchEvent(new CustomEvent('khipu_institutional_local_save', { detail: { storageKey: NOTICES_STORAGE_KEY } }));
  } catch {
    // Ignore event errors
  }
}

export function subscribeInstitutionalNotices(
  onUpdate: (notices: InstitutionalNotice[]) => void
): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === NOTICES_STORAGE_KEY) {
      onUpdate(loadInstitutionalNotices());
    }
  };
  window.addEventListener('storage', handleStorage);

  let channel: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(NOTICES_CHANNEL_NAME);
      channel.onmessage = (msg) => {
        if (msg.data?.type === 'NOTICES_UPDATED' && Array.isArray(msg.data.notices)) {
          onUpdate(msg.data.notices);
        }
      };
    }
  } catch {
    channel = null;
  }

  return () => {
    window.removeEventListener('storage', handleStorage);
    if (channel) {
      channel.close();
    }
  };
}
