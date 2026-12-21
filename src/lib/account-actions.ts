import { supabase } from '@/integrations/supabase/client';
import type { VehicleType } from './vehicle';

export async function claimInitialAdmin() {
  const { error } = await supabase.rpc('claim_initial_admin');
  if (error) throw error;
}

export async function registerMyDriver(nome: string, cpf: string, tipo: VehicleType) {
  const { error } = await supabase.rpc('register_my_driver', {
    _nome: nome.trim(), _cpf: cpf, _tipo_veiculo: tipo,
  });
  if (error) throw error;
}
