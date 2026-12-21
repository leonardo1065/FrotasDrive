import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { accessQuery } from '@/lib/access';
import { registerMyDriver } from '@/lib/account-actions';
import { isValidCpf, maskCpf, onlyDigits } from '@/lib/drivers';
import { vehicleTypes, type VehicleType } from '@/lib/vehicle';
import { pageHead } from '@/lib/metadata';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export const Route = createFileRoute('/_authenticated/minha-ficha')({
  head: () => pageHead('Minha ficha', 'Acesse ou cadastre sua ficha de motorista.'),
  beforeLoad: async ({ context }) => {
    const access = await context.queryClient.fetchQuery(accessQuery);
    if (access.isAdmin) throw redirect({ to: '/motoristas' });
    if (access.driverId) throw redirect({ to: '/motoristas/$id', params: { id: access.driverId } });
  },
  component: Registration,
});

function Registration() {
  const [nome, setNome] = useState('');
  const [cpf, setCpf] = useState('');
  const [vehicle, setVehicle] = useState<VehicleType | ''>('');
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const navigate = useNavigate();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!nome.trim() || !isValidCpf(cpf) || !vehicle) {
      toast.error('Informe nome, CPF válido e tipo de veículo.');
      return;
    }
    setBusy(true);
    try {
      await registerMyDriver(nome, cpf, vehicle);
      await qc.invalidateQueries({ queryKey: ['access'] });
      const access = await qc.fetchQuery(accessQuery);
      toast.success('Ficha cadastrada');
      if (access.driverId) await navigate({ to: '/motoristas/$id', params: { id: access.driverId } });
    } catch (err) {
      const message = typeof err === 'object' && err !== null && 'message' in err ? String(err.message) : '';
      toast.error(message.includes('CPF já cadastrado') ? 'CPF já cadastrado. Solicite ao administrador o vínculo da ficha existente.' : message || 'Não foi possível cadastrar a ficha.');
    } finally { setBusy(false); }
  }

  return <div className="mx-auto max-w-lg space-y-4 rounded-xl bg-card p-6 shadow-card">
    <h1 className="text-2xl font-bold">Cadastro de motorista</h1>
    <p className="text-sm text-muted-foreground">Complete sua ficha e escolha o tipo de veículo que vai utilizar.</p>
    <form onSubmit={submit} className="space-y-4">
      <div><Label htmlFor="driver-name">Nome completo</Label><Input id="driver-name" required maxLength={120} value={nome} onChange={e => setNome(e.target.value)} /></div>
      <div><Label htmlFor="driver-cpf">CPF</Label><Input id="driver-cpf" required inputMode="numeric" value={maskCpf(cpf)} onChange={e => setCpf(onlyDigits(e.target.value).slice(0, 11))} placeholder="000.000.000-00" /></div>
      <div><Label htmlFor="driver-vehicle">Tipo de veículo</Label><select id="driver-vehicle" required className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={vehicle} onChange={e => setVehicle(e.target.value as VehicleType)}>
        <option value="">Selecione</option>{vehicleTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></div>
      <Button className="w-full" disabled={busy}>{busy ? 'Salvando…' : 'Cadastrar minha ficha'}</Button>
    </form>
  </div>;
}
