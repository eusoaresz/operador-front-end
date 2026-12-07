"use client";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bus,
  CheckCircle2,
  GraduationCap,
  Megaphone,
  Users,
  Wallet,
} from "lucide-react";
import { api, rows } from "../lib/api";
import { RecordData, labels } from "../lib/catalog";
import { Badge } from "./data-view";

const timeZone = "America/Sao_Paulo";
const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString("pt-BR", { timeZone, hour: "2-digit", minute: "2-digit" });
const ordemTurno: Record<string, number> = { MANHA: 0, TARDE: 1, NOITE: 2 };
const DIAS_AVISO_CNH = 30;

type Resumo = {
  viagens: RecordData[];
  confirmados: Record<string, number>;
  motoristas: RecordData[];
  cadastros: number;
  recargas: number;
  avisos: RecordData[];
};

// Uma busca que falha não apaga o resto do resumo.
const ou = async <T,>(promessa: Promise<T>, padrao: T) => {
  try {
    return await promessa;
  } catch {
    return padrao;
  }
};

async function carregarResumo(): Promise<Resumo> {
  const hoje = new Date().toLocaleDateString("en-CA", { timeZone });
  const [viagens, trechos, motoristas, cadastros, recargas, avisos] = await Promise.all([
    ou(api(`viagens?data=${hoje}&limite=100`), []),
    ou(api(`operacao/trechos?data=${hoje}&resumo=1&limite=100`), []),
    ou(api("motoristas?limite=100"), []),
    ou(api("estudantes?statusCadastro=PENDENTE&limite=100"), []),
    ou(api("operador/recargas?status=PENDENTE&limite=100"), []),
    ou(api("avisos/gestao?limite=3"), []),
  ]);
  return {
    viagens: rows(viagens)
      .filter((v) => v.status !== "RASCUNHO")
      .sort((a, b) => ordemTurno[a.turno] - ordemTurno[b.turno] || a.nomeRota.localeCompare(b.nomeRota)),
    confirmados: Object.fromEntries(rows(trechos).map((t) => [t.id, t._count?.participacoes ?? 0])),
    motoristas: rows(motoristas),
    cadastros: rows(cadastros).length,
    recargas: rows(recargas).length,
    avisos: rows(avisos),
  };
}

