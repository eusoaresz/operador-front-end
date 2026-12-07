"use client";
import { useCallback, useEffect, useState } from "react";
import { Plus, Search } from "lucide-react";
import { all, api, dateTime, rows } from "../lib/api";
import { Field, RecordData, field, reason, options } from "../lib/catalog";
import { Editor, Modal } from "./form";
import { Badge } from "./data-view";

const reais = (v?: string | number) =>
  v === undefined || v === null
    ? "—"
    : Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const formas: Record<string, string> = { PIX: "Pix", DINHEIRO: "Dinheiro" };
const tipoMov: Record<string, string> = {
  RECARGA: "Recarga",
  COBRANCA_CONFIRMACAO: "Passagem",
  ESTORNO: "Estorno",
};
// O back mantém a recarga APROVADA ao estornar; o estorno fica no crédito.
const situacao = (r: RecordData) =>
  r.credito?.estorno ? "ESTORNADA" : r.status;
// "Estorno" no back serve para dois casos opostos: desfazer uma recarga (sai dinheiro)
// e devolver uma passagem cancelada (volta dinheiro).
const nomeMovimento = (m: RecordData) =>
  m.tipo !== "ESTORNO"
    ? (tipoMov[m.tipo] ?? m.tipo)
    : m.movimentacaoOriginal?.recargaId
      ? "Recarga estornada"
      : "Passagem devolvida";
const nomeDe = (item: RecordData) =>
  item.estudante?.usuario?.nome ||
  item.carteira?.estudante?.usuario?.nome ||
  "—";
const matriculaDe = (item: RecordData) =>
  item.estudante?.matricula || item.carteira?.estudante?.matricula;

type Acao = {
  title: string;
  path: string;
  fields: Field[];
  key: string;
  initial?: RecordData;
};

function Pessoa({ item }: { item: RecordData }) {
  return (
    <div className="fin-pessoa">
      <strong>{nomeDe(item)}</strong>
      {matriculaDe(item) && (
        <small className="muted">Matrícula {matriculaDe(item)}</small>
      )}
    </div>
  );
}

function DetalheRecarga({ r }: { r: RecordData }) {
  const estorno = r.credito?.estorno;
  const itens: [string, React.ReactNode][] = [
    ["Valor", <b key="v">{reais(r.valor)}</b>],
    ["Forma", formas[r.formaPagamento] ?? r.formaPagamento],
    ["Situação", <Badge key="s" value={situacao(r)} />],
    ["Solicitada em", dateTime(r.criadoEm)],
    ["Solicitada por", r.solicitadaPor?.nome],
    ["Analisada por", r.analisadaPor?.nome],
    ["Analisada em", r.analisadaEm && dateTime(r.analisadaEm)],
    ["Observação", r.observacaoAnalise],
    [
      "Pagamento",
      r.pagamento &&
        `${r.pagamento.provedor} · ${r.pagamento.status}${r.pagamento.ambiente === "TESTE" ? " (teste)" : ""}`,
    ],
    [
      "Estorno",
      estorno && `${dateTime(estorno.criadoEm)} · ${estorno.motivo ?? ""}`,
    ],
  ];
  return (
    <div className="ficha">
      <div className="fin-topo">
        <Pessoa item={r} />
        <span className="fin-valor">{reais(r.valor)}</span>
      </div>
      {r.pagamento?.revisaoNecessaria && (
        <p className="error">
          Pagamento marcado para revisão: {r.pagamento.motivoRevisao}
        </p>
      )}
      <section className="ficha-bloco">
        <dl>
          {itens
            .filter(([, v]) => v)
            .map(([rotulo, valor]) => (
              <div key={rotulo}>
                <dt>{rotulo}</dt>
                <dd>{valor}</dd>
              </div>
            ))}
        </dl>
      </section>
    </div>
  );
}

