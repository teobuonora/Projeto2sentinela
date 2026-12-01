import { describe, it as test } from "node:test";
import assert from "node:assert/strict";
import { cargaPorInspetor, inspetorDaUrl } from "./carga-inspetor";
import type { Demanda } from "./sentinela-data";

const DATA_REF = "2026-12-01";

function criarDemanda(
  id: string,
  inspetor: string,
  status: Demanda["status"],
  prazo: string,
): Demanda {
  return {
    id,
    protocolo: `VISAT-2026-${id}`,
    orgao: "MPT",
    inspetor,
    prazo,
    status,
    assunto: "Demanda de teste",
    parecer: "",
    anexos: [],
    historico: [],
    data_encerramento: status === "concluidas" ? DATA_REF : null,
  };
}

describe("Carga de trabalho por inspetor", () => {
  const atrasada = criarDemanda("001", "João Furtado", "atendimento", "2026-11-28");
  const noPrazo = criarDemanda("002", "João Furtado", "recebidas", "2026-12-20");
  const atencao = criarDemanda("003", "Rafael Lins", "analise", "2026-12-04");
  const concluidaAtrasada = criarDemanda("004", "Téo Buonora", "concluidas", "2026-11-30");
  const arquivadaAtrasada = criarDemanda("005", "Marina Tavares", "arquivada", "2026-11-30");
  const demandas = [atrasada, noPrazo, atencao, concluidaAtrasada, arquivadaAtrasada];

  test("conta apenas demandas ativas e separa as críticas das atrasadas", () => {
    const carga = cargaPorInspetor(demandas, DATA_REF);
    const joao = carga.find((c) => c.nome === "João Furtado");
    const rafael = carga.find((c) => c.nome === "Rafael Lins");
    const teo = carga.find((c) => c.nome === "Téo Buonora");
    const marina = carga.find((c) => c.nome === "Marina Tavares");

    assert.equal(joao?.total, 2);
    assert.equal(joao?.criticas, 1);
    assert.equal(joao?.vencidas, 1);

    assert.equal(rafael?.total, 1);
    assert.equal(rafael?.criticas, 1);
    assert.equal(rafael?.vencidas, 0);

    assert.equal(teo?.total, 0);
    assert.equal(teo?.criticas, 0);
    assert.equal(marina?.total, 0);
    assert.equal(marina?.criticas, 0);
  });

  test("ordena da maior carga para a menor", () => {
    const carga = cargaPorInspetor(demandas, DATA_REF);
    assert.equal(carga[0]?.nome, "João Furtado");
    const totais = carga.map((c) => c.total);
    assert.deepEqual(totais, [...totais].sort((a, b) => b - a));
  });
});

describe("Inspetor vindo da URL", () => {
  test("aceita somente inspetores cadastrados", () => {
    assert.equal(inspetorDaUrl("Rafael Lins"), "Rafael Lins");
    assert.equal(inspetorDaUrl("  Marina Tavares  "), "Marina Tavares");
    assert.equal(inspetorDaUrl("Inspetor Fantasma"), null);
    assert.equal(inspetorDaUrl(undefined), null);
    assert.equal(inspetorDaUrl(42), null);
  });
});
