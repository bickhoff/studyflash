# StudyFlash

**Vorlesungsfolien hochladen, Karteikarten daraus erstellen und zu jeder Frage die
Originalfolie ansehen.** Eine Progressive Web App mit React, verteilter
Wiederholung, einem Demo-Modus im Browser und optionalem Supabase-Backend.

1. Die Folien einer Vorlesung als PDF hochladen.
2. Den Prompt aus der App kopieren, ihn zusammen mit denselben PDFs einem
   KI-Assistenten geben und dessen Antwort einfügen.
3. Lernen. Jede Karte hat einen Knopf, der die Folie öffnet, aus der sie stammt.

> **English:** StudyFlash is a flashcard app for lecture slides. You upload the
> slides as PDF, let an AI assistant write the cards, and open the original slide
> from any question while studying. It uses spaced repetition, works offline, and
> ships with a demo mode that needs no account (`npm run dev`). Built with React
> and Supabase. The UI is in German.

> **Entstehung:** Die erste Version habe ich von Juli bis September 2025 als
> persönliches Lerntool entwickelt. 2026 habe ich sie überarbeitet, bereinigt und
> hier veröffentlicht, mit KI-Unterstützung (Claude Code): neue Datenschicht,
> Supabase mit Row Level Security, Demo-Modus, Offline-Synchronisation und Tests.

**Live-Demo:** https://studyflash-bickhoff.netlify.app/#/demo (ohne Konto, alles bleibt
im Browser)

| Lernen | Die Originalfolie | Statistik |
| --- | --- | --- |
| ![Eine Karte mit Foto, Antwort und den vier Bewertungsknöpfen](docs/screenshots/study.jpg) | ![Der PDF-Betrachter auf der passenden Seite](docs/screenshots/pdf.jpg) | ![Diagramme zu Wiederholungen, Trefferquote und Schwierigkeit](docs/screenshots/statistics.jpg) |

<p>
  <img src="docs/screenshots/overview.jpg" width="66%" alt="Ein Modul mit seinen Kapiteln">
  <img src="docs/screenshots/mobile.jpg" width="24%" alt="Lernen auf dem Handy">
</p>

## Funktionen

- **Verteilte Wiederholung** (eine Variante von SM-2) mit vier Antworten je Karte
- **PDF-Betrachter**, der auf der Seite öffnet, aus der die Karte stammt
- **Ein Foto auf jeder Karte**, per Suchbegriff gefunden, mit Nennung des
  Fotografen
- **Kartenimport aus jedem KI-Assistenten:** Prompt kopieren, Material übergeben,
  JSON-Antwort einfügen. Seitenzahlen lassen sich auch automatisch finden, indem
  der Folientext mit dem PDF abgeglichen wird.
- Lernen nach Kapitel, nach Schwierigkeit oder nur das, was heute fällig ist
- Statistik: Serie, Trefferquote, Wiederholungen pro Tag, anstehende Karten
- Aufzählungen und Formeln (KaTeX) auf Karten, Tastaturkürzel
- Auf dem Handy installierbar, funktioniert offline und gleicht Bewertungen später
  ab
- Demo-Modus ohne Konto, alles bleibt im Browser

## Demo starten

Du brauchst Node.js 22.12 oder neuer.

```bash
npm install
npm run dev
```

Öffne http://localhost:5173 und wähle **Demo ausprobieren**. Eine Konfiguration ist
nicht nötig. Die Demo enthält ein Beispielmodul, drei erzeugte PDFs und einen
erfundenen Lernverlauf.

## Für eigene Vorlesungen einrichten

Mit einem kostenlosen [Supabase](https://supabase.com)-Projekt liegen Karten und
Lernstand auf einem Server und sind auf allen Geräten verfügbar.

1. Ein Projekt bei Supabase anlegen.
2. Den Einrichtungsassistenten starten und ihm folgen:

   ```bash
   npm run setup
   ```

   Er fragt nach Projekt-URL und Publishable Key, lässt dich
   [`supabase/schema.sql`](supabase/schema.sql) im SQL Editor ausführen, prüft das
   Ergebnis, legt dein Konto an und kann das Beispielmodul laden. Er prüft, ob die
   öffentliche Registrierung abgeschaltet ist, und fragt nach dem optionalen
   Schlüssel für die Fotos.
3. `npm run dev` starten und anmelden.

Der Secret Key wird einmal gebraucht, um das Konto anzulegen. Der Assistent zeigt
ihn weder an noch speichert er ihn.

Kostenlose Supabase-Projekte werden nach einer Woche ohne Aktivität pausiert. Der
Demo-Modus ist davon nicht betroffen.

### Online stellen

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/bickhoff/studyflash)

