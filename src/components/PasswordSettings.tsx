import { useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/PasswordInput';

export function PasswordSettings() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8 || password !== confirm) {
      toast.error('Use pelo menos 8 caracteres e confirme a mesma senha.');
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        toast.error('Não foi possível salvar. Saia e entre novamente para tentar com uma sessão recente.');
        return;
      }
      setPassword(''); setConfirm('');
      toast.success('Senha definida. Você já pode entrar com e-mail e senha.');
    } catch { toast.error('Não foi possível salvar a senha. Tente novamente.'); }
    finally { setBusy(false); }
  }

  return <section className="rounded-xl bg-card p-6 shadow-card space-y-4">
    <h2 className="text-xl font-bold">Definir ou alterar senha</h2>
    <p className="text-sm text-muted-foreground">Se você entrou com Google ou Lovable, defina uma senha para também acessar com seu e-mail.</p>
    <form onSubmit={save} className="space-y-4">
      <div><Label htmlFor="profile-new-password">Nova senha</Label><PasswordInput id="profile-new-password" autoComplete="new-password" required minLength={8} value={password} onChange={e => setPassword(e.target.value)} /></div>
      <div><Label htmlFor="profile-confirm-password">Confirmar senha</Label><PasswordInput id="profile-confirm-password" autoComplete="new-password" required minLength={8} value={confirm} onChange={e => setConfirm(e.target.value)} /></div>
      <Button className="w-full" disabled={busy}>{busy ? 'Salvando…' : 'Salvar senha'}</Button>
    </form>
  </section>;
}
