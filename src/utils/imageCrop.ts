export function safeRasterDataUrl(value:unknown):value is string{
  if(typeof value!=='string'||value.length>3_500_100)return false;
  const parts=/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if(!parts||parts[2].length%4!==0||parts[2].length<24)return false;
  try{
    const start=atob(parts[2].slice(0,24));
    if(parts[1]==='png')return start.startsWith('\x89PNG\r\n\x1a\n');
    if(parts[1]==='jpeg')return start.startsWith('\xff\xd8\xff');
    return start.slice(0,4)==='RIFF'&&start.slice(8,12)==='WEBP';
  }catch{return false;}
}
export function cropRect(width:number,height:number,ratio:string){
  if(!['1:1','16:9','9:16','4:3','3:2'].includes(ratio)||width<=0||height<=0)throw Error('Invalid dimensions');
  const [w,h]=ratio.split(':').map(Number),scale=Math.floor(Math.min(width/w,height/h));
  if(scale<1)throw Error('Invalid image size');
  return {x:(width-scale*w)/2,y:(height-scale*h)/2,width:scale*w,height:scale*h};
}
export async function cropRaster(dataUrl:string,ratio:string):Promise<string>{
  if(!safeRasterDataUrl(dataUrl))throw Error('Invalid raster');
  const img=new Image();
  await new Promise<void>((resolve,reject)=>{img.onload=()=>resolve();img.onerror=()=>reject(Error('Image unavailable'));img.src=dataUrl;});
  if(img.naturalWidth>4096||img.naturalHeight>4096)throw Error('Image too large');
  const box=cropRect(img.naturalWidth,img.naturalHeight,ratio);
  if(box.width===img.naturalWidth&&box.height===img.naturalHeight)return dataUrl;
  const canvas=document.createElement('canvas');canvas.width=box.width;canvas.height=box.height;
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Image editor unavailable');
  ctx.drawImage(img,box.x,box.y,box.width,box.height,0,0,box.width,box.height);
  const mime=dataUrl.startsWith('data:image/png;')?'image/png':dataUrl.startsWith('data:image/webp;')?'image/webp':'image/jpeg';
  const cropped=canvas.toDataURL(mime,0.9);
  if(!safeRasterDataUrl(cropped))throw Error('Image too large');
  return cropped;
}