Ohne weitere Einstellungen bietet die Seite nur die Demo. Damit man sich anmelden
kann, trage die Werte aus der Tabelle unten bei Netlify ein und deploye erneut.

## Konfiguration

| Variable | Zweck |
| --- | --- |
| `VITE_SUPABASE_URL` | URL deines Supabase-Projekts |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Publishable Key (`sb_publishable_…`) |
| `UNSPLASH_ACCESS_KEY` | Optional: Fotos auf eigenen Karten |

Die beiden `VITE_`-Werte landen im Browser-Bundle und sind bewusst öffentlich. Der Build bricht ab,
wenn dort versehentlich ein Secret Key eingetragen ist.

### Fotos auf den Karten

Das Beispielmodul bringt seine Fotos mit. Für eigene Karten legst du eine
kostenlose App bei [Unsplash](https://unsplash.com/developers) an und trägst ihren
Access Key als `UNSPLASH_ACCESS_KEY` ein, bei Netlify und in `.env.local`. Das
Präfix `VITE_` fehlt absichtlich: Der Schlüssel bleibt auf dem Server.

Die Suche läuft in einer [Netlify Function](netlify/functions/photo.mjs) (bei
`npm run dev` im Entwicklungsserver). Sie antwortet nur angemeldeten Nutzern,
Besucher können dein Kontingent also nicht verbrauchen. Unsplash begrenzt neue Apps
auf wenige Suchen pro Stunde; gefundene Fotos merkt sich der Browser. Ohne
Schlüssel zeigen die Karten ein Symbol.

## Aufbau

React, Vite, Tailwind CSS, Supabase, pdf.js, KaTeX, Vitest.

```mermaid
flowchart LR
  UI[React-Seiten] --> Store{Datenspeicher}
  Store -->|Demo| Local[(IndexedDB)]
  Store -->|angemeldet| Offline[Offline-Cache und Outbox]
  Offline --> Remote[Supabase-Speicher]
  Remote --> DB[(Postgres mit Row Level Security)]
  Remote --> Files[(privater PDF-Speicher)]
  UI -->|angemeldet| Photos[Foto-Funktion] --> Unsplash
```

Die Seiten sprechen mit einer kleinen Schnittstelle (beschrieben in
[`localStore.js`](src/data/localStore.js)). Demo und Server-Backend setzen sie
beide um, die Oberfläche weiß also nicht, was gerade dahintersteckt.

```
src/
  data/        lokaler Speicher, Supabase, Offline-Hülle, Demo-Inhalte
  lib/         Wiederholungsplan, Kartenimport, Seitensuche, Statistik (ohne React)
  session/     wählt Demo oder Konto
  pages/       eine Datei je Bildschirm
  components/  gemeinsame Oberflächenbausteine
supabase/      Datenbankschema, Zugriffsregeln, SQL-Funktionen
netlify/       Funktion für die Fotosuche
scripts/       Einrichtungsassistent
tests/         Unit-Tests und Tests der Datenbankzugriffe
```

### Entscheidungen

- **Die Originalfolie statt nur abgeschriebenem Text.** Jede Karte merkt sich
  Datei und Seite. So lässt sich beim Lernen nachsehen, was wirklich in der
  Vorlesung stand, mit Abbildungen und Zusammenhang.
- **Prompt zum Kopieren statt eingebauter KI.** Die App braucht keinen KI-Schlüssel,
  verursacht keine Kosten und funktioniert mit jedem Assistenten. Dafür ist ein
  Schritt Handarbeit nötig.
- **Austauschbarer Datenspeicher.** Demo und Konto setzen dieselbe Schnittstelle
  um. Die Demo läuft deshalb ohne jeden Server.
- **Zugriffsregeln in der Datenbank.** Der Browser spricht direkt mit Supabase,
  also entscheidet Row Level Security, wer welche Zeile sieht, nicht die
  Oberfläche.
- **Ein kleiner eigener Hash-Router.** Er läuft bei jedem statischen Hoster ohne
  Weiterleitungsregeln.

### Wiederholungsplan

| Antwort | Nächste Wiederholung | Leichtigkeitsfaktor |
| --- | --- | --- |
| Nochmal | morgen, beginnt von vorn | −0,20 |
| Schwer | morgen, beginnt von vorn | −0,15 |
| Gut | 1 Tag, 6 Tage, dann Intervall × Faktor | unverändert |
| Einfach | 1 Tag, 6 Tage, dann Intervall × Faktor | +0,15 |

Der Faktor beginnt bei 2,5 und bleibt zwischen 1,3 und 4,0.

### Offline

Bewertungen landen zuerst in einer Outbox und werden der Reihe nach gesendet.
Doppeltes Senden hat keine Wirkung, und eine ältere Bewertung, die verspätet
ankommt, überschreibt nie eine neuere (beides übernimmt die Datenbankfunktion
`save_review`). Zum Anlegen und Bearbeiten von Modulen braucht es eine Verbindung,
und Fotos aus der Suche können offline fehlen.

## Sicherheit

- Jede Tabelle und der PDF-Speicher sind mit Row Level Security geschützt: Ein
  Nutzer erreicht nur seine eigenen Zeilen. Zusammengesetzte Fremdschlüssel
  verhindern Zeilen, die in ein fremdes Konto zeigen.
- [`tests/rls.test.js`](tests/rls.test.js) führt das echte Schema in einem
  Postgres im Arbeitsspeicher aus und greift von einem Konto auf ein anderes zu.
- Kartentexte werden als Text dargestellt, nie als HTML.
- Den Foto-Schlüssel kennt nur die Serverfunktion.
- Den Lernfortschritt sieht in der App nur, wem er gehört; eine Admin-Ansicht gibt
  es nicht. Wer das Supabase-Projekt betreibt, kann die Datenbank trotzdem lesen.
- Die gebaute App setzt eine Content Security Policy.
- Die öffentliche Registrierung soll abgeschaltet sein; Konten legt der
  Einrichtungsassistent an.

## Grenzen

- Die Karten schreibt ein externer KI-Assistent. Er kann sich irren, die Antworten
  solltest du mit der Folie abgleichen.
- PDFs dürfen höchstens 50 MB groß sein.
- Module anlegen und bearbeiten geht nur mit Verbindung.
- Kostenlose Supabase-Projekte und neue Unsplash-Apps haben enge Kontingente.
- Die Oberfläche gibt es nur auf Deutsch.

## Kartenformat

```json
{
  "flashcards": [
    {
      "front": "Was ist HTTP?",
      "back": "• Protokoll zwischen Client und Server\n• zustandslos",
      "sourceFile": "1 - Web.pdf",
      "sourcePage": 3,
      "bulletPoints": true,
      "icon": "globe",
      "imageQuery": "network cables"
    }
  ]
}
```

`front` und `back` sind Pflicht. `sourceFile` fasst Karten zu Kapiteln zusammen und
muss dem Namen eines hochgeladenen PDFs entsprechen. Statt `sourcePage` kannst du
`slideTitle` und `slideContent` angeben, dann sucht die App die Seite selbst.

## Entwicklung

```bash
npm run check
```

führt Lint, Tests und Produktions-Build aus, dasselbe wie die CI.

Die Tests laufen ohne Supabase-Projekt: Die Datenbanktests nutzen
[PGlite](https://pglite.dev), die von Supabase bereitgestellten Teile werden im
Test nachgebildet.

## Bildnachweise

Die Fotos des Beispielmoduls stammen von [Unsplash](https://unsplash.com) unter der
[Unsplash-Lizenz](https://unsplash.com/license), von
[Kevin Ache](https://unsplash.com/@kevinache),
[Taylor Vick](https://unsplash.com/@tvick),
[FlyD](https://unsplash.com/@flyd2069),
[NASA](https://unsplash.com/@nasa),
[Florian Olivo](https://unsplash.com/@florianolv),
[Hal Gatewood](https://unsplash.com/@halacious),
[Andrew Neel](https://unsplash.com/@andrewtneel) und
[Peter Herrmann](https://unsplash.com/@tama66). Auch das Waldfoto im Hintergrund
ist von Unsplash. Für diese Fotos gilt nicht die Lizenz des Codes.

## Lizenz

[PolyForm Noncommercial 1.0.0](LICENSE): Du darfst den Code für nichtkommerzielle
Zwecke nutzen, verändern und weitergeben, zum Beispiel privat oder zum Lernen.
Kommerzielle Nutzung ist nicht erlaubt.