function Extrato({
  carteira,
  movimentos,
}: {
  carteira: RecordData;
  movimentos: RecordData[];
}) {
  const disponivel = Number(carteira.saldo) + Number(carteira.limiteCredito);
  return (
    <div className="ficha">
      <div className="fin-topo">
        <Pessoa item={carteira} />
        <div className="fin-resumo">
          <span>
            <small className="muted">Saldo</small>
            <b className={Number(carteira.saldo) < 0 ? "falta" : ""}>
              {reais(carteira.saldo)}
            </b>
          </span>
          <span>
            <small className="muted">Disponível</small>
            <b>{reais(disponivel)}</b>
          </span>
        </div>
      </div>
      {movimentos.length === 0 ? (
        <p className="empty">Nenhuma movimentação ainda.</p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Data</th>
                <th>Movimento</th>
                <th className="num">Valor</th>
                <th className="num">Saldo depois</th>
              </tr>
            </thead>
            <tbody>
              {movimentos.map((m) => {
                const valor = Number(m.valor);
                return (
                  <tr key={m.id}>
                    <td>{dateTime(m.criadoEm)}</td>
                    <td>
                      {nomeMovimento(m)}
                      {m.participacao?.trecho && (
                        <small className="muted">
                          {" "}
                          ·{" "}
                          {m.participacao.trecho.sentido === "IDA"
                            ? "ida"
                            : "volta"}
                        </small>
                      )}
                      {m.motivo && (
                        <small className="muted fin-motivo">{m.motivo}</small>
                      )}
                    </td>
                    <td className={`num ${valor < 0 ? "falta" : "credito"}`}>
                      {valor > 0 ? "+" : ""}
                      {reais(valor)}
                    </td>
                    <td className="num">{reais(m.saldoApos)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function Finance({ notify }: { notify: (s: string) => void }) {
  const [tab, setTab] = useState<"carteiras" | "recargas">("carteiras"),
    [items, setItems] = useState<RecordData[]>([]),
    [page, setPage] = useState(1),
    [next, setNext] = useState(false),
    [status, setStatus] = useState(""),
    [busca, setBusca] = useState(""),
    [nome, setNome] = useState(""),
    [pendentes, setPendentes] = useState(0),
    [desde, setDesde] = useState(""),
    [ate, setAte] = useState(""),
    [forma, setForma] = useState(""),
    [resumo, setResumo] = useState<RecordData | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [detail, setDetail] = useState<{
      title: string;
      body: React.ReactNode;
    } | null>(null),
    [action, setAction] = useState<Acao | null>(null);

  const load = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const params = new URLSearchParams({
        pagina: String(page),
        limite: "20",
      });
      if (tab === "recargas") {
        if (status) params.set("status", status);
        // Pendentes: fila, a mais antiga primeiro. O resto: o mais recente primeiro.
        params.set("ordem", status === "PENDENTE" ? "asc" : "desc");
        if (desde) params.set("desde", desde);
        if (ate) params.set("ate", ate);
        if (forma) params.set("formaPagamento", forma);
      } else if (nome.length >= 2) params.set("nome", nome);
      const periodo = new URLSearchParams(
        Object.entries({ desde, ate, formaPagamento: forma }).filter(
          ([, v]) => v,
        ),
      );
      const [result, abertas, totais] = await Promise.all([
        api(`operador/${tab}?${params}`),
        api("operador/recargas?status=PENDENTE&limite=100").catch(() => null),
        tab === "recargas"
          ? api(`operador/recargas/resumo?${periodo}`).catch(() => null)
          : null,
      ]);
      setItems(rows(result));
      setNext(!!result?.meta?.temProxima);
      if (abertas) setPendentes(rows(abertas).length);
      setResumo(totais);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [page, tab, status, nome, desde, ate, forma]);
  useEffect(() => {
    void load();
  }, [load]);
  // Espera o operador parar de digitar antes de buscar.
  useEffect(() => {
    const t = setTimeout(() => {
      setNome(busca.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [busca]);

  const open = (a: Omit<Acao, "key">) =>
    setAction({ ...a, key: crypto.randomUUID() });
  const recargaDinheiro = (estudanteId?: string) =>
    open({
      title: "Registrar recarga em dinheiro",
      path: "operador/recargas/dinheiro",
      fields: [
        field("estudanteId", "Estudante", "select", { source: "estudantes" }),
        field("valor", "Valor recebido (R$)", "text", {
          pattern: "[0-9]+([.][0-9]{1,2})?",
          hint: "Use ponto para centavos. Mínimo R$ 2,00.",
        }),
      ],
      initial: estudanteId ? { estudanteId } : undefined,
    });
  const trocarAba = (t: "carteiras" | "recargas") => {
    setTab(t);
    setPage(1);
  };

  async function verExtrato(carteira: RecordData) {
    try {
      const movimentos = await all(
        `operador/carteiras/${carteira.estudanteId || carteira.estudante?.id}/extrato`,
      );
      setDetail({
        title: "Extrato da carteira",
        body: <Extrato carteira={carteira} movimentos={movimentos} />,
      });
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">TRANSPARÊNCIA EM CADA PASSAGEM</p>
          <h1>Carteiras e recargas</h1>
          <p>Consulte saldos e registre os movimentos com responsabilidade.</p>
        </div>
        <button className="primary" onClick={() => recargaDinheiro()}>
          <Plus size={18} />
          Recarga em dinheiro
        </button>
      </div>
      <section className="panel">
        <div className="toolbar">
          <div className="abas" role="tablist">
            <button
              role="tab"
              aria-selected={tab === "carteiras"}
              onClick={() => trocarAba("carteiras")}
            >
              Carteiras
            </button>
            <button
              role="tab"
              aria-selected={tab === "recargas"}
              onClick={() => trocarAba("recargas")}
            >
              Recargas
              {pendentes > 0 && (
                <span className="abas-contagem" title="Recargas pendentes">
                  {pendentes}
                </span>
              )}
            </button>
          </div>
          {tab === "carteiras" ? (
            <div className="search">
              <Search size={18} />
              <input
                aria-label="Buscar estudante pelo nome"
                placeholder="Buscar estudante pelo nome…"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
              />
            </div>
          ) : (
            <select
              aria-label="Filtrar recargas"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Todas as situações</option>
              {options("PENDENTE", "APROVADA", "REJEITADA", "CANCELADA").map(
                (o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ),
              )}
            </select>
          )}
          {tab === "recargas" && (
            <>
              <select
                aria-label="Forma de pagamento"
                value={forma}
                onChange={(e) => {
                  setForma(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Pix e dinheiro</option>
                <option value="PIX">Pix</option>
                <option value="DINHEIRO">Dinheiro</option>
              </select>
              <label className="fin-data">
                De
                <input
                  type="date"
                  value={desde}
                  max={ate || undefined}
                  onChange={(e) => {
                    setDesde(e.target.value);
                    setPage(1);
                  }}
                />
              </label>
              <label className="fin-data">
                Até
                <input
                  type="date"
                  value={ate}
                  min={desde || undefined}
                  onChange={(e) => {
                    setAte(e.target.value);
                    setPage(1);
                  }}
                />
              </label>
              <button
                className="secondary"
                onClick={() => {
                  const hoje = new Date().toLocaleDateString("en-CA", {
                    timeZone: "America/Sao_Paulo",
                  });
                  setDesde(`${hoje.slice(0, 8)}01`);
                  setAte(hoje);
                  setPage(1);
                }}
              >
                Este mês
              </button>
              {(desde || ate || forma || status) && (
                <button
                  className="secondary"
                  onClick={() => {
                    setDesde("");
                    setAte("");
                    setForma("");
                    setStatus("");
                    setPage(1);
                  }}
                >
                  Limpar filtros
                </button>
              )}
            </>
          )}
        </div>
        {tab === "recargas" && resumo && (
          <div className="kpis fin-kpis">
            <div className="kpi">
              <strong>{reais(resumo.liquido)}</strong>
              <span>
                recebido líquido{" "}
                <small className="muted">
                  ({resumo.aprovadas.quantidade} aprovadas − estornos)
                </small>
              </span>
            </div>
            <div className="kpi">
              <strong>{reais(resumo.porForma.PIX.total)}</strong>
              <span>em Pix ({resumo.porForma.PIX.quantidade})</span>
            </div>
            <div className="kpi">
              <strong>{reais(resumo.porForma.DINHEIRO.total)}</strong>
              <span>em dinheiro ({resumo.porForma.DINHEIRO.quantidade})</span>
            </div>
            <div className="kpi">
              <strong>{reais(resumo.estornadas.total)}</strong>
              <span>estornado ({resumo.estornadas.quantidade})</span>
            </div>
            <div
              className={`kpi ${resumo.pendentes.quantidade ? "kpi-alerta" : ""}`}
            >
              <strong>{reais(resumo.pendentes.total)}</strong>
              <span>pendente ({resumo.pendentes.quantidade})</span>
            </div>
          </div>
        )}
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        {busy ? (
          <p className="empty" role="status">
            Consultando…
          </p>
        ) : !items.length ? (
          <p className="empty">
            {tab === "carteiras"
              ? nome
                ? `Nenhuma carteira encontrada para “${nome}”.`
                : "Nenhuma carteira nesta página."
              : status
                ? "Nenhuma recarga com essa situação."
                : "Nenhuma recarga nesta página."}
          </p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                {tab === "carteiras" ? (
                  <tr>
                    <th>Estudante</th>
                    <th className="num">Saldo</th>
                    <th className="num">Limite de crédito</th>
                    <th className="num">Disponível</th>
                    <th className="actions">Ações</th>
                  </tr>
                ) : (
                  <tr>
                    <th>Estudante</th>
                    <th className="num">Valor</th>
                    <th>Forma</th>
                    <th>Solicitada em</th>
                    <th>Situação</th>
                    <th className="actions">Ações</th>
                  </tr>
                )}
              </thead>
              <tbody>
                {items.map((item) =>
                  tab === "carteiras" ? (
                    <tr key={item.id}>
                      <td>
                        <Pessoa item={item} />
                      </td>
                      <td
                        className={`num ${Number(item.saldo) < 0 ? "falta" : ""}`}
                      >
                        <b>{reais(item.saldo)}</b>
                      </td>
                      <td className="num">{reais(item.limiteCredito)}</td>
                      <td className="num">
                        {reais(Number(item.saldo) + Number(item.limiteCredito))}
                      </td>
                      <td className="actions">
                        <div className="fin-acoes">
                          <button
                            className="secondary"
                            onClick={() => verExtrato(item)}
                          >
                            Extrato
                          </button>
                          <button
                            className="secondary"
                            onClick={() =>
                              recargaDinheiro(
                                item.estudanteId || item.estudante?.id,
                              )
                            }
                          >
                            Recarregar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    <tr key={item.id}>
                      <td>
                        <Pessoa item={item} />
                      </td>
                      <td className="num">
                        <b>{reais(item.valor)}</b>
                      </td>
                      <td>
                        {formas[item.formaPagamento] ?? item.formaPagamento}
                      </td>
                      <td>{dateTime(item.criadoEm)}</td>
                      <td>
                        <Badge value={situacao(item)} />
                      </td>
                      <td className="actions">
                        <div className="fin-acoes">
                          <button
                            className="secondary"
                            onClick={() =>
                              setDetail({
                                title: "Detalhes da recarga",
                                body: <DetalheRecarga r={item} />,
                              })
                            }
                          >
                            Detalhes
                          </button>
                          {item.status === "PENDENTE" && (
                            <>
                              <button
                                className="primary"
                                onClick={() =>
                                  open({
                                    title: `Aprovar recarga de ${reais(item.valor)}`,
                                    path: `operador/recargas/${item.id}/aprovar`,
                                    fields: [],
                                  })
                                }
                              >
                                Aprovar
                              </button>
                              <button
                                className="danger-outline"
                                onClick={() =>
                                  open({
                                    title: `Rejeitar recarga de ${reais(item.valor)}`,
                                    path: `operador/recargas/${item.id}/rejeitar`,
                                    fields: [reason],
                                  })
                                }
                              >
                                Rejeitar
                              </button>
                            </>
                          )}
                          {item.status === "APROVADA" &&
                            !item.credito?.estorno && (
                              <button
                                className="danger-outline"
                                onClick={() =>
                                  open({
                                    title: `Estornar recarga de ${reais(item.valor)}`,
                                    path: `operador/recargas/${item.id}/estornar`,
                                    fields: [reason],
                                  })
                                }
                              >
                                Estornar
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        )}
        <div className="pagination">
          <span>Página {page}</span>
          <div>
            <button
              className="secondary"
              disabled={page === 1 || busy}
              onClick={() => setPage((p) => p - 1)}
            >
              Anterior
            </button>
            <button
              className="secondary"
              disabled={!next || busy}
              onClick={() => setPage((p) => p + 1)}
            >
              Próxima
            </button>
          </div>
        </div>
      </section>
      {detail && (
        <Modal title={detail.title} close={() => setDetail(null)}>
          <div className="modal-content">{detail.body}</div>
        </Modal>
      )}
      {action && (
        <Editor
          title={action.title}
          fields={action.fields}
          initial={action.initial}
          help="Confira os dados antes de confirmar. Esta ação movimenta ou analisa crédito da carteira."
          close={() => setAction(null)}
          save={async (d) => {
            await api(action.path, "POST", {
              ...d,
              chaveIdempotencia: action.key,
            });
            notify("Movimentação registrada.");
            await load();
          }}
        />
      )}
    </>
  );
}
