"use client";

import { useMemo, useState } from "react";
import { Plus, ExternalLink } from "lucide-react";
import { formatDateIT, formatMoney } from "@/lib/format";
import { TIPI_SPONSOR } from "../constants";
import { SponsorModal, type SponsorEdit } from "./SponsorModal";
import type { ContattoInfo } from "@/lib/contatto";
import {
  EsitoContatto,
  FiltroEsiti,
  TastoContattato,
} from "../../_components/StatoContatto";

export type SponsorRow = SponsorEdit & ContattoInfo;

const TIPO_BADGE: Record<string, string> = {
  Fondazione: "bg-blue-100 text-blue-800",
  "Ente pubblico": "bg-teal-100 text-teal-800",
  Azienda: "bg-orange-100 text-orange-800",
  Banca: "bg-green-100 text-green-800",
  "Food & Beverage": "bg-amber-100 text-amber-800",
  Privato: "bg-purple-100 text-purple-800",
  Altro: "bg-neutral-200 text-neutral-700",
};

const FILTRI = ["Tutti", ...TIPI_SPONSOR] as const;

function cifra(r: SponsorRow): string {
  if (r.importo_max != null) return formatMoney(Number(r.importo_max));
  return r.importo_nota ?? "—";
}

function scadenza(r: SponsorRow): { testo: string; vicina: boolean } {
  if (r.scadenza) {
    const giorni = (new Date(r.scadenza).getTime() - Date.now()) / 86400000;
    return { testo: formatDateIT(r.scadenza), vicina: giorni >= 0 && giorni <= 42 };
  }
  return { testo: r.scadenza_nota ?? "—", vicina: false };
}

function NomeConFrase({ r }: { r: SponsorRow }) {
  return (
    <div className="min-w-[14rem] max-w-md">
      <div className="text-neutral-900 font-medium">{r.nome}</div>
      {r.descrizione && (
        <div className="text-xs text-neutral-700 mt-0.5 line-clamp-2">{r.descrizione}</div>
      )}
    </div>
  );
}

function LinkCella({ r }: { r: SponsorRow }) {
  const href = r.link_info || r.sito_web;
  if (!href) return <span className="text-neutral-500">—</span>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="inline-flex items-center gap-1 whitespace-nowrap text-amber-700 hover:text-amber-800 hover:underline"
    >
      {r.link_info ? "Bando" : "Sito"} <ExternalLink className="w-3 h-3" />
    </a>
  );
}

type Props = {
  rows: SponsorRow[];
};

