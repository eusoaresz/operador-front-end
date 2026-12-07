"use client";
import { type ReactNode, useEffect, useState } from "react";
import {
  Building2,
  CalendarDays,
  Eye,
  GraduationCap,
  History,
  Landmark,
  MapPin,
  Pencil,
  Power,
} from "lucide-react";
import { all, dateTime } from "../lib/api";
import { RecordData, labels } from "../lib/catalog";
import { Bloco } from "./fichas";

type Acoes = {
  abrir: (x: RecordData) => void;
  editar?: (x: RecordData) => void;
  situacao?: (x: RecordData) => void;
  historico?: (x: RecordData) => void;
};

// Listas pequenas de apoio (unidades, pontos) usadas para contar e cruzar nos cards e fichas.
function useLista(path: string) {
  const [lista, setLista] = useState<RecordData[]>([]);
  useEffect(() => {
    all(path)
      .then(setLista)
      .catch(() => undefined);
  }, [path]);
  return lista;
}

const mesmoNome = (a?: string, b?: string) =>
  (a ?? "").localeCompare(b ?? "", "pt-BR", { sensitivity: "base" }) === 0;

function Cartao({
  item,
  icone,
  titulo,
  selo,
  linhas,
  acoes,
}: {
  item: RecordData;
  icone: ReactNode;
  titulo: string;
  selo?: ReactNode;
  linhas: ReactNode[];
  acoes: Acoes;
}) {
  const ativo = item.ativa ?? item.ativo;
  return (
    <article className={`rota-card ${ativo === false ? "inativa" : ""}`}>
      <button
        className="rota-abrir veiculo-abrir"
        onClick={() => acoes.abrir(item)}
        aria-label={`Ver ${titulo}`}
      >
        <span className="veiculo-icone" aria-hidden>
          {icone}
        </span>
        <span className="veiculo-info">
          <span className="rota-topo">
            <strong>{titulo}</strong>
            {selo ??
              (ativo !== undefined && (
                <span className={`badge ${ativo ? "green" : "gray"}`}>
                  {ativo ? "Ativa" : "Inativa"}
                </span>
              ))}
          </span>
          {linhas.filter(Boolean).map((l, i) => (
            <small key={i}>{l}</small>
          ))}
        </span>
      </button>
      <div className="rota-acoes">
        <button
          className="icon"
          title="Ver detalhes"
          aria-label={`Ver ${titulo}`}
          onClick={() => acoes.abrir(item)}
        >
          <Eye size={16} />
        </button>
        {acoes.editar && (
          <button
            className="icon"
            title="Editar"
            aria-label={`Editar ${titulo}`}
            onClick={() => acoes.editar!(item)}
          >
            <Pencil size={15} />
          </button>
        )}
        {acoes.situacao && (
          <button
            className="icon"
            title="Alterar situação"
            aria-label={`Alterar situação de ${titulo}`}
            onClick={() => acoes.situacao!(item)}
          >
            <Power size={15} />
          </button>
        )}
        {acoes.historico && (
          <button
            className="icon"
            title="Histórico"
            aria-label={`Histórico de ${titulo}`}
            onClick={() => acoes.historico!(item)}
          >
            <History size={15} />
          </button>
        )}
      </div>
    </article>
  );
}

function Grade({ vazio, children }: { vazio: string; children: ReactNode[] }) {
  if (!children.length)
    return (
      <div className="empty">
        <h3>Nada por aqui ainda</h3>
        <p>{vazio}</p>
      </div>
    );
  return <div className="rotas-grade">{children}</div>;
}

const porNome = (a: RecordData, b: RecordData) =>
  (a.nome ?? "").localeCompare(b.nome ?? "", "pt-BR");

