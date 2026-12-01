import { ehDemandaAtiva } from "./prazos-criticos";
import type { Demanda } from "./sentinela-data";

const VALORES_SEM_INSPETOR = new Set([
  "",
  "sem inspetor",
  "nao atribuido",
  "não atribuído",
  "pendente",
  "a definir",
]);

export function estaSemInspetor(demanda: Pick<Demanda, "inspetor">): boolean {
  const valor = (demanda.inspetor ?? "").trim().toLowerCase();
  return VALORES_SEM_INSPETOR.has(valor);
}

export function ehPendenteTriagem(demanda: Pick<Demanda, "inspetor" | "status">): boolean {
  return ehDemandaAtiva(demanda) && estaSemInspetor(demanda);
}

export function filtrarDemandasSemInspetor<T extends Pick<Demanda, "inspetor" | "status">>(
  demandas: T[],
): T[] {
  return demandas.filter((d) => ehPendenteTriagem(d));
}

export function rotuloInspetor(inspetor: string | null | undefined): string {
  const valor = (inspetor ?? "").trim();
  return estaSemInspetor({ inspetor: valor }) ? "Sem inspetor" : valor;

}

}

