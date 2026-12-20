import { createFileRoute, Link, redirect } from '@tanstack/react-router';
import { ShieldCheck, UserRound } from 'lucide-react';
import { accessQuery } from '@/lib/access';
import { pageHead } from '@/lib/metadata';
import { Button } from '@/components/ui/button';
export const Route = createFileRoute('/_authenticated/minha-ficha')({ head:()=>pageHead('Minha ficha','Acesse sua ficha de motorista.'), beforeLoad:async({context})=>{
 const access=await context.queryClient.fetchQuery(accessQuery);
 if(access.isAdmin)throw redirect({to:'/motoristas'});
 if(access.driverId)throw redirect({to:'/motoristas/$id',params:{id:access.driverId}});
}, component:Waiting });
function Waiting(){ return <div className="mx-auto max-w-lg rounded-xl bg-card p-8 shadow-card text-center space-y-4"><ShieldCheck className="mx-auto size-12 text-accent"/><h1 className="text-2xl font-bold">Aguardando autorização</h1><p className="text-muted-foreground">Sua conta foi criada. O administrador precisa autorizar seu acesso e vincular sua ficha de motorista.</p><p className="text-sm text-muted-foreground">Enquanto isso, você pode completar seu perfil pessoal.</p><Button asChild><Link to="/perfil"><UserRound className="size-4"/>Meu perfil</Link></Button><Button variant="outline" onClick={()=>location.reload()}>Verificar autorização</Button></div>; }