// ── Instituições ──
export function ListaInstituicoes({
  itens,
  ...acoes
}: Acoes & { itens: RecordData[] }) {
  const unidades = useLista("unidades-ensino");
  return (
    <Grade vazio="Cadastre as instituições de ensino dos estudantes.">
      {[...itens].sort(porNome).map((i) => {
        const n = unidades.filter(
          (u) => u.instituicaoEnsino?.id === i.id,
        ).length;
        return (
          <Cartao
            key={i.id}
            item={i}
            icone={<Landmark size={22} />}
            titulo={i.nome}
            linhas={[
              labels[i.tipo] ?? i.tipo,
              `${n} ${n === 1 ? "unidade" : "unidades"}`,
            ]}
            acoes={acoes}
          />
        );
      })}
    </Grade>
  );
}

export function InstituicaoDetail({ i }: { i: RecordData }) {
  const unidades = useLista("unidades-ensino").filter(
    (u) => u.instituicaoEnsino?.id === i.id,
  );
  return (
    <div className="ficha">
      <div className="ficha-grade">
        <Bloco
          titulo="Instituição"
          itens={[
            ["Tipo", labels[i.tipo] ?? i.tipo],
            ["Situação", i.ativa ? "Ativa" : "Inativa"],
          ]}
        />
        <Bloco
          titulo="Unidades"
          itens={
            unidades.length
              ? unidades.map((u) => [
                  u.nome,
                  u.pontoParada
                    ? `${u.pontoParada.nome} · ${u.pontoParada.cidade}`
                    : "—",
                ])
              : [["Nenhuma", "Nenhuma unidade cadastrada."]]
          }
        />
        <Bloco
          titulo="Registro"
          itens={[
            ["Cadastrada em", i.criadoEm && dateTime(i.criadoEm)],
            ["Atualizada em", i.atualizadoEm && dateTime(i.atualizadoEm)],
          ]}
        />
      </div>
    </div>
  );
}

// ── Unidades de ensino ──
export function ListaUnidades({
  itens,
  ...acoes
}: Acoes & { itens: RecordData[] }) {
  return (
    <Grade vazio="Ligue cada campus à instituição e ao ponto de parada.">
      {[...itens].sort(porNome).map((u) => (
        <Cartao
          key={u.id}
          item={u}
          icone={<GraduationCap size={22} />}
          titulo={u.nome}
          linhas={[
            u.instituicaoEnsino?.nome,
            u.pontoParada && (
              <span className="cadastro-ponto">
                <MapPin size={12} /> {u.pontoParada.nome} ·{" "}
                {u.pontoParada.cidade}
              </span>
            ),
            u.endereco && <span className="muted">{u.endereco}</span>,
          ]}
          acoes={acoes}
        />
      ))}
    </Grade>
  );
}

export function UnidadeDetail({ u }: { u: RecordData }) {
  return (
    <div className="ficha">
      <div className="ficha-grade">
        <Bloco
          titulo="Unidade"
          itens={[
            ["Instituição", u.instituicaoEnsino?.nome],
            ["Endereço", u.endereco],
            ["Situação", u.ativa ? "Ativa" : "Inativa"],
          ]}
        />
        <Bloco
          titulo="Ponto de parada"
          itens={[
            ["Ponto", u.pontoParada?.nome],
            ["Cidade", u.pontoParada?.cidade],
          ]}
        />
        <Bloco
          titulo="Registro"
          itens={[
            ["Cadastrada em", u.criadoEm && dateTime(u.criadoEm)],
            ["Atualizada em", u.atualizadoEm && dateTime(u.atualizadoEm)],
          ]}
        />
      </div>
    </div>
  );
}

// ── Cidades ── (o ponto guarda a cidade como texto: casa pelo nome)
export function ListaCidades({
  itens,
  ...acoes
}: Acoes & { itens: RecordData[] }) {
  const pontos = useLista("pontos-parada");
  return (
    <Grade vazio="Cadastre as cidades de origem dos estudantes.">
      {[...itens].sort(porNome).map((c) => {
        const n = pontos.filter((p) => mesmoNome(p.cidade, c.nome)).length;
        return (
          <Cartao
            key={c.id}
            item={c}
            icone={<Building2 size={22} />}
            titulo={c.nome}
            linhas={[
              `${n} ${n === 1 ? "ponto de parada" : "pontos de parada"}`,
            ]}
            acoes={acoes}
          />
        );
      })}
    </Grade>
  );
}

