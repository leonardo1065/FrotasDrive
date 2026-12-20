import { queryOptions } from '@tanstack/react-query';
import { notFound } from '@tanstack/react-router';
import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';
import { onlyDigits } from './drivers';
export type Driver = Database['public']['Tables']['drivers']['Row'];
export type DriverInput = Database['public']['Tables']['drivers']['Insert'];
export type DriverWithPhoto = Driver & { foto_url: string | null };
async function withPhotoUrls(rows: Driver[]): Promise<DriverWithPhoto[]> {
  const paths = rows.map(r => r.foto_path).filter((p): p is string => Boolean(p));
  const urls: Record<string,string> = {};
  if (paths.length) { const {data,error} = await supabase.storage.from('driver-photos').createSignedUrls(paths,3600); if(error) throw error; data?.forEach(d => { if(d.path && d.signedUrl) urls[d.path]=d.signedUrl; }); }
  return rows.map(r => ({...r,foto_url:r.foto_path ? urls[r.foto_path] ?? null : null}));
}
export const driversQuery = queryOptions({queryKey:['drivers','all'],staleTime:0,queryFn:async()=>{
 const rows:Driver[]=[];
 for (;;) { const {data,error}=await supabase.from('drivers').select('*').order('nome').order('id').range(rows.length,rows.length+199); if(error)throw error; if(!data.length)break; rows.push(...data); }
 return withPhotoUrls(rows);
}});
export const driverQuery = (id:string) => queryOptions({queryKey:['drivers',id],staleTime:0,queryFn:async()=>{
 const {data,error}=await supabase.from('drivers').select('*').eq('id',id).maybeSingle();if(error)throw error;if(!data)throw notFound(); return (await withPhotoUrls([data]))[0]!;
}});
export const driverListQuery = (q='',page=1) => queryOptions({queryKey:['drivers','list',q,page],staleTime:0,queryFn:async()=>{
 const text=q.trim().replace(/[%_,().*]/g,'').slice(0,120); const digits=onlyDigits(text); const start=(Math.max(1,Math.floor(page))-1)*12; const rows:Driver[]=[]; let count=0;
 do { let request=supabase.from('drivers').select('*',{count:'exact'}).order('nome').order('id').range(start+rows.length,start+11);
 if(text)request=digits ? request.or(`nome.ilike.%${text}%,cpf.ilike.%${digits}%`) : request.ilike('nome',`%${text}%`);
 const {data,error,count:n}=await request;if(error)throw error;count=n??0;if(!data.length)break;rows.push(...data);
 }while(rows.length<12 && start+rows.length<count);
 return {rows:await withPhotoUrls(rows),count};
}});
export const driverStatsQuery = queryOptions({queryKey:['drivers','stats'],staleTime:0,queryFn:async()=>{
 const today=new Date();const asDate=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;const current=asDate(today);today.setDate(today.getDate()+30);
 const results=await Promise.all([supabase.from('drivers').select('id',{count:'exact',head:true}),supabase.from('drivers').select('id',{count:'exact',head:true}).lt('cnh_vencimento',current),supabase.from('drivers').select('id',{count:'exact',head:true}).gte('cnh_vencimento',current).lte('cnh_vencimento',asDate(today))]);
 for(const r of results)if(r.error)throw r.error;
 return {total:results[0]?.count??0,expired:results[1]?.count??0,expiring:results[2]?.count??0};
}});
export function validatePhoto(file:File) { if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('Escolha uma foto JPG, PNG ou WebP.');if(file.size>5*1024*1024)throw new Error('A foto deve ter até 5 MB.'); }
export async function uploadPhoto(file:File,driverId:string) {
 validatePhoto(file);const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[file.type]??'jpg'; const path=`${driverId}/${crypto.randomUUID()}.${ext}`;
 const {error}=await supabase.storage.from('driver-photos').upload(path,file,{contentType:file.type});if(error)throw error;return path;
}
