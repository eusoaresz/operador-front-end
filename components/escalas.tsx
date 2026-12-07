"use client";
import { Pencil, Plus, Power } from "lucide-react";
import { dateTime } from "../lib/api";
import { RecordData, labels } from "../lib/catalog";
import { Bloco } from "./fichas";

export const DIAS = ["SEGUNDA", "TERCA", "QUARTA", "QUINTA", "SEXTA"];
export const TURNOS = ["MANHA", "TARDE", "NOITE"];

// O back só gera viagens automaticamente das escalas ativas com os três horários preenchidos.
const semHorarios = (e: RecordData) =>
  e.saidaIdaMinuto == null ||
  e.saidaVoltaMinuto == null ||
  e.chegadaPedroMinuto == null;

// 390 → "06:30"; com offset 1 → "06:30 (+1 dia)".
function horario(minuto?: number | null, offset?: number) {
  if (minuto == null) return null;
  const h = String(Math.floor(minuto / 60)).padStart(2, "0");
  const m = String(minuto % 60).padStart(2, "0");
  return `${h}:${m}${offset ? " (+1 dia)" : ""}`;
}

export function SemanaEscalas({
  itens,
  abrir,
  editar,
  situacao,
  novo,
}: {
  itens: RecordData[];
  abrir: (e: RecordData) => void;
  editar: (e: RecordData) => void;
  situacao: (e: RecordData) => void;
  novo: (diaSemana: string, turno: string) => void;
}) {
  const ativas = itens.filter((e) => e.ativa).length;
  return (
    <div className="semana">
      <p className="muted semana-resumo">
        {ativas} {ativas === 1 ? "escala ativa" : "escalas ativas"}
        {itens.length > ativas &&
          ` · ${itens.length - ativas} ${itens.length - ativas === 1 ? "inativa" : "inativas"}`}
        . Escalas ativas com os três horários preenchidos geram as viagens dos
        próximos dias automaticamente.
      </p>
      <div className="semana-scroll">
        <div className="semana-grade">
          <span />
          {DIAS.map((d) => (
            <strong key={d} className="semana-dia">
              {labels[d]}
            </strong>
          ))}
          {TURNOS.map((t) => (
            <div key={t} className="semana-linha">
              <strong className="semana-turno">{labels[t]}</strong>
              {DIAS.map((d) => {
                const daCelula = itens.filter(
                  (e) => e.diaSemana === d && e.turno === t,
                );
                return (
                  <div key={d} className="semana-celula">
                    {daCelula.map((e) => (
                      <article
                        key={e.id}
                        className={`escala-card ${e.ativa ? "" : "inativa"}`}
                      >
                        <button
                          className="escala-abrir"
                          onClick={() => abrir(e)}
                          aria-label={`Ver escala ${labels[d]} ${labels[t]} ${e.rota?.nome}`}
                        >
                          <strong>{e.rota?.nome}</strong>
                          {(e.saidaIdaMinuto != null ||
                            e.saidaVoltaMinuto != null) && (
                            <small className="escala-horas">
                              {horario(e.saidaIdaMinuto) &&
                                `Ida ${horario(e.saidaIdaMinuto)}`}
                              {e.saidaIdaMinuto != null &&
                                e.saidaVoltaMinuto != null &&
                                " · "}
                              {horario(
                                e.saidaVoltaMinuto,
                                e.saidaVoltaDiaOffset,
                              ) &&
                                `Volta ${horario(e.saidaVoltaMinuto, e.saidaVoltaDiaOffset)}`}
                            </small>
                          )}
                          <small>{e.motorista?.usuario?.nome ?? "—"}</small>
                          <small className="muted">
                            {e.veiculo
                              ? `${e.veiculo.identificacao} · ${e.veiculo.placa}`
                              : "—"}
                          </small>
                          {!e.ativa ? (
                            <span className="badge gray">Inativa</span>
                          ) : (
                            semHorarios(e) && (
                              <span className="badge amber">
                                Sem horários · não gera viagens
                              </span>
                            )
                          )}
                        </button>
                        <div className="escala-acoes">
                          <button
                            className="icon"
                            title="Editar"
                            aria-label="Editar escala"
                            onClick={() => editar(e)}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            className="icon"
                            title={e.ativa ? "Desativar" : "Ativar"}
                            aria-label={
                              e.ativa ? "Desativar escala" : "Ativar escala"
                            }
                            onClick={() => situacao(e)}
                          >
                            <Power size={14} />
                          </button>
                        </div>
                      </article>
                    ))}
                    <button
                      className="escala-nova"
                      onClick={() => novo(d, t)}
                      aria-label={`Nova escala ${labels[d]} ${labels[t]}`}
                    >
                      <Plus size={14} />
                      {daCelula.length ? "Outra rota" : "Adicionar"}
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function EscalaDetail({ e }: { e: RecordData }) {
  return (
    <div className="ficha">
      <div className="ficha-topo-escala">
        <span className={`badge ${e.ativa ? "green" : "gray"}`}>
          {e.ativa ? "Ativa" : "Inativa"}
        </span>
        <p className="muted">
          Toda {labels[e.diaSemana]?.toLowerCase()}, turno da{" "}
          {labels[e.turno]?.toLowerCase()}.
          {e.ativa &&
            (semHorarios(e)
              ? " Falta preencher os horários para as viagens serem geradas automaticamente."
              : " As viagens dos próximos dias são geradas automaticamente.")}
        </p>
      </div>
      <div className="ficha-grade">
        <Bloco
          titulo="Equipe"
          itens={[
            ["Rota", e.rota?.nome],
            ["Motorista", e.motorista?.usuario?.nome],
            [
              "Veículo",
              e.veiculo && `${e.veiculo.identificacao} · ${e.veiculo.placa}`,
            ],
          ]}
        />
        <Bloco
          titulo="Horários"
          itens={[
            ["Saída da ida", horario(e.saidaIdaMinuto) ?? "Não definido"],
            [
              "Saída da volta",
              horario(e.saidaVoltaMinuto, e.saidaVoltaDiaOffset) ??
                "Não definido",
            ],
            [
              "Chegada a Pedro Osório",
              horario(e.chegadaPedroMinuto, e.chegadaPedroDiaOffset) ??
                "Não definido",
            ],
          ]}
        />
        <Bloco
          titulo="Registro"
          itens={[
            ["Criada em", e.criadoEm && dateTime(e.criadoEm)],
            ["Atualizada em", e.atualizadoEm && dateTime(e.atualizadoEm)],
          ]}
        />
      </div>
    </div>
  );
}
