import { createFileRoute, useNavigate, redirect } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useState } from "react";
import { accessQuery } from "@/lib/access";
import { pageHead } from "@/lib/metadata";
import { DriverForm } from "@/components/DriverForm";

export const Route = createFileRoute("/_authenticated/motoristas/novo")({
  head: () => pageHead("Novo motorista", "Cadastrar um motorista."),
  beforeLoad: async ({ context }) => { const access = await context.queryClient.fetchQuery(accessQuery); if(!access.isAdmin) throw redirect({to:"/minha-ficha"}); },
  component: Novo,
});

function Novo() {
  const [driverId] = useState(() => crypto.randomUUID());
  const nav = useNavigate(); const qc = useQueryClient();
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <h1 className="text-3xl font-extrabold">Novo motorista</h1>
      <DriverForm driverId={driverId} submitLabel="Cadastrar motorista" onSubmit={async (v) => {
        const { data, error } = await supabase.from("drivers").insert({...v,id:driverId}).select("id").single();
        if (error) throw error;
        await qc.invalidateQueries({ queryKey: ["drivers"] });
        toast.success("Motorista cadastrado");
        nav({ to: "/motoristas/$id", params: { id: data.id } });
      }} />
    </div>
  );
}
