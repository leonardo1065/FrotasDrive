import {createFileRoute} from '@tanstack/react-router';
import {useQueryClient,useSuspenseQuery} from '@tanstack/react-query';
import {useState} from 'react';
import {UserRound} from 'lucide-react';
import {toast} from 'sonner';
import {profileQuery} from '@/lib/profile-queries';
import {supabase} from '@/integrations/supabase/client';
import {pageHead} from '@/lib/metadata';
import {validatePhoto} from '@/lib/driver-queries';
import {PageError,MissingPage} from '@/components/PageError';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {PasswordSettings} from '@/components/PasswordSettings';
export const Route=createFileRoute('/_authenticated/perfil')({head:()=>pageHead('Meu perfil','Seu perfil pessoal no FrotaCadastro.'),loader:({context})=>context.queryClient.ensureQueryData(profileQuery),errorComponent:PageError,notFoundComponent:MissingPage,component:ProfilePage});
function ProfilePage(){return <div className="space-y-5"><Profile/><div className="mx-auto max-w-xl"><PasswordSettings/></div></div>;}
function Profile(){const {data:p}=useSuspenseQuery(profileQuery);const qc=useQueryClient();const [name,setName]=useState(p.display_name);const [file,setFile]=useState<File|null>(null);const [busy,setBusy]=useState(false);
 async function save(e:React.FormEvent){e.preventDefault();setBusy(true);let uploaded:string|null=null;try{
 if(file){validatePhoto(file);const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';uploaded=`${p.id}/${crypto.randomUUID()}.${ext}`;const {error}=await supabase.storage.from('profile-photos').upload(uploaded,file,{contentType:file.type});if(error)throw error;}
 const {error}=await supabase.from('profiles').update({display_name:name.trim(),avatar_path:uploaded??p.avatar_path}).eq('id',p.id);if(error)throw error;
 if(uploaded&&p.avatar_path)await supabase.storage.from('profile-photos').remove([p.avatar_path]);await qc.invalidateQueries({queryKey:['profile']});setFile(null);toast.success('Perfil salvo');
 }catch(err){if(uploaded)await supabase.storage.from('profile-photos').remove([uploaded]);toast.error(err instanceof Error?err.message:'Não foi possível salvar o perfil');}finally{setBusy(false);}}
 return <div className="mx-auto max-w-xl space-y-5"><h1 className="text-3xl font-extrabold">Meu perfil</h1><p className="text-sm text-muted-foreground">Seus dados de perfil são pessoais. Sua ficha de motorista é gerenciada separadamente.</p><form onSubmit={save} className="rounded-xl bg-card p-6 shadow-card space-y-5"><div className="mx-auto grid size-24 place-items-center overflow-hidden rounded-full bg-muted">{p.avatarUrl?<img src={p.avatarUrl} alt="Sua foto de perfil" className="size-full object-cover"/>:<UserRound className="size-10 text-muted-foreground"/>}</div><div><Label htmlFor="profile-name">Nome de exibição</Label><Input id="profile-name" maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></div><div><Label htmlFor="profile-email">E-mail da conta</Label><Input id="profile-email" value={p.email} disabled/></div><div><Label htmlFor="profile-photo">Foto do perfil</Label><Input id="profile-photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setFile(e.target.files?.[0]??null)}/><p className="mt-1 text-xs text-muted-foreground">JPG, PNG ou WebP, até 5 MB.</p></div><Button disabled={busy} className="w-full">{busy?'Salvando…':'Salvar perfil'}</Button></form></div>;
}
