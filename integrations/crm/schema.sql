-- Bandeja de solicitudes del sitio. SQLite / D1. Se agrega junto a las tablas del CRM,
-- sin modificarlas: una solicitud se vuelve cotización solo cuando una persona la confirma.
CREATE TABLE IF NOT EXISTS solicitudes (
  id            TEXT PRIMARY KEY,                -- UUID del sitio, o uno nuevo si se importó
  reference     TEXT,                            -- PM-XXXXX. No es única: solo para buscar
  origin        TEXT NOT NULL CHECK (origin IN ('sitio', 'importada')),
  status        TEXT NOT NULL CHECK (status IN ('iniciada', 'recibida', 'convertida', 'descartada')),
  revision      INTEGER NOT NULL,
  channel       TEXT NOT NULL,
  content_key   TEXT NOT NULL,
  items         TEXT NOT NULL,                   -- JSON con partidas recalculadas
  boxes         INTEGER NOT NULL,
  pieces        INTEGER NOT NULL,
  estimate      INTEGER,                         -- MXN con IVA, precio público. NULL = por cotizar
  contact       TEXT,                            -- JSON o NULL. Dato personal
  needs_review  INTEGER NOT NULL DEFAULT 0,
  review_reason TEXT,
  quote_id      TEXT,                            -- cotización del CRM creada al convertir
  created_at    TEXT NOT NULL,
  received_at   TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS solicitudes_reference ON solicitudes (reference);
CREATE INDEX IF NOT EXISTS solicitudes_status ON solicitudes (status, updated_at);

-- Historial. La llave primaria es el control definitivo de duplicados.
CREATE TABLE IF NOT EXISTS solicitud_eventos (
  idempotency_key TEXT PRIMARY KEY,
  solicitud_id    TEXT NOT NULL,
  revision        INTEGER NOT NULL,
  channel         TEXT NOT NULL,
  payload         TEXT NOT NULL,
  received_at     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS solicitud_eventos_solicitud ON solicitud_eventos (solicitud_id);

-- Solo en la entrada pública (fase B). No guarda direcciones IP, sino una huella con clave.
CREATE TABLE IF NOT EXISTS limites (
  bucket TEXT PRIMARY KEY,
  hits   INTEGER NOT NULL,
  expira INTEGER NOT NULL
);
