"use client";
import { dateTime } from "../lib/api";
import { RecordData, labels } from "../lib/catalog";
import { nomeCampo } from "./data-view";

// Campos técnicos que não dizem nada ao operador.
const oculto = (k: string) =>
  k === "id" ||
  k.endsWith("Id") ||
  k.endsWith("Hash") ||
  k === "criadoEm" ||
  k === "atualizadoEm";

// Ligações com outros cadastros (ex.: a unidade de ensino de um ponto) vêm ora como objeto, ora vazias:
// não são dados deste cadastro e gerariam "mudanças" falsas.
const ligacao = (v: any) =>
  v !== null && typeof v === "object" && !Array.isArray(v);
const igual = (a: any, b: any) =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

function valor(v: any): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "Sim" : "Não";
  if (Array.isArray(v))
    return `${v.length} ${v.length === 1 ? "item" : "itens"}`;
  if (typeof v === "object") return v.nome ?? v.identificacao ?? "…";
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v))
    return dateTime(v);
  return labels[v] ?? String(v);
}

export function Historico({ itens }: { itens: RecordData[] }) {
  if (!itens.length)
    return <p className="muted">Nenhuma alteração registrada.</p>;
  return (
    <ol className="historico">
      {itens.map((h) => {
        const antes: RecordData = h.dadosAnteriores ?? {};
        const depois: RecordData = h.dadosNovos ?? {};
        const cadastro = !Object.keys(antes).length;
        const campos = Object.keys({ ...antes, ...depois }).filter(
          (k) =>
            !oculto(k) &&
            !ligacao(antes[k]) &&
            !ligacao(depois[k]) &&
            (cadastro || !igual(antes[k], depois[k])),
        );
        return (
          <li key={h.id}>
            <div className="historico-topo">
              <strong>
                {h.motivo || (cadastro ? "Cadastro" : "Alteração")}
              </strong>
              <small className="muted">
                {dateTime(h.criadoEm)}
                {h.realizadaPor?.nome && ` · ${h.realizadaPor.nome}`}
              </small>
            </div>
            {campos.length ? (
              <dl className="historico-campos">
                {campos.map((k) => (
                  <div key={k}>
                    <dt>{nomeCampo(k)}</dt>
                    <dd>
                      {cadastro ? (
                        valor(depois[k])
                      ) : (
                        <>
                          <span className="historico-antes">
                            {valor(antes[k])}
                          </span>
                          <span aria-label="mudou para"> → </span>
                          <b>{valor(depois[k])}</b>
                        </>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="muted historico-vazio">Sem mudança nos dados.</p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
