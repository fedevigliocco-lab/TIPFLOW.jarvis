-- Dati di partenza (ottobre 2026). Si può rieseguire: non sovrascrive quello che hai cambiato.

insert into agents (id, name, department, kind, status, description, schedule, sort_order) values
  ('negozio', 'Negozio', 'Lancio', 'agente', 'acceso',
   'Prepara il negozio online: scheda prodotto, testi, prezzi e pacchi. Lavora solo in bozza: ogni proposta aspetta il tuo sì.', 'a mano', 10),
  ('contenuti', 'Contenuti', 'Lancio', 'agente', 'in costruzione',
   'Apre e cura Instagram e TikTok: idee e copioni per i video, calendario dei post, numeri della settimana.', null, 20),
  ('vendite-negozi', 'Vendite ai negozi', 'Lancio', 'agente', 'in costruzione',
   'Trova tabaccherie e smoke shop, prepara i messaggi di presentazione e il listino all''ingrosso.', null, 30),
  ('assistenza-ordini', 'Assistenza e ordini', 'Gestione', 'agente', 'spento',
   'Risponde ai clienti, ogni mattina dice cosa spedire, crea le etichette e manda il tracking. Si accende col primo ordine.', null, 40),
  ('magazzino-acquisti', 'Magazzino e acquisti', 'Gestione', 'agente', 'spento',
   'Scala le scorte a ogni vendita, stima quando finiranno e prepara il riordino in Cina con mesi di anticipo.', null, 50),
  ('contabilita', 'Contabilità e report', 'Gestione', 'automazione', 'spento',
   'Incassi, costi, margine per canale e il rapporto delle 8 e delle 19 su WhatsApp.', null, 60),
  ('direttore', 'Direttore', 'Coordinamento', 'agente', 'in costruzione',
   'Coordina gli altri agenti e tiene in ordine la lista "I tuoi da fare".', null, 70)
on conflict (id) do nothing;

insert into products (sku, name, pack_size, price_cents) values
  ('TIP-10', 'Tipflow, pacco da 10 filtri', 10, 280),
  ('TIP-50', 'Tipflow, pacco da 50 filtri', 50, 1000)
on conflict (sku) do nothing;

insert into inventory (item, description, quantity, unit_cost_usd, location) values
  ('filtro', 'Filtro a carbone attivo con beccuccio integrato, logo Tipflow stampato', 8500, 0.0590, 'Milano, casa di fede')
on conflict (item) do nothing;

insert into settings (key, value) values
  ('titolo', 'Ti è piaciuto il filtro?'),
  ('testo', 'Carbone attivo e beccuccio integrato: fumo più pulito e più fresco. Scrivici su WhatsApp per averne altri.'),
  ('whatsapp', ''),
  ('messaggio_whatsapp', 'Ciao, vorrei provare TIPFLOW'),
  ('instagram', ''),
  ('sito', ''),
  ('prezzo', '18.90'),
  ('pezzi', '100')
on conflict (key) do nothing;

-- Il vecchio messaggio di partenza era per chi aveva già provato i campioni: se fede non l'ha cambiato, passa al nuovo.
update settings set value = 'Ciao, vorrei provare TIPFLOW'
where key = 'messaggio_whatsapp' and value = 'Ciao! Ho provato i filtri Tipflow e vorrei ordinarne altri.';

-- Nuovo prezzo in euro (fede, 19 dic 2026): 18,90 € al posto di 20 €. Una sola volta (segnata da 'agg_prezzo_1890'),
-- così se più avanti fede rimette 20 € in Impostazioni non viene cambiato di nuovo.
with fatto as (
  insert into settings (key, value) values ('agg_prezzo_1890', '1') on conflict (key) do nothing returning key
)
update settings set value = '18.90'
where key = 'prezzo' and value in ('20', '20,00', '20.00', '20,0', '20.0') and exists (select 1 from fatto);

-- Anche in Svizzera CHF 18.90 a busta (fede, 19 dic 2026: Payment Link CHF 18.90 + 4.50 di consegna). Una sola volta.
with fatto as (
  insert into settings (key, value) values ('agg_prezzo_chf_1890', '1') on conflict (key) do nothing returning key
)
insert into settings (key, value) select 'prezzo_chf', '18.90' from fatto
on conflict (key) do update set value = excluded.value
where settings.value in ('', '20', '20,00', '20.00', '20.0', '25', '25.00');

insert into qr_codes (code, label) values
  ('p1', 'Primi pacchi (giro dell''amico)')
on conflict (code) do nothing;

-- Il link che gira con "Passalo a un amico": chi arriva da qui non ha ancora provato il filtro.
insert into qr_codes (code, label) values
  ('amico', 'Passaparola (link mandato da un amico)')
on conflict (code) do nothing;

-- Novembre 2026: l'agente Assistenza risponde da solo ai clienti su WhatsApp.
update agents set status = 'acceso', schedule = 'a ogni messaggio',
  description = 'Risponde da solo ai clienti su WhatsApp, a qualsiasi messaggio: domande, ordini, problemi. Prende gli ordini, scala il magazzino e ti chiama solo quando serve davvero.'
where id = 'assistenza-ordini' and schedule is distinct from 'a ogni messaggio';

insert into settings (key, value) values
  ('spedizione', ''),
  ('pagamento', ''),
  ('istruzioni_assistenza', '')
on conflict (key) do nothing;

-- 15 dicembre 2026: i testi di partenza di novembre (consegna a mano gratis, PayPal, Satispay, contanti a Milano) non valgono più.
-- Regole di fede: consegna 2,99 fissa in Italia (dal 15 dic sera), InPost locker tracciato, 3-10 giorni lavorativi; si paga col link Stripe.
-- Si tolgono solo se sono ancora i testi di partenza (quello che fede ha scritto lui da Clienti resta): vuoto = l'agente usa le regole fisse.
update settings set value = ''
where key = 'spedizione' and value like 'Consegna a mano gratis in tutta Milano%';
update settings set value = ''
where key = 'pagamento' and (value like 'PayPal:%' or value like 'Il cliente può pagare con carta, anche Apple Pay o Google Pay: dopo l''ordine%');

-- 15 dicembre 2026: l'agente Assistenza risponde anche (per ora soprattutto) nella chat del sito.
update agents set
  description = 'Risponde da solo, 24 ore su 24, ai clienti nella chat del sito (e su WhatsApp quando sarà collegato): domande, link di pagamento, ordini, problemi. Ti chiama solo quando serve davvero.'
where id = 'assistenza-ordini' and description like 'Risponde da solo ai clienti su WhatsApp%';

-- 23 dicembre 2026: pilota automatico. Jarvis scrive il resoconto di Oggi e trasforma le risposte di fede
-- in messaggi ai clienti e regole per Franco.
insert into agents (id, name, department, kind, status, description, schedule, sort_order) values
  ('jarvis', 'Jarvis', 'Gestione', 'agente', 'acceso',
   'Scrive il resoconto di Oggi e trasforma le tue risposte in messaggi ai clienti e regole per Franco.',
   'quando apri Oggi o rispondi', 5)
on conflict (id) do nothing;
