import { queryOptions } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { claimInitialAdmin } from './account-actions';

export function canReadDriver(isAdmin: boolean, userId: string, ownerId: string | null) { return isAdmin || ownerId === userId; }
export function canManageDrivers(isAdmin: boolean) { return isAdmin; }
export const accessQuery = queryOptions({ queryKey: ['access'], staleTime: 0, queryFn: async () => {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) throw new Error('Entre novamente para continuar.');
  if (user.email?.toLowerCase() === 'lpteck@gmail.com' && user.email_confirmed_at) {
    await claimInitialAdmin();
  }
  const { data: isAdmin, error: roleError } = await supabase.rpc('has_role', { _user_id: user.id, _role: 'admin' });
  if (roleError) throw roleError;
  const { data: driver, error: driverError } = await supabase.from('drivers').select('id').eq('user_id', user.id).maybeSingle();
  if (driverError) throw driverError;
  return { userId: user.id, email: user.email ?? '', isAdmin: isAdmin === true, driverId: driver?.id ?? null };
}});
