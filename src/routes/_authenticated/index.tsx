import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Eye,
  FolderOpen,
  Search,
  UserX,
  X,
} from "lucide-react";


import { DemandaModal } from "@/components/demanda-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { cargaPorInspetor } from "@/lib/carga-inspetor";
import { filtrarDemandasPorProtocolo } from "@/lib/busca-protocolo";
import {
  classeDestaqueCritico,
  ehPrazoCritico,
  ehPrazoVencido,
  filtrarDemandasCriticas,
  priorizarPorPrazoCritico,
} from "@/lib/prazos-criticos";
import { filtrarDemandasSemInspetor, rotuloInspetor } from "@/lib/triagem-demanda";
import {
  SEVERIDADE_CLASS,
  SEVERIDADE_LABEL,

  formatarData,
  labelStatus,
  severidade,
  useSentinela,
  type Demanda,
} from "@/lib/sentinela-data";

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({
    meta: [
      { title: "Dashboard · Sentinela VISAT" },
      {
        name: "description",
        content:
          "Visão geral das demandas ativas, prazos legais próximos do vencimento e carga de trabalho dos inspetores da VISAT.",
      },
      { property: "og:title", content: "Dashboard · Sentinela VISAT" },
      {
        property: "og:description",
        content: "Painel gerencial de demandas e prazos legais da VISAT Recife.",
      },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { demandas } = useSentinela();
  const navigate = useNavigate();
  const [busca, setBusca] = useState("");
  const [filtroAlerta, setFiltroAlerta] = useState<"todos" | "vencidos">("todos");
  const [selecionada, setSelecionada] = useState<Demanda | null>(null);
  const [modalAberta, setModalAberta] = useState(false);

  const ativas = demandas.filter((d) => d.status !== "concluidas" && d.status !== "arquivada");
  const criticas = useMemo(() => priorizarPorPrazoCritico(filtrarDemandasCriticas(ativas)), [ativas]);
  const vencidasCount = useMemo(() => criticas.filter((d) => ehPrazoVencido(d)).length, [criticas]);
  const alertasVisiveis = useMemo(
    () => (filtroAlerta === "vencidos" ? criticas.filter((d) => ehPrazoVencido(d)) : criticas),
    [criticas, filtroAlerta],
  );
  const concluidas = demandas.filter((d) => d.status === "concluidas");

  const resultados = useMemo(() => {
    if (!busca.trim()) return [];
    return filtrarDemandasPorProtocolo(demandas, busca);
  }, [busca, demandas]);

  const carga = useMemo(() => cargaPorInspetor(ativas), [ativas]);
  const semInspetorCount = useMemo(() => filtrarDemandasSemInspetor(ativas).length, [ativas]);
  const maxCarga = Math.max(1, ...carga.map((c) => c.total));

  const aoSubmeterBusca = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const termo = busca.trim();
    if (!termo) return;
    void navigate({ to: "/demandas", search: { protocolo: termo } });
  };

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Panorama em tempo real das demandas externas recebidas pela VISAT.
          </p>
        </div>
      </div>

      <Card className="card-elevated border-border">
        <CardContent className="space-y-3 pt-6">
          <form onSubmit={aoSubmeterBusca} className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Busca rápida por número de protocolo (ex.: VISAT-2026-00841)"
              aria-label="Busca rápida por número de protocolo"
              className="h-12 pl-10 pr-10 text-base"
            />
            {busca && (
              <button
                type="button"
                onClick={() => setBusca("")}
                aria-label="Limpar busca"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            )}
          </form>
          {busca && (
            <div className="divide-y divide-border rounded-lg border border-border">
              {resultados.length === 0 && (
                <p className="p-3 text-sm text-muted-foreground">Nenhum protocolo encontrado.</p>
              )}
              {resultados.map((d) => (
                <div
                  key={d.id}
                  className={`flex flex-wrap items-center justify-between gap-2 p-3 transition-colors hover:bg-accent/40 ${
                    ehPrazoCritico(d) ? classeDestaqueCritico(d) : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelecionada(d);
                      setModalAberta(true);
                    }}
                    aria-label={`Ver detalhes da demanda ${d.protocolo}`}
                    className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-3 text-left"
                  >
                    <span className="min-w-0 flex-1">
                      <p className="font-medium tabular-nums">{d.protocolo}</p>
                      <p className="text-sm text-muted-foreground">
                        {d.orgao} · {d.assunto}
                      </p>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <Badge variant="outline">
                        {labelStatus(d.status)}
                      </Badge>
                      <Badge
                        variant="outline"
                        className={
                          d.status === "concluidas"
                            ? "bg-success-soft text-success border-success/25"
                            : d.status === "arquivada"
                              ? "bg-danger-soft text-danger border-danger/25"
                              : SEVERIDADE_CLASS[severidade(d.prazo)]
                        }
                      >
                        {d.status === "concluidas" && d.data_encerramento
                          ? `Respondida · ${formatarData(d.data_encerramento)}`
                          : d.status === "arquivada"
                            ? "Arquivado"
                            : formatarData(d.prazo)}
                      </Badge>
                      <span className="flex items-center gap-1 text-xs font-medium text-primary">
                        <Eye className="size-3.5" />
                        Ver detalhes
                      </span>
                    </span>
                  </button>
                  {d.status !== "arquivada" && (
                    <Button variant="ghost" size="sm" asChild className="shrink-0">
                      <Link to="/demandas" search={{ protocolo: d.protocolo }}>
                        Ver card
                        <ArrowUpRight className="size-3.5" />
                      </Link>
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard
          titulo="Demandas ativas"
          valor={ativas.length}
          detalhe={`${demandas.length} demandas cadastradas no total`}
          icone={<FolderOpen className="size-5" />}
        />
        <MetricCard
          titulo="Prazos próximos do vencimento"
          valor={criticas.length}
          detalhe="Vencendo em até 5 dias ou já atrasadas"
          icone={<AlertTriangle className="size-5" />}
          destaque
        />
        <MetricCard
          titulo="Concluídas"
          valor={concluidas.length}
          detalhe="Com retorno institucional registrado"
          icone={<CheckCircle2 className="size-5" />}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="card-elevated border-border lg:col-span-3">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Carga de trabalho por inspetor</CardTitle>
            <Button
              variant="ghost"
              size="sm"
              asChild
              className={`h-7 px-2 text-xs ${
                semInspetorCount > 0 ? "bg-warning-soft text-warning hover:bg-warning-soft/80 hover:text-warning" : "text-muted-foreground"
              }`}
            >
              <Link to="/demandas" search={{ semInspetor: true }}>
                <UserX className="size-3.5" />
                Sem inspetor ({semInspetorCount})
                <ArrowUpRight className="size-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-1">
            {carga.map((c) => (
              <button
                key={c.nome}
                type="button"
                onClick={() => void navigate({ to: "/demandas", search: { inspetor: c.nome } })}
                aria-label={`Abrir demandas de ${c.nome} no quadro${
                  c.criticas > 0 ? ` · ${c.criticas} com prazo crítico` : ""
                }`}
                className="-mx-2 w-full space-y-1.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-accent/40"
              >
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="flex min-w-0 items-center gap-2 font-medium">
                    <span className="truncate">{c.nome}</span>
                    {c.criticas > 0 && (
                      <span
                        className={`flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${
                          c.vencidas > 0 ? "bg-danger-soft text-danger" : "bg-warning-soft text-warning"
                        }`}
                        title={
                          c.vencidas > 0
                            ? `${c.criticas} com prazo crítico, ${c.vencidas} atrasada(s)`
                            : `${c.criticas} com prazo crítico`
                        }
                      >
                        <AlertTriangle className="size-3" />
                        {c.criticas}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-muted-foreground">{c.total} demandas ativas</span>
                </div>
                <Progress value={(c.total / maxCarga) * 100} className="h-2" />
              </button>
            ))}
          </CardContent>
        </Card>

        <Card className="card-elevated border-border lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Prazos em alerta</CardTitle>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" asChild className="h-7 px-2 text-xs text-primary">
                <Link to="/demandas" search={{ criticas: true }}>
                  Ver no quadro
                  <ArrowUpRight className="size-3.5" />
                </Link>
              </Button>
              <CalendarClock className="size-4 text-muted-foreground" />
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {criticas.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar prazos em alerta">
                <Button
                  type="button"
                  size="sm"
                  variant={filtroAlerta === "todos" ? "secondary" : "ghost"}
                  className="h-7 px-2.5 text-xs"
                  onClick={() => setFiltroAlerta("todos")}
                >
                  Todos críticos ({criticas.length})
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={filtroAlerta === "vencidos" ? "secondary" : "ghost"}
                  className={`h-7 px-2.5 text-xs ${filtroAlerta === "vencidos" ? "bg-danger-soft text-danger hover:bg-danger-soft/80" : ""}`}
                  onClick={() => setFiltroAlerta("vencidos")}
                >
                  Atrasados ({vencidasCount})
                </Button>
              </div>
            )}
            {alertasVisiveis.length === 0 && (
              <p className="text-sm text-muted-foreground">
                {filtroAlerta === "vencidos"
                  ? "Nenhuma demanda atrasada no momento."
                  : "Nenhum prazo crítico no momento."}
              </p>
            )}
            {alertasVisiveis.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  setSelecionada(d);
                  setModalAberta(true);
                }}
                className={`flex w-full items-center justify-between gap-3 rounded-lg border border-border p-3 text-left transition-colors hover:bg-accent/40 ${classeDestaqueCritico(d)}`}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium tabular-nums">{d.protocolo}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {d.orgao} · {rotuloInspetor(d.inspetor)}
                  </p>
                </div>
                <Badge variant="outline" className={`shrink-0 ${SEVERIDADE_CLASS[severidade(d.prazo)]}`}>
                  {SEVERIDADE_LABEL[severidade(d.prazo)]} · {formatarData(d.prazo)}
                </Badge>
              </button>
            ))}
          </CardContent>
        </Card>
      </div>

      <DemandaModal open={modalAberta} onOpenChange={setModalAberta} demanda={selecionada} />
    </div>
  );
}

function MetricCard({
  titulo,
  valor,
  detalhe,
  icone,
  destaque,
}: {
  titulo: string;
  valor: number;
  detalhe: string;
  icone: React.ReactNode;
  destaque?: boolean;
}) {
  return (
    <Card className="card-elevated border-border">
      <CardContent className="pt-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm text-muted-foreground">{titulo}</p>
            <p
              className={`mt-2 font-display text-4xl font-semibold ${destaque ? "text-danger" : "text-foreground"}`}
            >
              {valor}
            </p>
          </div>
          <span
            className={`flex size-10 items-center justify-center rounded-lg ${
              destaque ? "bg-danger-soft text-danger" : "bg-accent text-accent-foreground"
            }`}
          >
            {icone}
          </span>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">{detalhe}</p>
      </CardContent>
    </Card>
  );
}
