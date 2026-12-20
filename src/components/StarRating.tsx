import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

export function StarRating({ value, onChange, size = "md" }: { value: number; onChange?: (v: number) => void; size?: "sm" | "md" }) {
  const s = size === "sm" ? "size-3.5" : "size-6";
  return (
    <div className="flex gap-0.5" role={onChange ? "radiogroup" : undefined} aria-label="Classificação">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" disabled={!onChange} aria-label={`${n} estrela${n > 1 ? "s" : ""}`}
          onClick={() => onChange?.(n === value ? 0 : n)} className={cn(onChange && "cursor-pointer transition-transform hover:scale-110")}>
          <Star className={cn(s, n <= value ? "fill-accent text-accent" : "text-border")} />
        </button>
      ))}
    </div>
  );
}
