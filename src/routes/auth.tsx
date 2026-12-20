import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Truck } from "lucide-react";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar — FrotaCadastro" },
      { name: "description", content: "Acesse o sistema de cadastro de motoristas." },
      { property: "og:title", content: "Entrar — FrotaCadastro" },
      { property: "og:description", content: "Acesse o sistema de cadastro de motoristas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const G = () => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
);

function AuthPage() {
  const nav = useNavigate();
  const [mode, setMode] = useState<"in" | "up" | "reset">("in");
  const [notice, setNotice] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    if (mode === "reset") {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
      setBusy(false);
      if (error) return void toast.error("Não foi possível enviar o link. Tente novamente.");
      setNotice("Se houver uma conta com este e-mail, você receberá um link para redefinir sua senha.");
      return;
    }
    if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) return void toast.error("E-mail ou senha inválidos");
      nav({ to: "/motoristas" });
    } else {
      const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
      setBusy(false);
      if (error) return void toast.error(error.message);
      setNotice("Conta criada! Confirme seu e-mail pelo link recebido. O administrador precisa autorizar sua ficha.");
      setMode("in");
    }
  }

  async function social(p: "google" | "lovable") {
    const r = await lovable.auth.signInWithOAuth(p, { redirect_uri: window.location.origin });
    if (r.error) return void toast.error("Não foi possível entrar");
    if (r.redirected) return;
    nav({ to: "/motoristas" });
  }

  return (
    <div className="grid min-h-screen place-items-center bg-primary px-4">
      <div className="w-full max-w-sm rounded-xl bg-card p-7 shadow-card">
        <div className="mb-6 flex items-center gap-2 font-display text-xl font-bold">
          <span className="grid size-9 place-items-center rounded-md bg-accent text-accent-foreground"><Truck className="size-5" /></span>
          FrotaCadastro
        </div>
        <h1 className="text-2xl font-bold">{mode === "in" ? "Entrar" : mode === "reset" ? "Recuperar senha" : "Criar conta"}</h1>
        <p className="mb-5 text-sm text-muted-foreground">Gestão de cadastro de motoristas</p>
        {notice && <p role="status" className="mb-4 rounded-md bg-secondary p-3 text-sm">{notice}</p>}
        <form onSubmit={submit} className="space-y-3">
          <div><Label htmlFor="email">E-mail</Label><Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          {mode !== "reset" && <div><Label htmlFor="password">Senha</Label><Input id="password" autoComplete={mode === "in" ? "current-password" : "new-password"} type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} /></div>}
          <Button className="w-full" disabled={busy}>{busy ? "Aguarde…" : mode === "in" ? "Entrar" : mode === "reset" ? "Enviar link" : "Cadastrar"}</Button>
        </form>
        {mode === "in" && <button type="button" className="mt-3 text-sm underline text-muted-foreground" onClick={() => {setMode("reset");setNotice("");}}>Esqueci minha senha</button>}
        <div className="my-4 text-center text-xs text-muted-foreground">ou</div>
        <div className="space-y-2">
          <Button type="button" variant="outline" className="google-sign-in w-full" disabled={busy} onClick={() => social("google")}><G />Continuar com Google</Button>
          <Button type="button" variant="outline" className="w-full" disabled={busy} onClick={() => social("lovable")}><LovableMark />Continuar com Lovable</Button>
        </div>
        <button className="mt-5 w-full text-sm text-muted-foreground underline" onClick={() => {setMode(mode === "in" ? "up" : "in");setNotice("");}}>
          {mode === "in" ? "Não tem conta? Cadastre-se" : "Já tem conta? Entrar"}
        </button>
      </div>
    </div>
  );
}
