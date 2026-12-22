# Fish Atelier — Landing v5 "Carta"

La v4 "Ghiaccio" rifatta con i materiali approvati dal cliente: foto su velluto blu, polpi ad acquerello, gamberi a retino, post "Gambero", "Christmas" e "Paccheri". Stessa struttura, stile del brand.

## Sistema
- **Font:** Instrument Serif, tondo e corsivo, l'unica famiglia. Tondo maiuscolo per nomi ed etichette ("GAMBERO", "PREPARAZIONE:"), corsivo oro per le seconde voci ("dell'Atelier", "in un minuto").
- **Colori campionati dai post:** carta #EFEEDE, blu inchiostro #00314F, oro #8F7C4F (un filo più scuro del #9C8959 dei post, per leggerlo sulla carta), velluto #0A1A27 per le sezioni scure, che è il blu di fondo delle foto.
- **Trama:** carta con una trama puntinata leggerissima su tutta la pagina. Le fasce a retino tra le sezioni sono state tolte (20/11: niente puntini sugli elementi).
- **Pattern:** il marchio "La gamma *dell'Atelier*" con la barra blu sotto, come "i MENÙ dell'Atelier"; la scheda materia prima come il post "Gambero"; le tre voci del prezzo come il menù di Natale, con i polpi ad acquerello.

## Sezioni (1/12: il prodotto va al primo posto)
1. **Hero (buste in 3D, three.js):** giostra orizzontale delle buste che scorre con lo scroll e si ferma sui Gamberi sgusciati; la busta gira (retro con peso, minuti in padella, conservazione), si strappa e versa i gamberi nel piatto, che passa da vuoto a pronto con il fumo. Tooltip: si apre facilmente → 5–9 minuti in padella → nel piatto. Chiude con "i piatti *dell'Atelier*". Clic su una busta: apre la sua scheda; frecce < > per scorrere.
2. **I prodotti *dell'Atelier*** (le 17 referenze con scheda), 3. **Le ricette, *in video***, 4. **Le ricette *dell'Atelier*** (3×2), 5. **Tracciabilità**, 6. **Sostenibilità** con loghi dimostrativi, 7. **I valori** (Qualità, Gusto, Praticità), 8. **Buyer e form**, 9. **Footer.**
- Header: Prodotti · Video · Ricette — logo — Tracciabilità · Sostenibilità + "Prenota un assaggio".
- Materia prima e "Dal pack al piatto" sono nascoste (branch `backup/v5-con-materia`).

## Da validare
- Tracciabilità (origine, lavorazione, lotto) e certificazioni per la sostenibilità: testi segnaposto e loghi dimostrativi, servono i dati del cliente.
- "5–9 minuti in padella" viene dal riassunto della call; il post "Gambero" dice 5–8: allineare.
- Copy proposti da me: titolo hero "Piatti di mare da ristorante, in pochi minuti", "i piatti dell'Atelier", "Il prezzo in tre portate".
- Logo: il marchio verticale approvato (Fish_Atelier_-_Logo_CMYK). Per header scuro e footer ho fatto la versione in negativo (blu → carta, oro schiarito): da far vedere al cliente.
- I testi di gambero e polpo vengono dai materiali approvati; gli abbinamenti specie → referenze li ho dedotti dai nomi della gamma; −18 °C e 17 referenze sono da confermare.
- Manca ancora la foto "in padella" e il video: la tappa 2 usa l'acquerello, il video ha un segnaposto.
- **Dati per referenza (20/11):** la fascia unica "Conservazione / In padella / Referenze / Dal" è stata tolta: ogni card della gamma ha i suoi dati (conservazione, minuti in padella, formato). In padella 5–8 min per i gamberi viene dal post "Gambero"; per le altre referenze è "da definire". Si compilano in `tools/genera-index.py` (dizionario `PADELLA` e formati in `IN_GAMMA`).

