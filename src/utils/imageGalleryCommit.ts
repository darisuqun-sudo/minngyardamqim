const key='ai_smart_image_history';
export type GalleryCommitResult='saved'|'unchanged'|'conflict'|'uncertain';
type Store={getItem:(key:string)=>string|null;setItem:(key:string,value:string)=>void;removeItem:(key:string)=>void;flush:()=>Promise<boolean>;scope:()=>string};
/** Account storage writes are staged before encrypted disk persistence. Only a
 * confirmed flush can change the saved-gallery UI. Roll back our own stage on
 * failure, never overwrite a different account or concurrent value. */
export async function commitImageGallery(store:Store,scope:string,expected:string|null,next:string):Promise<GalleryCommitResult>{
  try{if(store.scope()!==scope||store.getItem(key)!==expected)return 'conflict';}
  catch{return 'conflict';}
  if(next===expected)return 'saved';
  try{
    store.setItem(key,next);
    if(await store.flush()&&store.scope()===scope&&store.getItem(key)===next)return 'saved';
  }catch{}
  try{
    if(store.scope()!==scope)return 'uncertain';
    const current=store.getItem(key);
    if(current===expected)return 'unchanged';
    if(current!==next)return 'uncertain';
    if(expected===null)store.removeItem(key);else store.setItem(key,expected);
    if(await store.flush()&&store.scope()===scope&&store.getItem(key)===expected)return 'unchanged';
  }catch{}
  return 'uncertain';
}
