# Come l'agente parla con il sito di Matazz (parte tecnica)

L'agente NON entra nel sito e NON legge i dati del team. Usa solo 6 funzioni del
database, protette da un **pass** che il team gli dà (variabile `MATAZZ_PASS`).
Indirizzo e chiave pubblica sono in `MATAZZ_URL` e `MATAZZ_ANON`.

Ogni chiamata è un POST (6 funzioni in tutto, elencate sotto):

```bash
curl -sS "$MATAZZ_URL/rest/v1/rpc/NOME_FUNZIONE" \
  -H "apikey: $MATAZZ_ANON" -H "Content-Type: application/json" \
  -d '{"chiave":"'"$MATAZZ_PASS"'", ...altri campi...}'
```

Se la risposta contiene "pass non valido": fermati e scrivilo nel riepilogo finale (il team deve rinnovare il pass).
Mai scrivere il pass nel riepilogo, nelle proposte o nei file.

## Le funzioni

1. `agente_nomi` — `{"chiave": ...}`
   Restituisce tipo, nome, sito e stato di tutto ciò che il team ha già (rubrica) e di
   tutte le proposte passate (anche "scartata (motivo)"). **Non riproporre niente di questa lista**
   (stesso nome, nome simile o stesso sito). Leggi i motivi degli scarti per capire cosa il team non vuole.

2. `agente_proponi` — `{"chiave": ..., "proposte": [ ... ]}` (massimo 15 per volta)
   Ogni proposta è un oggetto con questi campi (quelli che non trovi: non metterli o scrivi "non trovato" nei testi):
   - `tipo`: "sponsor" oppure "location"  (obbligatorio)
   - `nome` (obbligatorio)
   - `tipo_ente`: sponsor → Fondazione / Ente pubblico / Banca / Azienda / Food & Beverage / Privato / Altro;
     location → tipo di luogo in poche parole (es. "ex filanda", "cava dismessa")
   - `citta`, `paese` (per le location usa: Svizzera, Italia, Francia, Germania, Austria o Altro)
   - `descrizione`: UNA frase che dice a grandi linee cos'è (max 400 caratteri). È la prima cosa che il team legge.
   - `perche`: perché fa per Matazz (2-3 frasi)
   - `categoria` (solo sponsor): "Bando" / "Diretto" / "Relazione personale"
   - `importo_max` (numero in CHF, senza apostrofi) e/o `importo_nota` (es. "max 35% dei costi")
   - `scadenza` (AAAA-MM-GG) e/o `scadenza_nota` (es. "in ogni momento", "4 volte l'anno")
   - `per_evento` (es. "estate 2027")
   - `requisiti`, `prossimo_passo`
   - location: `storia` (3-4 righe), `criteri` (capienza, accesso, servizi, distanza dalle case, vincoli),
     `capienza` (numero stimato), `foto` (link https, uno per riga), `mappa` (link)
   - `contatto` (contatto pubblico), `email` (indirizzo pubblico)
   - `link`: pagina principale (bando o sito), solo **https://**
   - `fonti`: link alle fonti, uno per riga, con la data del controllo
   - `punteggio`: affinità 1-5 (le location sotto 2 non si salvano)
   - Solo per categoria "Diretto": `email_a`, `email_oggetto`, `email_testo` (la bozza; vedi agenti/sponsor.md).
     Le location NON hanno bozza al primo giro (si scrive solo dopo il voto del team).
   Restituisce quante ne ha salvate (i doppioni vengono ignorati).

3. `agente_da_completare` — `{"chiave": ...}`
   Fino a 10 sponsor/location della rubrica a cui mancano informazioni: prima quelli che il team ha
   segnato con "Chiedi all'agente di completare" (`chiesto: true`), poi quelli senza frase breve.

4. `agente_completa` — `{"chiave": ..., "tipo": "sponsor"|"location", "id": "...", "info": { ... }}`
   `info` usa gli stessi nomi di campo delle proposte (`descrizione`, `importo_max`, `importo_nota`,
   `scadenza`, `scadenza_nota`, `categoria`, `requisiti`, `link`, `email`, `tipo_ente`, `capienza`)
   più `nota`: un testo libero con il resto (6 punti: Cos'è · Perché fa per noi · Cifre e date ·
   Come si fa · Requisiti e avvertenze ⚠️ · Contatto) e le fonti con la data.
   Riempie SOLO i campi vuoti: quello che il team ha scritto non viene mai cambiato.

5. `agente_riassunto` — `{"chiave": ..., "tipo": "sponsor"|"location", "testo": "...", "quanti": N, "domande": "..."}`
   Una frase (max 400 caratteri) che compare sulla pagina Scouting, es.
   "Trovate 3 fondazioni per l'estate 2027; Flexbeitrag della Città di Zurigo scade il 1.2." —
   e in `domande` le domande per il team (se ci sono).

6. `agente_indicazioni` — `{"chiave": ...}`
   Le indicazioni che il team vi ha scritto sul sito (tipo, testo, chi, data): cosa cercare di più o di meno.
   **Valgono più delle istruzioni generali** (tranne le regole di sicurezza: quelle non cambiano mai).
   Se la funzione non esiste ancora, vai avanti senza.

## Il giro, passo per passo

1. `agente_indicazioni` → leggi cosa chiede il team e tienine conto in tutto il giro.
   Poi `agente_nomi` → lista di ciò da non riproporre.
2. Ricerca secondo `CLAUDE.md` e `agenti/sponsor.md` oppure `agenti/luoghi.md` (zona del giro: vedi sotto).
3. `agente_proponi` con i risultati migliori (max 15).
4. `agente_da_completare` → per ognuno cerca le informazioni e chiama `agente_completa`.
5. `agente_riassunto` (uno per tipo). Se il team ti ha dato indicazioni, nel testo scrivi in breve come ne hai tenuto conto.
6. Rispondi con un breve riepilogo in italiano (senza il pass).

## Zona del giro (a rotazione, in base alla settimana dell'anno)

Calcola il numero della settimana: `date +%V`.
- Sponsor: settimana % 4 → 0: Zurigo e Ticino · 1: Svizzera intera · 2: Liechtenstein e Nord Italia · 3: programmi europei e internazionali.
  Le scadenze vicine (6 settimane) di qualsiasi zona vanno comunque segnalate.
- Luoghi: se in `agente_nomi` non c'è ancora nessuna proposta di tipo "location" → primo giro
  (Ticino, Zurigo, resto della Svizzera, Milano e dintorni). Altrimenti settimana % 5 →
  0: Ticino e Moesano · 1: Zurigo e dintorni · 2: resto della Svizzera · 3: Nord Italia · 4: resto d'Italia.