export function Dashboard({
  name,
  navigate,
}: {
  name: string;
  navigate: (key: string) => void;
}) {
  const [resumo, setResumo] = useState<Resumo | null>(null);
  useEffect(() => {
    let ativo = true;
    void carregarResumo().then((r) => ativo && setResumo(r));
    return () => {
      ativo = false;
    };
  }, []);

  const extenso = new Date().toLocaleDateString("pt-BR", { timeZone, weekday: "long", day: "numeric", month: "long" });
  const hojeExtenso = extenso[0].toUpperCase() + extenso.slice(1);
  const nomeMotorista = (id?: string) =>
    resumo?.motoristas.find((m) => m.id === id)?.usuario?.nome?.split(" ").slice(0, 2).join(" ");
  const trechos = (resumo?.viagens ?? []).flatMap((v) => v.trechos ?? []);
  const confirmadosHoje = trechos.reduce((soma, t) => soma + (resumo?.confirmados[t.id] ?? 0), 0);

  const acoes = [
    { key: "estudantes", icon: GraduationCap, quantidade: resumo?.cadastros ?? 0, texto: "cadastro(s) de estudante para analisar" },
    { key: "financeiro", icon: Wallet, quantidade: resumo?.recargas ?? 0, texto: "recarga(s) esperando confirmação" },
  ].filter((a) => a.quantidade > 0);

  const agora = Date.now();
  const alertas = [
    ...(resumo?.viagens ?? []).flatMap((v) =>
      (v.trechos ?? [])
        .filter((t: RecordData) => !["CONCLUIDO", "CANCELADO"].includes(t.status) && (!t.motoristaId || !t.veiculoId))
        .map((t: RecordData) => ({
          id: t.id,
          texto: `${v.nomeRota} · ${labels[v.turno]} · ${t.sentido === "IDA" ? "ida" : "volta"} ${hora(t.saidaPrevistaEm)} sem ${!t.motoristaId ? "motorista" : "veículo"}`,
          tela: "viagens",
        })),
    ),
    ...(resumo?.motoristas ?? [])
      .filter((m) => m.usuario?.status === "ATIVA" && m.validadeCnh)
      .map((m) => ({ m, dias: Math.ceil((new Date(m.validadeCnh).getTime() - agora) / 86_400_000) }))
      .filter(({ dias }) => dias <= DIAS_AVISO_CNH)
      .map(({ m, dias }) => ({
        id: m.id,
        texto: `CNH de ${m.usuario.nome} ${dias < 0 ? "está vencida" : dias === 0 ? "vence hoje" : `vence em ${dias} dia(s)`}`,
        tela: "motoristas",
      })),
  ];

  return (
    <>
      <section className="resumo-head">
        <div>
          <p className="eyebrow">{hojeExtenso}</p>
          <h1>Olá, {name.split(" ")[0]}</h1>
          <p className="muted">Aqui está o resumo do dia.</p>
        </div>
      </section>

      <div className="kpis">
        <button className="kpi" onClick={() => navigate("viagens")}>
          <Bus size={20} />
          <strong>{resumo ? resumo.viagens.length : "–"}</strong>
          <span>viagens hoje</span>
        </button>
        <button className="kpi" onClick={() => navigate("viagens")}>
          <Users size={20} />
          <strong>{resumo ? confirmadosHoje : "–"}</strong>
          <span>presenças confirmadas</span>
        </button>
        <button className={`kpi ${resumo?.cadastros ? "kpi-alerta" : ""}`} onClick={() => navigate("estudantes")}>
          <GraduationCap size={20} />
          <strong>{resumo ? resumo.cadastros : "–"}</strong>
          <span>cadastros pendentes</span>
        </button>
        <button className={`kpi ${resumo?.recargas ? "kpi-alerta" : ""}`} onClick={() => navigate("financeiro")}>
          <Wallet size={20} />
          <strong>{resumo ? resumo.recargas : "–"}</strong>
          <span>recargas para confirmar</span>
        </button>
      </div>

      <div className="dashboard-grid">
        <section className="panel">
          <div className="section-heading">
            <h2>Viagens de hoje</h2>
            <button className="text-button" onClick={() => navigate("viagens")}>
              Abrir operação <ArrowRight size={16} />
            </button>
          </div>
          {!resumo ? (
            <p className="muted">Carregando…</p>
          ) : resumo.viagens.length === 0 ? (
            <div className="empty">
              <Bus size={30} />
              <p>Nenhuma viagem programada para hoje.</p>
            </div>
          ) : (
            resumo.viagens.map((v) => (
              <div className="viagem-hoje" key={v.id}>
                <div className="viagem-hoje-titulo">
                  <strong>{v.nomeRota}</strong>
                  <span className="muted">{labels[v.turno]}</span>
                </div>
                {(v.trechos ?? []).map((t: RecordData) => {
                  const lugares = (t.capacidade ?? 0) + (t.capacidadeExtra ?? 0);
                  const confirmados = resumo.confirmados[t.id];
                  return (
                    <button className="trecho-hoje" key={t.id} onClick={() => navigate("viagens")}>
                      <span className="trecho-hora">
                        {t.sentido === "IDA" ? "Ida" : "Volta"} {hora(t.saidaPrevistaEm)}
                      </span>
                      <span className={t.motoristaId ? "" : "falta"}>
                        {nomeMotorista(t.motoristaId) ?? "Sem motorista"}
                      </span>
                      <span className="muted">
                        {confirmados === undefined ? "–" : confirmados}/{lugares} confirmados
                      </span>
                      <Badge value={t.status} />
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </section>

        <div className="coluna-lateral">
          <section className="panel">
            <div className="section-heading">
              <h2>Precisa da sua ação</h2>
            </div>
            {!resumo ? (
              <p className="muted">Carregando…</p>
            ) : acoes.length === 0 ? (
              <p className="tudo-em-dia">
                <CheckCircle2 size={18} /> Tudo em dia.
              </p>
            ) : (
              acoes.map(({ key, icon: Icon, quantidade, texto }) => (
                <button className="acao-item" key={key} onClick={() => navigate(key)}>
                  <Icon size={18} />
                  <span>
                    <strong>{quantidade}</strong> {texto}
                  </span>
                  <ArrowRight size={16} />
                </button>
              ))
            )}
          </section>

          {alertas.length > 0 && (
            <section className="panel">
              <div className="section-heading">
                <h2>Atenção</h2>
              </div>
              {alertas.map((a) => (
                <button className="alerta-item" key={a.id} onClick={() => navigate(a.tela)}>
                  <AlertTriangle size={17} />
                  <span>{a.texto}</span>
                </button>
              ))}
            </section>
          )}

          <section className="panel">
            <div className="section-heading">
              <h2>No mural</h2>
              <button className="text-button" onClick={() => navigate("avisos")}>
                Ver avisos
              </button>
            </div>
            {(resumo?.avisos ?? []).length ? (
              resumo!.avisos.map((a) => (
                <article className={`notice ${a.importante ? "important" : ""}`} key={a.id}>
                  <Megaphone size={18} />
                  <div>
                    <strong>{a.titulo}</strong>
                    <small>{a.ativo ? "Publicado" : "Arquivado"}</small>
                  </div>
                </article>
              ))
            ) : (
              <p className="muted">Nenhum aviso publicado.</p>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
