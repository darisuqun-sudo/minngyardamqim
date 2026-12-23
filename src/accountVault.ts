export type AccountVaultMode='loading'|'guest'|'account'|'locked';
type WorkspaceStorage=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
type Vault={
  storage:WorkspaceStorage;
  ready:Promise<AccountVaultMode>;
  mode():AccountVaultMode;
  account():{username:string}|null;
  flush():Promise<boolean>;
  downloadEncrypted():Promise<void>;
  reload():Promise<boolean>;
  replaceBackupEntries(entries:ReadonlyArray<readonly [string,string]>):Promise<boolean>;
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