## Home-4 (10/12, feedback del cliente)
- Generata da `tools/genera-home4.py`, JS in `src/home4.js`, CSS in `home-4/home-4.css`.
- Hero senza macchia: effetto scelto dal cliente "sipario + banco" (predefinito). Il selettore delle proposte è stato tolto; banco e ricetta restano solo con `?effetto=banco|ricetta`.
  - desktop: la hero resta ferma per un tratto, il titolo si apre ai lati, il fondo passa al blu e la busta cresce e si raddrizza; poi vola al primo posto del carosello (Gamberi sgusciati). Durante la discesa la foto della busta si trasforma con l'effetto acqua (lo stesso dell'Atelier) nel disegno della card, così all'arrivo non cambia di colpo. L'immagine d'arrivo è `assets/img/hero/3d/busta-card-gamberi.webp`, fotografata dalla card: se cambia lo stile delle card va rifatta. L'acqua sale dal basso (unica immersione; tolte "dal centro" e il pulsante). La variante con gli ingredienti al posto della busta è stata spostata su /home-5 l'11/12.
  - mobile (≤860px): niente sipario né zoom d’ingresso (la busta sale e compare); busta più piccola, sigillo accanto. Scorrendo la busta esce a sinistra dalla hero prima del testo, rientra da destra e si posa a destra del titolo "I prodotti" (il sopratitolo va a capo su "Experience"), esce a destra mentre passa il testo e rientra da destra all'altezza della prima card.
- Sigillo Top Quality (dai materiali del marchio) al posto dell'oblò; "Quality Seafood Experience" sopra i prodotti.
- Testi dal profilo di marca del cliente (Marca 2027, senza citare la fiera). Tracciabilità e sostenibilità: i dettagli arriveranno dal reparto qualità.
- Contatti di Comavicola senza modulo; footer con i dati e "Distribuito da Comavicola". P. IVA dal registro imprese, da confermare.


## Pagine (dall'11/12)
- `/` (index.html) = home-4: la scrive `tools/genera-home4.py` insieme a `home-4/index.html` (canonico di entrambe alla radice).
- `/home-1` = la prima home (prima stava alla radice), scritta da `tools/genera-index.py`, che salva anche `tools/fonte/home-originale.html`: da lì genera-home3/4/5 prendono le sezioni.
- `/home-2`, `/home-3` come prima.
- `/home-5` = la home-4 dell'11/12 con la variante "gamberi" della hero (pulsante Immersione: dal basso / gamberi → busta): `tools/genera-home5.py`, `src/home5.js`, `home-5/home-5.css`, ingredienti in `assets/img/hero/ingredienti/` e `tools/ingredienti-hero.json`.
- Backup prima dello spostamento: ramo `backup/prima-home5-11dic`.

## Retro delle fustelle e referenze aggiunte (17/12)
- `tools/retro-fustelle.json`: i testi del retro (titolo del box + testo) per le 30 referenze della lista del cliente, IN ATTESA DI APPROVAZIONE, e le 14 referenze che non avevano una busta sul sito. Li usa solo `genera-home4.py` (home e /home-4); la prima home e /home-5 restano com'erano.
- Nella scheda prodotto il box del retro va prima di "Conservazione"; dove c'è, la riga "In padella 5–8 minuti" (dal post sui gamberi) si toglie.
- Le 14 nuove referenze hanno il pack provvisorio (tinta + disegno) e nessuno stato (né "Novità" né "Già in gamma") finché il cliente non lo dice. Per mettere l'immagine vera si sostituisce il pack nella card.
- Da confermare col cliente: se "Mix di mare per risotto" è la nostra "Insalata per risotto"; se "Fette di salmone" (non in lista) è ancora in gamma; stato delle 14 nuove; titolo "Modalità di consumo" su insalata di mare e insalata con polpo, che però spiegano la cottura; i gamberi sgusciati: il retro nuovo dice 3–4 minuti, quello attuale 5–8.
- Testi riscritti per non dire più cose false: intro Prodotti (niente "diciassette referenze, otto nuove"), Valori/Praticità, FAQ gamma, tempi e formati.

