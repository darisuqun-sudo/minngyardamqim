import type { AppLanguage } from './types';
import type { BackupEntries } from './localWorkspaceBackup';
export type BackupRestoreOutcome='saved-refresh-required'|'rollback-uncertain'|'rejected';
export type AccountVaultMode='loading'|'guest'|'account'|'locked';
type WorkspaceStorage=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
type Vault={
  storage:WorkspaceStorage;
  ready:Promise<AccountVaultMode>;
  mode():AccountVaultMode;
  account():{username:string}|null;
  flush():Promise<boolean>;
  downloadEncrypted():Promise<void>;
  canTransfer():boolean;
  legacyCount():number;
  transferIntoEmpty(kind:'copy'|'restore',raw?:string):Promise<BackupRestoreOutcome>;
  reload():Promise<boolean>;
  replaceBackupEntries(entries:BackupEntries):Promise<boolean>;
  restoreBackupEntries(entries:BackupEntries):Promise<BackupRestoreOutcome>;
  sessionChanged():Promise<void>;
};
declare global { interface Window { IntilAccountVault?:Vault } }
export function vault():Vault {
  if(!window.IntilAccountVault)throw Error('Account storage unavailable');
  return window.IntilAccountVault;
}
export const accountStorage:WorkspaceStorage={
  getItem:key=>vault().storage.getItem(key),
  setItem:(key,value)=>vault().storage.setItem(key,value),
  removeItem:key=>vault().storage.removeItem(key),
};

export async function restoreWorkspaceBackup(entries: BackupEntries): Promise<BackupRestoreOutcome> {
  try { return await vault().restoreBackupEntries(entries); } catch { return 'rejected'; }
}

export function backupRestoreMessage(outcome: BackupRestoreOutcome, lang: AppLanguage): string {
  const messages = {
    'saved-refresh-required': {
      ug:'تاللانغان ئۆزگەرتىشلەر يەرلىكتە ساقلاندى. بەت يېڭىلانمىسا يېڭىلاڭ.',
      en:'Selected changes were saved locally. Refresh if the workspace has not updated.',
      tr:'Seçilen değişiklikler yerel olarak kaydedildi. Çalışma alanı güncellenmediyse sayfayı yenileyin.',
      ar:'حُفظت التغييرات المحددة محليًا. حدّث الصفحة إذا لم تتحدث مساحة العمل.',
    },
    'rollback-uncertain': {
      ug:'ئەسلى ھالەتكە قايتۇرۇش جەزملەشمىدى؛ بەزى خاتىرىلەر ئۆزگەرگەن بولۇشى مۇمكىن. زاپاس ھۆججەتنى ساقلاپ، قايتا سىناشتىن بۇرۇن خاتىرىلەرنى تەكشۈرۈڭ.',
      en:'Restore rollback could not be confirmed. Some records may have changed. Keep the backup file and inspect saved records before retrying.',
      tr:'Geri alma doğrulanamadı. Bazı kayıtlar değişmiş olabilir. Yedeği saklayın ve yeniden denemeden önce kayıtları inceleyin.',
      ar:'تعذّر تأكيد التراجع عن الاستعادة. ربما تغيرت بعض السجلات. احتفظ بالنسخة الاحتياطية وافحص السجلات قبل إعادة المحاولة.',
    },
    rejected: {
      ug:'زاپاسنى تەكشۈرگىلى ياكى ساقلىغىلى بولمىدى؛ زاپاستىكى خاتىرىلەر قايتۇرۇلمىدى.',
      en:'Backup could not be validated or saved. No restored records were committed.',
      tr:'Yedek doğrulanamadı veya kaydedilemedi. Geri yüklenen kayıtlar saklanmadı.',
      ar:'تعذّر التحقق من النسخة الاحتياطية أو حفظها. لم تُحفظ السجلات المستعادة.',
    },
  };
  return messages[outcome][lang];
}
