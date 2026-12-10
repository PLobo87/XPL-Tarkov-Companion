'use strict';
const xplWork=[
 ['start','Erster Start & Anleitung','Einrichtung öffnen · Wizard testen',[
 ['auto',3,'Beim ersten Öffnen automatisch begrüßen und die lokale Arbeitsweise erklären'],
 ['fresh',2,'Neuinstallation mit leerem Profil bis zum ersten gespeicherten Abgleich prüfen'],
 ['consent',3,'Vor der ersten Aufnahme verständlich erklären, wann der Leser aktiv ist, und die Auswahl anwenden'],
 ['mode',3,'PvE, PvP oder Saison im Assistenten anzeigen und das passende Profil wählen lassen'],
 ['portrait',3,'Optionalen Outfit-Abgleich im ersten Durchlauf anbieten'],
 ['gear',3,'Inventar erklären und manuelles Scrollen vom Relay-Lauf unterscheiden'],
 ['quest',3,'Aufgabenreiter und Abbruchmöglichkeiten erklären'],
 ['hide',3,'Hideout-Stationen und den Weg zur Fundliste erklären'],
 ['later',3,'Zurück, später einrichten und erneut öffnen ermöglichen'],
 ['resume',3,'Unterbrochene Einrichtung am letzten Schritt fortsetzen'],
 ['checks',2,'Nach jedem echten Scan im Assistenten Erfolg, fehlende Daten und Wiederholen anbieten'],
 ['preview',3,'Alle sechs Schritte mit Beispielen ohne Änderungen am Spielprofil durchspielen']]],
 ['sync','Abgleich & Hintergrund','Sync · Kopfzeile',[
 ['power',3,'Einen gemeinsamen Schalter für die lokale Bilderkennung einbauen'],
 ['signal',3,'Bereit, aktiv, pausiert und fehlendes Signal im Kopfbereich unterscheiden'],
 ['paths',3,'Charakter, Inventar, Aufgaben und Hideout direkt anwählbar machen'],
 ['buttons',3,'Start, laufenden Abgleich und Abbrechen in allen vier Bereichen einheitlich hervorheben'],
 ['inventory',3,'Inventar lokal per Relay durchscrollen und den Bestand übernehmen'],
 ['tasks',3,'Story, Side und Operational automatisch durchgehen'],
 ['progress',2,'Unsichere Prozentwerte im nächsten echten Aufgabenlauf am Balken gegenprüfen'],
 ['hideout',2,'Stationsstufen mit echten Vorräten abgleichen und fehlende Materialien prüfen'],
 ['stop',2,'Pause während aktiver Durchläufe und Abbruch durch Maus, Escape und Fokuswechsel live prüfen'],
 ['local',3,'Abgleich lokal mit Bildschirmbildern ohne ChatGPT und ohne Spielzugriff ausführen']]],
 ['drone','Drohne & Ein-Monitor-Bedienung','Desktop-Drohne · F9',[
 ['float',3,'Schwebendes Fenster verschieben und das Menü per Klick oder F9 öffnen'],
 ['model',3,'Dreidimensionale Drohne mit Rotoren und leuchtender Linse animieren'],
 ['fly',3,'Flug an den aktiven lokalen Leser koppeln'],
 ['park',3,'Bei Pause oder fehlendem Signal die Rotoren anhalten und die Drohne absetzen'],
 ['ground',2,'Abgestellte Drohne mit Bodenkontakt, Schatten und Landebewegung ausarbeiten'],
 ['state',2,'An der Drohne Warten und laufenden Scan optisch unterscheiden'],
 ['raid',2,'Durchklickbarkeit, Umschalten und unbeabsichtigte Eingaben im Raid testen'],
 ['small',2,'Menü auf einem Bildschirm, an den Rändern und bei unterschiedlicher Skalierung prüfen']]],
 ['players','Spielprofile & Kleidung','Unter dem Logo · Sync → Charakter',[
 ['compact',3,'Aktuellen Modus dezent unter dem Logo platzieren'],
 ['cards',3,'Große Charakterkarten erst beim Öffnen des Wechslers zeigen'],
 ['split',3,'Eigene Bereiche für Lager, Aufgaben, Hideout, Logbuch und Bilder je Profil vorsehen'],
 ['season',3,'Gesperrte Saison darstellen und echte Saisonwechsel mit Archivierung vorbereiten'],
 ['detect',2,'PvE und PvP anhand sichtbarer Merkmale sicher unterscheiden und Profilwechsel vorschlagen'],
 ['fallback',3,'Statische Ersatzbilder für alle drei Charakterkarten bereitstellen'],
 ['capture',3,'Bei aktivierter Option die deutsche oder englische Profilauswahl lokal erkennen und nur die Figur ausschneiden'],
 ['verify',2,'Bildausschnitt mit der echten Figur, verschiedenen Auflösungen und Seitenverhältnissen prüfen'],
 ['change',2,'Nach Kleidungswechsel die neue Aufnahme prüfen und falsche Profilzuordnungen ausschließen'],
 ['german',2,'Deutsche Modusauswahl unterstützen'],
 ['custom',3,'Individuelle Kleidung und freigeschaltete Looks im Profil darstellen. Lokales Porträt oder automatischer Ausschnitt'],
 ['remove',3,'Outfit-Erkennung abschalten und gespeicherten Ausschnitt entfernen können']]],
 ['art','3D-Lager & Gestaltung','Lager · Dosen / Medizintaschen / Kisten',[
 ['tone',2,'Comicartige Platzhalter durch glaubwürdige Formen, Materialien und Gebrauchsspuren ersetzen'],
 ['cans',3,'Thunfisch und weitere Konserven mit Etiketten, Metalldeckel und Lasche darstellen'],
 ['stack',3,'Niedrige Dosen gleicher Sorte nach Bestand stapeln'],
 ['cms',3,'CMS-Taschen mit Gurtband, Griff und Reißverschluss nebeneinander aufstellen'],
 ['medicine',3,'Weitere Medizinartikel über die bisher sichtbaren drei Modelltypen hinaus abbilden'],
 ['food',3,'Verpackungen und Flaschen überarbeiten und Varianten deutlicher unterscheiden'],
 ['other',3,'Platzhalter für Material und Taschen durch individuelle Modelle ersetzen'],
 ['camera',3,'Nahansichten der beiden Regale und der Kisten per Knopfdruck anbieten'],
 ['counts',3,'Bei mehr Artikeln als Regalplätzen den Überlauf und die Gesamtmenge sichtbar machen'],
 ['fit',2,'Proportionen, Stapelhöhen, Beleuchtung und Überschneidungen bei voller Belegung prüfen']]],
 ['cases','Spezialbehälter & Inventar','Testlager · Volle Regale / Sammellager',[
 ['research',3,'Spielvorlagen für Medizin, Kühlung, Material und allgemeine Lagerung vergleichen'],
 ['med',3,'Medizinkoffer mit eigenen Beschlägen und Kennzeichnung ausarbeiten'],
 ['cold',3,'Kühltasche für Nahrung mit Stoff, Gurten und Deckel ausarbeiten'],
 ['junk',3,'Materialkiste mit eigener Form und Oberflächenstruktur ausarbeiten'],
 ['general',3,'Universalkoffer und Transportbox stärker voneinander unterscheiden'],
 ['small',3,'Geldkoffer, Dokumententasche und Sortierbox individuell modellieren'],
 ['long',3,'Neutrale geschlossene Langkoffer und weitere Lagerbehälter gestalterisch unterscheiden'],
 ['real',3,'Weitere erkannte Behälternamen aus dem Echtbestand den passenden Modellen zuordnen'],
 ['contents',3,'Für Proviant und Medizin den Inhalt beim Öffnen einer Kiste anzeigen'],
 ['loose',3,'Lose Vorräte, verpackte Artikel und gestapelte Mengen in der Kistenansicht unterscheiden'],
 ['scope',4,'Waffen- und Munitionsvielfalt nur als neutrale geschlossene Behälter. Keine Typbestimmung anhand von Markierungen']]],
 ['dev','Entwicklermodus & Tests','Lokal · Details → Testwerkzeuge',[
 ['dev',3,'Testfunktionen und persönliche Kontingentanzeige im Entwicklermodus bündeln'],
 ['quota',3,'Restkontingent, Rücksetzzeit und Aktualität anzeigen, ohne Zugangsdaten einzubetten'],
 ['board',3,'Auftrag nach Bereichen aufschlüsseln und Fortschritt lokal festhalten'],
 ['demo',3,'Testlager deutlich kennzeichnen und vom echten Bestand trennen'],
 ['pve',3,'PvE mit ersten Vorräten simulieren'],
 ['pvp',3,'PvP mit vollen Regalen simulieren'],
 ['empty',3,'Saisonstart mit leerem Lager simulieren'],
 ['collect',3,'Saison mit vielen Behältern simulieren'],
 ['spaces',3,'Wenig Platz, viel Platz und Überfüllung für jeden Modus getrennt simulieren'],
 ['reload',3,'Testauswahl nach F5 im selben Fenster und Profil erhalten'],
 ['isolate',2,'Echtbestand vor und nach jedem Testprofil vergleichen und zwischen den Modi wechseln'],
 ['rel',2,'Ersten Start im ausgelieferten Paket und auf einem zweiten Rechner testen']]]
];
const workEvidence={
 "start-fresh": "Die Simulation startet mit leerem Profil. Ein vollständiger Erststart mit neuem Installationspaket und sichtbarem Spiel steht aus.",
 "start-consent": "Bei leerem Notizbuch bleibt die Aufnahme pausiert. Der Assistent speichert die Auswahl erst beim Abschluss.",
 "start-resume": "Schritt, Modus und Auswahl bleiben pro Profil lokal erhalten. In PvE und PvP mit unterbrochener Einrichtung getestet.",
 "start-checks": "Die Schritte zeigen Datenstand, fehlende Ansichten und den Weg zum Wiederholen. Ergebnisse aus einem neuen echten Durchlauf prüfen.",
 "sync-buttons": "Vier Statuskarten mit direktem Sprung. Laufende Aktionen erhalten einen hervorgehobenen Stoppknopf.",
 "sync-progress": "Nach einem echten Aufgabenlauf alte und neue Prozentwerte mit dem sichtbaren Balken vergleichen.",
 "sync-hideout": "Im Spiel drei Stationen öffnen, Stufen überprüfen und mindestens eine fehlende Materialmenge mit dem Lager abgleichen.",
 "sync-stop": "In einem freiwillig gestarteten Durchlauf jeweils Pause, Escape, Mausbewegung und Fensterwechsel getrennt prüfen.",
 "drone-ground": "Die Drohne sinkt mit gebremster Bewegung ab. Der Bodenschatten verbreitert sich. Nach Neustart im Overlay prüfen.",
 "drone-state": "Türkis zeigt aktives Lesen, Gelb Bereitschaft. Beim Darüberfahren erscheint der Text. Desktop-Prüfung nach Neustart fehlt.",
 "drone-raid": "Im Raid bei geschlossenem Menü die Durchlässigkeit prüfen, dann mit F9 öffnen und schließen.",
 "drone-small": "Bei mehreren Windows-Skalierungen die vier Bildschirmecken und das automatische Schließen prüfen.",
 "players-season": "Getrennte Ordner je Saisonnummer. Der Wechsel zwischen zwei simulierten Saisons bewahrt das ältere Notizbuch. Keine Saison freigeschaltet.",
 "players-detect": "Vorschlag nur bei eindeutig markierter aktiver Karte. Die bloße Anzeige beider Karten reicht nicht. Live-Markierung noch unbestätigt.",
 "players-german": "Deutsche und englische Überschriften mit Testdaten geprüft. Die tatsächliche Schreibweise und Position im Spiel abgleichen.",
 "players-custom": "Eigenes Outfitbild aus JPG, PNG oder WebP als lokales Profilporträt. Optionaler automatischer Ausschnitt wird separat geprüft.",
 "players-verify": "Auf dem echten Monitor prüfen, ob der Bildausschnitt die Figur vollständig zeigt und Name und Level draußen bleiben.",
 "players-change": "Nach dem Umziehen Modusauswahl erneut öffnen und das Bild mit der bisherigen Aufnahme sowie dem anderen Profil vergleichen.",
 "art-tone": "Die Miniaturen haben Stoff, Metall, Papier und unterschiedliche Oberflächen. Letzte gestalterische Abnahme im Lager steht aus.",
 "art-medicine": "Neun zusätzliche medizinische Varianten ergänzen die drei bisherigen Modelle. Die Geometrie wurde ohne Spiel geprüft.",
 "art-food": "Dosen mit Fischmotiv und Metallringen, geriffelte Verschlüsse und zusätzliche Flaschenkonturen.",
 "art-other": "Elf Materialvarianten und vier Taschenformen belegen die Regale anhand der Stückliste. Nicht modellierte Artikel bleiben in der Liste.",
 "art-counts": "Im Raum stehen sichtbare Stücke und Gesamtmenge. Bei Überlauf verweist der Hinweis auf die Liste. Leeres Lager mitgetestet.",
 "art-fit": "Abmessungen, Stellplätze und Mengen sind rechnerisch geprüft. Beleuchtung und Perspektive in unterschiedlichen Fenstergrößen prüfen.",
 "cases-med": "Seitliche Markierungen, farbige Kanten und eigene Verschlüsse.",
 "cases-cold": "Isolierte Seitenfächer, Tragegurt und gepolsterter Deckel.",
 "cases-junk": "Verstärkte Ecken, eingelassene Griffe und Deckelrippen.",
 "cases-general": "Unterschiedliche Höhe und Tiefe, verstärkte Transportgriffe und seitliche Bänder.",
 "cases-small": "Trennfächer, flache Dokumentenklappe und Metallrahmen unterscheiden die drei Modelle.",
 "cases-long": "Längeres Gehäuse, flaches Profil und zusätzliche Schließen.",
 "cases-real": "Lokale Zuordnung deutscher und englischer Behälternamen. Unbekannte Bezeichnungen bleiben unverändert.",
 "cases-contents": "Klick auf eine Kiste öffnet den zugeordneten Bereich. Ohne separate Erfassung bleibt der echte Inhalt unbekannt.",
 "cases-loose": "Verpackungsart und Mengen werden in der Kiste dargestellt. Die Gruppierung ist eine Visualisierung.",
 "dev-spaces": "Für jeden Modus gibt es viel Platz, zwei freie Plätze und acht Stück Überlauf. Ein Testplatz entspricht einem Stück.",
 "dev-isolate": "Alle 13 simulierten Lagerstände lassen das Vergleichslager unverändert. Der Test mit mehreren echten Spielprofilen steht aus.",
 "dev-rel": "Für die Abnahme sind ein fertig gebautes Paket und ein zweiter Rechner erforderlich."
};
const workLabels=['Offen','Teilweise','Prüfen','Erledigt','Abgegrenzt'];
function workRows(){
 return xplWork.flatMap(([group,title,place,items])=>items.map(([id,base,label])=>({id:group+'-'+id,group,title,place,base,label})))
}
function openWork(){
 if(!isDev())return;
 const key='xpl.work.v1',rows=workRows(),d=document.createElement('dialog');
 let changes={};
 try{changes=JSON.parse(localStorage.getItem(key))||{}}catch{}
 const status=r=>r.base!==4&&[0,1,2,3].includes(changes[r.id])?changes[r.id]:r.base;
 d.id='worklist';d.setAttribute('aria-labelledby','workTitle');
 d.innerHTML=`<div class="workTop"><div><small>XPL  /  ENTWICKLUNG</small><h2 id="workTitle">Auftragsliste</h2></div><button id="workClose">Zurück</button></div>
 <div class="workFilters"><input type="search" placeholder="Aufgabe suchen" aria-label="Aufgabe suchen"><select aria-label="Bereich"><option value="">Alle Bereiche</option>${xplWork.map(([g,t])=>'<option value="'+g+'">'+t+'</option>').join('')}</select><select aria-label="Status"><option value="">Alle Status</option><option value="todo">Noch zu tun</option>${workLabels.map((s,i)=>'<option value="'+i+'">'+s+'</option>').join('')}</select></div>
 <div id="workCount" aria-live="polite"></div><progress></progress><div id="workBody"></div><footer>Projektweit in diesem Browser · Manuelle Änderungen bleiben lokal. Das Spielprofil bleibt unverändert.</footer>`;
 document.body.append(d);
 const find=d.querySelector('input'),[area,filter]=d.querySelectorAll('select'),body=d.querySelector('#workBody');
 function render(){
  const q=find.value.toLowerCase().trim(),included=rows.filter(r=>(!area.value||area.value===r.group)&&(!filter.value||(filter.value==='todo'?status(r)<3:String(status(r))===filter.value))&&[r.title,r.label,r.place,workEvidence[r.id]||''].join(' ').toLowerCase().includes(q));
  const counts=workLabels.map((_,i)=>rows.filter(r=>status(r)===i).length);
  d.querySelector('#workCount').textContent=included.length+' Treffer   ·   '+counts[3]+' von '+(rows.length-counts[4])+' erledigt   ·   '+counts[0]+' offen   ·   '+counts[1]+' teilweise   ·   '+counts[2]+' zu prüfen   ·   '+counts[4]+' abgegrenzt';
  const p=d.querySelector('progress');p.max=rows.length-counts[4];p.value=counts[3];
  body.innerHTML=xplWork.map(([g,t,place])=>{
   const list=included.filter(r=>r.group===g);if(!list.length)return '';
   return '<section><h3>'+t+'</h3><small>'+place+'</small>'+list.map(r=>`<div class="workRow" data-state="${status(r)}"><label><input type="checkbox" data-id="${r.id}" ${status(r)===3?'checked':''} ${r.base===4?'disabled':''}><span>${r.label}${workEvidence[r.id]?'<small class="evidence">'+workEvidence[r.id]+'</small>':''}</span></label>${r.base===4?'<span>Abgegrenzt</span>':'<select aria-label="Status für '+r.label+'" data-id="'+r.id+'">'+workLabels.slice(0,4).map((s,i)=>'<option value="'+i+'" '+(status(r)===i?'selected':'')+'>'+s+'</option>').join('')+'</select>'}</div>`).join('')+'</section>'
  }).join('')||'<p>Keine passenden Aufgaben.</p>'
 }
 body.onchange=e=>{
  const el=e.target,id=el.dataset.id,r=rows.find(x=>x.id===id);if(!r||r.base===4)return;
  const next=el.type==='checkbox'?(el.checked?3:r.base===3?0:r.base):Number(el.value);
  const updated={...changes,[id]:next};
  try{localStorage.setItem(key,JSON.stringify(updated));changes=updated}catch{d.querySelector('footer').textContent='Speichern fehlgeschlagen. Browser-Speicher prüfen.'}
  render();body.querySelector(el.tagName+'[data-id="'+id+'"]')?.focus({preventScroll:true})
 };
 for(const el of [find,area,filter])el.oninput=()=>{render();body.scrollTop=0};
 d.querySelector('#workClose').onclick=()=>d.close();d.onclose=()=>d.remove();render();d.showModal()
}

