import type { AlertConfig } from '@/context/ShopContext';
import { Translations } from '@/constants/translations';
import type { Language } from '@/constants/translations';

interface TriggerCloudBackupParams {
  user: unknown;
  isOnline: boolean;
  pendingSyncCount: number;
  language: Language;
  setIsAuthModalOpen: (open: boolean) => void;
  syncNow: () => Promise<unknown> | void;
  showAlert: (options: AlertConfig) => void;
}

/**
 * Shared handler for initiating Google Drive backup, immediate sync, or offline feedback.
 */
export async function triggerCloudBackupFlow({
  user,
  isOnline,
  pendingSyncCount,
  language,
  setIsAuthModalOpen,
  syncNow,
  showAlert,
}: TriggerCloudBackupParams): Promise<void> {
  const dict = Translations[language] || Translations.en;
  if (!user) {
    setIsAuthModalOpen(true);
    return;
  }
  if (!isOnline) {
    showAlert({
      type: 'info',
      title: dict.backupOfflineTitle,
      message: dict.backupOfflineMsg,
    });
    return;
  }
  if (pendingSyncCount > 0) {
    await syncNow();
  } else {
    setIsAuthModalOpen(true);
  }
}
