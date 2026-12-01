import { dataLocalIso } from "./retorno-institucional";
import type { Demanda } from "./sentinela-data";

export const LIMITE_DIAS_CRITICO = 5;

export function diasAtePrazo(prazo: string, dataReferencia: string = dataLocalIso()): number {
  const alvo = new Date(`${prazo}T00:00:00`);
  const base = new Date(`${dataReferencia}T00:00:00`);
  return Math.round((alvo.getTime() - base.getTime()) / 86400000);
}

export function ehDemandaAtiva(demanda: Pick<Demanda, "status">): boolean {
  return demanda.status !== "concluidas" && demanda.status !== "arquivada";
}

export function ehPrazoCritico(
  demanda: Pick<Demanda, "status" | "prazo">,
  dataReferencia?: string,
): boolean {
  if (!ehDemandaAtiva(demanda)) return false;
  return diasAtePrazo(demanda.prazo, dataReferencia) <= LIMITE_DIAS_CRITICO;
}

export function ehPrazoVencido(
  demanda: Pick<Demanda, "status" | "prazo">,
  dataReferencia?: string,
): boolean {
  if (!ehDemandaAtiva(demanda)) return false;
  return diasAtePrazo(demanda.prazo, dataReferencia) < 0;
}

export function filtrarDemandasCriticas<T extends Pick<Demanda, "status" | "prazo">>(
  demandas: T[],
  dataReferencia?: string,
): T[] {
  return demandas.filter((d) => ehPrazoCritico(d, dataReferencia));
}

export function priorizarPorPrazoCritico<T extends Pick<Demanda, "status" | "prazo">>(
  demandas: T[],
  dataReferencia?: string,
): T[] {
  const criticas: T[] = [];
  const regulares: T[] = [];

  for (const d of demandas) {
    if (ehPrazoCritico(d, dataReferencia)) {
      criticas.push(d);
    } else {
      regulares.push(d);
    }
  }

  criticas.sort((a, b) => diasAtePrazo(a.prazo, dataReferencia) - diasAtePrazo(b.prazo, dataReferencia));
  return [...criticas, ...regulares];
}

export function classeDestaqueCritico(
  demanda: Pick<Demanda, "status" | "prazo">,
  dataReferencia?: string,
): string {
  if (!ehPrazoCritico(demanda, dataReferencia)) return "";
  const dias = diasAtePrazo(demanda.prazo, dataReferencia);
  if (dias <= 0) {
    return "border-l-4 border-l-danger border-danger/35 bg-danger-soft/20";
  }
  return "border-l-4 border-l-warning border-warning/35 bg-warning-soft/25";
}