function openConcept(){
 if(!isDev()||document.getElementById('assistConcept'))return;
 const d=document.createElement('dialog');
 d.id='assistConcept';d.setAttribute('aria-labelledby','conceptTitle');
 d.innerHTML=`<div class="workTop"><div><small>ENTWURF · 10.12.2026</small><h2 id="conceptTitle">Wie viel Hilfe passt zu Tarkov?</h2></div><form method="dialog"><button autofocus>Zurück</button></form></div>
 <div class="ideaBody" tabindex="0">
 <p>Der Companion soll Handgriffe erleichtern und die Entscheidung beim Spieler lassen. Die folgenden Stufen sind Vorschläge. Hier wird nichts umgeschaltet.</p>
 <h3>Was Spieler unterschiedlich erleben</h3>
 <p>Manche wollen Hinweise selbst deuten und Orte entdecken. Andere verlieren den Faden, wenn sie zwischen Spiel und Wiki wechseln müssen. Die Diskussionen zeigen einzelne Erfahrungen und erlauben keine Aussage über die Mehrheit.</p>
 <h3>Drei freiwillige Stufen</h3>
 <dl><dt>Purist</dt><dd>Logbuch, eigene Notizen und selbst gesetzte Markierungen. Wer selbst suchen möchte, bekommt keine automatischen Fundorte oder Preishinweise.</dd>
 <dt>Companion</dt><dd>F9 erinnert an aktive Aufgaben und fehlende Mengen. Questbedarf kommt vor dem Hideout-Ausbau. Ein kurzer Hinweis auf die Restzeit kann beim Aufbruch helfen.</dd>
 <dt>Assistenz</dt><dd>Auf Wunsch Händlerpreise, Rubel pro Feld und gestufte Questtipps anzeigen. Erst einen Hinweis geben und den genauen Fundort erst auf Nachfrage zeigen.</dd></dl>
 <h3>Beispiel · Die Taschenuhr</h3>
 <p>Im Logbuch steht die eigene Notiz. Der Companion erinnert an den Machinery Key. Wer weitere Hilfe anfordert, sieht zunächst die alte Baustelle und danach den genauen Fundort.</p>
 <h3>Was wir testen wollen</h3>
 <ul><li>Ein Bildschirm oder zwei? F9 soll die kurze Antwort zeigen. Karte, Aufgaben und Lager öffnen die ausführliche Ansicht. Testen, welche Menüpunkte doppelt wirken.</li>
 <li>Eine Hand frei? Große Schaltflächen, frei belegbare Taste, reduzierte Bewegung und gut lesbare Schrift in jeder Stufe anbieten. Bedienhilfen unabhängig von Spieltipps halten.</li>
 <li>Loot bewerten? Einen Raid ohne Preisangaben und einen mit Preisen auf Abruf vergleichen. Danach fragen, was Spieler selbst gelernt haben und wann Hinweise gestört haben.</li>
 <li>Im ersten Durchlauf die Stufen erklären und einen späteren Wechsel ermöglichen. Offen bleibt, welche Vorauswahl die wenigsten unerwünschten Hinweise auslöst.</li></ul>
 <h3>Community und offene Prüfung</h3>
 <p>Vor einer Veröffentlichung die aktuellen offiziellen Spielregeln für Overlay, Bildschirmlesen und automatisierte Eingaben jeweils separat prüfen. Diese Diskussionen sind keine Freigabe.</p>
 <ul><li><a href="https://www.reddit.com/r/EscapefromTarkov/comments/14hhj96/" target="_blank" rel="noopener noreferrer">Quests ohne externe Hilfe lösen</a></li>
 <li><a href="https://www.reddit.com/r/EscapefromTarkov/comments/1w4knyc/discussion_imo_quests_are_badly_designed/" target="_blank" rel="noopener noreferrer">Questdesign und zweiter Monitor</a></li>
 <li><a href="https://www.reddit.com/r/EscapefromTarkov/comments/1s8iz3v/discussion_are_apps_like_rat_scanner_or_blitz/" target="_blank" rel="noopener noreferrer">Diskussion über RatScanner und Blitz</a></li></ul>
 </div>`;
 document.body.append(d);d.onclose=()=>d.remove();d.showModal();
}
