// SPDX-License-Identifier: MIT
// The catalogues, as ONE table: the English sentence is the row's key and
// each language is a column.
//
// Why not one object per language, which is what this was until 2026-12-19:
// English-string-as-key means the source sentence is the key in EVERY
// language, so N catalogues stored the same 485 English sentences N times —
// and deflate cannot dedupe them (a 32 KB window against catalogues spanning
// hundreds of KB). Keyed once, a new language costs only its own words. The
// kernel has been able to read this shape since the fork and nobody had ever
// handed it one (`PackedCatalogs`, kernel/src/i18n.ts).
//
// ENGLISH IS NOT A COLUMN: the key IS the English sentence, which is also why
// a missing translation costs nothing — see below.
//
// HOW TO READ A ROW. `LOCALES` names the columns, in order. A row is an array
// in that same order, so `TABLE['Close'][1]` is German because `LOCALES[1]`
// is `'de'`. Three things all mean « no translation, show the English key »:
// a `0` in the slot, a row that stops short of the column, and a key with no
// row at all. The app therefore never breaks over a missing string; it only
// speaks English for that one sentence.
//
// HOW TO ADD A LANGUAGE. Append its code to `LOCALES` and its label to
// `LOCALE_CHOICES` (the label is the language's own name and never goes
// through t() — someone looking for « Deutsch » must find that word whatever
// the interface speaks), then add one cell to every row. A column may be
// filled BEFORE it is declared — a row longer than `LOCALES` is simply not
// read — so the work can land in pieces and be switched on when it is
// complete. `tests/locale.test.ts` holds the declared columns to full
// coverage and lists whatever is missing, which is the translator's
// checklist.
//
// SWISS SPELLING in German, deliberately: « ss » and never « ß » (Fusszeile,
// Grösse, ausserhalb). The readers this was written for are Swiss scouts,
// where « ß » reads as foreign; it is understood in Germany and Austria as a
// Swiss spelling, where the reverse would read as an error in Switzerland.
//
// TYPOGRAPHY follows each language, not the first column: French puts a
// space before « ? », « : » and inside « guillemets », Italian puts none
// («{name}», « 50% », « Rimuovere la pista? ») and German uses „quotes“.
// Copying the French spacing into the Italian column is the commonest slip.
//
// THE DOMAIN'S WORDS, settled with Julien before each column was written
// (CONTEXT.md gives the English). German: Track → Spur (never « Spalte », the
// spreadsheet leftover), Annotation → Anmerkung (« Notizen » is the Notes
// bloc and something else), planning → Planung, ribbon → Menüband, panel →
// Bereich, bloc → Block, sheet → Blatt, annexe → Anhang, camp → Lager,
// history → Verlauf. French: Track → piste, planning → planning.
// Italian: planning → programma (Julien's choice, 2027-01-01, over
// « pianificazione » and a bare « planning »), Track → pista (« corsia »
// reads as a road lane), participant Team → squadra (the list of them is
// « Squadre/gruppi », as in French and German), Annotation → annotazione,
// Responsible → responsabile, a TEAM OF LEADERS → « team di responsabili »,
// deliberately the loanword, so that « squadra » stays the participants';
// ribbon → barra multifunzione, panel → pannello, bloc → blocco, sheet →
// foglio, annexe → allegato, camp → campo, history → cronologia, relay →
// relay (« relè » is the electrical kind), library → libreria, card → scheda.
// Undo → « Annulla » and Redo → « Ripeti », which leaves « Ripristina » to
// Restore alone; Cancel is « Annulla » too, as every Italian dialog has it.
// The polite third person where a possessive is unavoidable (« il suo
// pseudonimo »), the impersonal infinitive everywhere else, which is what
// Italian interfaces do and what keeps « vous » and « Sie » out of the way.
//
// The interface language NEVER enters the document format (docs/PLATFORM.md
// §3): this translates what is shown, never what is saved.

/** The columns of every row in `TABLE`, in order. English is absent on
 *  purpose: it is the key. */
export const LOCALES = ['fr', 'de', 'it'] as const

/** What the picker in À propos offers, English included — it needs no
 *  column, only a row of its own in the list. */
export const LOCALE_CHOICES = [
  { code: 'en', label: 'English' },
  { code: 'fr', label: 'Français' },
  { code: 'de', label: 'Deutsch' },
  { code: 'it', label: 'Italiano' },
]

