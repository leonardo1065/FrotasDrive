import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Camera, Loader2, Upload, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StarRating } from "@/components/StarRating";
import { fetchCep, isValidCpf, maskCep, maskCpf, maskPhone, onlyDigits } from "@/lib/drivers";
import { uploadPhoto, validatePhoto, type DriverInput, type DriverWithPhoto } from "@/lib/driver-queries";
import { vehicleTypes } from '@/lib/vehicle';

type F = Omit<DriverInput, "user_id" | "id" | "created_by" | "created_at" | "updated_at"> & { tipo_veiculo?: string | null };
const empty: F = { nome: "", cpf: "", data_nascimento: null, cep: "", logradouro: "", bairro: "", cidade: "", uf: "", numero: "", tipo_residencia: "casa", complemento: "", cnh: "", cnh_vencimento: null, email: "", whatsapp: "", classificacao: 0, foto_path: null, tipo_veiculo: null };

export function DriverForm({ initial, onSubmit, submitLabel, driverId }: { driverId: string; initial?: DriverWithPhoto; onSubmit: (v: F) => Promise<void>; submitLabel: string }) {
  const [f, setF] = useState<F>(() => initial ? { ...empty, ...Object.fromEntries(Object.entries(initial).filter(([k]) => k in empty)) } as F : empty);
  const [preview, setPreview] = useState<string | null>(initial?.foto_url ?? null);
  const [file, setFile] = useState<File | null>(null);
  const [cepLoading, setCepLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const camRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const numeroRef = useRef<HTMLInputElement>(null);
  const set = <K extends keyof F>(k: K, v: F[K]) => setF((p) => ({ ...p, [k]: v }));

  const cepDigits = onlyDigits(f.cep ?? "");
  useEffect(() => {
    if (cepDigits.length !== 8 || cepDigits === onlyDigits(initial?.cep ?? "x")) return;
    let alive = true;
    setCepLoading(true);
    fetchCep(cepDigits).then((r) => {
      if (!alive) return;
      setCepLoading(false);
      if (!r) return void toast.error("CEP não encontrado");
      setF((p) => ({ ...p, logradouro: r.logradouro, bairro: r.bairro, cidade: r.localidade, uf: r.uf }));
      numeroRef.current?.focus();
    }).catch(() => { setCepLoading(false); toast.error("Erro ao buscar CEP"); });
    return () => { alive = false; };
  }, [cepDigits]);

  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const fl = e.target.files?.[0];
    if (!fl) return;
    try { validatePhoto(fl); } catch (err) { toast.error(err instanceof Error ? err.message : "Foto inválida"); return; }
    setFile(fl); setPreview(URL.createObjectURL(fl));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!f.nome.trim()) return void toast.error("Informe o nome");
    if (!isValidCpf(f.cpf)) return void toast.error("CPF inválido");
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) return void toast.error("E-mail inválido");
    setSaving(true);
    try {
      const foto_path = file ? await uploadPhoto(file, driverId) : (f.foto_path ?? null);
      try { await onSubmit({ ...f, nome: f.nome.trim(), foto_path, data_nascimento: f.data_nascimento || null, cnh_vencimento: f.cnh_vencimento || null }); } catch (err) { if(file && foto_path) await import("@/integrations/supabase/client").then(({supabase}) => supabase.storage.from("driver-photos").remove([foto_path])); throw err; }
    } catch (err) {
      toast.error(err instanceof Error ? (err.message.includes("duplicate") ? "Já existe motorista com este CPF" : err.message) : "Erro ao salvar");
    } finally { setSaving(false); }
  }

  const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <section className="rounded-xl bg-card p-5 shadow-card">
      <h2 className="mb-4 text-sm font-bold uppercase tracking-wider text-muted-foreground">{title}</h2>
      <div className="grid gap-4 sm:grid-cols-6">{children}</div>
    </section>
  );
  const Field = ({ label, span = 3, children }: { label: string; span?: number; children: React.ReactNode }) => (
    <div className={`space-y-1.5 col-span-6 ${({ 2: "sm:col-span-2", 3: "sm:col-span-3", 4: "sm:col-span-4", 6: "sm:col-span-6", 1: "sm:col-span-1" } as Record<number, string>)[span]}`}>
      <Label>{label}</Label><div aria-label={label}>{children}</div>
    </div>
  );

  return (
    <form onSubmit={submit} className="space-y-5">
      <section className="flex flex-col items-center gap-4 rounded-xl bg-card p-5 shadow-card sm:flex-row">
        <div className="grid size-28 shrink-0 place-items-center overflow-hidden rounded-full bg-muted ring-4 ring-accent/40">
          {preview ? <img src={preview} alt="Foto do motorista" className="size-full object-cover" /> : <User className="size-12 text-muted-foreground" />}
        </div>
        <div className="flex flex-col gap-2 text-center sm:text-left">
          <h2 className="font-bold">Foto do motorista</h2>
          <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
            <Button type="button" variant="secondary" onClick={() => camRef.current?.click()}><Camera className="size-4" />Tirar selfie</Button>
            <Button type="button" variant="outline" onClick={() => fileRef.current?.click()}><Upload className="size-4" />Carregar foto</Button>
          </div>
          <input ref={camRef} type="file" accept="image/jpeg,image/png,image/webp" capture="user" hidden onChange={pick} />
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pick} />
        </div>
      </section>

      {Section({ title: "Dados pessoais", children: <>
        {Field({ label: "Nome completo", span: 4, children: <Input value={f.nome} onChange={(e) => set("nome", e.target.value)} maxLength={120} required /> })}
        {Field({ label: "Data de nascimento", span: 2, children: <Input type="date" value={f.data_nascimento ?? ""} onChange={(e) => set("data_nascimento", e.target.value)} /> })}
        {Field({ label: "CPF", span: 2, children: <Input inputMode="numeric" value={maskCpf(f.cpf)} onChange={(e) => set("cpf", onlyDigits(e.target.value))} placeholder="000.000.000-00" required /> })}
        {Field({ label: "E-mail", span: 2, children: <Input type="email" value={f.email ?? ""} onChange={(e) => set("email", e.target.value)} maxLength={255} /> })}
        {Field({ label: "WhatsApp", span: 2, children: <Input inputMode="tel" value={maskPhone(f.whatsapp ?? "")} onChange={(e) => set("whatsapp", onlyDigits(e.target.value))} placeholder="(00) 00000-0000" /> })}
      </> })}

      {Section({ title: "Endereço", children: <>
        {Field({ label: "CEP", span: 2, children: <div className="relative"><Input inputMode="numeric" value={maskCep(f.cep ?? "")} onChange={(e) => set("cep", onlyDigits(e.target.value))} placeholder="00000-000" />{cepLoading && <Loader2 className="absolute right-3 top-2.5 size-4 animate-spin text-muted-foreground" />}</div> })}
        {Field({ label: "Rua", span: 4, children: <Input value={f.logradouro ?? ""} onChange={(e) => set("logradouro", e.target.value)} /> })}
        {Field({ label: "Número", span: 1, children: <Input ref={numeroRef} value={f.numero ?? ""} onChange={(e) => set("numero", e.target.value)} /> })}
        {Field({ label: "Tipo", span: 2, children: <Select value={f.tipo_residencia ?? "casa"} onValueChange={(v) => set("tipo_residencia", v)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="casa">Casa</SelectItem><SelectItem value="apartamento">Apartamento</SelectItem><SelectItem value="outro">Outro</SelectItem></SelectContent></Select> })}
        {Field({ label: "Complemento", span: 3, children: <Input value={f.complemento ?? ""} onChange={(e) => set("complemento", e.target.value)} placeholder={f.tipo_residencia === "apartamento" ? "Bloco, apto" : "Fundos, casa 2…"} /> })}
        {Field({ label: "Bairro", span: 2, children: <Input value={f.bairro ?? ""} onChange={(e) => set("bairro", e.target.value)} /> })}
        {Field({ label: "Cidade", span: 3, children: <Input value={f.cidade ?? ""} onChange={(e) => set("cidade", e.target.value)} /> })}
        {Field({ label: "UF", span: 1, children: <Input value={f.uf ?? ""} maxLength={2} onChange={(e) => set("uf", e.target.value.toUpperCase())} /> })}
      </> })}

      {Section({ title: "Habilitação e classificação", children: <>
        {Field({ label: 'Tipo de veículo', span: 3, children: <select aria-label="Tipo de veículo" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={f.tipo_veiculo ?? ''} onChange={e => set('tipo_veiculo', e.target.value || null)}><option value="">Selecione</option>{vehicleTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select> })}
        {Field({ label: "Nº da CNH", span: 2, children: <Input inputMode="numeric" value={f.cnh ?? ""} onChange={(e) => set("cnh", onlyDigits(e.target.value).slice(0, 11))} /> })}
        {Field({ label: "Vencimento da CNH", span: 2, children: <Input type="date" value={f.cnh_vencimento ?? ""} onChange={(e) => set("cnh_vencimento", e.target.value)} /> })}
        {Field({ label: "Classificação", span: 2, children: <div className="pt-1"><StarRating value={f.classificacao ?? 0} onChange={(v) => set("classificacao", v)} /></div> })}
      </> })}

      <div className="flex justify-end">
        <Button size="lg" disabled={saving} className="bg-accent text-accent-foreground hover:bg-accent/90">{saving && <Loader2 className="size-4 animate-spin" />}{submitLabel}</Button>
      </div>
    </form>
  );
}
