import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useEffect,useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { pageHead } from '@/lib/metadata';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
export const Route=createFileRoute('/reset-password')({head:()=>pageHead('Nova senha','Defina uma nova senha para sua conta.'),component:Reset});
function Reset(){const nav=useNavigate();const [recovery,setRecovery]=useState(false);const [ready,setReady]=useState(false);const [password,setPassword]=useState('');const [confirm,setConfirm]=useState('');const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');
 useEffect(()=>{const hash=new URLSearchParams(window.location.hash.slice(1));const isRecovery=hash.get('type')==='recovery';supabase.auth.getUser().then(({data})=>{setRecovery(isRecovery&&!!data.user);setReady(true);});},[]);
 async function save(e:React.FormEvent){e.preventDefault();if(!recovery)return;if(password!==confirm){setMessage('As senhas precisam ser iguais.');return;}setBusy(true);const {error}=await supabase.auth.updateUser({password});setBusy(false);if(error){setMessage('Não foi possível salvar a senha. Solicite um novo link.');return;}setMessage('Senha alterada.');await supabase.auth.signOut();nav({to:'/auth',replace:true});}
 return <div className="grid min-h-screen place-items-center bg-primary px-4"><div className="w-full max-w-sm rounded-xl bg-card p-7 shadow-card space-y-4"><h1 className="text-2xl font-bold">Definir nova senha</h1>{!ready?<p>Verificando link…</p>:!recovery?<><p className="text-muted-foreground">Este link não é válido para recuperação. Solicite um novo link na tela de entrada.</p><Link to="/auth" className="underline">Voltar para entrar</Link></>:<form onSubmit={save} className="space-y-4"><div><Label htmlFor="new-password">Nova senha</Label><Input id="new-password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)}/></div><div><Label htmlFor="confirm-password">Confirmar senha</Label><Input id="confirm-password" type="password" minLength={8} required value={confirm} onChange={e=>setConfirm(e.target.value)}/></div><Button className="w-full" disabled={busy}>Salvar nova senha</Button></form>}{message&&<p role="status" className="text-sm">{message}</p>}</div></div>;
}
