import { createFileRoute, Outlet, redirect, Link, useRouter } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { accessQuery } from "@/lib/access";
import { LogOut, Truck } from "lucide-react";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    return { user: data.user };
  },
  component: Layout,
});

function Layout() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: access } = useSuspenseQuery(accessQuery);
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link to="/motoristas" className="flex items-center gap-2 font-display text-lg font-bold">
            <span className="grid size-8 place-items-center rounded-md bg-accent text-accent-foreground"><Truck className="size-4" /></span>
            Frota<span className="text-accent">Cadastro</span>
          </Link>
          <nav className="flex flex-wrap items-center gap-3 text-sm">
            <Link to="/motoristas">{access.isAdmin ? "Motoristas" : "Minha ficha"}</Link>
            {access.isAdmin && <Link to="/equipe">Autorizações</Link>}
            <Link to="/perfil">Meu perfil</Link>
          <Button variant="ghost" size="sm" className="hover:bg-sidebar-accent hover:text-primary-foreground"
            onClick={async () => { await queryClient.cancelQueries(); queryClient.clear(); await supabase.auth.signOut(); router.navigate({ to: "/auth", replace: true }); }}>
            <LogOut className="size-4" /> Sair
          </Button>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6"><Outlet /></main>
    </div>
  );
}
