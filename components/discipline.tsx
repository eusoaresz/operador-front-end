"use client";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, ShieldAlert } from "lucide-react";
import { all, api, date, dateTime } from "../lib/api";
import { Field, RecordData, field, reason, titleOf } from "../lib/catalog";
import { Editor } from "./form";

// Mesmos limites do back (disciplina.service): contam só as faltas não justificadas do semestre.
const LIMITES = [
  { faltas: 3, texto: "pedido de justificativa" },
  { faltas: 4, texto: "1ª advertência" },
  { faltas: 8, texto: "2ª advertência e bloqueio de novas confirmações" },
  {
    faltas: 12,
    texto: "3ª advertência, acesso bloqueado até o fim do semestre",
  },
];

// Ex.: "Volta · 07/12/2026, 13:00 · Centro" (a viagem do trecho em que o estudante faltou).
function viagemDaFalta(f: RecordData) {
  const t = f.participacao?.trecho;
  if (!t) return "—";
  return `${t.sentido === "IDA" ? "Ida" : "Volta"} · ${dateTime(t.saidaPrevistaEm)} · ${t.viagem.nomeRota}`;
}

function situacaoFalta(f: RecordData) {
  if (f.justificada) return { texto: "Justificada", tom: "green" };
  if (f.justificativa && !f.analisadoEm)
    return { texto: "Aguardando análise", tom: "amber" };
  if (f.justificativa) return { texto: "Justificativa recusada", tom: "red" };
  return { texto: "Sem justificativa", tom: "blue" };
}

