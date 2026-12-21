import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, MessageCircle, Pencil, Trash2, User } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { DriverForm } from "@/components/DriverForm";
import { StarRating } from "@/components/StarRating";
import { CnhBadge } from "@/components/CnhBadge";
import { driverQuery } from "@/lib/driver-queries";
import { useSuspenseQuery as useAccessQuery } from "@tanstack/react-query";
import { accessQuery } from "@/lib/access";
import { pageHead } from "@/lib/metadata";
import { PageError, MissingPage } from "@/components/PageError";
import { formatDate, maskCep, maskCpf, maskPhone, whatsappLink } from "@/lib/drivers";
import { vehicleLabel } from '@/lib/vehicle';

export const Route = createFileRoute("/_authenticated/motoristas/$id")({
  head: () => pageHead("Motorista", "Ficha do motorista e habilitação."),
  errorComponent: PageError, notFoundComponent: MissingPage,
  loader: ({ context, params }) => context.queryClient.ensureQueryData(driverQuery(params.id)),
  component: Detail,
});

function Detail() {
  const { id } = Route.useParams();
  const { data: d } = useSuspenseQuery(driverQuery(id));
  const { data: access } = useAccessQuery(accessQuery);
  const [edit, setEdit] = useState(false);
  const qc = useQueryClient(); const nav = useNavigate();
  if (!d) return <div className="text-center text-muted-foreground">Motorista não encontrado. <Link to="/motoristas" className="underline">Voltar</Link></div>;

  const tipo = { casa: "Casa", apartamento: "Apartamento", outro: "Outro" }[d.tipo_residencia ?? ""] ?? "";
  const rows: [string, string][] = [
    ["CPF", maskCpf(d.cpf)], ["Nascimento", formatDate(d.data_nascimento)], ["E-mail", d.email || "—"],
    ["WhatsApp", d.whatsapp ? maskPhone(d.whatsapp) : "—"], ["CNH", d.cnh || "—"], ["Vencimento CNH", formatDate(d.cnh_vencimento)],
    ['Tipo de veículo', vehicleLabel(d.tipo_veiculo)],
    ["Endereço", [d.logradouro, d.numero].filter(Boolean).join(", ") + (d.complemento ? ` — ${d.complemento}` : "") + (tipo ? ` (${tipo})` : "") || "—"],
    ["Bairro / Cidade", [d.bairro, d.cidade && `${d.cidade}/${d.uf}`].filter(Boolean).join(" · ") || "—"], ["CEP", d.cep ? maskCep(d.cep) : "—"],
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link to="/motoristas" className="inline-flex items-center gap-1 text-sm text-muted-foreground"><ArrowLeft className="size-4" />Motoristas</Link>
      {edit ? (
        <>
          <div className="flex items-center justify-between"><h1 className="text-3xl font-extrabold">Editar motorista</h1><Button variant="ghost" onClick={() => setEdit(false)}>Cancelar</Button></div>
          <DriverForm driverId={id} initial={d} submitLabel="Salvar alterações" onSubmit={async (v) => {
            const { error } = await supabase.from("drivers").update(v).eq("id", id);
            if (error) throw error;
            if(d.foto_path && d.foto_path !== v.foto_path) await supabase.storage.from("driver-photos").remove([d.foto_path]);
            await qc.invalidateQueries({ queryKey: ["drivers"] });
            toast.success("Alterações salvas"); setEdit(false);
          }} />
        </>
      ) : (
        <>
          <div className="flex flex-col items-center gap-5 rounded-xl bg-card p-6 shadow-card sm:flex-row">
            <div className="grid size-28 shrink-0 place-items-center overflow-hidden rounded-full bg-muted ring-4 ring-accent/40">
              {d.foto_url ? <img src={d.foto_url} alt={d.nome} className="size-full object-cover" /> : <User className="size-12 text-muted-foreground" />}
            </div>
            <div className="flex-1 space-y-2 text-center sm:text-left">
              <h1 className="text-3xl font-extrabold">{d.nome}</h1>
              <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-start"><StarRating value={d.classificacao} /><CnhBadge venc={d.cnh_vencimento} /></div>
              <div className="flex flex-wrap justify-center gap-2 pt-2 sm:justify-start">
                {d.whatsapp && <Button asChild variant="secondary"><a href={whatsappLink(d.whatsapp)} target="_blank" rel="noreferrer"><MessageCircle className="size-4" />WhatsApp</a></Button>}
                <Button variant="outline" onClick={() => setEdit(true)}><Pencil className="size-4" />Editar</Button>
                {access.isAdmin && <AlertDialog>
                  <AlertDialogTrigger asChild><Button variant="ghost" className="text-destructive"><Trash2 className="size-4" />Excluir</Button></AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader><AlertDialogTitle>Excluir {d.nome}?</AlertDialogTitle><AlertDialogDescription>Esta ação não pode ser desfeita.</AlertDialogDescription></AlertDialogHeader>
                    <AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel>
                      <AlertDialogAction onClick={async () => {
                        const { error } = await supabase.from("drivers").delete().eq("id", id);
                        if (error) return void toast.error("Erro ao excluir");
                        if (d.foto_path) await supabase.storage.from("driver-photos").remove([d.foto_path]);
                        await qc.invalidateQueries({ queryKey: ["drivers"] });
                        toast.success("Motorista excluído"); nav({ to: "/motoristas" });
                      }}>Excluir</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>}
              </div>
            </div>
          </div>
          <dl className="grid gap-px overflow-hidden rounded-xl bg-border shadow-card sm:grid-cols-2">
            {rows.map(([k, v]) => <div key={k} className="bg-card p-4"><dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{k}</dt><dd className="mt-1 font-medium">{v}</dd></div>)}
          </dl>
        </>
      )}
    </div>
  );
}
