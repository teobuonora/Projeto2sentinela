import { describe, it as test } from "node:test";
import assert from "node:assert/strict";
import {
  ehPendenteTriagem,
  estaSemInspetor,
  filtrarDemandasSemInspetor,
  rotuloInspetor,
} from "./triagem-demanda";
import type { Demanda } from "./sentinela-data";

function criarDemanda(
  id: string,
  inspetor: string,
  status: Demanda["status"],
): Demanda {
  return {
    id,
    protocolo: `VISAT-2026-${id}`,
    orgao: "MPT",
    inspetor,
    prazo: "2026-12-15",
    status,
    assunto: "Demanda de triagem",
    parecer: "",
    anexos: [],
    historico: [],
    data_encerramento: status === "concluidas" ? "2026-12-01" : null,
  };
}

describe("Triagem de demandas sem inspetor", () => {
  test("identifica demandas sem inspetor atribuído (vazio, espaços ou marcador)", () => {
    assert.equal(estaSemInspetor({ inspetor: "" }), true);
    assert.equal(estaSemInspetor({ inspetor: "   " }), true);
    assert.equal(estaSemInspetor({ inspetor: "Não atribuído" }), true);
    assert.equal(estaSemInspetor({ inspetor: "Sem inspetor" }), true);
    assert.equal(estaSemInspetor({ inspetor: "João Furtado" }), false);
  });

  test("considera pendente de triagem apenas demandas ativas sem inspetor", () => {
    const recebidaVazia = criarDemanda("001", "", "recebidas");
    const analiseEspacos = criarDemanda("002", "   ", "analise");
    const atribuida = criarDemanda("003", "Rafael Lins", "recebidas");
    const concluidaVazia = criarDemanda("004", "", "concluidas");
    const arquivadaVazia = criarDemanda("005", "", "arquivada");

    assert.equal(ehPendenteTriagem(recebidaVazia), true);
    assert.equal(ehPendenteTriagem(analiseEspacos), true);
    assert.equal(ehPendenteTriagem(atribuida), false);
    assert.equal(ehPendenteTriagem(concluidaVazia), false);
    assert.equal(ehPendenteTriagem(arquivadaVazia), false);

    const filtradas = filtrarDemandasSemInspetor([
      recebidaVazia,
      analiseEspacos,
      atribuida,
      concluidaVazia,
      arquivadaVazia,
    ]);
    assert.deepEqual(
      filtradas.map((d) => d.id),
      ["001", "002"],
    );
  });

  test("exibe rótulo padronizado quando não há inspetor definido", () => {
    assert.equal(rotuloInspetor(""), "Sem inspetor");
    assert.equal(rotuloInspetor("  "), "Sem inspetor");
    assert.equal(rotuloInspetor(null), "Sem inspetor");
    assert.equal(rotuloInspetor("Carla Meneses"), "Carla Meneses");
  });
});