export function onlyDigits(v: string) { return v.replace(/\D/g, ""); }

export function maskCpf(v: string) {
  return onlyDigits(v).slice(0, 11)
    .replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}
export function maskCep(v: string) { return onlyDigits(v).slice(0, 8).replace(/(\d{5})(\d)/, "$1-$2"); }
export function maskPhone(v: string) {
  const d = onlyDigits(v).slice(0, 11);
  if (d.length <= 10) return d.replace(/(\d{2})(\d)/, "($1) $2").replace(/(\d{4})(\d)/, "$1-$2");
  return d.replace(/(\d{2})(\d)/, "($1) $2").replace(/(\d{5})(\d)/, "$1-$2");
}

export function isValidCpf(value: string) {
  const c = onlyDigits(value);
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  const calc = (len: number) => {
    let s = 0;
    for (let i = 0; i < len; i++) s += Number(c[i]) * (len + 1 - i);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return calc(9) === Number(c[9]) && calc(10) === Number(c[10]);
}

export type CnhStatus = "vencida" | "vencendo" | "ok" | "sem_data";
/** vencida: date before today; vencendo: within 30 days (inclusive). */
export function cnhStatus(venc: string | null | undefined, today = new Date()): CnhStatus {
  if (!venc) return "sem_data";
  const [y, m, d] = venc.split("-").map(Number);
  const v = Date.UTC(y!, m! - 1, d!);
  const t = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.round((v - t) / 86400000);
  if (days < 0) return "vencida";
  if (days <= 30) return "vencendo";
  return "ok";
}

export function formatDate(iso: string | null | undefined) {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

export type ViaCep = { logradouro: string; bairro: string; localidade: string; uf: string; erro?: boolean };
export async function fetchCep(cep: string): Promise<ViaCep | null> {
  const d = onlyDigits(cep);
  if (d.length !== 8) return null;
  const r = await fetch(`https://viacep.com.br/ws/${d}/json/`);
  if (!r.ok) return null;
  const j = (await r.json()) as ViaCep;
  return j.erro ? null : j;
}

export function whatsappLink(phone: string) {
  return `https://wa.me/55${onlyDigits(phone)}`;
}
