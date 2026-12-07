"use client";
import { useEffect, useState } from "react";
import {
  Eye,
  GraduationCap,
  History,
  MapPin,
  Pencil,
  Power,
} from "lucide-react";
import { all, api, dateTime } from "../lib/api";
import { RecordData } from "../lib/catalog";
import { Bloco } from "./fichas";

// Faculdades ligadas a pontos: pontoParadaId → nome da unidade. Poucas unidades, carrega todas.
function useFaculdades() {
  const [mapa, setMapa] = useState<Record<string, string>>({});
  useEffect(() => {
    all("unidades-ensino")
      .then((us) =>
        setMapa(
          Object.fromEntries(
            us.map((u) => [u.pontoParada?.id ?? u.pontoParadaId, u.nome]),
          ),
        ),
      )
      .catch(() => undefined);
  }, []);
  return mapa;
}

export function ListaPontos({
  itens,
  abrir,
  editar,
  situacao,
  historico,
}: {
  itens: RecordData[];
  abrir: (p: RecordData) => void;
  editar: (p: RecordData) => void;
  situacao: (p: RecordData) => void;
  historico: (p: RecordData) => void;
}) {
  const faculdades = useFaculdades();
  if (!itens.length)
    return (
      <div className="empty">
        <h3>Nenhum ponto por aqui</h3>
        <p>
          Cadastre os pontos de embarque e desembarque com cidade e endereço.
        </p>
      </div>
    );
  const cidades = [...new Set(itens.map((p) => p.cidade))].sort((a, b) =>
    a.localeCompare(b, "pt-BR"),
  );
  return (
    <div className="pontos">
      {cidades.map((cidade) => {
        const daCidade = itens
          .filter((p) => p.cidade === cidade)
          .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
        return (
          <section key={cidade}>
            <h3 className="pontos-cidade">
              <MapPin size={15} /> {cidade}{" "}
              <span className="muted">· {daCidade.length}</span>
            </h3>
            <div className="rotas-grade pontos-grade">
              {daCidade.map((p) => {
                const faculdade =
                  p.unidadeEnsino && (faculdades[p.id] ?? "Faculdade");
                return (
                  <article
                    key={p.id}
                    className={`rota-card ${p.ativo ? "" : "inativa"}`}
                  >
                    <button
                      className="rota-abrir"
                      onClick={() => abrir(p)}
                      aria-label={`Ver ${p.nome}`}
                    >
                      <span className="rota-topo">
                        <strong>{p.nome}</strong>
                        <span className={`badge ${p.ativo ? "green" : "gray"}`}>
                          {p.ativo ? "Ativo" : "Inativo"}
                        </span>
                      </span>
                      <small>
                        {p.endereco || (
                          <span className="muted">Sem endereço</span>
                        )}
                      </small>
                      {p.referencia && (
                        <small className="muted">{p.referencia}</small>
                      )}
                      {faculdade && (
                        <span className="badge blue ponto-faculdade">
                          <GraduationCap size={13} /> {faculdade}
                        </span>
                      )}
                    </button>
                    <div className="rota-acoes">
                      <button
                        className="icon"
                        title="Ver detalhes"
                        aria-label={`Ver ${p.nome}`}
                        onClick={() => abrir(p)}
                      >
                        <Eye size={16} />
                      </button>
                      <button
                        className="icon"
                        title="Editar"
                        aria-label={`Editar ${p.nome}`}
                        onClick={() => editar(p)}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        className="icon"
                        title="Alterar situação"
                        aria-label={`Alterar situação de ${p.nome}`}
                        onClick={() => situacao(p)}
                      >
                        <Power size={15} />
                      </button>
                      <button
                        className="icon"
                        title="Histórico"
                        aria-label={`Histórico de ${p.nome}`}
                        onClick={() => historico(p)}
                      >
                        <History size={15} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function PontoDetail({ p }: { p: RecordData }) {
  const faculdades = useFaculdades();
  // A lista de rotas não traz paradas: busca o detalhe de cada uma e vê em quais o ponto aparece.
  const [rotas, setRotas] = useState<[string, string][] | null>(null);
  useEffect(() => {
    all("rotas")
      .then((lista) => Promise.all(lista.map((r) => api(`rotas/${r.id}`))))
      .then((detalhes) =>
        setRotas(
          detalhes.flatMap((r: RecordData) => {
            const aqui = (r.paradas ?? []).filter(
              (x: RecordData) =>
                (x.pontoParada?.id ?? x.pontoParadaId) === p.id,
            );
            if (!aqui.length) return [];
            const ida = aqui.some(
              (x: RecordData) => (x.sentido || "IDA") === "IDA",
            );
            const voltaPropria = (r.paradas ?? []).some(
              (x: RecordData) => x.sentido === "VOLTA",
            );
            const volta =
              aqui.some((x: RecordData) => x.sentido === "VOLTA") ||
              (ida && !voltaPropria);
            return [
              [
                r.nome,
                [ida && "Ida", volta && "Volta"].filter(Boolean).join(" e ") +
                  (r.ativa ? "" : " (rota inativa)"),
              ],
            ];
          }),
        ),
      )
      .catch(() => setRotas([]));
  }, [p.id]);
  return (
    <div className="ficha">
      <div className="ficha-topo-escala">
        <span className="veiculo-icone" aria-hidden>
          <MapPin size={22} />
        </span>
        <span className={`badge ${p.ativo ? "green" : "gray"}`}>
          {p.ativo ? "Ativo" : "Inativo"}
        </span>
        {p.unidadeEnsino && (
          <span className="badge blue ponto-faculdade">
            <GraduationCap size={13} />{" "}
            {faculdades[p.id] ?? "Ponto de faculdade"}
          </span>
        )}
      </div>
      <div className="ficha-grade">
        <Bloco
          titulo="Localização"
          itens={[
            ["Cidade", p.cidade],
            ["Endereço", p.endereco],
            ["Referência", p.referencia],
          ]}
        />
        <Bloco
          titulo="Rotas que passam aqui"
          itens={
            rotas === null
              ? [["Carregando", "…"]]
              : rotas.length
                ? rotas
                : [["Nenhuma", "Nenhuma rota usa este ponto."]]
          }
        />
        <Bloco
          titulo="Registro"
          itens={[
            ["Cadastrado em", p.criadoEm && dateTime(p.criadoEm)],
            ["Atualizado em", p.atualizadoEm && dateTime(p.atualizadoEm)],
          ]}
        />
      </div>
    </div>
  );
}
