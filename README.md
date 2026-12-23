# Tipflow Jarvis

Il gestionale ad agenti di Tipflow. Gli agenti preparano il lavoro, fede approva o rifiuta da "I tuoi da fare". Niente parte senza il suo sì.

Il pannello è protetto da una password (`JARVIS_PASSWORD`). In locale, se non la imposti, resta aperto.

## Cosa c'è

| Pagina | Cosa mostra |
| --- | --- |
| Sito (`/`, `/en`) | Il sito vetrina pubblico di Tipflow, in italiano e inglese: si ordina su WhatsApp. Numero, prezzo e pezzi si cambiano da Impostazioni |
| Oggi (`/jarvis`) | Saluto, numeri del giorno e I tuoi da fare: le bozze degli agenti con Approva / Rifiuta e una nota per l'agente |
| Clienti | Le chat WhatsApp con i clienti, gli ordini, la chat di prova dell'agente e cosa sa (spedizione, pagamento) |
| Test mercato (`/test`) | Scansioni del QR, chi tocca WhatsApp e chi scrive davvero, voti e commenti, lista d'attesa, i QR da stampare |
| Magazzino | Filtri in casa, pacchi possibili e incasso massimo per formato |
| Impostazioni | Prezzi, WhatsApp, Instagram, sito e Stripe; la squadra degli agenti con "Fai girare ora"; backup e azzeramento dei dati del test |

I vecchi indirizzi (`/da-fare`, `/qr`, `/campioni`, `/squadra`) portano alle pagine nuove. Le visite fatte da un telefono già entrato in Jarvis non si contano nel test.

Agenti:

- **Negozio** (acceso): scrive la scheda prodotto per Shopify, i testi, la SEO e una proposta di prezzi e pacchi. Se rifiuti una bozza, al giro dopo legge la tua nota.
- Contenuti, Vendite ai negozi, Direttore: in costruzione.
- **Assistenza e ordini** (acceso): risponde da solo ai clienti su WhatsApp, a qualsiasi messaggio. Prende gli ordini (solo maggiorenni), scala il magazzino e ti mette l'ordine da spedire in I tuoi da fare. Ti chiama per reclami, rimborsi, sconti, rivenditori e quando non sa una cosa; se il cliente vuole una persona ti passa la chat e tace.
- Magazzino e acquisti, Contabilità: spenti fino ai primi ordini.

Ogni giro finisce nel registro attività con modello, token usati e costo stimato.

## Il QR sui pacchi

Il QR porta a `/q/<codice>`: conta la scansione e apre la pagina pubblica `/tipflow`, con i pulsanti WhatsApp, Instagram e sito. Testi, numero e link si cambiano da Impostazioni: il QR stampato resta sempre lo stesso. Le pagine `/q`, `/tipflow` e `/vai` sono pubbliche, tutto il resto chiede la password.

Prima di stampare imposta `JARVIS_PUBLIC_URL` con il dominio di Tipflow: è l'indirizzo che finisce dentro i QR.

## La chat del sito

Sul sito (in basso a destra e "Scrivici" nell'ultima slide) c'è la chat del customer care: risponde l'agente Assistenza, lo stesso pensato per WhatsApp, 24 ore su 24. Manda il link di pagamento Stripe (Impostazioni), risponde su prodotto e consegna e, se non sa rispondere, ti chiama. Le conversazioni sono in Jarvis > Clienti (con l'etichetta "sito"): da lì puoi rispondere tu, e il messaggio compare nella chat del cliente.

La conversazione resta sul telefono del cliente: se torna sul sito ritrova la chat e le risposte arrivate nel frattempo. Limiti contro gli abusi: 8 chat nuove e 60 messaggi per chat al giorno per visitatore (non valgono per te quando sei entrato in Jarvis).

### Avvisi via email

Gli avvisi (cliente che ha bisogno di te, nuovo ordine, agente bloccato) arrivano sempre in Oggi > I tuoi da fare. Per riceverli anche via email:

