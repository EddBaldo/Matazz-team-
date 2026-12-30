import { ExternalLink } from "lucide-react";

export type Cifra = { label: string; valore: string | null };

/** Riquadro in cima alla scheda: frase introduttiva, cifre principali e link. */
export function Panoramica({
  descrizione,
  cifre,
  link,
  testoLink,
  note,
  aggiornateIl,
}: {
  descrizione: string | null;
  cifre: Cifra[];
  link: string | null;
  testoLink: string;
  note?: { label: string; testo: string | null }[];
  aggiornateIl?: string | null;
}) {
  const cifreViste = cifre.filter((c) => c.valore);
  const noteViste = (note ?? []).filter((n) => n.testo);
  if (!descrizione && cifreViste.length === 0 && !link && noteViste.length === 0)
    return null;
  return (
    <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 mb-5 space-y-3">
      {link && (
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-neutral-900 text-white text-sm font-medium hover:bg-neutral-800"
        >
          {testoLink} <ExternalLink className="w-3.5 h-3.5" />
        </a>
      )}
      {descrizione && (
        <p className="text-sm text-neutral-900 leading-relaxed">{descrizione}</p>
      )}
      {cifreViste.length > 0 && (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
          {cifreViste.map((c) => (
            <div key={c.label}>
              <dt className="text-xs uppercase tracking-wide text-neutral-600">{c.label}</dt>
              <dd className="text-sm font-medium text-neutral-900">{c.valore}</dd>
            </div>
          ))}
        </dl>
      )}
      {noteViste.map((n) => (
        <div key={n.label}>
          <p className="text-xs uppercase tracking-wide text-neutral-600">{n.label}</p>
          <p className="text-sm text-neutral-800 whitespace-pre-line">{n.testo}</p>
        </div>
      ))}
      {aggiornateIl && (
        <p className="text-xs text-neutral-600">Informazioni controllate il {aggiornateIl}</p>
      )}
    </div>
  );
}
