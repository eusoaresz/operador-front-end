"use client";
import { ArrowRight, Eye, History, Pencil, Power } from "lucide-react";
import { dateTime } from "../lib/api";
import { RecordData } from "../lib/catalog";
import { Bloco } from "./fichas";

type Parada = {
  id: string;
  nome: string;
  cidade: string;
  endereco?: string;
  referencia?: string;
};

// Sem paradas de VOLTA cadastradas, a volta é a ida ao contrário (mesma regra do back).
function sentidos(r: RecordData) {
  const ponto = (p: RecordData): Parada => ({ id: p.id, ...p.pontoParada });
  const ida: Parada[] = (r.paradas ?? [])
    .filter((p: RecordData) => (p.sentido || "IDA") === "IDA")
    .map(ponto);
  const propria: Parada[] = (r.paradas ?? [])
    .filter((p: RecordData) => p.sentido === "VOLTA")
    .map(ponto);
  return {
    ida,
    volta: propria.length ? propria : [...ida].reverse(),
    voltaPropria: propria.length > 0,
  };
}

function Trajeto({
  rotulo,
  paradas,
  nota,
}: {
  rotulo: string;
  paradas: Parada[];
  nota?: string;
}) {
  if (!paradas.length)
    return <small className="muted">{rotulo}: sem paradas</small>;
  return (
    <small className="rota-trajeto">
      <b>{rotulo}</b> {paradas[0].cidade}
      <ArrowRight size={12} aria-label="até" />
      {paradas[paradas.length - 1].cidade} · {paradas.length} paradas
      {nota && <span className="muted"> · {nota}</span>}
    </small>
  );
}

export function ListaRotas({
  itens,
  abrir,
  editar,
  situacao,
  historico,
}: {
  itens: RecordData[];
  abrir: (r: RecordData) => void;
  editar: (r: RecordData) => void;
  situacao: (r: RecordData) => void;
  historico: (r: RecordData) => void;
}) {
  if (!itens.length)
    return (
      <div className="empty">
        <h3>Nenhuma rota por aqui</h3>
        <p>Cadastre uma rota com as paradas da ida e da volta.</p>
      </div>
    );
  return (
    <div className="rotas-grade">
      {itens.map((r) => {
        const { ida, volta, voltaPropria } = sentidos(r);
        return (
          <article
            key={r.id}
            className={`rota-card ${r.ativa ? "" : "inativa"}`}
          >
            <button
              className="rota-abrir"
              onClick={() => abrir(r)}
              aria-label={`Ver rota ${r.nome}`}
            >
              <span className="rota-topo">
                <strong>{r.nome}</strong>
                <span className={`badge ${r.ativa ? "green" : "gray"}`}>
                  {r.ativa ? "Ativa" : "Inativa"}
                </span>
              </span>
              {r.descricao && (
                <small className="muted rota-desc">{r.descricao}</small>
              )}
              <Trajeto rotulo="Ida" paradas={ida} />
              <Trajeto
                rotulo="Volta"
                paradas={volta}
                nota={voltaPropria ? undefined : "ida ao contrário"}
              />
            </button>
            <div className="rota-acoes">
              <button
                className="icon"
                title="Ver detalhes"
                aria-label={`Ver ${r.nome}`}
                onClick={() => abrir(r)}
              >
                <Eye size={16} />
              </button>
              <button
                className="icon"
                title="Editar"
                aria-label={`Editar ${r.nome}`}
                onClick={() => editar(r)}
              >
                <Pencil size={15} />
              </button>
              <button
                className="icon"
                title="Alterar situação"
                aria-label={`Alterar situação de ${r.nome}`}
                onClick={() => situacao(r)}
              >
                <Power size={15} />
              </button>
              <button
                className="icon"
                title="Histórico"
                aria-label={`Histórico de ${r.nome}`}
                onClick={() => historico(r)}
              >
                <History size={15} />
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function Linha({
  titulo,
  paradas,
  nota,
}: {
  titulo: string;
  paradas: Parada[];
  nota?: string;
}) {
  return (
    <section className="ficha-bloco">
      <h3>
        {titulo} · {paradas.length} paradas
      </h3>
      {nota && <p className="muted ficha-nota">{nota}</p>}
      <ol className="rota-linha">
        {paradas.map((p, i) => (
          <li
            key={`${p.id}-${i}`}
            className={i === 0 || i === paradas.length - 1 ? "ponta" : ""}
          >
            <strong>{p.nome}</strong>
            <small>
              {[p.cidade, p.endereco, p.referencia].filter(Boolean).join(" · ")}
            </small>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function RotaDetail({ r }: { r: RecordData }) {
  const { ida, volta, voltaPropria } = sentidos(r);
  return (
    <div className="ficha">
      <div className="ficha-topo-escala">
        <span className={`badge ${r.ativa ? "green" : "gray"}`}>
          {r.ativa ? "Ativa" : "Inativa"}
        </span>
        {r.descricao && <p className="muted">{r.descricao}</p>}
      </div>
      <div className="ficha-grade">
        <Linha titulo="Ida" paradas={ida} />
        <Linha
          titulo="Volta"
          paradas={volta}
          nota={
            voltaPropria
              ? undefined
              : "Sem paradas próprias: a volta segue a ida ao contrário."
          }
        />
        <Bloco
          titulo="Registro"
          itens={[
            ["Criada em", r.criadoEm && dateTime(r.criadoEm)],
            ["Atualizada em", r.atualizadoEm && dateTime(r.atualizadoEm)],
          ]}
        />
      </div>
    </div>
  );
}