1. Crea un account gratis su [resend.com](https://resend.com) con la tua email.
2. API Keys > Create API Key (permesso "Sending access").
3. Su Vercel (Settings > Environment Variables) aggiungi `RESEND_API_KEY` (la chiave) e `AVVISI_EMAIL` (la stessa email dell'account Resend). Rifai il deploy.

Senza dominio verificato Resend manda solo all'email del tuo account: per gli avvisi a te basta. Se un giorno verifichi tipflowfilters.com su Resend, `AVVISI_DA` cambia il mittente.

### Codici sconto di Franco

Se un cliente chiede uno sconto e prende da 8 a 19 buste, Franco crea su Stripe un codice promozionale valido una volta (17 € o CHF 17 a busta, scade dopo 7 giorni, non vale per meno buste) e lo manda con il link "da 2 buste in su".

1. Stripe > Sviluppatori > Chiavi API > **Crea chiave limitata**: nome "Franco codici sconto", permesso **Scrittura** solo su **Coupon** e **Codici promozionali**, tutto il resto Nessuno.
2. Vercel > Settings > Environment Variables: `STRIPE_SECRET_KEY` = la chiave (`rk_live_...`). Rifai il deploy.
3. Nei 3 Payment Link "da 2 buste in su": attiva **Consenti codici promozionali** e porta la quantità massima ad almeno 19.

## Collegare WhatsApp

L'agente si prova subito da Clienti > Prova l'agente. Per farlo rispondere ai clienti veri serve l'API Cloud di WhatsApp (Meta):

1. Su [developers.facebook.com](https://developers.facebook.com) crea un'app di tipo Business e aggiungi il prodotto WhatsApp. Ti chiede un account Meta Business.
2. In WhatsApp > Configurazione API aggiungi il numero di Tipflow e verificalo con il codice via SMS. Il numero non deve essere attivo sull'app WhatsApp normale (o va collegato con la "coesistenza" di WhatsApp Business).
3. Crea un utente di sistema in Meta Business con un token permanente (permessi `whatsapp_business_messaging` e `whatsapp_business_management`).
4. Su Vercel imposta: `WHATSAPP_TOKEN` (il token), `WHATSAPP_PHONE_NUMBER_ID` (l'id del numero, lo trovi in Configurazione API), `WHATSAPP_APP_SECRET` (Impostazioni app > Di base > Chiave segreta), `WHATSAPP_VERIFY_TOKEN` (una parola a piacere), `WHATSAPP_TITOLARE` (il tuo numero personale, per gli avvisi). Rifai il deploy.
5. In WhatsApp > Configurazione, webhook: URL `https://tipflowfilters.com/api/whatsapp`, token di verifica = la parola di `WHATSAPP_VERIFY_TOKEN`. Iscriviti al campo `messages`.
6. Metti il numero anche in Impostazioni, così compare sul sito e sulla pagina del QR.

Gli avvisi sul tuo numero arrivano solo se hai scritto al numero di Tipflow nelle ultime 24 ore (regola di WhatsApp): per questo ogni avviso è anche in I tuoi da fare.

## Provarlo sul computer

Serve Node.js 20 o più recente.

```bash
npm install
npm run db:setup      # crea il database locale in .data/
npm run dev           # apre il pannello su http://localhost:3000
```

Senza `DATABASE_URL` il database è un file locale (PGlite): va bene per provare, ma regge un solo programma alla volta. Per far girare un agente da terminale chiudi prima il pannello:

```bash
npm run agent -- negozio
```

Per far lavorare gli agenti serve una chiave dell'API di Claude in `ANTHROPIC_API_KEY` (vedi `.env.example`). Si paga a consumo, a parte rispetto all'abbonamento Claude. Una bozza dell'agente Negozio costa pochi centesimi.

## Metterlo online (prossimo passo)

1. Database su [Neon](https://neon.tech) (piano gratuito): copia l'indirizzo in `DATABASE_URL`.
2. Pannello su [Vercel](https://vercel.com) (piano gratuito), collegato a questo repository, con le variabili di `.env.example`. `JARVIS_PASSWORD` è obbligatoria: senza, il pannello online resta chiuso.
3. Per i giri programmati, Vercel Cron chiama `/api/agenti/<nome>` con l'intestazione `Authorization: Bearer <CRON_SECRET>`.

Le chiavi vanno solo nelle impostazioni di Vercel o nel file `.env` locale, mai nel codice.

## Modello di Claude

Gli agenti usano `claude-opus-5-5`. Per spendere meno si può scegliere un altro modello con `JARVIS_MODEL` (per esempio `claude-haiku-5-5`). Le richieste usano il fallback lato server (`fallbacks: "default"`): se il modello rifiuta, l'API riprova su un altro modello consigliato.

## Comandi

| Comando | Cosa fa |
| --- | --- |
| `npm run dev` | Pannello in locale |
| `npm run build` | Controlla e prepara la versione da pubblicare |
| `npm test` | Prove automatiche (con un database in memoria e un finto Claude) |
| `npm run typecheck` | Controllo dei tipi TypeScript |
| `npm run db:setup` | Crea tabelle e dati di partenza |
| `npm run agent -- <nome>` | Fa fare un giro a un agente |
