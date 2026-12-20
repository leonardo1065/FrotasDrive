import {queryOptions} from '@tanstack/react-query';
import {supabase} from '@/integrations/supabase/client';
export const profileQuery=queryOptions({queryKey:['profile'],staleTime:0,queryFn:async()=>{
 const {data:{user},error:authError}=await supabase.auth.getUser();if(authError||!user)throw new Error('Entre novamente.');
 const {data,error}=await supabase.from('profiles').select('*').eq('id',user.id).single();if(error)throw error;
 let avatarUrl:string|null=null;if(data.avatar_path){const result=await supabase.storage.from('profile-photos').createSignedUrl(data.avatar_path,3600);if(result.error)throw result.error;avatarUrl=result.data.signedUrl;}
 return {...data,email:user.email??'',avatarUrl};
}});
export const accountsQuery=queryOptions({queryKey:['accounts'],staleTime:0,queryFn:async()=>{const {data,error}=await supabase.rpc('admin_accounts');if(error)throw error;return data;}});