## Home-6: busta 3D nella hero (17/12)
- `/home-6` = la home-4 del 17/12 (stessi dati e testi) con la busta 3D nella hero: `tools/genera-home6.py`, `src/home6.js`, `src/pack3d.js` (classe Pack3D), `home-6/home-6.css`. Non scrive la pagina principale.
- La busta 3D (stessa forma della giostra della prima home, con la foto della busta `scelta-fronte.webp`) ondeggia e segue il mouse; nel sipario si calma e si gira di fronte, restando in 3D. Nella discesa l'acqua di home-4 (dal basso) la trasforma nella busta 2D del banco: a ogni fotogramma il riquadro della busta viene copiato dalla tela 3D nella prima immagine dell'acqua (`collegaPack3D` in home6.js), quindi l'immersione parte dal 3D vivo.
- La tela è più grande del riquadro (inset −35%) e ha la stessa rotazione di 6° e le stesse trasformazioni del sipario della foto, così a fine sipario il riquadro della busta nella tela coincide con la foto.
- Solo sopra gli 860px: su mobile resta la foto con il percorso di home-4.

## Pagina principale (dal 17/12)
- `/` (index.html) = home-6, scritta da `tools/genera-home6.py` insieme a `home-6/` (canonico di entrambe alla radice).
- `/home-4` resta com'è (canonico suo): `genera-home4.py` non scrive più la radice.
- Backup prima dello scambio: ramo `backup/prima-home6-principale-17dic`.

## Ricette (22/12, home-6 e radice)
- Sette ricette prese dai testi del retro delle fustelle (Idea ricetta / Modalità di cottura): paccheri allo scoglio, linguine alle vongole, fregola ai frutti di mare, branzino su crema di cannellini, capesante su crema di piselli, spiedini di gamberi con lime, zuppa con crostoni. Dati in `tools/genera-home6.py` (RICETTE).
- Niente tempi (al loro posto il numero 01–07) e niente disclaimer sulle immagini, per scelta del 22/12.
- Foto generate con Google Flow, 1000×1000 in `assets/img/ricette/` (paccheri-scoglio, linguine-vongole, fregola-frutti-di-mare, branzino-cannellini, capesante-piselli, spiedini-gamberi-lime, zuppa-crostoni). /home-4 tiene le sei ricette di prima.
- L'Atelier (22/12, home-6 e radice): le tre foto dell'oblò sono nuove, generate con Google Flow nello stile delle ricette: `assets/img/foto/atelier-materia-prima.webp` (gambero rosso crudo su ghiaccio), `atelier-ricetta.webp` (risotto ai frutti di mare in padella), `atelier-nel-piatto.webp` (insalata di mare al centro di una tavola per due), 1200×1200. /home-4 tiene le foto di prima.
- Logo ufficiale e carattere (22/12): il logo 2026 è il logotipo "FISH ATELIER" disegnato a mano con il payoff "L'ALTA CUCINA IN CASA TUA". Il payoff è in Oswald Medium 500 (+0,01 em di spaziatura: sovrapposto combacia); il logotipo non è un font e va usato sempre come SVG. File: `assets/img/logo-fish-atelier.svg` (oro #988454), `logo-fish-atelier-chiaro.svg` (#C8B482, sullo scuro), `logo-fish-atelier.png` (per il JSON-LD). Prova su `/home-7` (`tools/genera-home7.py`, da lanciare dopo genera-home6; aggiunte in `tools/fonte/home-7-aggiunte.css`): logo nuovo in caricamento, header e footer; tutto ciò che è in maiuscolo in Oswald (nome nella hero come testo, titoli di sezione, menu, bottoni, etichette, numeri, scritte sui cerchi); corsivi, domande e testi restano Instrument Serif. Il logotipo nella hero al posto del testo è stato provato e scartato (22/12). Home (radice) invariata finché il cliente non approva. Le buste mostrano ancora il vecchio emblema: sono i pack del cliente.
- Pagina principale (22/12): la radice è la home-7 (logo ufficiale + Oswald), scritta da `tools/genera-home7.py`, indicizzabile. La home-6 che stava alla radice è su `/home-old` (noindex, canonico alla radice) e resta anche su `/home-6`; `genera-home6.py` non scrive più la radice. Ordine: `genera-home6.py` poi `genera-home7.py`. Backup del prima: ramo `backup-home6-radice`.