export const TABLE: Record<string, ReadonlyArray<string | 0>> = {
  'Untitled planning': ['Planning sans titre', 'Planung ohne Titel', 'Programma senza titolo'],

  'Day {n}': ['Jour {n}', 'Tag {n}', 'Giorno {n}'],
  'Monday': ['Lundi', 'Montag', 'Lunedì'],
  'Tuesday': ['Mardi', 'Dienstag', 'Martedì'],
  'Wednesday': ['Mercredi', 'Mittwoch', 'Mercoledì'],
  'Thursday': ['Jeudi', 'Donnerstag', 'Giovedì'],
  'Friday': ['Vendredi', 'Freitag', 'Venerdì'],
  'Saturday': ['Samedi', 'Samstag', 'Sabato'],
  'Sunday': ['Dimanche', 'Sonntag', 'Domenica'],
  'January': ['janvier', 'Januar', 'gennaio'],
  'February': ['février', 'Februar', 'febbraio'],
  'March': ['mars', 'März', 'marzo'],
  'April': ['avril', 'April', 'aprile'],
  'May': ['mai', 'Mai', 'maggio'],
  'June': ['juin', 'Juni', 'giugno'],
  'July': ['juillet', 'Juli', 'luglio'],
  'August': ['août', 'August', 'agosto'],
  'September': ['septembre', 'September', 'settembre'],
  'October': ['octobre', 'Oktober', 'ottobre'],
  'November': ['novembre', 'November', 'novembre'],
  'December': ['décembre', 'Dezember', 'dicembre'],

  'This planning has no days yet.': [
    'Ce planning n’a encore aucun jour.',
    'Diese Planung hat noch keine Tage.',
    'Questo programma non ha ancora nessun giorno.',
  ],
  'One activity falls outside the board’s hours and is not fully shown:': [
    'Une activité dépasse les heures du picasso et n’est pas affichée en entier :',
    'Eine Aktivität liegt ausserhalb der Zeiten des Picassos und wird nicht vollständig angezeigt:',
    'Un’attività supera gli orari del picasso e non è mostrata per intero:',
  ],
  '{n} activities fall outside the board’s hours and are not fully shown:': [
    '{n} activités dépassent les heures du picasso et ne sont pas affichées en entier :',
    '{n} Aktivitäten liegen ausserhalb der Zeiten des Picassos und werden nicht vollständig angezeigt:',
    '{n} attività superano gli orari del picasso e non sono mostrate per intero:',
  ],
  '{day} shows no timeline, so nothing on it is visible.': [
    '{day} n’affiche aucune ligne de temps : rien n’y est visible.',
    '{day} zeigt keine Spur: nichts darauf ist sichtbar.',
    '{day} non mostra nessuna pista: nulla vi è visibile.',
  ],

  'Legend': ['Légende', 'Legende', 'Legenda'],
  'Responsibles': ['Responsables', 'Verantwortliche', 'Responsabili'],
  'About this camp': ['Information générale', 'Allgemeine Informationen', 'Informazioni generali'],
  'Notes': ['Notes', 'Notizen', 'Note'],

  'Edit mode': ['Mode édition', 'Bearbeitungsmodus', 'Modalità modifica'],
  'Switch to edit mode to change this planning': [
    'Passer en mode édition pour modifier ce planning',
    'In den Bearbeitungsmodus wechseln, um diese Planung zu ändern',
    'Passare alla modalità modifica per cambiare questo programma',
  ],
  'Back to reading, where nothing can be changed': [
    'Revenir à la lecture, où rien ne peut être modifié',
    'Zurück zum Lesen, wo nichts geändert werden kann',
    'Tornare alla lettura, dove nulla può essere cambiato',
  ],

  'All day': ['Toute la journée', 'Ganzer Tag', 'Tutta la giornata'],
  'Copy': ['Copie', 'Kopie', 'Copia'],
  '{n} activities': ['{n} activités', '{n} Aktivitäten', '{n} attività'],
  'Unsaved changes': ['Modifications non enregistrées', 'Nicht gespeicherte Änderungen', 'Modifiche non salvate'],
  'Unsaved changes — backed up in this browser': [
    'Modifications non enregistrées — copie conservée dans ce navigateur',
    'Nicht gespeicherte Änderungen — in diesem Browser gesichert',
    'Modifiche non salvate — copia conservata in questo browser',
  ],
  'Unsaved changes from {time} were recovered': [
    'Des modifications non enregistrées du {time} ont été retrouvées',
    'Nicht gespeicherte Änderungen von {time} wurden wiedergefunden',
    'Sono state ritrovate modifiche non salvate del {time}',
  ],
  'This file was changed elsewhere since your last session — your earlier work is in the history': [
    'Ce fichier a été modifié ailleurs depuis votre dernière session — votre travail précédent est dans l’historique',
    'Diese Datei wurde seit Ihrer letzten Sitzung anderswo geändert — Ihre frühere Arbeit liegt im Verlauf',
    'Questo file è stato modificato altrove dall’ultima sessione — il lavoro precedente è nella cronologia',
  ],
  'Dismiss': ['Fermer', 'Schliessen', 'Chiudi'],
  'Close': ['Fermer', 'Schliessen', 'Chiudi'],
  'Remove': ['Retirer', 'Entfernen', 'Rimuovi'],
  'Add…': ['Ajouter…', 'Hinzufügen…', 'Aggiungi…'],
  'Header cell': ['Cellule d’en-tête', 'Zelle im Kopfbereich', 'Cella d’intestazione'],
  'Switch to light mode': ['Passer en mode clair', 'Zum hellen Modus wechseln', 'Passare alla modalità chiara'],
  'Switch to dark mode': ['Passer en mode sombre', 'Zum dunklen Modus wechseln', 'Passare alla modalità scura'],
  'Zoom': ['Zoom', 'Zoom', 'Zoom'],
  '{n} characters': ['{n} caractères', '{n} Zeichen', '{n} caratteri'],
  'Column width: {n} characters': [
    'Largeur de colonne : {n} caractères',
    'Spaltenbreite: {n} Zeichen',
    'Larghezza di colonna: {n} caratteri',
  ],
  'Time per row': ['Durée d’une ligne', 'Zeit pro Zeile', 'Durata di una riga'],
  'Row height': ['Hauteur de ligne', 'Zeilenhöhe', 'Altezza della riga'],
  'Column width': ['Largeur de la piste', 'Breite der Spur', 'Larghezza della pista'],
  'Time column width': ['Largeur des heures', 'Breite der Zeitspalte', 'Larghezza delle ore'],
  'Add a Day row': ['Ajouter un champ journalier', 'Tagesfeld hinzufügen', 'Aggiungi un campo giornaliero'],
  'Add a Track row': ['Ajouter un champ de piste', 'Spurfeld hinzufügen', 'Aggiungi un campo di pista'],
  'Rename': ['Renommer', 'Umbenennen', 'Rinomina'],
  'Date format': ['Format de date', 'Datumsformat', 'Formato della data'],
  'Hidden this day: {names}': [
    'Masquée ce jour : {names}',
    'An diesem Tag ausgeblendet: {names}',
    'Nascosta questo giorno: {names}',
  ],
  'Show or hide tracks': ['Afficher/masquer des pistes', 'Spuren ein-/ausblenden', 'Mostra/nascondi piste'],
  'Add a day': ['Ajouter un jour', 'Tag hinzufügen', 'Aggiungi un giorno'],
  'Delete this day?': ['Supprimer ce jour ?', 'Diesen Tag löschen?', 'Eliminare questo giorno?'],
  'This day holds 1 activity, which goes with it.': [
    'Ce jour contient 1 activité, qui disparaîtra avec lui.',
    'Dieser Tag enthält 1 Aktivität, die mit ihm verschwindet.',
    'Questo giorno contiene 1 attività, che sparirà con lui.',
  ],
  'This day holds {n} activities, which go with it.': [
    'Ce jour contient {n} activités, qui disparaîtront avec lui.',
    'Dieser Tag enthält {n} Aktivitäten, die mit ihm verschwinden.',
    'Questo giorno contiene {n} attività, che spariranno con lui.',
  ],
  'Add a day at the beginning': [
    'Ajouter un jour au début',
    'Tag am Anfang hinzufügen',
    'Aggiungi un giorno all’inizio',
  ],
  'Add a day at the end': ['Ajouter un jour à la fin', 'Tag am Ende hinzufügen', 'Aggiungi un giorno alla fine'],
  'Delete a day': ['Supprimer un jour', 'Tag löschen', 'Elimina un giorno'],
  'At the beginning': ['Au début', 'Am Anfang', 'All’inizio'],
  'At the end': ['À la fin', 'Am Ende', 'Alla fine'],
  'The first day': ['Le premier jour', 'Der erste Tag', 'Il primo giorno'],
  'The last day': ['Le dernier jour', 'Der letzte Tag', 'L’ultimo giorno'],
  'A day keeps at least one track': [
    'Un jour garde au moins une piste',
    'Ein Tag behält mindestens eine Spur',
    'Un giorno conserva almeno una pista',
  ],
  'Numeric date': ['Date numérique', 'Numerisches Datum', 'Data numerica'],
  'Weekday and date': ['Jour et date', 'Wochentag und Datum', 'Giorno e data'],
  'Day number': ['Numéro du jour', 'Tagesnummer', 'Numero del giorno'],
  'Weekday': ['Jour de la semaine', 'Wochentag', 'Giorno della settimana'],
  // the ellipsis says « this opens a dialog », and it does — the French cell
  // drops it here and nowhere else, which is the French's own inconsistency
  // and not a rule
  'Edit columns…': ['Modifier les pistes', 'Spuren bearbeiten…', 'Modifica le piste…'],
  'Columns': ['Pistes', 'Spuren', 'Piste'],
  'The last column cannot be removed.': [
    'La dernière piste ne peut pas être retirée.',
    'Die letzte Spur kann nicht entfernt werden.',
    'L’ultima pista non può essere rimossa.',
  ],
  'Add a column': ['Ajouter une piste', 'Spur hinzufügen', 'Aggiungi una pista'],
  'Remove the column': ['Retirer la piste', 'Spur entfernen', 'Rimuovi la pista'],
  'Move the column up': ['Monter la piste', 'Spur nach oben', 'Sposta la pista verso l’alto'],
  'Move the column down': ['Descendre la piste', 'Spur nach unten', 'Sposta la pista verso il basso'],
  'OK': ['OK', 'OK', 'OK'],
  'Categories': ['Catégories', 'Kategorien', 'Categorie'],
  'name missing': ['nom manquant', 'Name fehlt', 'nome mancante'],
  'Abbreviation': ['Abréviation', 'Abkürzung', 'Abbreviazione'],
  'Abbr.': ['Abrév.', 'Abk.', 'Abbr.'],
  'Role': ['Rôle', 'Rolle', 'Ruolo'],
  'Members': ['Membres', 'Mitglieder', 'Membri'],
  'Remove from the team': ['Retirer de l’équipe', 'Aus dem Team entfernen', 'Rimuovi dal team'],
  'Add a member…': ['Ajouter un membre…', 'Mitglied hinzufügen…', 'Aggiungi un membro…'],
  'Add a person': ['Ajouter une personne', 'Person hinzufügen', 'Aggiungi una persona'],
  'Remove the entry': ['Retirer l’entrée', 'Eintrag entfernen', 'Rimuovi la voce'],
  'No responsibles yet.': [
    'Aucun responsable pour l’instant.',
    'Noch keine Verantwortlichen.',
    'Ancora nessun responsabile.',
  ],
  'People': ['Personnes', 'Personen', 'Persone'],
  'Teams of responsibles': ['Équipes de responsables', 'Teams von Verantwortlichen', 'Team di responsabili'],
  'Remove “{name}”?': ['Retirer « {name} » ?', '„{name}“ entfernen?', 'Rimuovere «{name}»?'],
  'This entry is on no activity.': [
    'Cette entrée n’est sur aucune activité.',
    'Dieser Eintrag ist keiner Aktivität zugewiesen.',
    'Questa voce non è su nessuna attività.',
  ],
  'This entry is on 1 activity, which loses it.': [
    'Cette entrée est sur 1 activité, qui la perdra.',
    'Dieser Eintrag ist 1 Aktivität zugewiesen, die ihn verliert.',
    'Questa voce è su 1 attività, che la perderà.',
  ],
  'This entry is on {n} activities, which lose it.': [
    'Cette entrée est sur {n} activités, qui la perdront.',
    'Dieser Eintrag ist {n} Aktivitäten zugewiesen, die ihn verlieren.',
    'Questa voce è su {n} attività, che la perderanno.',
  ],
  'Show the activity count on the printed list': [
    'Afficher le nombre d’activités dans la liste imprimée',
    'Anzahl der Aktivitäten in der gedruckten Liste anzeigen',
    'Mostrare il numero di attività nella lista stampata',
  ],
  'New team…': ['Nouvelle équipe…', 'Neues Team…', 'Nuova squadra…'],
  'New category…': ['Nouvelle catégorie…', 'Neue Kategorie…', 'Nuova categoria…'],
  'New person…': ['Nouvelle personne…', 'Neue Person…', 'Nuova persona…'],
  'New team of responsibles…': [
    'Nouvelle équipe de responsables…',
    'Neues Team von Verantwortlichen…',
    'Nuovo team di responsabili…',
  ],
  'Drag to reorder, merge two people, or add a person to a team.': [
    'Glisser pour réordonner, fusionner deux personnes ou ajouter une personne à une équipe.',
    'Ziehen, um umzusortieren, zwei Personen zusammenzuführen oder eine Person einem Team hinzuzufügen.',
    'Trascinare per riordinare, unire due persone o aggiungere una persona a un team.',
  ],
  'Prefix': ['Préfixe', 'Präfix', 'Prefisso'],
  'Numbering': ['Numérotation', 'Nummerierung', 'Numerazione'],
  'None': ['Aucune', 'Keine', 'Nessuna'],
  'Count': ['Décompte', 'Zählung', 'Conteggio'],
  'Count from': ['Compter à partir du', 'Zählen ab', 'Contare dal'],
  'Per day, in digits (AC 6.2)': [
    'Par jour, en chiffres (AC 6.2)',
    'Pro Tag, in Ziffern (AC 6.2)',
    'Per giorno, in cifre (AC 6.2)',
  ],
  'Per day, in letters (AC 6.B)': [
    'Par jour, en lettres (AC 6.B)',
    'Pro Tag, in Buchstaben (AC 6.B)',
    'Per giorno, in lettere (AC 6.B)',
  ],
  'Across the camp, in letters (AC C)': [
    'Sur tout le camp, en lettres (AC C)',
    'Über das ganze Lager, in Buchstaben (AC C)',
    'Su tutto il campo, in lettere (AC C)',
  ],
  'Across the camp, in digits (AC 9)': [
    'Sur tout le camp, en chiffres (AC 9)',
    'Über das ganze Lager, in Ziffern (AC 9)',
    'Su tutto il campo, in cifre (AC 9)',
  ],
  'Together across the day’s tracks': [
    'Ensemble sur les pistes du jour',
    'Gemeinsam über die Spuren des Tages',
    'Insieme sulle piste del giorno',
  ],
  'Restarting on each track': [
    'Reprend à 1 sur chaque piste',
    'Auf jeder Spur neu ab 1',
    'Riparte da 1 su ogni pista',
  ],
  'Add a category': ['Ajouter une catégorie', 'Kategorie hinzufügen', 'Aggiungi una categoria'],
  'Remove the category': ['Retirer la catégorie', 'Kategorie entfernen', 'Rimuovi la categoria'],
  'No categories yet.': ['Aucune catégorie pour l’instant.', 'Noch keine Kategorien.', 'Ancora nessuna categoria.'],
  'Remove the category “{name}”?': [
    'Retirer la catégorie « {name} » ?',
    'Kategorie „{name}“ entfernen?',
    'Rimuovere la categoria «{name}»?',
  ],
  'Change the colour': ['Changer la couleur', 'Farbe ändern', 'Cambia il colore'],
  'other…': ['autre…', 'andere…', 'altro…'],
  'No activity is of this category.': [
    'Aucune activité n’est de cette catégorie.',
    'Keine Aktivität gehört zu dieser Kategorie.',
    'Nessuna attività è di questa categoria.',
  ],
  '1 activity loses its colour and its number.': [
    '1 activité perdra sa couleur et son numéro.',
    '1 Aktivität verliert ihre Farbe und ihre Nummer.',
    '1 attività perderà il suo colore e il suo numero.',
  ],
  '{n} activities lose their colour and their number.': [
    '{n} activités perdront leur couleur et leur numéro.',
    '{n} Aktivitäten verlieren ihre Farbe und ihre Nummer.',
    '{n} attività perderanno il loro colore e il loro numero.',
  ],
  '1 library entry is deleted with it.': [
    '1 entrée de la bibliothèque disparaîtra avec elle.',
    '1 Bibliothekseintrag wird mit ihr gelöscht.',
    '1 voce della libreria verrà eliminata con lei.',
  ],
  '{n} library entries are deleted with it.': [
    '{n} entrées de la bibliothèque disparaîtront avec elle.',
    '{n} Bibliothekseinträge werden mit ihr gelöscht.',
    '{n} voci della libreria verranno eliminate con lei.',
  ],
  'Add a team': ['Ajouter une équipe', 'Team hinzufügen', 'Aggiungi una squadra'],
  'Remove the team': ['Retirer l’équipe', 'Team entfernen', 'Rimuovi la squadra'],
  'Sort alphabetically': ['Trier par ordre alphabétique', 'Alphabetisch sortieren', 'Ordina alfabeticamente'],
  'Camp teams': ['Équipes du camp', 'Teams des Lagers', 'Squadre del campo'],
  'No teams yet.': ['Aucune équipe pour l’instant.', 'Noch keine Teams.', 'Ancora nessuna squadra.'],
  'Remove the team “{name}”?': [
    'Retirer l’équipe « {name} » ?',
    'Team „{name}“ entfernen?',
    'Rimuovere la squadra «{name}»?',
  ],
  'This team is on no activity.': [
    'Cette équipe n’est sur aucune activité.',
    'Dieses Team ist keiner Aktivität zugewiesen.',
    'Questa squadra non è su nessuna attività.',
  ],
  'This team is on 1 activity, which loses it.': [
    'Cette équipe est sur 1 activité, qui la perdra.',
    'Dieses Team ist 1 Aktivität zugewiesen, die es verliert.',
    'Questa squadra è su 1 attività, che la perderà.',
  ],
  'This team is on {n} activities, which lose it.': [
    'Cette équipe est sur {n} activités, qui la perdront.',
    'Dieses Team ist {n} Aktivitäten zugewiesen, die es verlieren.',
    'Questa squadra è su {n} attività, che la perderanno.',
  ],
  '{n} activity': ['{n} activité', '{n} Aktivität', '{n} attività'],
  'Undone, except 1 change that someone else made since': [
    'Annulé, sauf 1 modification que quelqu’un d’autre a faite depuis',
    'Rückgängig gemacht, ausser 1 Änderung, die inzwischen jemand anderes gemacht hat',
    'Annullato, tranne 1 modifica fatta nel frattempo da qualcun altro',
  ],
  'Undone, except {n} changes that someone else made since': [
    'Annulé, sauf {n} modifications que quelqu’un d’autre a faites depuis',
    'Rückgängig gemacht, ausser {n} Änderungen, die inzwischen jemand anderes gemacht hat',
    'Annullato, tranne {n} modifiche fatte nel frattempo da qualcun altro',
  ],
  '“{loser}” merged into “{winner}” — 1 activity reassigned': [
    '« {loser} » fusionnée dans « {winner} » — 1 activité réaffectée',
    '„{loser}“ in „{winner}“ zusammengeführt — 1 Aktivität neu zugewiesen',
    '«{loser}» unita a «{winner}» — 1 attività riassegnata',
  ],
  '“{loser}” merged into “{winner}” — {n} activities reassigned': [
    '« {loser} » fusionnée dans « {winner} » — {n} activités réaffectées',
    '„{loser}“ in „{winner}“ zusammengeführt — {n} Aktivitäten neu zugewiesen',
    '«{loser}» unita a «{winner}» — {n} attività riassegnate',
  ],
  'Remove the column?': ['Retirer la piste ?', 'Spur entfernen?', 'Rimuovere la pista?'],
  'This column holds 1 activity, which goes with it.': [
    'Cette piste contient 1 activité, qui disparaîtra avec elle.',
    'Diese Spur enthält 1 Aktivität, die mit ihr verschwindet.',
    'Questa pista contiene 1 attività, che sparirà con lei.',
  ],
  'This column holds {n} activities, which go with it.': [
    'Cette piste contient {n} activités, qui disparaîtront avec elle.',
    'Diese Spur enthält {n} Aktivitäten, die mit ihr verschwinden.',
    'Questa pista contiene {n} attività, che spariranno con lei.',
  ],
  'Add': ['Ajouter', 'Hinzufügen', 'Aggiungi'],
  '(unnamed)': ['(sans nom)', '(ohne Namen)', '(senza nome)'],
  'Restrict values': ['Restreindre les valeurs', 'Werte einschränken', 'Limitare i valori'],
  'Teams': ['Équipes/groupes', 'Teams/Gruppen', 'Squadre/gruppi'],
  'Free text': ['Texte libre', 'Freier Text', 'Testo libero'],
  'A responsible': ['Un responsable', 'Eine verantwortliche Person', 'Un responsabile'],
  'A team': ['Une équipe', 'Ein Team', 'Una squadra'],
  'Move up': ['Monter', 'Nach oben', 'Sposta in alto'],
  'Move down': ['Descendre', 'Nach unten', 'Sposta in basso'],
  'New row': ['Nouvelle ligne', 'Neue Zeile', 'Nuova riga'],
  'Title': ['Titre', 'Titel', 'Titolo'],
  'Kind': ['Type', 'Art', 'Tipo'],
  'Create': ['Créer', 'Erstellen', 'Crea'],
  'Change the type?': ['Changer le type ?', 'Art ändern?', 'Cambiare il tipo?'],
  'This change will delete {n} values.': [
    'Ce changement supprimera {n} valeurs.',
    'Diese Änderung löscht {n} Werte.',
    'Questa modifica eliminerà {n} valori.',
  ],
  'This change will delete 1 value.': [
    'Ce changement supprimera 1 valeur.',
    'Diese Änderung löscht 1 Wert.',
    'Questa modifica eliminerà 1 valore.',
  ],
  'Change': ['Changer', 'Ändern', 'Cambia'],
  'Delete the row “{name}”?': [
    'Supprimer la ligne « {name} » ?',
    'Zeile „{name}“ löschen?',
    'Eliminare la riga «{name}»?',
  ],
  'min': ['min', 'Min', 'min'],
  'pt': ['pt', 'pt', 'pt'],
  'characters': ['caractères', 'Zeichen', 'caratteri'],
  'Zoom in': ['Agrandir', 'Vergrössern', 'Ingrandisci'],
  'Zoom out': ['Réduire', 'Verkleinern', 'Riduci'],
  'History': ['Historique', 'Verlauf', 'Cronologia'],
  'Erase history and personal data from this computer': [
    'Effacer l’historique et les données personnelles de cet ordinateur',
    'Verlauf und persönliche Daten von diesem Computer löschen',
    'Cancellare la cronologia e i dati personali da questo computer',
  ],
  'Deletes every saved version and unsaved-work backup of this planning kept in this browser. The planning file itself is not touched.': [
    'Supprime toutes les versions et sauvegardes de travail non enregistré de ce planning conservées dans ce navigateur. Le fichier du planning n’est pas touché.',
    'Löscht alle in diesem Browser aufbewahrten Versionen und Sicherungen nicht gespeicherter Arbeit dieser Planung. Die Datei der Planung selbst wird nicht angetastet.',
    'Elimina tutte le versioni e le copie di lavoro non salvato di questo programma conservate in questo browser. Il file del programma non viene toccato.',
  ],
  'No history yet. It is kept on this computer only, never in the file.': [
    'Pas encore d’historique. Il est conservé sur cet ordinateur seulement, jamais dans le fichier.',
    'Noch kein Verlauf. Er wird nur auf diesem Computer aufbewahrt, nie in der Datei.',
    'Ancora nessuna cronologia. È conservata solo su questo computer, mai nel file.',
  ],
  'Erase history and personal data?': [
    'Effacer l’historique et les données personnelles ?',
    'Verlauf und persönliche Daten löschen?',
    'Cancellare la cronologia e i dati personali?',
  ],
  'This deletes every saved version and unsaved-work backup of this planning from this computer, including the names of people in past versions. The planning file itself is not touched. This cannot be undone.': [
    'Cela supprime de cet ordinateur toutes les versions et sauvegardes de travail non enregistré de ce planning, y compris les noms des personnes figurant dans les versions passées. Le fichier du planning n’est pas touché. Cette action est irréversible.',
    'Dies löscht von diesem Computer alle Versionen und Sicherungen nicht gespeicherter Arbeit dieser Planung, einschliesslich der Namen der Personen in früheren Versionen. Die Datei der Planung selbst wird nicht angetastet. Dies kann nicht rückgängig gemacht werden.',
    'Questo elimina da questo computer tutte le versioni e le copie di lavoro non salvato di questo programma, compresi i nomi delle persone che figurano nelle versioni precedenti. Il file del programma non viene toccato. L’operazione è irreversibile.',
  ],
  'Cancel': ['Annuler', 'Abbrechen', 'Annulla'],
  'Erase': ['Effacer', 'Löschen', 'Cancella'],
  'Restore': ['Restaurer', 'Wiederherstellen', 'Ripristina'],
  'Discard': ['Écarter', 'Verwerfen', 'Scarta'],

  'Edit…': ['Éditer…', 'Bearbeiten…', 'Modifica…'],
  'Category': ['Catégorie', 'Kategorie', 'Categoria'],
  'Responsible': ['Responsable', 'Verantwortlich', 'Responsabile'],
  'Team': ['Équipe', 'Team', 'Squadra'],
  'No category': ['Aucune catégorie', 'Keine Kategorie', 'Nessuna categoria'],
  'No responsible': ['Aucun responsable', 'Niemand verantwortlich', 'Nessun responsabile'],
  'No team': ['Aucune équipe', 'Kein Team', 'Nessuna squadra'],
  'Cut': ['Couper', 'Ausschneiden', 'Taglia'],
  'Copy selection': ['Copier', 'Kopieren', 'Copia'],
  'Paste': ['Coller', 'Einfügen', 'Incolla'],
  'Extend to whole day': [
    'Étendre à toute la journée',
    'Auf den ganzen Tag ausdehnen',
    'Estendi a tutta la giornata',
  ],
  'Contract in track': ['Contracter dans la piste', 'Auf die Spur zusammenziehen', 'Riduci alla pista'],
  'Delete': ['Supprimer', 'Löschen', 'Elimina'],
  'New activity here': ['Nouvelle activité ici', 'Neue Aktivität hier', 'Nuova attività qui'],
  'New annotation here': ['Nouvelle annotation ici', 'Neue Anmerkung hier', 'Nuova annotazione qui'],
  'New annotation': ['Nouvelle annotation', 'Neue Anmerkung', 'Nuova annotazione'],
  'Text → annotation': ['Texte → annotation', 'Text → Anmerkung', 'Testo → annotazione'],
  'Alignment': ['Alignement', 'Textausrichtung', 'Allineamento'],
  'Turn into an activity': ['Transformer en activité', 'In eine Aktivität umwandeln', 'Trasforma in attività'],
  'Annotation': ['Annotation', 'Anmerkung', 'Annotazione'],
  'Select one activity or annotation, then press T.': [
    'Sélectionnez une seule activité ou annotation, puis appuyez sur T.',
    'Wählen Sie genau eine Aktivität oder Anmerkung aus und drücken Sie dann T.',
    'Selezionare una sola attività o annotazione, poi premere T.',
  ],
  'Help': ['Aide', 'Hilfe', 'Aiuto'],

  'Save': ['Enregistrer', 'Speichern', 'Salva'],
  'Download a copy': ['Télécharger une copie', 'Eine Kopie herunterladen', 'Scarica una copia'],
  'Rewrites this file on disk': [
    'Réécrit ce fichier sur le disque',
    'Schreibt diese Datei auf der Festplatte neu',
    'Riscrive questo file sul disco',
  ],
  'This browser cannot rewrite the file, so saving downloads a copy': [
    'Ce navigateur ne peut pas réécrire le fichier : l’enregistrement télécharge une copie',
    'Dieser Browser kann die Datei nicht neu schreiben: Speichern lädt eine Kopie herunter',
    'Questo browser non può riscrivere il file: il salvataggio scarica una copia',
  ],
  'Saving…': ['Enregistrement…', 'Speichern…', 'Salvataggio…'],
  'Saved': ['Enregistré', 'Gespeichert', 'Salvato'],
  'Name': ['Nom', 'Name', 'Nome'],
  'Edit {what}': ['Modifier : {what}', 'Bearbeiten: {what}', 'Modifica: {what}'],
  'no result': ['aucun résultat', 'kein Ergebnis', 'nessun risultato'],
  'no responsible': ['aucun responsable', 'niemand verantwortlich', 'nessun responsabile'],
  'no category': ['aucune catégorie', 'keine Kategorie', 'nessuna categoria'],
  'no team': ['aucune équipe', 'kein Team', 'nessuna squadra'],
  'create “{name}”': ['créer « {name} »', '„{name}“ erstellen', 'crea «{name}»'],
  'Copy sent to your downloads': [
    'Copie envoyée dans vos téléchargements',
    'Kopie in Ihren Downloads abgelegt',
    'Copia inviata nei download',
  ],
  'Save cancelled — nothing was written': [
    'Enregistrement annulé — rien n’a été écrit',
    'Speichern abgebrochen — nichts wurde geschrieben',
    'Salvataggio annullato — non è stato scritto nulla',
  ],
  'Could not save: {error}': [
    'Impossible d’enregistrer : {error}',
    'Speichern nicht möglich: {error}',
    'Impossibile salvare: {error}',
  ],
  'Not saved — the file was changed on disk by another program': [
    'Non enregistré — le fichier a été modifié sur le disque par un autre programme',
    'Nicht gespeichert — die Datei wurde auf der Festplatte von einem anderen Programm geändert',
    'Non salvato — il file è stato modificato sul disco da un altro programma',
  ],
  'The file changed on disk': [
    'Le fichier a changé sur le disque',
    'Die Datei hat sich auf der Festplatte geändert',
    'Il file è cambiato sul disco',
  ],
  '“{name}” was changed by another program since you opened it or last saved it. Nothing was written. Load the version on disk, or keep yours and replace it?': [
    '« {name} » a été modifié par un autre programme depuis que vous l’avez ouvert ou enregistré. Rien n’a été écrit. Charger la version du disque, ou garder la vôtre et la remplacer ?',
    '„{name}“ wurde von einem anderen Programm geändert, seit Sie sie geöffnet oder zuletzt gespeichert haben. Nichts wurde geschrieben. Die Version auf der Festplatte laden, oder Ihre behalten und sie ersetzen?',
    '«{name}» è stato modificato da un altro programma da quando è stato aperto o salvato l’ultima volta. Non è stato scritto nulla. Caricare la versione del disco, o tenere la propria e sostituirla?',
  ],
  'Load the version on disk': [
    'Charger la version du disque',
    'Version von der Festplatte laden',
    'Carica la versione del disco',
  ],
  'Keep mine and replace': [
    'Garder la mienne et remplacer',
    'Meine behalten und ersetzen',
    'Tieni la mia e sostituisci',
  ],
  'The version on disk is loaded — Ctrl+Z gets yours back': [
    'La version du disque est chargée — Ctrl+Z rend la vôtre',
    'Die Version von der Festplatte ist geladen — Ctrl+Z holt Ihre zurück',
    'La versione del disco è caricata — Ctrl+Z riporta la propria',
  ],
  'The version on disk cannot be loaded: {error}': [
    'La version du disque ne peut pas être chargée : {error}',
    'Die Version von der Festplatte kann nicht geladen werden: {error}',
    'La versione del disco non può essere caricata: {error}',
  ],

  'This picasso cannot be opened': [
    'Ce picasso ne peut pas être ouvert',
    'Dieser Picasso kann nicht geöffnet werden',
    'Questo picasso non può essere aperto',
  ],
  'The file was edited by hand, or written by another program. Nothing on disk has been changed.': [
    'Le fichier a été modifié à la main, ou écrit par un autre programme. Rien n’a été changé sur le disque.',
    'Die Datei wurde von Hand bearbeitet oder von einem anderen Programm geschrieben. Auf der Festplatte wurde nichts geändert.',
    'Il file è stato modificato a mano, o scritto da un altro programma. Sul disco non è stato cambiato nulla.',
  ],
  // where the invalid field is, when the validator names no path at all
  'the document itself': ['le document lui-même', 'das Dokument selbst', 'il documento stesso'],

  'Edit': ['Modifier', 'Bearbeiten', 'Modifica'],
  // Général
  'The planning cannot be changed right now.': [
    'Le planning ne peut pas être modifié pour l’instant.',
    'Die Planung kann im Moment nicht geändert werden.',
    'Il programma non può essere modificato in questo momento.',
  ],
  '30 minutes later': ['30 minutes plus tard', '30 Minuten später', '30 minuti più tardi'],
  '30 minutes earlier': ['30 minutes plus tôt', '30 Minuten früher', '30 minuti prima'],
  'First day': ['Premier jour', 'Erster Tag', 'Primo giorno'],
  'No date: the days read “Day 1”, “Day 2”…': [
    'Sans date : les jours s’appellent « Jour 1 », « Jour 2 »…',
    'Ohne Datum: die Tage heissen „Tag 1“, „Tag 2“…',
    'Senza data: i giorni si chiamano «Giorno 1», «Giorno 2»…',
  ],
  'The first day is {date}; every other day follows from it.': [
    'Le premier jour est le {date} ; les autres s’en déduisent.',
    'Der erste Tag ist der {date}; alle anderen ergeben sich daraus.',
    'Il primo giorno è il {date}; tutti gli altri ne derivano.',
  ],
  'Clear the date': ['Effacer la date', 'Datum löschen', 'Cancella la data'],
  'From': ['De', 'Von', 'Dalle'],
  'To': ['À', 'Bis', 'Alle'],
  '1 activity would fall outside the grid.': [
    '1 activité sortirait de la grille.',
    '1 Aktivität läge ausserhalb des Rasters.',
    '1 attività uscirebbe dalla griglia.',
  ],
  '{n} activities would fall outside the grid.': [
    '{n} activités sortiraient de la grille.',
    '{n} Aktivitäten lägen ausserhalb des Rasters.',
    '{n} attività uscirebbero dalla griglia.',
  ],
  'These hours would leave 1 activity outside the grid, so they were not applied.': [
    'Ces horaires laisseraient 1 activité hors de la grille : ils n’ont pas été appliqués.',
    'Mit diesen Zeiten läge 1 Aktivität ausserhalb des Rasters: sie wurden nicht übernommen.',
    'Con questi orari 1 attività resterebbe fuori dalla griglia: non sono stati applicati.',
  ],
  'These hours would leave {n} activities outside the grid, so they were not applied.': [
    'Ces horaires laisseraient {n} activités hors de la grille : ils n’ont pas été appliqués.',
    'Mit diesen Zeiten lägen {n} Aktivitäten ausserhalb des Rasters: sie wurden nicht übernommen.',
    'Con questi orari {n} attività resterebbero fuori dalla griglia: non sono stati applicati.',
  ],
  'The camp’s hours must span at least one hour.': [
    'Les horaires du camp doivent couvrir au moins une heure.',
    'Die Zeiten des Lagers müssen mindestens eine Stunde umfassen.',
    'Gli orari del campo devono coprire almeno un’ora.',
  ],
  'The camp’s hours cannot span more than 24 hours.': [
    'Les horaires du camp ne peuvent pas couvrir plus de 24 heures.',
    'Die Zeiten des Lagers dürfen nicht mehr als 24 Stunden umfassen.',
    'Gli orari del campo non possono coprire più di 24 ore.',
  ],
  'The camp’s hours must be times within one day.': [
    'Les horaires du camp doivent être des heures d’un même jour.',
    'Die Zeiten des Lagers müssen Uhrzeiten desselben Tages sein.',
    'Gli orari del campo devono essere ore di uno stesso giorno.',
  ],
  '1 day': ['1 jour', '1 Tag', '1 giorno'],
  '{n} days': ['{n} jours', '{n} Tage', '{n} giorni'],
  'Remove {day}': ['Supprimer {day}', '{day} löschen', 'Elimina {day}'],
  'Remove {day}, and its 1 activity': [
    'Supprimer {day}, et son activité',
    '{day} und seine Aktivität löschen',
    'Elimina {day} e la sua attività',
  ],
  'Remove {day}, and its {n} activities': [
    'Supprimer {day}, et ses {n} activités',
    '{day} und seine {n} Aktivitäten löschen',
    'Elimina {day} e le sue {n} attività',
  ],
  'Planning fields': ['Champs du planning', 'Felder der Planung', 'Campi del programma'],
  'Their values are typed in the “About this camp” block.': [
    'Leurs valeurs se saisissent dans le bloc « Information générale ».',
    'Ihre Werte werden im Block „Allgemeine Informationen“ eingetragen.',
    'I loro valori si inseriscono nel blocco «Informazioni generali».',
  ],
  'Add a field…': ['Ajouter un champ…', 'Feld hinzufügen…', 'Aggiungi un campo…'],
  'No field yet.': ['Aucun champ pour l’instant.', 'Noch kein Feld.', 'Ancora nessun campo.'],
  'Name of the field': ['Nom du champ', 'Name des Feldes', 'Nome del campo'],
  'Kind of value': ['Nature de la valeur', 'Art des Wertes', 'Natura del valore'],
  'Hours…': ['Limite horaire…', 'Zeitgrenzen…', 'Limite orario…'],
  // the gate in front of Édition — the identity question and its three
  // branches (slice « nouveau picasso, identité, mettre à jour », ticket 05).
  // The question the dialog asks, then the subtitle that says which of the
  // two cases it is being asked in, then one label and one consequence per
  // branch. `**…**` in a description is shown in bold: the translator decides
  // which word carries the weight.
  'Answer the question about the recovered work first — restore it, or discard it.': [
    'Répondez d’abord à la question sur le travail retrouvé — le restaurer, ou l’abandonner.',
    'Beantworten Sie zuerst die Frage zur wiedergefundenen Arbeit — wiederherstellen oder verwerfen.',
    'Rispondere prima alla domanda sul lavoro ritrovato — ripristinarlo o scartarlo.',
  ],
  // The first line: the state this file is in, which is why anything is asked.
  'This file has never been edited on this computer.': [
    'Ce fichier n’a jamais été édité sur cet ordinateur.',
    'Diese Datei wurde auf diesem Computer noch nie bearbeitet.',
    'Questo file non è mai stato modificato su questo computer.',
  ],
  'This file has not been edited on this computer for more than {weeks} weeks.': [
    'Ce fichier n’a pas été édité sur cet ordinateur depuis plus de {weeks} semaines.',
    'Diese Datei wurde auf diesem Computer seit mehr als {weeks} Wochen nicht mehr bearbeitet.',
    'Questo file non viene modificato su questo computer da più di {weeks} settimane.',
  ],
  // The three answers, each in the first person: what the leader is telling
  // the app. No description under them — the sentences are the explanation.
  'Do not modify this planning and edit a copy': [
    'Ne pas modifier ce planning et éditer une copie',
    'Diese Planung nicht ändern und eine Kopie bearbeiten',
    'Non modificare questo programma e modificarne una copia',
  ],
  'This planning is already a new copy of another planning': [
    'Ce planning est déjà une nouvelle copie d’un autre planning',
    'Diese Planung ist bereits eine neue Kopie einer anderen Planung',
    'Questo programma è già una nuova copia di un altro programma',
  ],
  'This is not a new planning, I want to edit it': [
    'Ce n’est pas un nouveau planning, je veux l’éditer',
    'Das ist keine neue Planung, ich möchte sie bearbeiten',
    'Non è un nuovo programma, voglio modificarlo',
  ],
  // Why the question exists at all, said once under all three.
  'Picasso knows a planning by an invisible identity: its history is kept under it, and editing together will use it. Two files sharing one identity share one history — so if you duplicated this file to start a new camp, say so here.': [
    'Picasso reconnaît un planning à une identité invisible : c’est sous elle qu’est rangé son historique, et c’est elle que l’édition à plusieurs utilisera. Deux fichiers qui partagent une identité partagent aussi un historique — donc si vous avez dupliqué ce fichier pour commencer un nouveau camp, dites-le ici.',
    'Picasso erkennt eine Planung an einer unsichtbaren Identität: unter ihr wird ihr Verlauf abgelegt, und sie ist es, die das gemeinsame Bearbeiten verwendet. Zwei Dateien, die eine Identität teilen, teilen auch einen Verlauf — wenn Sie diese Datei also dupliziert haben, um ein neues Lager zu beginnen, sagen Sie es hier.',
    'Picasso riconosce un programma da un’identità invisibile: è sotto di essa che è conservata la sua cronologia, ed è quella che userà la modifica in più persone. Due file che condividono un’identità condividono anche una cronologia — quindi se questo file è stato duplicato per cominciare un nuovo campo, indicarlo qui.',
  ],
  // The second dialog, which names the planning — one per branch that makes a
  // planning of its own. `**…**` is shown in bold: the translator decides
  // which word carries the weight.
  'This is a new planning. Would you like to change its name?': [
    'C’est un nouveau planning. Voulez-vous changer son nom ?',
    'Das ist eine neue Planung. Möchten Sie ihren Namen ändern?',
    'È un nuovo programma. Cambiarne il nome?',
  ],
  'This file becomes a planning of its own, from what it holds now. When you save, you will **replace** this file.': [
    'Ce fichier devient un planning distinct, à partir du contenu actuel. En enregistrant, vous **remplacerez** ce fichier.',
    'Diese Datei wird zu einer eigenständigen Planung, ausgehend von ihrem jetzigen Inhalt. Beim Speichern werden Sie diese Datei **ersetzen**.',
    'Questo file diventa un programma a sé, a partire dal suo contenuto attuale. Al salvataggio, questo file verrà **sostituito**.',
  ],
  'Title of the new planning': ['Titre du nouveau planning', 'Titel der neuen Planung', 'Titolo del nuovo programma'],
  'This file is now a planning of its own — saving replaces it.': [
    'Ce fichier est maintenant un planning distinct — l’enregistrer le remplacera.',
    'Diese Datei ist jetzt eine eigenständige Planung — Speichern ersetzt sie.',
    'Questo file è ora un programma a sé — salvarlo lo sostituirà.',
  ],
  'Name the copy': ['Nommer la copie', 'Die Kopie benennen', 'Nominare la copia'],
  'Title of the copy': ['Titre de la copie', 'Titel der Kopie', 'Titolo della copia'],
  '(copy)': ['(copie)', '(Kopie)', '(copia)'],

  // The offer to work together (sync, ticket 07).
  'Work together on this picasso?': [
    'Travailler ensemble sur ce picasso ?',
    'Gemeinsam an diesem Picasso arbeiten?',
    'Lavorare insieme su questo picasso?',
  ],
  'Another user has opened the same file. Do you want to synchronise your changes together?': [
    'Un autre utilisateur a ouvert le même fichier. Voulez-vous synchroniser vos modifications ensemble ?',
    'Eine andere Person hat dieselbe Datei geöffnet. Möchten Sie Ihre Änderungen gemeinsam synchronisieren?',
    'Un’altra persona ha aperto lo stesso file. Sincronizzare insieme le modifiche?',
  ],
  'Other users have opened the same file. Do you want to synchronise your changes together?': [
    'D’autres utilisateurs ont ouvert le même fichier. Voulez-vous synchroniser vos modifications ensemble ?',
    'Andere Personen haben dieselbe Datei geöffnet. Möchten Sie Ihre Änderungen gemeinsam synchronisieren?',
    'Altre persone hanno aperto lo stesso file. Sincronizzare insieme le modifiche?',
  ],
  '{name}, opened at {time}': ['{name}, ouvert à {time}', '{name}, geöffnet um {time}', '{name}, aperto alle {time}'],
  'and {n} other(s) who have not chosen a name yet': [
    'et {n} autre(s) qui n’ont pas encore choisi de nom',
    'und {n} weitere, die noch keinen Namen gewählt haben',
    'e altri {n} che non hanno ancora scelto un nome',
  ],
  'A picasso with the same identity was edited by others in the last 24 hours, and your version does not match. Download their changes?': [
    'Un picasso de même identité a été modifié par d’autres ces dernières 24 heures, et votre version ne correspond pas. Télécharger leurs modifications ?',
    'Ein Picasso derselben Identität wurde in den letzten 24 Stunden von anderen bearbeitet, und Ihre Version stimmt nicht damit überein. Deren Änderungen herunterladen?',
    'Un picasso della stessa identità è stato modificato da altri nelle ultime 24 ore, e questa versione non corrisponde. Scaricare le loro modifiche?',
  ],
  'Your pseudonym — shown to the others': [
    'Votre pseudonyme — montré aux autres',
    'Ihr Pseudonym — den anderen angezeigt',
    'Il suo pseudonimo — mostrato agli altri',
  ],
  'Kept on this computer, never in the file. If you say yes, you take the others’ version and yours goes to the history.': [
    'Gardé sur cet ordinateur, jamais dans le fichier. Si vous dites oui, vous reprenez la version des autres et la vôtre va dans l’historique.',
    'Wird auf diesem Computer aufbewahrt, nie in der Datei. Wenn Sie zustimmen, übernehmen Sie die Version der anderen und Ihre geht in den Verlauf.',
    'Conservato su questo computer, mai nel file. Dicendo di sì, si riprende la versione degli altri e la propria va nella cronologia.',
  ],
  'No, make this document a copy': [
    'Non, faire de ce document une copie',
    'Nein, dieses Dokument zu einer Kopie machen',
    'No, fare di questo documento una copia',
  ],
  'Yes, synchronise': ['Oui, synchroniser', 'Ja, synchronisieren', 'Sì, sincronizzare'],
  'Your version is in the history': [
    'Votre version est dans l’historique',
    'Ihre Version ist im Verlauf',
    'La sua versione è nella cronologia',
  ],
  'This document becomes a copy': [
    'Ce document devient une copie',
    'Dieses Dokument wird zu einer Kopie',
    'Questo documento diventa una copia',
  ],
  'Copy — unsaved': ['Copie — non enregistrée', 'Kopie — nicht gespeichert', 'Copia — non salvata'],
  'This is a copy: the next save asks where to put it, and the original is left as it is': [
    'C’est une copie : le prochain enregistrement demande où la ranger, et l’original reste tel quel',
    'Das ist eine Kopie: Beim nächsten Speichern wird gefragt, wohin sie gehört, und das Original bleibt, wie es ist',
    'È una copia: il prossimo salvataggio chiederà dove metterla, e l’originale resta com’è',
  ],
  // row one and the ruban's chrome
  'Ribbon': ['Ruban', 'Menüband', 'Barra multifunzione'],
  'Reading': ['Lecture', 'Lesen', 'Lettura'],
  'Editing': ['Édition', 'Bearbeiten', 'Modifica'],
  'Unsaved': ['Non enregistré', 'Nicht gespeichert', 'Non salvato'],
  'Everything is in the file': ['Tout est dans le fichier', 'Alles ist in der Datei', 'Tutto è nel file'],
  'Title of the planning': ['Titre du planning', 'Titel der Planung', 'Titolo del programma'],
  'Click to rename the planning': [
    'Cliquer pour renommer le planning',
    'Klicken, um die Planung umzubenennen',
    'Cliccare per rinominare il programma',
  ],
  'nothing to undo': ['rien à annuler', 'nichts rückgängig zu machen', 'niente da annullare'],
  'nothing to redo': ['rien à rétablir', 'nichts zu wiederholen', 'niente da ripetere'],
  'Print': ['Imprimer', 'Drucken', 'Stampa'],
  'Rename the planning': ['Renommer le planning', 'Planung umbenennen', 'Rinomina il programma'],
  'Add an activity': ['Ajouter une activité', 'Eine Aktivität hinzufügen', 'Aggiungi un’attività'],
  'Add {n} activities': ['Ajouter {n} activités', '{n} Aktivitäten hinzufügen', 'Aggiungi {n} attività'],
  'Delete an activity': ['Supprimer une activité', 'Eine Aktivität löschen', 'Elimina un’attività'],
  'Delete {n} activities': ['Supprimer {n} activités', '{n} Aktivitäten löschen', 'Elimina {n} attività'],
  'Move or resize': ['Déplacer ou redimensionner', 'Verschieben oder Grösse ändern', 'Sposta o ridimensiona'],
  'Edit an activity': ['Modifier une activité', 'Eine Aktivität bearbeiten', 'Modifica un’attività'],
  'Edit {n} activities': ['Modifier {n} activités', '{n} Aktivitäten bearbeiten', 'Modifica {n} attività'],
  'Change the planning': ['Modifier le planning', 'Die Planung ändern', 'Modifica il programma'],

  // the ruban's command table (src/commands.ts)
  'File': ['Fichier', 'Datei', 'File'],
  'General': ['Général', 'Allgemein', 'Generale'],
  'Activity': ['Activité', 'Aktivität', 'Attività'],
  'Display': ['Affichage', 'Anzeige', 'Visualizzazione'],
  'Printing': ['Impression', 'Druck', 'Stampa'],
  'New picasso…': ['Nouveau picasso…', 'Neuer Picasso…', 'Nuovo picasso…'],
  'Edit a copy…': ['Éditer une copie…', 'Eine Kopie bearbeiten…', 'Modifica una copia…'],
  'History…': ['Historique…', 'Verlauf…', 'Cronologia…'],
  'Planning fields…': ['Champs du planning…', 'Felder der Planung…', 'Campi del programma…'],
  'Start date': ['Date de début', 'Startdatum', 'Data d’inizio'],
  'Hours': ['Limite horaire', 'Zeitgrenzen', 'Limite orario'],
  'Number of days': ['Nombre de jours', 'Anzahl Tage', 'Numero di giorni'],
  'New activity': ['Nouvelle activité', 'Neue Aktivität', 'Nuova attività'],
  'Responsibles…': ['Responsables…', 'Verantwortliche…', 'Responsabili…'],
  'Categories…': ['Catégories…', 'Kategorien…', 'Categorie…'],
  'Teams…': ['Teams…', 'Teams…', 'Squadre…'],
  'Tracks…': ['Pistes…', 'Spuren…', 'Piste…'],
  'Header fields…': ['Champs d’en-tête…', 'Felder im Kopfbereich…', 'Campi d’intestazione…'],
  'Arrange the blocks': ['Modifier la disposition', 'Anordnung ändern', 'Modifica la disposizione'],
  'Drop a bloc here': ['Déposer un bloc ici', 'Einen Block hier ablegen', 'Deposita un blocco qui'],
  'Hide this bloc': ['Masquer ce bloc', 'Diesen Block ausblenden', 'Nascondi questo blocco'],
  'A panel holds three blocs at most.': [
    'Un panneau contient trois blocs au plus.',
    'Ein Bereich enthält höchstens drei Blöcke.',
    'Un pannello contiene al massimo tre blocchi.',
  ],
  'Click to write a note': [
    'Cliquer pour écrire une note',
    'Klicken, um eine Notiz zu schreiben',
    'Cliccare per scrivere una nota',
  ],
  'Markdown: # title, **bold**, - list, - [ ] task': [
    'Markdown : # titre, **gras**, - liste, - [ ] tâche',
    'Markdown: # Titel, **fett**, - Liste, - [ ] Aufgabe',
    'Markdown: # titolo, **grassetto**, - elenco, - [ ] compito',
  ],
  'Edit interface': ['Modifier l’interface', 'Oberfläche bearbeiten', 'Modifica l’interfaccia'],
  'Time scale': ['Échelle de temps', 'Zeitskala', 'Scala dei tempi'],
  'Width': ['Largeur', 'Breite', 'Larghezza'],
  'Columns can be resized by dragging their border in the header.': [
    'Les colonnes se redimensionnent en tirant sur leur bordure, dans l’en-tête.',
    'Die Spalten lassen sich ändern, indem man ihren Rand im Kopfbereich zieht.',
    'Le colonne si ridimensionano trascinando il loro bordo nell’intestazione.',
  ],
  'Preview and print…': ['Aperçu et impression…', 'Vorschau und Druck…', 'Anteprima e stampa…'],
  'Shortcuts': ['Raccourcis', 'Tastenkürzel', 'Scorciatoie'],
  'About': ['À propos', 'Über', 'Informazioni'],
  'Undo': ['Annuler', 'Rückgängig', 'Annulla'],
  'Redo': ['Rétablir', 'Wiederholen', 'Ripeti'],
  'Background': ['Fond', 'Hintergrund', 'Sfondo'],
  'Background color': ['Couleur de fond', 'Hintergrundfarbe', 'Colore dello sfondo'],
  'Reset to white': ['Remettre en blanc', 'Auf Weiss zurücksetzen', 'Ripristina il bianco'],
  'Keyboard shortcuts': ['Raccourcis clavier', 'Tastenkürzel', 'Scorciatoie da tastiera'],
  'About Picasso': ['À propos de Picasso', 'Über Picasso', 'Informazioni su Picasso'],
  'Version': ['Version', 'Version', 'Versione'],
  'Licence': ['Licence', 'Lizenz', 'Licenza'],
  // À propos's three sentences about the app itself. The languages' own
  // names are NOT rows here — they live in `LOCALE_CHOICES` above, because a
  // language's name is written in its own language and the picker must show
  // all three words whatever the interface speaks.
  'Language': ['Langue', 'Sprache', 'Lingua'],
  'Interface language': ['Langue de l’interface', 'Sprache der Oberfläche', 'Lingua dell’interfaccia'],
  'The choice stays on this computer and never enters the planning.': [
    'Le choix reste sur cet ordinateur et n’entre jamais dans le planning.',
    'Die Wahl bleibt auf diesem Computer und gelangt nie in die Planung.',
    'La scelta resta su questo computer e non entra mai nel programma.',
  ],
  'Check for updates when a file opens': [
    'Vérifier les mises à jour à l’ouverture',
    'Beim Öffnen einer Datei nach Updates suchen',
    'Cercare aggiornamenti all’apertura',
  ],
  'When a picasso opens, it contacts an encrypted relay to find out whether others have the same file open. The relay sees a name derived from the file’s identity and encrypted data, never the planning. Nothing a colleague sends is applied until you agree.': [
    'À l’ouverture, un picasso contacte un relais chiffré pour savoir si d’autres ont le même fichier ouvert. Le relais voit un nom dérivé de l’identité du fichier et des données chiffrées, jamais le planning. Rien de ce qu’un collègue envoie n’est appliqué sans votre accord.',
    'Beim Öffnen kontaktiert ein Picasso ein verschlüsseltes Relais, um zu erfahren, ob andere dieselbe Datei offen haben. Das Relais sieht einen aus der Identität der Datei abgeleiteten Namen und verschlüsselte Daten, nie die Planung. Nichts, was jemand anderes sendet, wird ohne Ihre Zustimmung übernommen.',
    'All’apertura, un picasso contatta un relay cifrato per sapere se altri hanno lo stesso file aperto. Il relay vede un nome derivato dall’identità del file e dati cifrati, mai il programma. Nulla di ciò che invia un collega viene applicato senza il suo consenso.',
  ],
  'Local relay: connecting…': [
    'Relais local : connexion…',
    'Lokales Relais: Verbindung…',
    'Relay locale: connessione…',
  ],
  'Local relay: connected': ['Relais local : connecté', 'Lokales Relais: verbunden', 'Relay locale: connesso'],
  'Local relay: unreachable': [
    'Relais local : injoignable',
    'Lokales Relais: nicht erreichbar',
    'Relay locale: non raggiungibile',
  ],
  'Live collaboration unreachable': [
    'Collaboration en direct injoignable',
    'Zusammenarbeit in Echtzeit nicht erreichbar',
    'Collaborazione in diretta non raggiungibile',
  ],
  'Guest': ['Invité', 'Gast', 'Ospite'],
  'Who is here': ['Qui est là', 'Wer ist da', 'Chi c’è'],
  'you': ['vous', 'Sie', 'tu'],
  'tab in the background': ['onglet en arrière-plan', 'Tab im Hintergrund', 'scheda in secondo piano'],
  'Disconnected — your changes will go out on return': [
    'Déconnecté — vos modifications partiront au retour',
    'Getrennt — Ihre Änderungen werden bei der Rückkehr gesendet',
    'Disconnesso — le modifiche partiranno al ritorno',
  ],
  'Someone here has a newer Picasso: update yours to work together': [
    'Quelqu’un a un Picasso plus récent : mettez le vôtre à jour pour travailler ensemble',
    'Jemand hier hat einen neueren Picasso: aktualisieren Sie Ihren, um zusammenzuarbeiten',
    'Qualcuno qui ha un Picasso più recente: aggiornare il proprio per lavorare insieme',
  ],
  'Someone here has an older Picasso: they must update to work together': [
    'Quelqu’un a un Picasso plus ancien : cette personne doit le mettre à jour pour travailler ensemble',
    'Jemand hier hat einen älteren Picasso: diese Person muss aktualisieren, um zusammenzuarbeiten',
    'Qualcuno qui ha un Picasso più vecchio: deve aggiornarlo per lavorare insieme',
  ],
  'The Picasso site': ['Le site de Picasso', 'Die Picasso-Website', 'Il sito di Picasso'],
  'Built from Bento': ['Construit à partir de Bento', 'Aufgebaut auf Bento', 'Costruito a partire da Bento'],
  'Next or previous cell of a header row': [
    'Cellule suivante ou précédente d’une ligne d’en-tête',
    'Nächste oder vorherige Zelle einer Kopfzeile',
    'Cella successiva o precedente di una riga d’intestazione',
  ],
  'Not available yet': ['Pas encore disponible', 'Noch nicht verfügbar', 'Non ancora disponibile'],
  'All hours on one sheet': [
    'Toutes les heures sur une feuille',
    'Alle Stunden auf einem Blatt',
    'Tutte le ore su un foglio',
  ],
  'All days on one sheet': [
    'Tous les jours sur une feuille',
    'Alle Tage auf einem Blatt',
    'Tutti i giorni su un foglio',
  ],
  'Orientation': ['Orientation', 'Ausrichtung', 'Orientamento'],
  'Header': ['En-tête', 'Kopfzeile', 'Intestazione'],
  'Footer': ['Pied de page', 'Fusszeile', 'Piè di pagina'],
  'Leave the preview first': [
    "Quittez d'abord l'aperçu",
    'Verlassen Sie zuerst die Vorschau',
    'Uscire prima dall’anteprima',
  ],
  '1 sheet · scale {percent} %': [
    '1 feuille · échelle {percent} %',
    '1 Blatt · Massstab {percent} %',
    '1 foglio · scala {percent}%',
  ],
  '{n} sheets: {days} days · scale {percent} %': [
    '{n} feuilles : {days} jours · échelle {percent} %',
    '{n} Blätter: {days} Tage · Massstab {percent} %',
    '{n} fogli: {days} giorni · scala {percent}%',
  ],
  'Below 50 % the text prints very small': [
    'Sous 50 %, le texte s’imprime très petit',
    'Unter 50 % wird der Text sehr klein gedruckt',
    'Sotto il 50% il testo si stampa molto piccolo',
  ],
  'If the printer has no {size} paper, the browser will scale the sheet to what is loaded': [
    'Si l’imprimante n’a pas de papier {size}, le navigateur mettra la feuille à l’échelle de celui qui est chargé',
    'Wenn der Drucker kein Papier im Format {size} hat, skaliert der Browser das Blatt auf das eingelegte Format',
    'Se la stampante non ha carta {size}, il browser adatterà il foglio al formato caricato',
  ],
  'Scale of the days': ['Échelle des jours', 'Massstab der Tage', 'Scala dei giorni'],
  'Annexe': ['Annexe', 'Anhang', 'Allegato'],
  'Close the preview': ['Fermer l’aperçu', 'Vorschau schliessen', 'Chiudi l’anteprima'],
  'Annexe sheet at the end for the legend and the comments': [
    'Feuille d’annexe à la fin pour légende et commentaire',
    'Anhangblatt am Ende für Legende und Kommentar',
    'Foglio allegato alla fine per legenda e commento',
  ],
  'Nothing to print yet': ['Rien à imprimer pour l’instant', 'Noch nichts zu drucken', 'Ancora niente da stampare'],
  'Add an annexe sheet': ['Ajouter une feuille d’annexe', 'Anhangblatt hinzufügen', 'Aggiungi un foglio allegato'],
  'Remove the annexe sheet': ['Retirer la feuille d’annexe', 'Anhangblatt entfernen', 'Rimuovi il foglio allegato'],
  'Click to edit': ['Cliquer pour modifier', 'Klicken zum Bearbeiten', 'Cliccare per modificare'],
  'Edit this field': ['Modifier ce champ', 'Dieses Feld bearbeiten', 'Modifica questo campo'],
  'Text, or a field such as {title}': [
    'Texte, ou un champ comme {title}',
    'Text oder ein Feld wie {title}',
    'Testo, o un campo come {title}',
  ],
  'Bold': ['Gras', 'Fett', 'Grassetto'],
  'Italic': ['Italique', 'Kursiv', 'Corsivo'],
  'Underline': ['Souligné', 'Unterstrichen', 'Sottolineato'],
  'Colour': ['Couleur', 'Farbe', 'Colore'],
  'Space between this band and the planning, in millimetres': [
    'Espace entre ce bandeau et le planning, en millimètres',
    'Abstand zwischen diesem Band und der Planung, in Millimetern',
    'Spazio tra questa fascia e il programma, in millimetri',
  ],
  'Fields': ['Champs', 'Felder', 'Campi'],
  'Fields you can write in a header or a footer': [
    'Champs à écrire dans un en-tête ou un pied de page',
    'Felder, die Sie in eine Kopf- oder Fusszeile schreiben können',
    'Campi da scrivere in un’intestazione o in un piè di pagina',
  ],
  'the picasso’s title': ['le titre du picasso', 'der Titel des Picassos', 'il titolo del picasso'],
  'the date of printing': ['la date d’impression', 'das Datum des Drucks', 'la data di stampa'],
  'this sheet’s number': ['le numéro de cette feuille', 'die Nummer dieses Blattes', 'il numero di questo foglio'],
  'how many sheets there are': ['le nombre de feuilles', 'die Anzahl der Blätter', 'il numero di fogli'],
  'sheet x / y': ['feuille x / y', 'Blatt x / y', 'foglio x / y'],
  'what the sheets show of the picasso': [
    'ce que les feuilles montrent du picasso',
    'was die Blätter vom Picasso zeigen',
    'ciò che i fogli mostrano del picasso',
  ],
  'Click a field on a sheet to write in it and set its type.': [
    'Cliquez un champ sur une feuille pour y écrire et choisir sa police.',
    'Klicken Sie ein Feld auf einem Blatt an, um hineinzuschreiben und seine Schrift zu wählen.',
    'Cliccare un campo su un foglio per scrivervi e scegliere il suo carattere.',
  ],
  'Opens the preview and the print dialog': [
    'Ouvre l’aperçu et la fenêtre d’impression',
    'Öffnet die Vorschau und das Druckfenster',
    'Apre l’anteprima e la finestra di stampa',
  ],
  '1 sheet showing {days} days of the picasso': [
    '1 feuille affichant {days} jours du picasso',
    '1 Blatt mit {days} Tagen des Picassos',
    '1 foglio che mostra {days} giorni del picasso',
  ],
  '{n} sheets showing {days} days of the picasso': [
    '{n} feuilles affichant {days} jours du picasso',
    '{n} Blätter mit {days} Tagen des Picassos',
    '{n} fogli che mostrano {days} giorni del picasso',
  ],
  'Typeface': ['Police', 'Schrift', 'Carattere'],
  'Sans serif': ['Sans empattement', 'Ohne Serifen', 'Senza grazie'],
  'Serif': ['Avec empattement', 'Mit Serifen', 'Con grazie'],
  'Monospace': ['Chasse fixe', 'Feste Zeichenbreite', 'Larghezza fissa'],
  'Left': ['Gauche', 'Links', 'Sinistra'],
  'Camp title': ['Titre du picasso', 'Titel des Picassos', 'Titolo del picasso'],
  'Date of printing': ['Date d’impression', 'Datum des Drucks', 'Data di stampa'],
  'Sheet x / y': ['Feuille x / y', 'Blatt x / y', 'Foglio x / y'],
  'What the sheets show': ['Ce que montrent les feuilles', 'Was die Blätter zeigen', 'Ciò che mostrano i fogli'],
  'Size in points': ['Taille en points', 'Grösse in Punkt', 'Dimensione in punti'],
  'Not printed': ['Blocs non imprimés', 'Nicht gedruckte Blöcke', 'Blocchi non stampati'],
  'Everything prints': ['Tout s’imprime', 'Alles wird gedruckt', 'Tutto viene stampato'],
  'Fit': ['Ajuster', 'Anpassen', 'Adatta'],
  'Print…': ['Imprimer…', 'Drucken…', 'Stampa…'],
  'Fit the sheets to the height of the view': [
    'Ajuster les feuilles à la hauteur de la vue',
    'Die Blätter an die Höhe der Ansicht anpassen',
    'Adattare i fogli all’altezza della vista',
  ],
  'sheet {x} / {y}': ['feuille {x} / {y}', 'Blatt {x} / {y}', 'foglio {x} / {y}'],
  'Print settings': ['Réglages d’impression', 'Druckeinstellungen', 'Impostazioni di stampa'],
  'Paper': ['Papier', 'Papier', 'Carta'],
  'Size': ['Format', 'Format', 'Formato'],
  'Scale': ['Échelle', 'Massstab', 'Scala'],
  'Margins': ['Marges', 'Ränder', 'Margini'],
  'Top': ['Haut', 'Oben', 'Alto'],
  'Right': ['Droite', 'Rechts', 'Destra'],
  'Bottom': ['Bas', 'Unten', 'Basso'],
  'Header and footer': ['En-tête et pied de page', 'Kopf- und Fusszeile', 'Intestazione e piè di pagina'],
  'Centre': ['Centre', 'Mitte', 'Centro'],
  'Under {mm} mm a printer may cut the edge of the grid': [
    'Sous {mm} mm, une imprimante peut couper le bord de la grille',
    'Unter {mm} mm kann ein Drucker den Rand des Rasters abschneiden',
    'Sotto {mm} mm una stampante può tagliare il bordo della griglia',
  ],
  'The browser also prints its own header and footer, with the file’s path, unless you turn them off in the print dialog. To make a PDF, choose « Save as PDF » there.': [
    'Le navigateur imprime aussi son propre en-tête et pied de page, avec le chemin du fichier, sauf si vous les désactivez dans la fenêtre d’impression. Pour faire un PDF, choisissez « Enregistrer au format PDF » dans cette fenêtre.',
    'Der Browser druckt auch seine eigene Kopf- und Fusszeile mit dem Pfad der Datei, sofern Sie sie im Druckfenster nicht abschalten. Für ein PDF wählen Sie dort „Als PDF speichern“.',
    'Il browser stampa anche la propria intestazione e il proprio piè di pagina, con il percorso del file, a meno che non vengano disattivati nella finestra di stampa. Per fare un PDF, scegliere «Salva come PDF» in quella finestra.',
  ],
  'Portrait': ['Portrait', 'Hochformat', 'Verticale'],
  'Landscape': ['Paysage', 'Querformat', 'Orizzontale'],
  'Paper size': ['Format du papier', 'Papierformat', 'Formato della carta'],
  'On every sheet': ['Sur chaque feuille', 'Auf jedem Blatt', 'Su ogni foglio'],
  'On the first sheet only': [
    'Sur la première feuille seulement',
    'Nur auf dem ersten Blatt',
    'Solo sul primo foglio',
  ],
  'Remove from the paper': ['Retirer du papier', 'Vom Papier entfernen', 'Togli dalla carta'],
  'On every row of sheets': ['Sur chaque rangée de feuilles', 'Auf jeder Blattreihe', 'Su ogni fila di fogli'],
  'At the top of the day only': [
    'En haut de la journée seulement',
    'Nur zuoberst bei jedem Tag',
    'Solo in cima alla giornata',
  ],
  'On the first sheet of a row only': [
    'Sur la première feuille d’une rangée seulement',
    'Nur auf dem ersten Blatt einer Reihe',
    'Solo sul primo foglio di una fila',
  ],
  'On both edges of every sheet': [
    'Sur les deux bords de chaque feuille',
    'An beiden Rändern jedes Blattes',
    'Su entrambi i bordi di ogni foglio',
  ],
  'Worked out from the sheet: turn off a fit to set it by hand': [
    'Calculée d’après la feuille : désactivez un ajustement pour la fixer à la main',
    'Aus dem Blatt berechnet: Schalten Sie eine Anpassung ab, um ihn von Hand zu setzen',
    'Calcolata in base al foglio: disattivare un adattamento per fissarla a mano',
  ],
  'Select an activity first': [
    'Sélectionnez d’abord une activité',
    'Wählen Sie zuerst eine Aktivität aus',
    'Selezionare prima un’attività',
  ],
  'Keyboard': ['Clavier', 'Tastatur', 'Tastiera'],
  'Cards': ['Fiches', 'Karten', 'Schede'],
  'Validate the card': ['Valider la fiche', 'Karte bestätigen', 'Conferma la scheda'],
  'Validate and open the next item': [
    'Valider et ouvrir l’élément suivant',
    'Bestätigen und das nächste Element öffnen',
    'Conferma e apri l’elemento successivo',
  ],
  'Validate and open the previous item': [
    'Valider et ouvrir l’élément précédent',
    'Bestätigen und das vorherige Element öffnen',
    'Conferma e apri l’elemento precedente',
  ],
  'Line break in an annotation': [
    'Retour à la ligne dans une annotation',
    'Zeilenumbruch in einer Anmerkung',
    'A capo in un’annotazione',
  ],
  'Abandon the card': ['Abandonner la fiche', 'Karte verwerfen', 'Abbandona la scheda'],
  'Move an activity': ['Déplacer une activité', 'Eine Aktivität verschieben', 'Spostare un’attività'],
  'Resize an activity': [
    'Redimensionner une activité',
    'Grösse einer Aktivität ändern',
    'Ridimensionare un’attività',
  ],
  'Copy an activity': ['Copier une activité', 'Eine Aktivität kopieren', 'Copiare un’attività'],
  'Walk the selection': ['Parcourir la sélection', 'Die Auswahl durchlaufen', 'Percorrere la selezione'],
  'Extend the selection': ['Étendre la sélection', 'Die Auswahl erweitern', 'Estendere la selezione'],
  'Give up the gesture': ['Abandonner le geste', 'Die Geste abbrechen', 'Abbandonare il gesto'],

  // ── Mettre à jour (tranche « nouveau picasso, identité, mettre à jour »,
  // ticket 07). Une version, un fichier de secours et une page de
  // nouveautés : rien de tout cela n'entre dans un planning.
  'Update…': ['Mettre à jour…', 'Aktualisieren…', 'Aggiorna…'],
  'Picasso {version} is available': [
    'Picasso {version} est disponible',
    'Picasso {version} ist verfügbar',
    'Picasso {version} è disponibile',
  ],
  'What’s new': ['Nouveautés', 'Neuerungen', 'Novità'],
  'Update': ['Mettre à jour', 'Aktualisieren', 'Aggiorna'],
  'Later': ['Plus tard', 'Später', 'Più tardi'],
  'Picasso {version} is up to date': [
    'Picasso {version} est à jour',
    'Picasso {version} ist aktuell',
    'Picasso {version} è aggiornato',
  ],
  'Could not check for updates: {error}': [
    'Impossible de vérifier les mises à jour : {error}',
    'Suche nach Updates nicht möglich: {error}',
    'Impossibile verificare gli aggiornamenti: {error}',
  ],
  'Could not update: {error}': [
    'Impossible de mettre à jour : {error}',
    'Aktualisieren nicht möglich: {error}',
    'Impossibile aggiornare: {error}',
  ],
  'Not updated — the file was changed on disk by another program': [
    'Pas de mise à jour — le fichier a été modifié sur le disque par un autre programme',
    'Kein Update — die Datei wurde auf der Festplatte von einem anderen Programm geändert',
    'Nessun aggiornamento — il file è stato modificato sul disco da un altro programma',
  ],
  'The new version was written. Open that file to use it — this window is still the old one.': [
    'La nouvelle version a été écrite. Ouvrez ce fichier pour l’utiliser — cette fenêtre est encore l’ancienne.',
    'Die neue Version wurde geschrieben. Öffnen Sie diese Datei, um sie zu benutzen — dieses Fenster ist noch das alte.',
    'La nuova versione è stata scritta. Aprire quel file per usarla — questa finestra è ancora la vecchia.',
  ],
  'This picasso was written by a newer version of Picasso. It opens and nothing is lost, but this version may not show everything.': [
    'Ce picasso a été écrit par une version plus récente de Picasso. Il s’ouvre et rien n’est perdu, mais cette version n’affiche peut-être pas tout.',
    'Dieser Picasso wurde von einer neueren Version von Picasso geschrieben. Er öffnet sich und nichts geht verloren, aber diese Version zeigt vielleicht nicht alles.',
    'Questo picasso è stato scritto da una versione più recente di Picasso. Si apre e nulla va perso, ma questa versione forse non mostra tutto.',
  ],
  'Update Picasso': ['Mettre à jour Picasso', 'Picasso aktualisieren', 'Aggiornare Picasso'],
  'Picasso {version} is available. This file is running Picasso {running}.': [
    'Picasso {version} est disponible. Ce fichier utilise Picasso {running}.',
    'Picasso {version} ist verfügbar. Diese Datei verwendet Picasso {running}.',
    'Picasso {version} è disponibile. Questo file usa Picasso {running}.',
  ],
  'A copy of this file as it is now is written beside it, named “{backup}”. Then the file itself is rewritten and this page reloads into the new version, with your planning open.': [
    'Une copie de ce fichier tel qu’il est maintenant est écrite à côté de lui, sous le nom « {backup} ». Puis le fichier lui-même est réécrit et cette page se recharge dans la nouvelle version, avec votre planning ouvert.',
    'Eine Kopie dieser Datei, so wie sie jetzt ist, wird daneben geschrieben, unter dem Namen „{backup}“. Dann wird die Datei selbst neu geschrieben und diese Seite lädt die neue Version, mit Ihrer geöffneten Planung.',
    'Una copia di questo file com’è ora viene scritta accanto a esso, con il nome «{backup}». Poi il file stesso viene riscritto e questa pagina si ricarica nella nuova versione, con il programma aperto.',
  ],
  'Your browser will ask where to write the new version. Point it at the file you have open to replace it, and open that file again afterwards.': [
    'Votre navigateur va demander où écrire la nouvelle version. Désignez le fichier que vous avez ouvert pour le remplacer, puis rouvrez-le.',
    'Ihr Browser wird fragen, wohin die neue Version geschrieben werden soll. Zeigen Sie auf die geöffnete Datei, um sie zu ersetzen, und öffnen Sie diese Datei danach erneut.',
    'Il browser chiederà dove scrivere la nuova versione. Indicare il file aperto per sostituirlo, poi riaprirlo.',
  ],
  'Updating will also write your unsaved changes to the file.': [
    'Mettre à jour écrira aussi vos modifications non enregistrées dans le fichier.',
    'Das Aktualisieren schreibt auch Ihre nicht gespeicherten Änderungen in die Datei.',
    'L’aggiornamento scriverà nel file anche le modifiche non salvate.',
  ],
  // the same write, but the work on screen is a copy's and the file is the
  // original's — said at integration, when tickets 05 and 07 met
  'The changes on screen belong to a copy that has no file of its own yet. Updating would write them into this file — the original. Save the copy first.': [
    'Les modifications à l’écran appartiennent à une copie qui n’a pas encore de fichier. Mettre à jour les écrirait dans ce fichier — l’original. Enregistrez d’abord la copie.',
    'Die Änderungen auf dem Bildschirm gehören zu einer Kopie, die noch keine eigene Datei hat. Das Aktualisieren würde sie in diese Datei schreiben — das Original. Speichern Sie zuerst die Kopie.',
    'Le modifiche sullo schermo appartengono a una copia che non ha ancora un file proprio. L’aggiornamento le scriverebbe in questo file — l’originale. Salvare prima la copia.',
  ],
  'Update this file': ['Mettre à jour ce fichier', 'Diese Datei aktualisieren', 'Aggiorna questo file'],
  'Download the new version': [
    'Télécharger la nouvelle version',
    'Die neue Version herunterladen',
    'Scarica la nuova versione',
  ],
  'Update cancelled — nothing was written': [
    'Mise à jour annulée — rien n’a été écrit',
    'Aktualisierung abgebrochen — nichts wurde geschrieben',
    'Aggiornamento annullato — non è stato scritto nulla',
  ],

  // « Nouveau picasso… », de la question sur le travail non enregistré
  // jusqu'au navigateur qui n'a pas de sélecteur de fichier (tranche 11,
  // ticket 03).
  'Save before leaving this planning?': [
    'Enregistrer avant de quitter ce planning ?',
    'Vor dem Verlassen dieser Planung speichern?',
    'Salvare prima di lasciare questo programma?',
  ],
  'This planning has changes that are not in its file. A new planning takes its place on screen.': [
    'Ce planning a des modifications qui ne sont pas dans son fichier. Un nouveau planning va prendre sa place à l’écran.',
    'Diese Planung hat Änderungen, die nicht in ihrer Datei sind. Eine neue Planung nimmt ihren Platz auf dem Bildschirm ein.',
    'Questo programma ha modifiche che non sono nel suo file. Un nuovo programma prenderà il suo posto sullo schermo.',
  ],
  'Continue without saving': ['Continuer sans enregistrer', 'Ohne Speichern fortfahren', 'Continuare senza salvare'],
  'Create…': ['Créer…', 'Erstellen…', 'Crea…'],
  'Bring over from this planning': [
    'Reprendre de ce planning',
    'Aus dieser Planung übernehmen',
    'Riprendi da questo programma',
  ],
  // « Éditer une copie… » (ticket 04): the dialog's heading, and its one box
  'Edit a copy': ['Éditer une copie', 'Eine Kopie bearbeiten', 'Modifica una copia'],
  // the box clears `activities` AND `annotations` (one planning's whole
  // board), so both languages say « the planning » and not « the activities »
  'Empty the board': ['Vider le planning', 'Die Planung leeren', 'Svuota il programma'],
  'Field definitions': ['Définitions des champs', 'Felddefinitionen', 'Definizioni dei campi'],
  // the glossary's word (CONTEXT.md), beside the older 'Columns' the header's
  // own menu still says
  'Tracks': ['Pistes', 'Spuren', 'Piste'],
  'A planning needs a name.': [
    'Un planning a besoin d’un nom.',
    'Eine Planung braucht einen Namen.',
    'Un programma ha bisogno di un nome.',
  ],
  'That is not a date.': ['Ce n’est pas une date.', 'Das ist kein Datum.', 'Non è una data.'],
  'A planning needs at least one day.': [
    'Un planning a besoin d’au moins un jour.',
    'Eine Planung braucht mindestens einen Tag.',
    'Un programma ha bisogno di almeno un giorno.',
  ],
  'We recommend a Chromium browser for better file handling': [
    'Nous recommandons un navigateur Chromium pour une meilleure gestion des fichiers',
    'Wir empfehlen einen Chromium-Browser für einen besseren Umgang mit Dateien',
    'Consigliamo un browser Chromium per una migliore gestione dei file',
  ],
  'Learn more': ['En savoir plus', 'Mehr erfahren', 'Saperne di più'],
}

/** The table the kernel is handed at boot (picasso/src/i18n.ts), in the shape
 *  `registerI18n` wants. Deliberately untyped from here: this file imports
 *  nothing, so that a catalogue stays plain data and the compiler can keep
 *  checking the model's project without a DOM. The call site is what holds it
 *  to `PackedCatalogs`. */
export const PACKED = { locales: LOCALES, table: TABLE }

/** One language's catalogue, materialised from its column. The app never calls
 *  this — the kernel reads the table itself, which is the whole point of the
 *  shape — but a test and the release factory's page generator both want a
 *  plain map. An absent cell and a `0` are the same thing here as everywhere:
 *  no translation, so the key is left out and `t()` falls back to English. */
export function catalogue(code: (typeof LOCALES)[number]): Record<string, string> {
  const column = LOCALES.indexOf(code)
  const out: Record<string, string> = {}
  for (const [key, row] of Object.entries(TABLE)) {
    const cell = row[column]
    if (typeof cell === 'string' && cell !== '') out[key] = cell
  }
  return out
}
