import { INSPETORES, type Demanda } from "./sentinela-data";
import { ehDemandaAtiva, ehPrazoCritico, ehPrazoVencido } from "./prazos-criticos";

export type CargaInspetor = {
  nome: string;
  total: number;
  criticas: number;
  vencidas: number;
};

/**
 * Carga de trabalho de cada inspetor: só contam demandas ativas
 * (exclui concluídas e arquivadas). `criticas` são as ativas com prazo
 * em até LIMITE_DIAS_CRITICO dias ou já atrasadas; `vencidas` as atrasadas.
 */
export function cargaPorInspetor(demandas: Demanda[], dataReferencia?: string): CargaInspetor[] {
  return INSPETORES.map((nome) => {
    const doInspetor = demandas.filter((d) => d.inspetor === nome && ehDemandaAtiva(d));
    return {
      nome,
      total: doInspetor.length,
      criticas: doInspetor.filter((d) => ehPrazoCritico(d, dataReferencia)).length,
      vencidas: doInspetor.filter((d) => ehPrazoVencido(d, dataReferencia)).length,
    };
  }).sort((a, b) => b.total - a.total);
}

/**
 * Aceita apenas inspetores conhecidos; retorna null para valores livres,
 * para que a URL nunca aplique um filtro inexistente.
 */
export function inspetorDaUrl(valor: unknown): string | null {
  if (typeof valor !== "string") return null;
  const nome = valor.trim();
  return INSPETORES.includes(nome) ? nome : null;
}
