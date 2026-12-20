import { createFileRoute, redirect } from "@tanstack/react-router";
import { pageHead } from "@/lib/metadata";
export const Route = createFileRoute("/")({ head: () => pageHead("Gestão de motoristas", "Cadastro de motoristas, CNH e acesso individual."), beforeLoad: () => { throw redirect({to:"/motoristas"}); } });
