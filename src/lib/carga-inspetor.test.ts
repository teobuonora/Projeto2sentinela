import { describe, expect, it } from "vitest";

import { cargaPorInspetor, inspetorDaUrl } from "./carga-inspetor";
import type { Demanda } from "./sentinela-data";

const DATA_REF = "2026-12-01";

function demanda(parcial: Partial<Demanda> & Pick<Demanda, "protocolo" | "inspetor" | "prazo">): Demanda {
  return {
    id: parcial.protocolo,
    orgao: "MPT",
    status: "analise",
    assunto: "Assunto de teste",
    parecer: "",
    anexos: [],
    historico: [],
    data_encerramento: null,
    ...parcial,
  };
}

describe("cargaPorInspetor", () => {
  const demandas = [
    demanda({ protocolo: "VISAT-2026-00001", inspetor: "João Furtado", prazo: "2026-11-28" }),
    demanda({ protocolo: "VISAT-2026-00002", inspetor: "João Furtado", prazo: "2026-12-20" }),
    demanda({ protocolo: "VISAT-2026-00003", inspetor: "Rafael Lins", prazo: "2026-12-04" }),
    demanda({
      protocolo: "VISAT-2026-00004",
      inspetor: "Téo Buonora",
      prazo: "2026-11-30",
      status: "concluidas",
    }),
  ];

  it("conta apenas demandas ativas e separa as críticas das atrasadas", () => {
    const carga = cargaPorInspetor(demandas, DATA_REF);
    const joao = carga.find((c) => c.nome === "João Furtado");
    const rafael = carga.find((c) => c.nome === "Rafael Lins");
    const teo = carga.find((c) => c.nome === "Téo Buonora");

    expect(joao?.total).toBe(2);
    expect(joao?.criticas).toBe(1);
    expect(joao?.vencidas).toBe(1);

    expect(rafael?.total).toBe(1);
    expect(rafael?.criticas).toBe(1);
    expect(rafael?.vencidas).toBe(0);

    expect(teo?.total).toBe(0);
    expect(teo?.criticas).toBe(0);
  });

  it("ordena da maior carga para a menor", () => {
    const carga = cargaPorInspetor(demandas, DATA_REF);
    expect(carga[0]?.nome).toBe("João Furtado");
    const totais = carga.map((c) => c.total);
    expect([...totais].sort((a, b) => b - a)).toEqual(totais);
  });
});

describe("inspetorDaUrl", () => {
  it("aceita somente inspetores cadastrados", () => {
    expect(inspetorDaUrl("Rafael Lins")).toBe("Rafael Lins");
    expect(inspetorDaUrl("  Marina Tavares  ")).toBe("Marina Tavares");
    expect(inspetorDaUrl("Inspetor Fantasma")).toBeNull();
    expect(inspetorDaUrl(undefined)).toBeNull();
    expect(inspetorDaUrl(42)).toBeNull();
  });
});
