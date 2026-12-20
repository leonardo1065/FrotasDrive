import { cnhStatus, formatDate } from "@/lib/drivers";
import { cn } from "@/lib/utils";

export function CnhBadge({ venc }: { venc: string | null }) {
  const st = cnhStatus(venc);
  const map = {
    vencida: ["CNH vencida", "bg-destructive/12 text-destructive"],
    vencendo: ["Vence em breve", "bg-warning/20 text-accent-foreground"],
    ok: ["CNH válida", "bg-success/15 text-success"],
    sem_data: ["Sem vencimento", "bg-muted text-muted-foreground"],
  } as const;
  const [label, cls] = map[st];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold", cls)}>
      {label}{venc && <span className="font-normal opacity-80">· {formatDate(venc)}</span>}
    </span>
  );
}
