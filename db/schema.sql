-- Schema del gestionale Tipflow. Si può rieseguire: crea solo quello che manca.

-- La squadra: ogni agente (con Claude) o automazione (senza AI).
create table if not exists agents (
  id text primary key,
  name text not null,
  department text not null,
  kind text not null check (kind in ('agente', 'automazione')),
  status text not null check (status in ('acceso', 'spento', 'in costruzione')),
  description text not null,
  schedule text,
  sort_order integer not null default 0
);

-- Registro attività: ogni giro di un agente.
create table if not exists agent_runs (
  id bigserial primary key,
  agent_id text not null references agents(id),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'in corso' check (status in ('in corso', 'fatto', 'errore')),
  summary text,
  model text,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cost_usd numeric(10, 4) not null default 0
);

-- "I tuoi da fare": tutto quello che aspetta il sì o il no di fede.
create table if not exists tasks (
  id bigserial primary key,
  agent_id text not null references agents(id),
  run_id bigint references agent_runs(id),
  kind text not null,
  title text not null,
  body text not null,
  payload jsonb,
  status text not null default 'da decidere' check (status in ('da decidere', 'approvato', 'rifiutato')),
  note text,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists tasks_status_idx on tasks (status, created_at desc);

-- Prodotti in vendita (pacchi di filtri).
create table if not exists products (
  sku text primary key,
  name text not null,
  pack_size integer not null check (pack_size > 0),
  price_cents integer not null check (price_cents >= 0),
  active boolean not null default true
);

-- Magazzino: pezzi sfusi (filtri) e quanto costano.
create table if not exists inventory (
  item text primary key,
  description text not null,
  quantity integer not null check (quantity >= 0),
  unit_cost_usd numeric(10, 4) not null,
  location text not null,
  updated_at timestamptz not null default now()
);

-- Pagina pubblica (quella del QR): testi e link che fede cambia da Jarvis senza ristampare niente.
create table if not exists settings (
  key text primary key,
  value text not null default ''
);

-- I QR stampati sui pacchi: uno per lotto, così si vede quale gira di più.
create table if not exists qr_codes (
  code text primary key,
  label text not null,
  created_at timestamptz not null default now()
);

-- Ogni scansione e ogni tocco sui pulsanti della pagina. "visitor" è un'impronta anonima, non un dato personale leggibile.
create table if not exists visits (
  id bigserial primary key,
  code text references qr_codes(code),
  kind text not null check (kind in ('scansione', 'whatsapp', 'instagram', 'sito')),
  visitor text not null,
  created_at timestamptz not null default now()
);
create index if not exists visits_created_idx on visits (created_at);

-- Servizio clienti su WhatsApp: una conversazione per numero di telefono.
-- "in_mano_a_fede" = l'agente tace e risponde fede; "serve_fede" = l'agente ha chiesto aiuto.
create table if not exists conversations (
  phone text primary key,
  name text,
  in_mano_a_fede boolean not null default false,
  serve_fede boolean not null default false,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);

-- Le conversazioni arrivano anche dalla chat del sito: "canale" = whatsapp o sito; per il sito "phone" è un codice
-- casuale (web_...), "lingua" e "paese" vengono dalla pagina, "visitor" è l'impronta anonima usata per i limiti anti-abuso.
alter table conversations add column if not exists canale text not null default 'whatsapp';
alter table conversations add column if not exists lingua text;
alter table conversations add column if not exists paese text;
alter table conversations add column if not exists visitor text;
create index if not exists conversations_visitor_idx on conversations (visitor, created_at);

-- Ogni messaggio, in entrata (cliente) e in uscita (agente o fede). wa_id evita di rispondere due volte allo stesso messaggio.
create table if not exists chat_messages (
  id bigserial primary key,
  phone text not null references conversations(phone),
  author text not null check (author in ('cliente', 'agente', 'fede')),
  text text not null,
  wa_id text unique,
  created_at timestamptz not null default now()
);
create index if not exists chat_messages_phone_idx on chat_messages (phone, id);

-- Ordini presi su WhatsApp. "prova" = nati dalla chat di prova: non toccano il magazzino.
create table if not exists orders (
  id bigserial primary key,
  phone text not null references conversations(phone),
  name text not null,
  address text not null,
  bags integer not null check (bags > 0),
  pieces integer not null check (pieces > 0),
  total_cents integer not null check (total_cents >= 0),
  notes text,
  status text not null default 'da spedire' check (status in ('da spedire', 'spedito', 'annullato')),
  prova boolean not null default false,
  created_at timestamptz not null default now()
);

-- Pagina del QR sui campioni: il voto di chi ha provato il filtro (uno per persona, si può cambiare).
create table if not exists feedback (
  id bigserial primary key,
  visitor text not null unique,
  code text,
  rating integer not null check (rating between 1 and 5),
  comment text,
  lang text not null default 'it',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Lista d'attesa "Prenota il lancio": un preordine senza pagamento. Un contatto = una prenotazione.
create table if not exists waitlist (
  id bigserial primary key,
  contact text not null unique,
  contact_kind text not null check (contact_kind in ('whatsapp', 'email')),
  name text not null,
  bags integer not null check (bags between 1 and 50),
  code text,
  visitor text,
  lang text not null default 'it',
  created_at timestamptz not null default now()
);
create index if not exists waitlist_created_idx on waitlist (created_at desc);

-- "Passalo a un amico": ogni volta che qualcuno condivide la pagina.
create table if not exists shares (
  id bigserial primary key,
  visitor text not null,
  code text,
  channel text not null,
  created_at timestamptz not null default now()
);

-- Copie dei dati del test prese prima di azzerarli (Jarvis > Impostazioni): niente si perde davvero.
create table if not exists data_backups (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  data jsonb not null
);

-- Visite al sito vero e proprio (non la pagina del QR): "pagina" = qualcuno apre il sito, "acquista" = tocca Acquista.
-- Il vincolo si allarga solo se è ancora quello vecchio, così all'avvio non si riscrive niente.
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'visits_kind_check' and pg_get_constraintdef(oid) like '%acquista%'
  ) then
    alter table visits drop constraint if exists visits_kind_check;
    alter table visits add constraint visits_kind_check
      check (kind in ('scansione', 'whatsapp', 'instagram', 'sito', 'pagina', 'acquista'));
  end if;
end $$;

-- Vendite pagate su Stripe (arrivano dal webhook, oppure aggiunte a mano in Test mercato). Mai azzerate col test.
create table if not exists sales (
  id bigserial primary key,
  stripe_id text unique,
  amount_cents integer not null check (amount_cents >= 0),
  currency text not null default 'eur',
  bags integer not null default 1 check (bags > 0),
  email text,
  country text,
  manuale boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists sales_created_idx on sales (created_at desc);

-- Email raccolte per ricontattare (novità, offerte): dalla pagina del QR (facoltativa) e da chi compra su Stripe.
-- Un indirizzo = una riga; "fonte" = dove l'abbiamo presa la prima volta.
create table if not exists emails (
  id bigserial primary key,
  email text not null unique,
  fonte text not null check (fonte in ('qr', 'sito', 'stripe', 'lista')),
  code text,
  visitor text,
  lang text not null default 'it',
  created_at timestamptz not null default now()
);
create index if not exists emails_created_idx on emails (created_at desc);

-- Regalo per chi lascia l'email (19 dic 2026, fede): un codice personale per 5 sticker TIPFLOW gratis,
-- mostrato solo dopo l'invio. Chi compra lo scrive nel campo "Codice regalo" del Payment Link e la vendita lo ricorda.
alter table emails add column if not exists codice text unique;
alter table sales add column if not exists codice text;

-- Codici sconto quantità creati da Franco su Stripe (22 dic 2026, fede): monouso, 8-19 buste a 17 €.
create table if not exists discount_codes (
  code text primary key,
  phone text not null,
  bags integer not null,
  zone text not null,
  currency text not null,
  discount_cents integer not null,
  created_at timestamptz not null default now()
);
create index if not exists discount_codes_phone_idx on discount_codes (phone, created_at desc);

-- 23 dic 2026, pilota automatico: ogni caso per fede ha una frase corta ("breve") con il fatto e la domanda.
alter table tasks add column if not exists breve text;
-- Il resoconto di Oggi: una riga per chat su cosa ha fatto Franco, rifatta quando arrivano messaggi nuovi.
alter table conversations add column if not exists riassunto text;
alter table conversations add column if not exists riassunto_at timestamptz;

-- Recensioni (23 dic 2026, fede): chi ha provato TIPFLOW lascia una recensione, con data e verifica.
-- Nascoste finché fede non le approva in Jarvis e accende "Mostra sul sito" (settings recensioni_sito).
-- verifica: 'campione' = ha scansionato il QR di un pacchetto, 'acquisto' = la sua email è tra le vendite, 'nessuna'.
create table if not exists reviews (
  id bigserial primary key,
  name text not null,
  rating integer not null check (rating between 1 and 5),
  body text not null,
  email text,
  verifica text not null default 'nessuna' check (verifica in ('campione', 'acquisto', 'nessuna')),
  fonte text not null check (fonte in ('qr', 'sito')),
  code text,
  visitor text,
  lang text not null default 'it',
  approvata boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists reviews_created_idx on reviews (created_at desc);