export function ScoutingSponsorClient({ rows }: Props) {
  const [modal, setModal] = useState<
    { kind: "add" } | { kind: "edit"; sponsor: SponsorEdit } | null
  >(null);
  const [filtro, setFiltro] = useState<string>("Tutti");
  const [esito, setEsito] = useState<string>("tutti");

  const perTipo = useMemo(
    () => (filtro === "Tutti" ? rows : rows.filter((r) => r.tipo === filtro)),
    [rows, filtro],
  );
  const filtrati = perTipo.filter((r) => r.fase_contatto === "da_contattare");
  const contattati = perTipo
    .filter((r) => r.fase_contatto !== "da_contattare")
    .sort((a, b) => (b.contattato_il ?? "").localeCompare(a.contattato_il ?? ""));
  const conteggi: Record<string, number> = { tutti: contattati.length };
  for (const r of contattati)
    conteggi[r.fase_contatto] = (conteggi[r.fase_contatto] ?? 0) + 1;
  const contattatiVisti =
    esito === "tutti" ? contattati : contattati.filter((r) => r.fase_contatto === esito);

  const tuttiContattati = rows.filter((r) => r.fase_contatto !== "da_contattare").length;

  const tipoBadge = (r: SponsorRow) => (
    <span
      className={`inline-block whitespace-nowrap px-2 py-0.5 rounded-full text-xs font-medium ${
        TIPO_BADGE[r.tipo] ?? "bg-neutral-100 text-neutral-700"
      }`}
    >
      {r.tipo}
    </span>
  );

  return (
    <>
      <div className="flex items-center justify-end gap-3 flex-wrap">
        <button
          type="button"
          onClick={() => setModal({ kind: "add" })}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-neutral-900 text-white text-sm font-medium hover:bg-neutral-800"
        >
          <Plus className="w-4 h-4" />
          Nuovo sponsor
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTRI.map((f) => {
          const isActive = filtro === f;
          return (
            <button
              key={f}
              type="button"
              onClick={() => setFiltro(f)}
              className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                isActive
                  ? "bg-neutral-900 text-white"
                  : "bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-50"
              }`}
            >
              {f}
            </button>
          );
        })}
      </div>

      {/* Contattati: in alto, solo se ce n'è almeno uno */}
      {tuttiContattati > 0 && (
        <section className="space-y-3 pt-2">
          <h3 className="text-xl font-semibold text-neutral-900">
            Contattati{" "}
            <span className="text-base font-normal text-neutral-600">({contattati.length})</span>
          </h3>
          <FiltroEsiti valore={esito} onChange={setEsito} conteggi={conteggi} />
          {contattatiVisti.length === 0 ? (
            <div className="rounded-3xl bg-white p-6 text-center">
              <p className="text-neutral-600">Nessuno in questo gruppo.</p>
            </div>
          ) : (
            <div className="bg-white rounded-3xl overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-neutral-200">
                  <tr>
                    <Th align="left">Sponsor</Th>
                    <Th align="left">Tipo</Th>
                    <Th align="right">Fino a</Th>
                    <Th align="left">Link</Th>
                    <Th align="left">Esito</Th>
                  </tr>
                </thead>
                <tbody>
                  {contattatiVisti.map((r) => (
                    <tr
                      key={r.id}
                      onClick={() => setModal({ kind: "edit", sponsor: r })}
                      className="border-b border-neutral-100 last:border-b-0 hover:bg-neutral-50 cursor-pointer align-top"
                    >
                      <td className="px-4 py-3"><NomeConFrase r={r} /></td>
                      <td className="px-4 py-3">{tipoBadge(r)}</td>
                      <td className="px-4 py-3 text-right text-neutral-800 whitespace-nowrap">{cifra(r)}</td>
                      <td className="px-4 py-3"><LinkCella r={r} /></td>
                      <td className="px-4 py-3">
                        <EsitoContatto tabella="sponsor" id={r.id} info={r} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <h3 className="text-xl font-semibold text-neutral-900 pt-2">
        Da contattare{" "}
        <span className="text-base font-normal text-neutral-600">({filtrati.length})</span>
      </h3>

      {filtrati.length === 0 ? (
        <div className="rounded-3xl bg-white p-8 text-center">
          <p className="text-neutral-600">
            {filtro === "Tutti"
              ? "Nessuno sponsor da contattare."
              : `Nessuno sponsor di tipo "${filtro}" da contattare.`}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-3xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-neutral-200">
              <tr>
                <Th align="left">Sponsor</Th>
                <Th align="left">Tipo</Th>
                <Th align="right">Fino a</Th>
                <Th align="left">Scadenza</Th>
                <Th align="left">Città</Th>
                <Th align="left">Link</Th>
                <Th align="left">Stato</Th>
              </tr>
            </thead>
            <tbody>
              {filtrati.map((r) => {
                const sc = scadenza(r);
                return (
                  <tr
                    key={r.id}
                    onClick={() => setModal({ kind: "edit", sponsor: r })}
                    className="border-b border-neutral-100 last:border-b-0 hover:bg-neutral-50 cursor-pointer align-top"
                  >
                    <td className="px-4 py-3"><NomeConFrase r={r} /></td>
                    <td className="px-4 py-3">{tipoBadge(r)}</td>
                    <td className="px-4 py-3 text-right text-neutral-800 whitespace-nowrap">{cifra(r)}</td>
                    <td className="px-4 py-3 text-neutral-800">
                      <span className={sc.vicina ? "inline-block px-2 py-0.5 rounded-full bg-red-100 text-red-800 font-medium" : ""}>
                        {sc.testo}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-neutral-700">{r.indirizzo ?? "—"}</td>
                    <td className="px-4 py-3"><LinkCella r={r} /></td>
                    <td className="px-4 py-3">
                      <TastoContattato tabella="sponsor" id={r.id} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <SponsorModal mode={modal} onClose={() => setModal(null)} />
    </>
  );
}

function Th({
  children,
  align,
}: {
  children: React.ReactNode;
  align: "left" | "right" | "center";
}) {
  const cls =
    align === "right"
      ? "text-right"
      : align === "center"
        ? "text-center"
        : "text-left";
  return (
    <th
      className={`px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-neutral-500 ${cls}`}
    >
      {children}
    </th>
  );
}