export function CidadeDetail({ c }: { c: RecordData }) {
  const pontos = useLista("pontos-parada").filter((p) =>
    mesmoNome(p.cidade, c.nome),
  );
  return (
    <div className="ficha">
      <div className="ficha-grade">
        <Bloco
          titulo="Pontos de parada"
          itens={
            pontos.length
              ? pontos
                  .sort(porNome)
                  .map((p) => [
                    p.nome,
                    p.endereco || (p.ativo ? "" : "Inativo"),
                  ])
              : [["Nenhum", "Nenhum ponto nesta cidade."]]
          }
        />
        <Bloco
          titulo="Registro"
          itens={[
            ["Situação", c.ativa ? "Ativa" : "Inativa"],
            ["Cadastrada em", c.criadoEm && dateTime(c.criadoEm)],
            ["Atualizada em", c.atualizadoEm && dateTime(c.atualizadoEm)],
          ]}
        />
      </div>
    </div>
  );
}

// ── Semestres letivos ── (o fim é exclusivo: 01/07 00:00 quer dizer "até 30/06")
// No fuso de Brasília: o `date` do painel corta o ISO em UTC e erraria o último dia.
const dia = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
const ultimoDia = (fim: string) =>
  new Date(new Date(fim).getTime() - 1).toISOString();
function situacaoSemestre(s: RecordData) {
  const agora = Date.now();
  if (new Date(s.fim).getTime() <= agora)
    return { texto: "Encerrado", tom: "gray" };
  if (new Date(s.inicio).getTime() > agora)
    return { texto: "Próximo", tom: "blue" };
  return { texto: "Atual", tom: "green" };
}
const diasAte = (iso: string) =>
  Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000);

export function ListaSemestres({
  itens,
  ...acoes
}: Acoes & { itens: RecordData[] }) {
  return (
    <Grade vazio="Cadastre o semestre letivo para a contagem de faltas.">
      {[...itens]
        .sort((a, b) => b.inicio.localeCompare(a.inicio))
        .map((s) => {
          const st = situacaoSemestre(s);
          return (
            <Cartao
              key={s.id}
              item={s}
              icone={<CalendarDays size={22} />}
              titulo={s.nome}
              selo={<span className={`badge ${st.tom}`}>{st.texto}</span>}
              linhas={[
                `${dia(s.inicio)} a ${dia(ultimoDia(s.fim))}`,
                st.texto === "Atual" && (
                  <span className="muted">
                    Termina em {diasAte(s.fim)} dias
                  </span>
                ),
                st.texto === "Próximo" && (
                  <span className="muted">
                    Começa em {diasAte(s.inicio)} dias
                  </span>
                ),
              ]}
              acoes={acoes}
            />
          );
        })}
    </Grade>
  );
}

export function SemestreDetail({ s }: { s: RecordData }) {
  const st = situacaoSemestre(s);
  const dias = Math.round(
    (new Date(s.fim).getTime() - new Date(s.inicio).getTime()) / 86400000,
  );
  return (
    <div className="ficha">
      <div className="ficha-topo-escala">
        <span className={`badge ${st.tom}`}>{st.texto}</span>
        <p className="muted">
          As faltas e advertências contam dentro deste período.
        </p>
      </div>
      <div className="ficha-grade">
        <Bloco
          titulo="Período"
          itens={[
            ["Início", dia(s.inicio)],
            ["Último dia", dia(ultimoDia(s.fim))],
            ["Duração", `${dias} dias`],
          ]}
        />
        <Bloco
          titulo="Registro"
          itens={[["Cadastrado em", s.criadoEm && dateTime(s.criadoEm)]]}
        />
      </div>
    </div>
  );
}
