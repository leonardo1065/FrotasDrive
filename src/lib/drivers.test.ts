import { describe, it, expect } from "vitest";
import { isValidCpf, cnhStatus } from "./drivers";

describe("CPF", () => {
  it("aceita CPF válido", () => expect(isValidCpf("529.982.247-25")).toBe(true));
  it("rejeita dígito errado", () => expect(isValidCpf("529.982.247-24")).toBe(false));
  it("rejeita repetidos", () => expect(isValidCpf("111.111.111-11")).toBe(false));
});
describe("vencimento CNH", () => {
  const today = new Date(2026, 10, 22);
  it("vencida ontem", () => expect(cnhStatus("2026-11-21", today)).toBe("vencida"));
  it("vence em 30 dias", () => expect(cnhStatus("2026-12-22", today)).toBe("vencendo"));
  it("31 dias ok", () => expect(cnhStatus("2026-12-23", today)).toBe("ok"));
});
