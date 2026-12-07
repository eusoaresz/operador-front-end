"use client";
import { type ReactNode, useEffect, useState } from "react";
import { date, dateTime, fotoUsuario } from "../lib/api";
import { labels, RecordData } from "../lib/catalog";
import { Badge } from "./data-view";

const reais = (v?: string) =>
  v === undefined
    ? "—"
    : Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function Bloco({
  titulo,
  itens,
}: {
  titulo: string;
  itens: [string, ReactNode][];
}) {
  return (
    <section className="ficha-bloco">
      <h3>{titulo}</h3>
      <dl>
        {itens.map(([rotulo, valor]) => (
          <div key={rotulo}>
            <dt>{rotulo}</dt>
            <dd>{valor || <span className="muted">—</span>}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Topo({
  usuarioId,
  nome,
  linha,
  selos,
}: {
  usuarioId?: string;
  nome?: string;
  linha: string;
  selos: ReactNode;
}) {
  const iniciais = (nome ?? "?")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("");
  // Sem foto (ou se ela não carregar), ficam as iniciais.
  const [foto, setFoto] = useState<string | null>(null);
  useEffect(() => {
    if (!usuarioId) return;
    let url: string | null = null;
    let ativo = true;
    void fotoUsuario(usuarioId).then((u) => {
      url = u;
      if (ativo) setFoto(u);
      else if (u) URL.revokeObjectURL(u);
    });
    return () => {
      ativo = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [usuarioId]);
  return (
    <header className="ficha-topo">
      {foto ? (
        <img
          className="ficha-avatar"
          src={foto}
          alt={`Foto de ${nome ?? "usuário"}`}
        />
      ) : (
        <span className="ficha-avatar" aria-hidden>
          {iniciais.toUpperCase()}
        </span>
      )}
      <div>
        <strong>{nome}</strong>
        <span className="muted">{linha}</span>
        <div className="ficha-selos">{selos}</div>
      </div>
    </header>
  );
}

export function StudentDetail({ e }: { e: RecordData }) {
  const u = e.usuario ?? {};
  const unidade = e.unidadeEnsino ?? {};
  const saldo = Number(e.carteira?.saldo ?? 0);

  return (
    <div className="ficha">
      <Topo
        usuarioId={u.id}
        nome={u.nome}
        linha={`Matrícula ${e.matricula}${e.curso ? ` · ${e.curso}` : ""}`}
        selos={
          <>
            <span className="muted">Cadastro</span>{" "}
            <Badge value={e.statusCadastro} />
            <span className="muted">Conta</span> <Badge value={u.status} />
          </>
        }
      />

      <div className="ficha-grade">
        <Bloco
          titulo="Acadêmico"
          itens={[
            ["Instituição", unidade.instituicaoEnsino?.nome],
            ["Unidade", unidade.nome],
            ["Curso", e.curso],
            [
              "Previsão de conclusão",
              e.previsaoConclusao && date(e.previsaoConclusao),
            ],
            ["Cidade de origem", e.cidadeOrigem?.nome],
          ]}
        />
        <Bloco
          titulo="Contato"
          itens={[
            ["E-mail", u.email],
            ["Telefone", u.telefone],
            ["Nascimento", u.dataNascimento && date(u.dataNascimento)],
          ]}
        />
        <Bloco
          titulo="Carteira"
          itens={[
            [
              "Saldo",
              e.carteira && (
                <b className={saldo < 0 ? "falta" : ""}>
                  {reais(e.carteira.saldo)}
                </b>
              ),
            ],
            [
              "Limite de crédito",
              e.carteira && reais(e.carteira.limiteCredito),
            ],
          ]}
        />
        <Bloco
          titulo="Análise do cadastro"
          itens={[
            ["Situação", labels[e.statusCadastro] ?? e.statusCadastro],
            ["Analisado por", e.analisadoPor?.nome],
            ["Analisado em", e.analisadoEm && dateTime(e.analisadoEm)],
            ["Observação", e.observacaoAnalise],
            ["Cadastrado em", dateTime(e.criadoEm)],
          ]}
        />
      </div>
    </div>
  );
}

export function OperatorDetail({ o }: { o: RecordData }) {
  return (
    <div className="ficha">
      <Topo
        usuarioId={o.id}
        nome={o.nome}
        linha={`Operador${o.criadoEm ? ` · desde ${dateTime(o.criadoEm).split(",")[0]}` : ""}`}
        selos={
          <>
            <span className="muted">Conta</span> <Badge value={o.status} />
          </>
        }
      />
      <div className="ficha-grade">
        <Bloco
          titulo="Contato"
          itens={[
            ["E-mail", o.email],
            ["Telefone", o.telefone],
            ["Nascimento", o.dataNascimento && date(o.dataNascimento)],
          ]}
        />
        <Bloco
          titulo="Cadastro"
          itens={[
            ["Cadastrado em", o.criadoEm && dateTime(o.criadoEm)],
            ["Atualizado em", o.atualizadoEm && dateTime(o.atualizadoEm)],
          ]}
        />
      </div>
    </div>
  );
}

// Aviso ativo mas vencido some do app, mesmo sem ser arquivado.
export function situacaoAviso(a: RecordData) {
  if (!a.ativo) return { texto: "Arquivado", tom: "red" };
  if (a.expiraEm && new Date(a.expiraEm).getTime() < Date.now())
    return { texto: "Expirado", tom: "amber" };
  if (a.publicadoEm && new Date(a.publicadoEm).getTime() > Date.now())
    return { texto: "Agendado", tom: "blue" };
  return { texto: "Publicado", tom: "green" };
}

export function CelulaAviso({ a, campo }: { a: RecordData; campo: string }) {
  if (campo === "titulo")
    return (
      <>
        {a.titulo}
        {a.importante && (
          <span className="badge amber" style={{ marginLeft: 8 }}>
            Importante
          </span>
        )}
      </>
    );
  if (campo === "publicoPerfil")
    return <>{a.publicoPerfil ? labels[a.publicoPerfil] : "Todos"}</>;
  if (campo === "expiraEm")
    return <>{a.expiraEm ? dateTime(a.expiraEm) : "Sem prazo"}</>;
  if (campo === "ativo") {
    const s = situacaoAviso(a);
    return <span className={`badge ${s.tom}`}>{s.texto}</span>;
  }
  return <>{labels[a[campo]] ?? a[campo] ?? "—"}</>;
}

export function AvisoDetail({ a }: { a: RecordData }) {
  const s = situacaoAviso(a);
  return (
    <div className="ficha">
      <p className="aviso-rotulo muted">Como aparece no app</p>
      <article className={`aviso-previa ${a.importante ? "importante" : ""}`}>
        {a.importante && <span className="badge amber">Importante</span>}
        <strong>{a.titulo}</strong>
        <p>{a.mensagem}</p>
      </article>
      <div className="ficha-grade">
        <Bloco
          titulo="Publicação"
          itens={[
            [
              "Situação",
              <span key="s" className={`badge ${s.tom}`}>
                {s.texto}
              </span>,
            ],
            ["Categoria", labels[a.categoria] ?? a.categoria],
            ["Público", a.publicoPerfil ? labels[a.publicoPerfil] : "Todos"],
            ["Disponível até", a.expiraEm ? dateTime(a.expiraEm) : "Sem prazo"],
          ]}
        />
        <Bloco
          titulo="Registro"
          itens={[
            ["Publicado em", a.publicadoEm && dateTime(a.publicadoEm)],
            ["Publicado por", a.publicadoPor?.nome],
            ["Atualizado em", a.atualizadoEm && dateTime(a.atualizadoEm)],
          ]}
        />
      </div>
    </div>
  );
}

const DIAS_AVISO_CNH = 30;

// Mesmo aviso da página inicial: CNH vencida ou vencendo em até 30 dias.
export function situacaoCnh(validade?: string) {
  if (!validade) return null;
  const dias = Math.ceil(
    (new Date(`${validade}T23:59:59-03:00`).getTime() - Date.now()) /
      86_400_000,
  );
  if (dias < 0) return { texto: `Vencida há ${-dias} dia(s)`, tom: "red" };
  if (dias <= DIAS_AVISO_CNH)
    return {
      texto: dias === 0 ? "Vence hoje" : `Vence em ${dias} dia(s)`,
      tom: "amber",
    };
  return { texto: "Em dia", tom: "green" };
}

export function DriverDetail({ m }: { m: RecordData }) {
  const u = m.usuario ?? {};
  const cnh = situacaoCnh(m.validadeCnh);
  return (
    <div className="ficha">
      <Topo
        usuarioId={u.id}
        nome={u.nome}
        linha={`Motorista · CNH categoria ${m.categoriaCnh ?? "—"}`}
        selos={
          <>
            <span className="muted">Conta</span> <Badge value={u.status} />
            {cnh && (
              <>
                <span className="muted">CNH</span>{" "}
                <span className={`badge ${cnh.tom}`}>{cnh.texto}</span>
              </>
            )}
          </>
        }
      />
      <div className="ficha-grade">
        <Bloco
          titulo="Habilitação"
          itens={[
            ["Número da CNH", m.numeroCnh],
            ["Categoria", m.categoriaCnh],
            ["Validade", m.validadeCnh && date(m.validadeCnh)],
            [
              "Situação",
              cnh && (
                <span className={cnh.tom === "green" ? "" : "falta"}>
                  {cnh.texto}
                </span>
              ),
            ],
          ]}
        />
        <Bloco
          titulo="Contato"
          itens={[
            ["E-mail", u.email],
            ["Telefone", u.telefone],
          ]}
        />
        <Bloco
          titulo="Cadastro"
          itens={[
            ["Cadastrado em", m.criadoEm && dateTime(m.criadoEm)],
            ["Atualizado em", m.atualizadoEm && dateTime(m.atualizadoEm)],
          ]}
        />
      </div>
      <p className="muted ficha-nota">
        Para dirigir uma viagem, a CNH precisa ser categoria D ou E e estar
        válida na data da viagem.
      </p>
    </div>
  );
}

// Espelha as transições do back (estudantes.service e estudantes-encerramento.service).
export const acoesCadastro = (status: string) => [
  ...({
    PENDENTE: ["aprovar", "rejeitar"],
    REJEITADO: ["aprovar"],
    APROVADO: ["suspender"],
    SUSPENSO: ["reativar"],
    ENCERRADO: ["reabrir"],
  }[status] ?? []),
  ...(status === "ENCERRADO" ? [] : ["encerrar"]),
];
