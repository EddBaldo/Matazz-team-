"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { X, Trash2 } from "lucide-react";
import { Select } from "@/components/ui/Select";
import {
  aggiornaSponsorR,
  creaSponsorR,
  eliminaSponsorR,
  type SponsorInput,
} from "../actions";
import { COME_SI_FA, IMPORTANZA, TIPI_SPONSOR } from "../constants";
import { Panoramica } from "../../_components/Panoramica";
import { ChiediAgente } from "../../_components/ChiediAgente";
import { formatDateIT, formatMoney } from "@/lib/format";

const INPUT_CLASS =
  "w-full px-3 py-2 border border-neutral-300 rounded-lg text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-amber-500";

export type SponsorEdit = {
  id: string;
  nome: string;
  tipo: string;
  contatto: string | null;
  indirizzo: string | null;
  telefono: string | null;
  sito_web: string | null;
  note: string | null;
  email: string | null;
  descrizione: string | null;
  importo_max: number | null;
  importo_nota: string | null;
  scadenza: string | null;
  scadenza_nota: string | null;
  come_si_fa: string | null;
  importanza?: number | null;
  requisiti: string | null;
  link_info: string | null;
  info_aggiornate_il: string | null;
  chiedi_agente?: string | null;
};

function numOrNull(v: FormDataEntryValue | null): number | null {
  if (typeof v !== "string" || v.trim() === "") return null;
  const n = Number(v.replace(/['\s]/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function str(fd: FormData, k: string): string | null {
  return (fd.get(k) as string) || null;
}

type Mode = { kind: "add" } | { kind: "edit"; sponsor: SponsorEdit };

type Props = {
  mode: Mode | null;
  onClose: () => void;
};

export function SponsorModal({ mode, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [tipo, setTipo] = useState<string>("");
  const [comeSiFa, setComeSiFa] = useState<string>("");
  const [importanza, setImportanza] = useState<string>("");

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (mode) {
      setError(null);
      setTipo(mode.kind === "edit" ? mode.sponsor.tipo : "");
      setComeSiFa(mode.kind === "edit" ? (mode.sponsor.come_si_fa ?? "") : "");
      setImportanza(mode.kind === "edit" && mode.sponsor.importanza ? String(mode.sponsor.importanza) : "");
      if (!dlg.open) dlg.showModal();
    } else if (dlg.open) {
      dlg.close();
    }
  }, [mode]);

  if (!mode) return null;

  const isEdit = mode.kind === "edit";
  const s = mode.kind === "edit" ? mode.sponsor : null;
  const currentMode = mode;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const input: SponsorInput = {
      nome: String(fd.get("nome") ?? ""),
      tipo,
      contatto: (fd.get("contatto") as string) || null,
      indirizzo: (fd.get("indirizzo") as string) || null,
      telefono: (fd.get("telefono") as string) || null,
      sito_web: (fd.get("sito_web") as string) || null,
      note: (fd.get("note") as string) || null,
      email: str(fd, "email"),
      descrizione: str(fd, "descrizione"),
      importo_max: numOrNull(fd.get("importo_max")),
      importo_nota: str(fd, "importo_nota"),
      scadenza: str(fd, "scadenza"),
      scadenza_nota: str(fd, "scadenza_nota"),
      come_si_fa: comeSiFa || null,
      importanza: importanza ? Number(importanza) : null,
      requisiti: str(fd, "requisiti"),
      link_info: str(fd, "link_info"),
    };
    startTransition(async () => {
      const res =
        currentMode.kind === "edit"
          ? await aggiornaSponsorR(currentMode.sponsor.id, input)
          : await creaSponsorR(input);
      if (res.ok) onClose();
      else setError(res.error);
    });
  }

  function handleDelete() {
    if (currentMode.kind !== "edit") return;
    if (!confirm(`Eliminare ${currentMode.sponsor.nome}?`)) return;
    const id = currentMode.sponsor.id;
    startTransition(async () => {
      const res = await eliminaSponsorR(id);
      if (res.ok) onClose();
      else setError(res.error);
    });
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 md:left-[calc(50%+7.5rem)] m-0 rounded-3xl p-0 backdrop:bg-black/40 w-[calc(100vw-2rem)] max-w-xl max-h-[90vh]"
    >
      <div className="bg-white rounded-3xl p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-semibold text-neutral-900">
            {isEdit ? "Modifica sponsor" : "Nuovo sponsor"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi"
            className="inline-flex items-center justify-center w-8 h-8 rounded-full text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 mb-4">
            {error}
          </p>
        )}

        {s && (
          <Panoramica
            descrizione={s.descrizione}
            link={s.link_info || s.sito_web}
            testoLink={s.link_info ? "Apri il bando / come candidarsi" : "Apri il sito"}
            cifre={[
              {
                label: "Fino a",
                valore:
                  s.importo_max != null
                    ? formatMoney(Number(s.importo_max)) + (s.importo_nota ? ` · ${s.importo_nota}` : "")
                    : s.importo_nota,
              },
              {
                label: "Scadenza",
                valore: s.scadenza
                  ? formatDateIT(s.scadenza) + (s.scadenza_nota ? ` · ${s.scadenza_nota}` : "")
                  : s.scadenza_nota,
              },
              { label: "Come si fa", valore: s.come_si_fa },
              { label: "Email", valore: s.email },
            ]}
            note={[{ label: "Requisiti", testo: s.requisiti }]}
            aggiornateIl={s.info_aggiornate_il ? formatDateIT(s.info_aggiornate_il) : null}
          />
        )}

        {s && <ChiediAgente key={s.id} tabella="sponsor" id={s.id} chiesto={!!s.chiedi_agente} />}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Nome" required>
            <input
              type="text"
              name="nome"
              required
              defaultValue={s?.nome ?? ""}
              className={INPUT_CLASS}
            />
          </Field>

          <Field label="Tipo" required>
            <Select
              value={tipo}
              onChange={setTipo}
              required
              placeholder="— Scegli —"
              options={[
                ...(s && !(TIPI_SPONSOR as readonly string[]).includes(s.tipo)
                  ? [{ value: s.tipo, label: `${s.tipo} (vecchio)` }]
                  : []),
                ...TIPI_SPONSOR.map((t) => ({ value: t, label: t })),
              ]}
            />
          </Field>

          <Field label="In breve (una frase: cos'è e cosa sostiene)">
            <textarea
              name="descrizione"
              rows={2}
              defaultValue={s?.descrizione ?? ""}
              className={INPUT_CLASS}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Cifra massima (CHF)">
              <input
                type="text"
                inputMode="decimal"
                name="importo_max"
                defaultValue={s?.importo_max ?? ""}
                className={INPUT_CLASS}
                placeholder="es. 50000"
              />
            </Field>
            <Field label="Nota sulla cifra">
              <input
                type="text"
                name="importo_nota"
                defaultValue={s?.importo_nota ?? ""}
                className={INPUT_CLASS}
                placeholder="es. max 35% dei costi"
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Prossima scadenza">
              <input
                type="date"
                name="scadenza"
                defaultValue={s?.scadenza ?? ""}
                className={INPUT_CLASS}
              />
            </Field>
            <Field label="Nota sulla scadenza">
              <input
                type="text"
                name="scadenza_nota"
                defaultValue={s?.scadenza_nota ?? ""}
                className={INPUT_CLASS}
                placeholder="es. in ogni momento"
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Come si fa">
              <Select
                value={comeSiFa}
                onChange={setComeSiFa}
                placeholder="— Non so —"
                options={COME_SI_FA.map((t) => ({ value: t, label: t }))}
              />
            </Field>
            <Field label="Importanza per noi">
              <Select
                value={importanza}
                onChange={setImportanza}
                placeholder="— Da decidere —"
                options={IMPORTANZA.map((t) => ({ value: t.value, label: t.label }))}
              />
            </Field>
          </div>

          <Field label="Link al bando / come candidarsi">
            <input
              type="text"
              name="link_info"
              defaultValue={s?.link_info ?? ""}
              className={INPUT_CLASS}
              placeholder="https://…"
            />
          </Field>

          <Field label="Requisiti principali">
            <textarea
              name="requisiti"
              rows={2}
              defaultValue={s?.requisiti ?? ""}
              className={INPUT_CLASS}
            />
          </Field>

          <Field label="Email">
            <input
              type="email"
              name="email"
              defaultValue={s?.email ?? ""}
              className={INPUT_CLASS}
            />
          </Field>

          <Field label="Contatto (nome persona di riferimento)">
            <input
              type="text"
              name="contatto"
              defaultValue={s?.contatto ?? ""}
              className={INPUT_CLASS}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Città / Indirizzo">
              <input
                type="text"
                name="indirizzo"
                defaultValue={s?.indirizzo ?? ""}
                className={INPUT_CLASS}
              />
            </Field>
            <Field label="Telefono">
              <input
                type="text"
                name="telefono"
                defaultValue={s?.telefono ?? ""}
                className={INPUT_CLASS}
              />
            </Field>
          </div>

          <Field label="Sito web">
            <input
              type="text"
              name="sito_web"
              defaultValue={s?.sito_web ?? ""}
              className={INPUT_CLASS}
              placeholder="https://…"
            />
          </Field>

          <Field label="Note">
            <textarea
              name="note"
              rows={3}
              defaultValue={s?.note ?? ""}
              className={INPUT_CLASS}
            />
          </Field>

          <div className="flex items-center justify-between pt-2">
            <div>
              {isEdit && (
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={pending}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-sm text-red-700 rounded-lg hover:bg-red-50 disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                  Elimina
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={pending}
                className="px-3 py-2 rounded-full text-sm text-neutral-700 hover:bg-neutral-100"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={pending}
                className="px-4 py-2 rounded-full bg-neutral-900 text-white text-sm font-medium hover:bg-neutral-800 disabled:opacity-50"
              >
                {pending ? "Salvataggio…" : isEdit ? "Salva" : "Crea"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </dialog>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-neutral-800">
        {label} {required && <span className="text-red-600">*</span>}
      </span>
      <div className="mt-1">{children}</div>
    </label>
  );
}