export function Discipline({ notify }: { notify: (s: string) => void }) {
  const [students, setStudents] = useState<RecordData[]>([]),
    [semestres, setSemestres] = useState<RecordData[]>([]),
    [id, setId] = useState(""),
    [semestreId, setSemestreId] = useState(""),
    [faltas, setFaltas] = useState<RecordData[] | null>(null),
    [advertencias, setAdvertencias] = useState<RecordData[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [action, setAction] = useState<{
    title: string;
    path: string;
    fields: Field[];
    initial?: RecordData;
    help?: string;
  } | null>(null);

  useEffect(() => {
    Promise.all([all("estudantes"), all("operacao/semestres")])
      .then(([e, s]) => {
        setStudents(e);
        setSemestres(s);
        const hoje = Date.now();
        const atual = s.find(
          (x) =>
            new Date(x.inicio).getTime() <= hoje &&
            hoje <= new Date(x.fim).getTime(),
        );
        setSemestreId((atual ?? s[0])?.id ?? "");
      })
      .catch((e) => setError(e.message));
  }, []);

  async function load(value = id) {
    setId(value);
    setBusy(true);
    setError("");
    try {
      // O back pagina as faltas (até 100); junta todas para o resumo do semestre.
      const todas: RecordData[] = [];
      let adv: RecordData[] = [];
      for (let pagina = 1; ; pagina++) {
        const r = await api(
          `operacao/estudantes/${value}/disciplina?pagina=${pagina}&limite=100`,
        );
        todas.push(...r.faltas);
        adv = r.advertencias;
        if (r.faltas.length < 100) break;
      }
      setFaltas(todas);
      setAdvertencias(adv);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const doSemestre = useMemo(
    () => ({
      faltas: (faltas ?? []).filter(
        (f) => !semestreId || f.semestreId === semestreId,
      ),
      advertencias: advertencias.filter(
        (a) => !semestreId || a.semestreId === semestreId,
      ),
    }),
    [faltas, advertencias, semestreId],
  );
  const contam = doSemestre.faltas.filter((f) => !f.justificada).length;
  const justificadas = doSemestre.faltas.length - contam;
  const aguardando = doSemestre.faltas.filter(
    (f) => f.justificativa && !f.analisadoEm,
  ).length;
  const ativas = doSemestre.advertencias.filter((a) => !a.liberadaEm);
  const maiorAtiva = Math.max(0, ...ativas.map((a) => a.numero));
  const proximo = LIMITES.find((l) => l.faltas > contam);
  const nomeSemestre = (sid: string) => {
    const s = semestres.find((x) => x.id === sid);
    return s ? titleOf(s) : "—";
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">ACOMPANHAMENTO COM CUIDADO</p>
          <h1>Faltas e advertências</h1>
          <p>
            Consulte o histórico, analise justificativas e registre cada
            decisão.
          </p>
        </div>
      </div>
      <section className="panel">
        <div className="toolbar">
          <select
            aria-label="Estudante"
            value={id}
            onChange={(e) => {
              if (e.target.value) void load(e.target.value);
              else {
                setId("");
                setFaltas(null);
              }
            }}
          >
            <option value="">Selecione um estudante…</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {titleOf(s)} · {s.matricula}
              </option>
            ))}
          </select>
          <select
            aria-label="Semestre"
            value={semestreId}
            onChange={(e) => setSemestreId(e.target.value)}
          >
            <option value="">Todos os semestres</option>
            {semestres.map((s) => (
              <option key={s.id} value={s.id}>
                {titleOf(s)}
              </option>
            ))}
          </select>
        </div>
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        {!id ? (
          <p className="empty">
            Escolha um estudante para acompanhar o histórico.
          </p>
        ) : busy || !faltas ? (
          <p className="empty" role="status">
            Consultando histórico…
          </p>
        ) : (
          <div className="disc">
            {maiorAtiva >= 2 && (
              <p className="disc-alerta">
                <ShieldAlert size={18} />
                {maiorAtiva >= 3
                  ? "3ª advertência ativa: acesso bloqueado até o fim do semestre."
                  : "2ª advertência ativa: novas confirmações estão bloqueadas."}
              </p>
            )}
            <div className="kpis">
              <div className={`kpi ${contam >= 4 ? "kpi-alerta" : ""}`}>
                <AlertTriangle size={20} />
                <strong>{contam}</strong>
                <span>faltas que contam</span>
              </div>
              <div className="kpi">
                <CheckCircle2 size={20} />
                <strong>{justificadas}</strong>
                <span>justificadas</span>
              </div>
              <div className={`kpi ${aguardando ? "kpi-alerta" : ""}`}>
                <Clock size={20} />
                <strong>{aguardando}</strong>
                <span>aguardando análise</span>
              </div>
              <div className={`kpi ${ativas.length ? "kpi-alerta" : ""}`}>
                <ShieldAlert size={20} />
                <strong>{ativas.length}</strong>
                <span>advertências ativas</span>
              </div>
            </div>
            {semestreId && proximo && (
              <p className="muted disc-proximo">
                Com {proximo.faltas} faltas: {proximo.texto}. Faltam{" "}
                <b>{proximo.faltas - contam}</b>.
              </p>
            )}

            <div className="section-heading">
              <h2>Faltas</h2>
            </div>
            {doSemestre.faltas.length === 0 ? (
              <p className="empty">Nenhuma falta neste período.</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Viagem</th>
                      <th>Registrada em</th>
                      {!semestreId && <th>Semestre</th>}
                      <th>Situação</th>
                      <th>Justificativa</th>
                      <th className="actions">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {doSemestre.faltas.map((f) => {
                      const s = situacaoFalta(f);
                      return (
                        <tr key={f.id}>
                          <td>{viagemDaFalta(f)}</td>
                          <td>{dateTime(f.criadoEm)}</td>
                          {!semestreId && <td>{nomeSemestre(f.semestreId)}</td>}
                          <td>
                            <span className={`badge ${s.tom}`}>{s.texto}</span>
                          </td>
                          <td>
                            {f.justificativa ?? (
                              <span className="muted">—</span>
                            )}
                            {f.motivoAnalise && (
                              <small className="muted fin-motivo">
                                Análise: {f.motivoAnalise}
                              </small>
                            )}
                          </td>
                          <td className="actions">
                            {f.justificativa && !f.analisadoEm && (
                              <button
                                className="primary"
                                onClick={() =>
                                  setAction({
                                    title: "Analisar justificativa",
                                    path: `operacao/faltas/${f.id}/analisar`,
                                    fields: [
                                      field(
                                        "aprovar",
                                        "Aceitar justificativa e retirar da contagem",
                                        "checkbox",
                                        { required: false },
                                      ),
                                      reason,
                                    ],
                                    help: `Justificativa enviada: “${f.justificativa}”`,
                                  })
                                }
                              >
                                Analisar
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="section-heading">
              <h2>Advertências</h2>
              {semestreId && ativas.length > 0 && (
                <button
                  className="secondary"
                  onClick={() =>
                    setAction({
                      title: "Liberar advertências do semestre",
                      path: `operacao/estudantes/${id}/disciplina/liberar`,
                      fields: [
                        field("semestreId", "Semestre", "select", {
                          source: "operacao/semestres",
                        }),
                        reason,
                      ],
                      initial: { semestreId },
                      help: "Libera todas as advertências ativas do semestre e retira o bloqueio de acesso, se houver.",
                    })
                  }
                >
                  Liberar advertências
                </button>
              )}
            </div>
            {doSemestre.advertencias.length === 0 ? (
              <p className="empty">Nenhuma advertência neste período.</p>
            ) : (
              <ul className="disc-adv">
                {[...doSemestre.advertencias]
                  .sort((a, b) => a.numero - b.numero)
                  .map((a) => (
                    <li key={a.id}>
                      <span
                        className={`disc-nivel ${a.liberadaEm ? "liberada" : ""}`}
                      >
                        {a.numero}ª
                      </span>
                      <div>
                        <strong>{a.numero}ª advertência</strong>
                        <small className="muted">
                          {date(a.criadoEm)}
                          {!semestreId && ` · ${nomeSemestre(a.semestreId)}`}
                          {a.liberadaEm &&
                            ` · liberada em ${date(a.liberadaEm)}${a.motivoLiberacao ? `: ${a.motivoLiberacao}` : ""}`}
                        </small>
                      </div>
                      <span
                        className={`badge ${a.liberadaEm ? "green" : "red"}`}
                      >
                        {a.liberadaEm ? "Liberada" : "Ativa"}
                      </span>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        )}
      </section>
      {action && (
        <Editor
          {...action}
          close={() => setAction(null)}
          save={async (d) => {
            await api(action.path, "POST", d);
            notify("Análise registrada.");
            await load(id);
          }}
        />
      )}
    </>
  );
}
