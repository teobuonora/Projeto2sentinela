import { describe, it as test } from "node:test";
import assert from "node:assert/strict";
import {
  ehPrazoCritico,
  ehPrazoVencido,
  filtrarDemandasCriticas,
  priorizarPorPrazoCritico,
} from "./prazos-criticos";
import type { Demanda } from "./sentinela-data";

const DATA_REF = "2026-12-01";

function criarDemanda(id: string, status: Demanda["status"], prazo: string): Demanda {
  return {
    id,
    protocolo: `VISAT-2026-${id}`,
    orgao: "MPT",
    inspetor: "João Furtado",
    prazo,
    status,
    assunto: "Demanda de teste",
    parecer: "",
    anexos: [],
    historico: [],
    data_encerramento: status === "concluidas" ? DATA_REF : null,
  };
}

describe("Priorização de prazos críticos (<= 5 dias ou atrasadas)", () => {
  const atrasada = criarDemanda("001", "analise", "2026-11-28"); // -3 dias
  const venceHoje = criarDemanda("002", "atendimento", "2026-12-01"); // 0 dias
  const limiteCincoDias = criarDemanda("003", "recebidas", "2026-12-06"); // +5 dias
  const foraDoLimite = criarDemanda("004", "recebidas", "2026-12-07"); // +6 dias
  const concluidaAtrasada = criarDemanda("005", "concluidas", "2026-11-20");
  const arquivadaAtrasada = criarDemanda("006", "arquivada", "2026-11-20");

  test("identifica apenas demandas ativas vencidas ou vencendo em até 5 dias como críticas", () => {
    assert.equal(ehPrazoCritico(atrasada, DATA_REF), true);
    assert.equal(ehPrazoCritico(venceHoje, DATA_REF), true);
    assert.equal(ehPrazoCritico(limiteCincoDias, DATA_REF), true);
    assert.equal(ehPrazoCritico(foraDoLimite, DATA_REF), false);
    assert.equal(ehPrazoCritico(concluidaAtrasada, DATA_REF), false);
    assert.equal(ehPrazoCritico(arquivadaAtrasada, DATA_REF), false);
  });

  test("identifica somente demandas ativas com prazo passado como vencidas", () => {
    assert.equal(ehPrazoVencido(atrasada, DATA_REF), true);
    assert.equal(ehPrazoVencido(venceHoje, DATA_REF), false);
    assert.equal(ehPrazoVencido(concluidaAtrasada, DATA_REF), false);
  });

  test("filtra apenas demandas críticas ativas", () => {
    const resultado = filtrarDemandasCriticas(
      [foraDoLimite, limiteCincoDias, concluidaAtrasada, atrasada, arquivadaAtrasada, venceHoje],
      DATA_REF,
    );
    assert.deepEqual(
      resultado.map((d) => d.id),
      ["003", "001", "002"],
    );
  });

  test("prioriza demandas críticas no topo ordenadas da mais urgente para a menos urgente", () => {
    const outraRegular = criarDemanda("007", "recebidas", "2026-12-20");
    const ordenadas = priorizarPorPrazoCritico(
      [foraDoLimite, limiteCincoDias, outraRegular, venceHoje, atrasada],
      DATA_REF,
    );
    assert.deepEqual(
      ordenadas.map((d) => d.id),
      ["001", "002", "003", "004", "007"],
    );
  });
});