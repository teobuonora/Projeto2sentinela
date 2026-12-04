import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { arquivarDemanda } from "./arquivamento-demanda";
import { dataLocalIso, marcarComoRespondida } from "./retorno-institucional";

export type Status = "recebidas" | "analise" | "atendimento" | "concluidas" | "arquivada";

export const STATUS_LIST: { id: Exclude<Status, "arquivada">; label: string }[] = [
  { id: "recebidas", label: "Recebidas" },
  { id: "analise", label: "Em Análise" },
  { id: "atendimento", label: "Em Atendimento" },
  { id: "concluidas", label: "Concluídas" },
];

export const STATUS_TODOS: { id: Status; label: string }[] = [
  ...STATUS_LIST,
  { id: "arquivada", label: "Arquivado" },
];

export function labelStatus(status: Status): string {
  return STATUS_TODOS.find((s) => s.id === status)?.label ?? status;
}

export const INSPETORES = ["João Furtado", "Rafael Lins", "Téo Buonora", "Marina Tavares", "Carla Meneses"];

export type Demanda = {
  id: string;
  protocolo: string;
  orgao: string;
  inspetor: string;
  prazo: string; // ISO date
  status: Status;
  assunto: string;
  parecer: string;
  anexos: string[];
  historico: { data: string; autor: string; acao: string }[];
  data_encerramento: string | null;
};

export function diasRestantes(prazo: string) {
  const d = new Date(prazo + "T00:00:00");
  const base = new Date(dataLocalIso() + "T00:00:00");
  return Math.round((d.getTime() - base.getTime()) / 86400000);
}

export type Severidade = "atrasado" | "hoje" | "atencao" | "prazo";

export function severidade(prazo: string): Severidade {
  const d = diasRestantes(prazo);
  if (d < 0) return "atrasado";
  if (d === 0) return "hoje";
  if (d <= 5) return "atencao";
  return "prazo";
}

export const SEVERIDADE_LABEL: Record<Severidade, string> = {
  atrasado: "Atrasado",
  hoje: "Vence hoje",
  atencao: "Atenção",
  prazo: "No prazo",
};

export const SEVERIDADE_CLASS: Record<Severidade, string> = {
  atrasado: "bg-danger-soft text-danger border-danger/25",
  hoje: "bg-danger-soft text-danger border-danger/25",
  atencao: "bg-warning-soft text-warning border-warning/30",
  prazo: "bg-success-soft text-success border-success/25",
};

export function formatarData(d: string) {
  const [y, m, day] = d.split("-");
  return `${day}/${m}/${y}`;
}

type Ctx = {
  demandas: Demanda[];
  usuarioAtual: string;
  upsert: (d: Demanda) => void;
  mover: (id: string, status: Status) => void;
  registrarRetorno: (d: Demanda) => Demanda;
  arquivar: (d: Demanda) => Demanda;
  novoId: () => string;
};

const DataContext = createContext<Ctx | null>(null);

type Row = {
  id: string; protocolo: string; orgao: string; inspetor: string; prazo: string;
  status: string; assunto: string; parecer: string; anexos: unknown; historico: unknown;
  data_encerramento: string | null;
};
const fromRow = (r: Row): Demanda => ({
  ...r,
  status: r.status as Status,
  anexos: (r.anexos as string[]) ?? [],
  historico: (r.historico as Demanda["historico"]) ?? [],
  data_encerramento: r.data_encerramento ?? null,
});
const toRow = (d: Demanda) => ({
  id: d.id, protocolo: d.protocolo, orgao: d.orgao, inspetor: d.inspetor, prazo: d.prazo,
  status: d.status, assunto: d.assunto, parecer: d.parecer, anexos: d.anexos, historico: d.historico,
  data_encerramento: d.data_encerramento,
  updated_at: new Date().toISOString(),
});

export function SentinelaProvider({
  children,
  usuarioAtual = "Servidor",
}: {
  children: ReactNode;
  usuarioAtual?: string;
}) {
  const [demandas, setDemandas] = useState<Demanda[]>([]);
  const ref = useRef(demandas);
  ref.current = demandas;

  const carregar = useCallback(async () => {
    const { data, error } = await supabase.from("demandas").select("*").order("created_at", { ascending: false });
    if (error) {
      toast.error("Erro ao carregar demandas");
      return;
    }
    setDemandas((data as Row[]).map(fromRow));
  }, []);

  useEffect(() => {
    carregar();
    const ch = supabase
      .channel("demandas-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "demandas" }, () => carregar())
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [carregar]);

  const salvar = async (d: Demanda) => {
    const { error } = await supabase.from("demandas").upsert(toRow(d) as never);
    if (error) {
      toast.error("Não foi possível salvar a demanda");
      carregar();
    }
  };

  const value = useMemo<Ctx>(
    () => ({
      demandas,
      usuarioAtual,
      novoId: () => crypto.randomUUID(),
      upsert: (d) => {
        setDemandas((prev) =>
          prev.some((p) => p.id === d.id) ? prev.map((p) => (p.id === d.id ? d : p)) : [d, ...prev],
        );
        salvar(d);
      },
      registrarRetorno: (d) => {
        const atualizada = marcarComoRespondida(d, usuarioAtual);
        setDemandas((prev) =>
          prev.some((p) => p.id === atualizada.id)
            ? prev.map((p) => (p.id === atualizada.id ? atualizada : p))
            : [atualizada, ...prev],
        );
        salvar(atualizada);
        return atualizada;
      },
      mover: (id, status) => {
        const p = ref.current.find((x) => x.id === id);
        if (!p) return;
        const dataHoje = dataLocalIso();
        const dataEncerramento =
          status === "concluidas" ? (p.data_encerramento ?? dataHoje) : null;
        const d: Demanda = {
          ...p,
          status,
          data_encerramento: dataEncerramento,
          historico: [
            ...p.historico,
            {
              data: dataHoje,
              autor: usuarioAtual,
              acao: `Movida para ${labelStatus(status)}`,
            },
          ],
        };
        setDemandas((prev) => prev.map((x) => (x.id === id ? d : x)));
        salvar(d);
      },
      arquivar: (d) => {
        const arquivada = arquivarDemanda(d, usuarioAtual);
        setDemandas((prev) =>
          prev.some((p) => p.id === arquivada.id)
            ? prev.map((p) => (p.id === arquivada.id ? arquivada : p))
            : [arquivada, ...prev],
        );
        salvar(arquivada);
        return arquivada;
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [demandas, usuarioAtual],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useSentinela() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useSentinela precisa do SentinelaProvider");
  return ctx;
}
