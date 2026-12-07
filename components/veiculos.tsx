"use client";
import { useEffect, useState } from "react";
import { BusFront, Caravan, Eye, History, Pencil, Power } from "lucide-react";
import { all, dateTime } from "../lib/api";
import { RecordData, labels } from "../lib/catalog";
import { Bloco } from "./fichas";

// Placa antiga ganha o hífen (ABC-1234); a Mercosul (ABC1D23) fica como está.
const placa = (p = "") =>
  /^[A-Z]{3}\d{4}$/.test(p) ? `${p.slice(0, 3)}-${p.slice(3)}` : p;

const Icone = ({ tipo }: { tipo: string }) =>
  tipo === "VAN" ? <Caravan size={22} /> : <BusFront size={22} />;

export function ListaVeiculos({
  itens,
  abrir,
  editar,
  situacao,
  historico,
}: {
  itens: RecordData[];
  abrir: (v: RecordData) => void;
  editar: (v: RecordData) => void;
  situacao: (v: RecordData) => void;
  historico: (v: RecordData) => void;
}) {
  if (!itens.length)
    return (
      <div className="empty">
        <h3>Nenhum veículo por aqui</h3>
        <p>Cadastre os ônibus e vans da frota com placa e lugares.</p>
      </div>
    );
  const ativos = itens.filter((v) => v.ativo);
  const conta = (tipo: string) => ativos.filter((v) => v.tipo === tipo).length;
  const lugares = ativos.reduce((soma, v) => soma + (v.capacidade ?? 0), 0);
  return (
    <>
      <p className="muted veiculos-resumo">
        {ativos.length}{" "}
        {ativos.length === 1 ? "veículo ativo" : "veículos ativos"} ·{" "}
        {conta("ONIBUS")} ônibus, {conta("VAN")}{" "}
        {conta("VAN") === 1 ? "van" : "vans"} · {lugares} lugares nesta página
      </p>
      <div className="rotas-grade">
        {itens.map((v) => (
          <article
            key={v.id}
            className={`rota-card ${v.ativo ? "" : "inativa"}`}
          >
            <button
              className="rota-abrir veiculo-abrir"
              onClick={() => abrir(v)}
              aria-label={`Ver ${v.identificacao}`}
            >
              <span className="veiculo-icone" aria-hidden>
                <Icone tipo={v.tipo} />
              </span>
              <span className="veiculo-info">
                <span className="rota-topo">
                  <strong>{v.identificacao}</strong>
                  <span className={`badge ${v.ativo ? "green" : "gray"}`}>
                    {v.ativo ? "Ativo" : "Inativo"}
                  </span>
                </span>
                <span className="veiculo-placa">{placa(v.placa)}</span>
                <small className="muted">
                  {labels[v.tipo] ?? v.tipo} · <b>{v.capacidade}</b> lugares
                </small>
              </span>
            </button>
            <div className="rota-acoes">
              <button
                className="icon"
                title="Ver detalhes"
                aria-label={`Ver ${v.identificacao}`}
                onClick={() => abrir(v)}
              >
                <Eye size={16} />
              </button>
              <button
                className="icon"
                title="Editar"
                aria-label={`Editar ${v.identificacao}`}
                onClick={() => editar(v)}
              >
                <Pencil size={15} />
              </button>
              <button
                className="icon"
                title="Alterar situação"
                aria-label={`Alterar situação de ${v.identificacao}`}
                onClick={() => situacao(v)}
              >
                <Power size={15} />
              </button>
              <button
                className="icon"
                title="Histórico"
                aria-label={`Histórico de ${v.identificacao}`}
                onClick={() => historico(v)}
              >
                <History size={15} />
              </button>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

export function VeiculoDetail({ v }: { v: RecordData }) {
  // As escalas não filtram por veículo no back; com poucas escalas, filtra aqui.
  const [escalas, setEscalas] = useState<RecordData[] | null>(null);
  useEffect(() => {
    all("escalas")
      .then((lista) => setEscalas(lista.filter((e) => e.veiculo?.id === v.id)))
      .catch(() => setEscalas([]));
  }, [v.id]);
  return (
    <div className="ficha">
      <div className="ficha-topo-escala">
        <span className="veiculo-icone" aria-hidden>
          <Icone tipo={v.tipo} />
        </span>
        <span className="veiculo-placa">{placa(v.placa)}</span>
        <span className={`badge ${v.ativo ? "green" : "gray"}`}>
          {v.ativo ? "Ativo" : "Inativo"}
        </span>
      </div>
      <div className="ficha-grade">
        <Bloco
          titulo="Veículo"
          itens={[
            ["Identificação", v.identificacao],
            ["Tipo", labels[v.tipo] ?? v.tipo],
            ["Lugares", `${v.capacidade} passageiros`],
          ]}
        />
        <Bloco
          titulo="Escalas na semana"
          itens={
            escalas === null
              ? [["Carregando", "…"]]
              : escalas.length
                ? escalas.map((e) => [
                    `${labels[e.diaSemana]} · ${labels[e.turno]}`,
                    `${e.rota?.nome ?? "—"} · ${e.motorista?.usuario?.nome ?? "—"}${e.ativa ? "" : " (inativa)"}`,
                  ])
                : [["Nenhuma", "Este veículo não está em nenhuma escala."]]
          }
        />
        <Bloco
          titulo="Registro"
          itens={[
            ["Cadastrado em", v.criadoEm && dateTime(v.criadoEm)],
            ["Atualizado em", v.atualizadoEm && dateTime(v.atualizadoEm)],
          ]}
        />
      </div>
    </div>
  );
}
