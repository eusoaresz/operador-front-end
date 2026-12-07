"use client";
import { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Eye,
  History,
  Power,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { all, api, date, dateTime, rows } from "../lib/api";
import {
  Field,
  Resource,
  RecordData,
  field,
  get,
  identity,
  labels,
  options,
  reason,
  titleOf,
} from "../lib/catalog";
import { Editor, Modal } from "./form";
import { Badge, Detail } from "./data-view";
import { Photo } from "./photo";
import { EscalaDetail, SemanaEscalas } from "./escalas";
import { ListaRotas, RotaDetail } from "./rotas";
import { ListaVeiculos, VeiculoDetail } from "./veiculos";
import { Historico } from "./historico";
import { ListaPontos, PontoDetail } from "./pontos";
import {
  CidadeDetail,
  InstituicaoDetail,
  ListaCidades,
  ListaInstituicoes,
  ListaSemestres,
  ListaUnidades,
  SemestreDetail,
  UnidadeDetail,
} from "./cadastros";
import {
  AvisoDetail,
  CelulaAviso,
  DriverDetail,
  OperatorDetail,
  StudentDetail,
  acoesCadastro,
  situacaoCnh,
} from "./fichas";

// Cadastros pequenos que carregam tudo de uma vez, sem paginação.
const TUDO = [
  "escalas",
  "pontos",
  "instituicoes",
  "unidades",
  "cidades",
  "semestres",
];

// Desativados ficam escondidos por padrão nestes cadastros; "Mostrar inativos" traz de volta.
const inativo: Record<string, (x: RecordData) => boolean> = {
  veiculos: (x) => x.ativo === false,
  pontos: (x) => x.ativo === false,
  instituicoes: (x) => x.ativa === false,
  unidades: (x) => x.ativa === false,
  usuarios: (x) => x.status === "INATIVA",
  motoristas: (x) => x.usuario?.status === "INATIVA",
  estudantes: (x) =>
    x.statusCadastro === "ENCERRADO" || x.usuario?.status === "INATIVA",
};

type Edit = {
  title: string;
  fields: Field[];
  initial?: RecordData;
  path: string;
  method?: string;
  help?: string;
  partial?: boolean;
  map?: (d: RecordData) => RecordData;
};
export function ResourcePage({
  resource: r,
  notify,
}: {
  resource: Resource;
  notify: (s: string) => void;
}) {
  const [data, setData] = useState<RecordData[]>([]),
    [pagina, setPagina] = useState(1),
    [next, setNext] = useState(false),
    [busy, setBusy] = useState(true),
    [error, setError] = useState("");
  const [mostrarInativos, setMostrarInativos] = useState(false);
  const [query, setQuery] = useState(""),
    [status, setStatus] = useState("");
  const [edit, setEdit] = useState<Edit | null>(null),
    [detail, setDetail] = useState<{
      title: string;
      data: any;
      historico?: boolean;
    } | null>(null),
    [selected, setSelected] = useState<RecordData | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const load = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const params = new URLSearchParams({
        pagina: String(pagina),
        limite: "20",
      });
      if (status)
        params.set(
          r.key === "estudantes" ? "statusCadastro" : "status",
          status,
        );
      // Contas de estudante e motorista são cuidadas nas fichas de cada um.
      if (r.key === "usuarios") params.set("perfil", "OPERADOR");
      // A grade da semana e os pontos agrupados por cidade carregam tudo de uma vez.
      if (TUDO.includes(r.key)) {
        setData(await all(r.path));
        setNext(false);
        return;
      }
      const response = await api(`${r.path}?${params}`);
      // A lista de rotas não traz as paradas; o detalhe de cada uma mostra o trajeto no card.
      setData(
        r.key === "rotas"
          ? await Promise.all(
              rows(response).map((x: RecordData) => api(`${r.path}/${x.id}`)),
            )
          : rows(response),
      );
      setNext(!!response?.meta?.temProxima);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [r, pagina, status]);
  useEffect(() => {
    void load();
  }, [load]);
  const base = r.key === "avisos" ? "avisos" : r.path;
  async function inspect(item: RecordData) {
    setError("");
    try {
      const value =
        r.key === "semestres" ? item : await api(`${r.path}/${item.id}`);
      setSelected(value);
      setDetail({ title: titleOf(value), data: value });
    } catch (e) {
      setError((e as Error).message);
    }
  }
  // Foto, editor e disciplina abrem por cima da ficha; ao fechar, ela volta.
  // Na tela de operadores o próprio registro é a conta.
  const conta = selected?.usuario ?? selected;
  const voltar = () =>
    selected && setDetail({ title: titleOf(selected), data: selected });
  async function editing(item: RecordData) {
    try {
      const value = await api(`${r.path}/${item.id}`);
      let fields = r.fields,
        path = `${base}/${item.id}`,
        initial = { ...value };
      if (r.key === "usuarios") {
        fields = identity.filter((f) => !["cpf", "senha"].includes(f.name));
        path += `/dados`;
      }
      if (r.key === "estudantes") {
        fields = r.fields.filter((f) =>
          ["matricula", "unidadeEnsinoId", "previsaoConclusao"].includes(
            f.name,
          ),
        );
        initial.unidadeEnsinoId = value.unidadeEnsino.id;
      }
      if (r.key === "motoristas")
        fields = r.fields.filter((f) =>
          ["numeroCnh", "categoriaCnh", "validadeCnh"].includes(f.name),
        );
      if (r.key === "unidades")
        fields = fields.filter((f) => f.name !== "instituicaoEnsinoId");
      if (r.key === "rotas") {
        // A rota guarda ida e volta na mesma lista; cada campo recebe só o seu sentido.
        const ids = (sentido: string) =>
          value.paradas
            .filter((p: RecordData) => (p.sentido || "IDA") === sentido)
            .map((p: RecordData) => p.pontoParadaId || p.pontoParada.id);
        initial.pontoIds = ids("IDA");
        initial.pontoIdsVolta = ids("VOLTA");
      }
      if (r.key !== "escalas") fields = [...fields, reason];
      setEdit({
        title: `Editar ${r.singular}`,
        fields,
        initial,
        path,
        method: "PATCH",
        partial: true,
      });
    } catch (e) {
      setError((e as Error).message);
    }
  }
  function changeStatus(item: RecordData) {
    const user = r.status === "status" || r.status === "usuario";
    setEdit({
      title: `Alterar situação · ${titleOf(item)}`,
      fields: [
        user
          ? field("status", "Situação da conta", "select", {
              options: options("ATIVA", "BLOQUEADA", "INATIVA"),
            })
          : field("ativo", "Manter ativo", "checkbox", { required: false }),
        ...(r.status === "escala" ? [] : [reason]),
      ],
      initial: user
        ? { status: r.status === "usuario" ? item.usuario.status : item.status }
        : { ativo: item.ativa ?? item.ativo },
      path: user
        ? `usuarios/${r.status === "usuario" ? item.usuarioId || item.usuario.id : item.id}/status`
        : r.status === "escala"
          ? `${base}/${item.id}`
          : `${base}/${item.id}/status`,
      method: "PATCH",
      map: r.status === "escala" ? (d) => ({ ativa: d.ativo }) : undefined,
      help: "Desativar preserva os dados e o histórico. Vínculos em operação podem impedir a alteração.",
    });
  }
  async function history(item: RecordData) {
    try {
      setDetail({
        title: `Histórico · ${titleOf(item)}`,
        data: await all(`${base}/${item.id}/historico`),
        historico: true,
      });
    } catch (e) {
      setError((e as Error).message);
    }
  }
  // Com uma situação escolhida no filtro, ela manda: não esconde nada.
  const esconder =
    inativo[r.key] && !mostrarInativos && !status ? inativo[r.key] : null;
  const ocultos = esconder ? data.filter(esconder).length : 0;
  const visible = data.filter(
    (item) =>
      !esconder?.(item) &&
      (r.key === "escalas"
        ? [
            item.rota?.nome,
            item.motorista?.usuario?.nome,
            item.veiculo?.identificacao,
            item.veiculo?.placa,
          ].join(" ")
        : titleOf(item)
      )
        .toLocaleLowerCase("pt-BR")
        .includes(query.toLocaleLowerCase("pt-BR")),
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">COMUNIDADE UNIBUS</p>
          <h1>{r.title}</h1>
          <p>{r.description}</p>
        </div>
        <button
          className="primary"
          onClick={() =>
            setEdit({
              title: `Cadastrar ${r.singular}`,
              fields: r.fields,
              path: base,
              map:
                r.key === "usuarios"
                  ? (d) => ({ ...d, perfil: "OPERADOR" })
                  : undefined,
              help:
                r.key === "usuarios"
                  ? "A conta nasce aguardando ativação. Depois do cadastro, altere sua situação para Ativa."
                  : r.key === "estudantes"
                    ? "Cadastro acadêmico aprovado, carteira e conta ativa são criados juntos: o estudante já pode entrar no app."
                    : undefined,
            })
          }
        >
          <Plus size={18} />
          Cadastrar {r.singular}
        </button>
      </div>
      <section className="panel">
        <div className="toolbar">
          {r.key === "motoristas" && (
            <button
              className="secondary"
              onClick={() =>
                setEdit({
                  title: "Completar conta de motorista existente",
                  fields: [
                    field("usuarioId", "Conta de motorista", "select", {
                      source: "usuarios?perfil=MOTORISTA",
                    }),
                    ...r.fields.filter((f) =>
                      ["numeroCnh", "categoriaCnh", "validadeCnh"].includes(
                        f.name,
                      ),
                    ),
                    reason,
                  ],
                  path: "motoristas",
                  map: (d) => d,
                  help: "Use para uma conta MOTORISTA que já existe e ainda não tem CNH cadastrada.",
                })
              }
            >
              Completar conta existente
            </button>
          )}
          <div className="search">
            <Search size={18} />
            <input
              aria-label="Buscar nesta página"
              placeholder="Buscar nesta página…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {["usuarios", "estudantes", "motoristas"].includes(r.key) && (
            <select
              aria-label="Filtrar situação"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPagina(1);
              }}
            >
              <option value="">Todas as situações</option>
              {options(
                ...(r.key === "estudantes"
                  ? [
                      "PENDENTE",
                      "APROVADO",
                      "REJEITADO",
                      "SUSPENSO",
                      "ENCERRADO",
                    ]
                  : ["ATIVA", "AGUARDANDO_ATIVACAO", "BLOQUEADA", "INATIVA"]),
              ).map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          )}
          {inativo[r.key] && !status && (
            <label className="mostrar-inativos">
              <input
                type="checkbox"
                checked={mostrarInativos}
                onChange={(e) => setMostrarInativos(e.target.checked)}
              />
              Mostrar inativos
              {!mostrarInativos && ocultos > 0 && (
                <span className="muted"> ({ocultos} ocultos)</span>
              )}
            </label>
          )}
          <button className="icon" aria-label="Atualizar lista" onClick={load}>
            <RefreshCw size={18} />
          </button>
        </div>
        {error && (
          <div className="error" role="alert">
            {error}
            <button className="text-button" onClick={load}>
              Tentar novamente
            </button>
          </div>
        )}
        {busy ? (
          <div className="empty" role="status">
            Buscando os registros…
          </div>
        ) : r.key === "instituicoes" ? (
          <ListaInstituicoes
            itens={visible}
            abrir={inspect}
            editar={editing}
            situacao={changeStatus}
            historico={history}
          />
        ) : r.key === "unidades" ? (
          <ListaUnidades
            itens={visible}
            abrir={inspect}
            editar={editing}
            situacao={changeStatus}
            historico={history}
          />
        ) : r.key === "cidades" ? (
          <ListaCidades
            itens={visible}
            abrir={inspect}
            editar={editing}
            situacao={changeStatus}
            historico={history}
          />
        ) : r.key === "semestres" ? (
          <ListaSemestres itens={visible} abrir={inspect} />
        ) : r.key === "pontos" ? (
          <ListaPontos
            itens={visible}
            abrir={inspect}
            editar={editing}
            situacao={changeStatus}
            historico={history}
          />
        ) : r.key === "veiculos" ? (
          <ListaVeiculos
            itens={visible}
            abrir={inspect}
            editar={editing}
            situacao={changeStatus}
            historico={history}
          />
        ) : r.key === "rotas" ? (
          <ListaRotas
            itens={visible}
            abrir={inspect}
            editar={editing}
            situacao={changeStatus}
            historico={history}
          />
        ) : r.key === "escalas" ? (
          <SemanaEscalas
            itens={visible}
            abrir={inspect}
            editar={editing}
            situacao={changeStatus}
            novo={(diaSemana, turno) =>
              setEdit({
                title: `Cadastrar ${r.singular}`,
                fields: r.fields,
                initial: { diaSemana, turno },
                path: base,
              })
            }
          />
        ) : (
          <>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    {r.columns.map(([key, label]) => (
                      <th key={key}>{label}</th>
                    ))}
                    <th className="actions-head">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((item) => (
                    <tr key={item.id}>
                      {r.columns.map(([key]) => {
                        const value = get(item, key);
                        return (
                          <td key={key}>
                            {r.key === "avisos" ? (
                              <CelulaAviso a={item} campo={key} />
                            ) : [
                                "status",
                                "usuario.status",
                                "statusCadastro",
                                "statusConta",
                                "ativo",
                                "ativa",
                              ].includes(key) && value !== undefined ? (
                              <Badge value={value} />
                            ) : key === "validadeCnh" ? (
                              <>
                                {date(value)}
                                {(() => {
                                  const cnh = situacaoCnh(value);
                                  return cnh && cnh.tom !== "green" ? (
                                    <span
                                      className={`badge ${cnh.tom}`}
                                      style={{ marginLeft: 8 }}
                                    >
                                      {cnh.texto}
                                    </span>
                                  ) : null;
                                })()}
                              </>
                            ) : ["inicio", "fim"].includes(key) ? (
                              dateTime(value)
                            ) : (
                              labels[value] || value || "—"
                            )}
                          </td>
                        );
                      })}
                      <td>
                        <div className="row-actions">
                          <button
                            className="icon"
                            title="Ver detalhes"
                            aria-label={`Ver ${titleOf(item)}`}
                            onClick={() => inspect(item)}
                          >
                            <Eye size={17} />
                          </button>
                          {r.key !== "semestres" && (
                            <button
                              className="icon"
                              title="Editar"
                              aria-label={`Editar ${titleOf(item)}`}
                              onClick={() => editing(item)}
                            >
                              <Pencil size={16} />
                            </button>
                          )}
                          {r.status && (
                            <button
                              className="icon"
                              title="Alterar situação"
                              aria-label={`Alterar situação de ${titleOf(item)}`}
                              onClick={() => changeStatus(item)}
                            >
                              <Power size={16} />
                            </button>
                          )}
                          {r.history && (
                            <button
                              className="icon"
                              title="Histórico"
                              aria-label={`Histórico de ${titleOf(item)}`}
                              onClick={() => history(item)}
                            >
                              <History size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!visible.length && (
              <div className="empty">
                <Search size={30} />
                <h3>
                  {query
                    ? "Nenhum resultado nesta página"
                    : "Tudo pronto para começar"}
                </h3>
                <p>
                  {query
                    ? "Tente outro nome ou avance para outra página."
                    : `Os registros de ${r.title.toLowerCase()} vão aparecer aqui.`}
                </p>
              </div>
            )}
          </>
        )}
        {!TUDO.includes(r.key) && (
          <div className="pagination">
            <span>
              Página {pagina} · {data.length} registros carregados
            </span>
            <div>
              <button
                className="secondary"
                disabled={pagina === 1 || busy}
                onClick={() => setPagina((p) => p - 1)}
              >
                <ChevronLeft size={16} />
                Anterior
              </button>
              <button
                className="secondary"
                disabled={!next || busy}
                onClick={() => setPagina((p) => p + 1)}
              >
                Próxima
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </section>
      {detail && (
        <Modal
          title={detail.title}
          close={() => {
            setDetail(null);
            setSelected(null);
          }}
        >
          <div className="modal-content">
            {detail.historico ? (
              <Historico itens={detail.data} />
            ) : r.key === "estudantes" &&
              selected &&
              detail.data === selected ? (
              <StudentDetail e={selected} />
            ) : r.key === "motoristas" &&
              selected &&
              detail.data === selected ? (
              <DriverDetail m={selected} />
            ) : r.key === "usuarios" && selected && detail.data === selected ? (
              <OperatorDetail o={selected} />
            ) : r.key === "avisos" && selected && detail.data === selected ? (
              <AvisoDetail a={selected} />
            ) : selected &&
              detail.data === selected &&
              r.key === "instituicoes" ? (
              <InstituicaoDetail i={selected} />
            ) : selected && detail.data === selected && r.key === "unidades" ? (
              <UnidadeDetail u={selected} />
            ) : selected && detail.data === selected && r.key === "cidades" ? (
              <CidadeDetail c={selected} />
            ) : selected &&
              detail.data === selected &&
              r.key === "semestres" ? (
              <SemestreDetail s={selected} />
            ) : r.key === "pontos" && selected && detail.data === selected ? (
              <PontoDetail p={selected} />
            ) : r.key === "veiculos" && selected && detail.data === selected ? (
              <VeiculoDetail v={selected} />
            ) : r.key === "rotas" && selected && detail.data === selected ? (
              <RotaDetail r={selected} />
            ) : r.key === "escalas" && selected && detail.data === selected ? (
              <EscalaDetail e={selected} />
            ) : (
              <Detail data={detail.data} />
            )}
            {selected && detail.data !== selected && (
              <div className="action-grid">
                <button className="secondary" onClick={voltar}>
                  Voltar ao cadastro
                </button>
              </div>
            )}
            {selected &&
              detail.data === selected &&
              ["usuarios", "estudantes", "motoristas"].includes(r.key) && (
                <div className="action-grid">
                  {/* Nome, e-mail e telefone ficam na conta; editar o cadastro só mexe nos dados do perfil. */}
                  {r.key !== "usuarios" && (
                    <button
                      className="secondary"
                      onClick={async () => {
                        try {
                          const conta = await api(
                            `usuarios/${selected.usuario.id}`,
                          );
                          setDetail(null);
                          setEdit({
                            title: `Dados pessoais · ${conta.nome}`,
                            fields: [
                              ...identity.filter(
                                (f) => !["cpf", "senha"].includes(f.name),
                              ),
                              reason,
                            ],
                            // O campo de data espera AAAA-MM-DD, não o ISO completo.
                            initial: {
                              ...conta,
                              dataNascimento: conta.dataNascimento?.slice(
                                0,
                                10,
                              ),
                            },
                            path: `usuarios/${conta.id}/dados`,
                            method: "PATCH",
                            partial: true,
                          });
                        } catch (e) {
                          setError((e as Error).message);
                        }
                      }}
                    >
                      Editar dados pessoais
                    </button>
                  )}
                  <button
                    className="secondary"
                    onClick={() => {
                      setPhoto(
                        r.key === "usuarios"
                          ? selected.id
                          : selected.usuario.id,
                      );
                      setDetail(null);
                    }}
                  >
                    Alterar ou remover foto
                  </button>
                  {conta && (
                    <>
                      {/* Aprovar o cadastro não libera o login: a conta é ativada à parte. */}
                      <button
                        className={
                          conta.status === "ATIVA" ? "secondary" : "primary"
                        }
                        onClick={() => {
                          setDetail(null);
                          setEdit({
                            title: `Situação da conta · ${conta.nome}`,
                            fields: [
                              field("status", "Situação da conta", "select", {
                                options: options(
                                  "ATIVA",
                                  "BLOQUEADA",
                                  "INATIVA",
                                ),
                              }),
                              reason,
                            ],
                            initial: {
                              status:
                                conta.status === "AGUARDANDO_ATIVACAO"
                                  ? "ATIVA"
                                  : conta.status,
                            },
                            path: `usuarios/${conta.id}/status`,
                            method: "PATCH",
                            help: "Só com a conta ativa é possível entrar no app.",
                          });
                        }}
                      >
                        {conta.status === "ATIVA"
                          ? "Alterar situação da conta"
                          : "Ativar conta"}
                      </button>
                    </>
                  )}
                </div>
              )}
            {selected && detail.data === selected && r.key === "estudantes" && (
              <div className="action-grid">
                {acoesCadastro(selected.statusCadastro).map((action) => (
                  <button
                    className={
                      action === "encerrar" ? "danger-outline" : "secondary"
                    }
                    key={action}
                    onClick={() => {
                      setDetail(null);
                      setEdit({
                        title: `${action[0].toUpperCase() + action.slice(1)} cadastro`,
                        fields: [reason],
                        path: `estudantes/${selected.id}/${action}`,
                      });
                    }}
                  >
                    {action[0].toUpperCase() + action.slice(1)} cadastro
                  </button>
                ))}
                <button
                  className="secondary"
                  onClick={() => {
                    setDetail(null);
                    setEdit({
                      title: "Corrigir dados pessoais e acadêmicos",
                      fields: [
                        ...identity.filter(
                          (f) => !["cpf", "senha"].includes(f.name),
                        ),
                        field("curso", "Curso", "text", { required: false }),
                        field("cidadeOrigemId", "Cidade de origem", "select", {
                          source: "cidades",
                          required: false,
                        }),
                        field("unidadeEnsinoId", "Unidade", "select", {
                          source: "unidades-ensino",
                        }),
                        reason,
                      ],
                      initial: {
                        ...selected.usuario,
                        curso: selected.curso,
                        cidadeOrigemId: selected.cidadeOrigem?.id,
                        unidadeEnsinoId: selected.unidadeEnsino.id,
                      },
                      path: `usuarios/${selected.usuario.id}/dados`,
                      method: "PATCH",
                      map: (d) => {
                        const {
                          curso,
                          cidadeOrigemId,
                          unidadeEnsinoId,
                          ...pessoa
                        } = d;
                        return {
                          ...pessoa,
                          estudante: { curso, cidadeOrigemId, unidadeEnsinoId },
                        };
                      },
                    });
                  }}
                >
                  Corrigir dados pessoais e acadêmicos
                </button>
                <button
                  className="secondary"
                  onClick={async () => {
                    try {
                      setDetail({
                        title: "Acompanhamento disciplinar",
                        data: await api(
                          `operacao/estudantes/${selected.id}/disciplina?limite=100`,
                        ),
                      });
                    } catch (e) {
                      setError((e as Error).message);
                    }
                  }}
                >
                  Consultar faltas e advertências
                </button>
              </div>
            )}
          </div>
        </Modal>
      )}
      {photo && (
        <Photo
          id={photo}
          close={() => {
            setPhoto(null);
            voltar();
          }}
          notify={notify}
        />
      )}
      {edit && (
        <Editor
          {...edit}
          close={() => {
            setEdit(null);
            voltar();
          }}
          save={async (d) => {
            const mapped = edit.map ? edit.map(d) : d;
            let resposta;
            if (edit.title === "Completar conta de motorista existente") {
              const { usuarioId, ...body } = mapped;
              resposta = await api(
                `motoristas/usuarios/${usuarioId}`,
                "POST",
                body,
              );
            } else
              resposta = await api(edit.path, edit.method || "POST", mapped);
            // Escala: o back conta quantas viagens futuras receberam o motorista/veículo novo.
            const atualizadas = resposta?.viagensAtualizadas ?? 0;
            const falhas: string[] = resposta?.falhas ?? [];
            notify(
              atualizadas || falhas.length
                ? `Escala salva. ${atualizadas} ${atualizadas === 1 ? "viagem futura atualizada" : "viagens futuras atualizadas"}${
                    falhas.length
                      ? `; ${falhas.length} não puderam mudar: ${falhas[0]}`
                      : ""
                  }.`
                : "Tudo certo! Os dados foram salvos.",
            );
            void load();
            // Recarrega a ficha com os dados salvos.
            if (selected) void inspect(selected);
          }}
        />
      )}
    </>
  );
}
