-- App tables in the `institutions` database. The MariaDB entrypoint creates
-- the database and its user from MARIADB_DATABASE / MARIADB_USER /
-- MARIADB_PASSWORD (see docker-compose.yml) before it runs this file.
-- This file is the source of truth for the schema: backend/app/institutions.py
-- has to match it, which backend/app/tests/test_column_types.py checks.
-- Primary keys are UUIDs that the backend generates on create.
-- Allowed values (types, units, ...) are rows of lookup tables keyed by the
-- value itself; the columns using them are foreign keys.
USE institutions;

ALTER DATABASE institutions CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS link_type (
    name    VARCHAR(32) PRIMARY KEY
);

INSERT IGNORE INTO link_type (name) VALUES
    ('website'), ('instagram'), ('mastodon'), ('facebook'), ('twitter');

CREATE TABLE IF NOT EXISTS institution_type (
    name    VARCHAR(32) PRIMARY KEY
);

INSERT IGNORE INTO institution_type (name) VALUES
    ('kita_vorschule'),
    ('grundschule'),
    ('schule'),
    ('universität'),
    ('verein'),
    ('privates_unternehmen'),
    ('städtisches_unternehmen'),
    ('stiftung'),
    ('städtische_organisation'),
    ('amt'),
    ('ministerium'),
    ('pflegeheim');

CREATE TABLE IF NOT EXISTS offer_type (
    name    VARCHAR(32) PRIMARY KEY
);

INSERT IGNORE INTO offer_type (name) VALUES
    ('workshop'),
    ('exkursion'),
    ('mentoring'),
    ('podiumsdiskussion'),
    ('ausstellung'),
    ('infostand'),
    ('projekttag'),
    ('projektwoche'),
    ('kino'),
    ('fortbildung'),
    ('ausleihbares_lernmaterial'),
    ('beratung'),
    ('arbeitsgruppe');

CREATE TABLE IF NOT EXISTS recurrence_unit (
    name    VARCHAR(32) PRIMARY KEY
);

INSERT IGNORE INTO recurrence_unit (name) VALUES
    ('woche'), ('monat'), ('jahr');

CREATE TABLE IF NOT EXISTS cost_type (
    name    VARCHAR(32) PRIMARY KEY
);

INSERT IGNORE INTO cost_type (name) VALUES
    ('free'), ('paid');

CREATE TABLE IF NOT EXISTS currency (
    name    VARCHAR(32) PRIMARY KEY
);

INSERT IGNORE INTO currency (name) VALUES
    ('EUR');

CREATE TABLE IF NOT EXISTS location (
    name    VARCHAR(32) PRIMARY KEY
);

INSERT IGNORE INTO location (name) VALUES
    ('bei_euch'), ('bei_uns'), ('dritter_ort'), ('online');

CREATE TABLE IF NOT EXISTS address (
    id                          UUID PRIMARY KEY,
    address_recipient           TEXT,
    address_recipient_addition  TEXT,
    address_street              TEXT NOT NULL,
    address_city                TEXT NOT NULL,
    address_zip_code            TEXT NOT NULL,
    address_accessible          BOOLEAN NOT NULL CHECK (address_accessible IN (0, 1))
);

CREATE TABLE IF NOT EXISTS link (
    id          UUID PRIMARY KEY,
    link_type   VARCHAR(32) NOT NULL,
    value       TEXT NOT NULL CHECK (length(trim(value)) > 0),

    FOREIGN KEY (link_type) REFERENCES link_type(name)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS institution (
    id                  UUID PRIMARY KEY,
    institution_type    VARCHAR(32) NOT NULL,
    name                TEXT NOT NULL CHECK (length(trim(name)) > 0),
    description         TEXT NOT NULL,
    address_id          UUID NOT NULL,
    logo_url            TEXT,
    link_id             UUID,

    FOREIGN KEY (institution_type) REFERENCES institution_type(name)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT,
    FOREIGN KEY (address_id) REFERENCES address(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    FOREIGN KEY (link_id) REFERENCES link(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS agent (
    id                  UUID PRIMARY KEY,
    institution_id      UUID NOT NULL,
    first_name          TEXT NOT NULL CHECK (length(trim(first_name)) > 0),
    last_name           TEXT NOT NULL CHECK (length(trim(last_name)) > 0),
    phone               TEXT,
    -- One login = one agent: the token email finds the row. The backend stores
    -- emails trimmed and lower-cased; the collation is case-insensitive anyway.
    email               VARCHAR(255) NOT NULL UNIQUE CHECK (length(trim(email)) > 0),
    image_url           TEXT,
    link_id             UUID,

    FOREIGN KEY (institution_id) REFERENCES institution(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,
    FOREIGN KEY (link_id) REFERENCES link(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS offer (
    id                              UUID PRIMARY KEY,
    institution_id                  UUID NOT NULL,
    offer_type                      VARCHAR(32) NOT NULL,
    name                            TEXT NOT NULL CHECK (length(trim(name)) > 0),
    agent_id                        UUID,
    image_url                       TEXT,
    description                     TEXT NOT NULL,
    address_id                      UUID,

    timeframe_duration_minutes      INTEGER NOT NULL CHECK (
        timeframe_duration_minutes > 0
    ),
    timeframe_recurrence_interval   INTEGER CHECK (
        timeframe_recurrence_interval IS NULL
        OR timeframe_recurrence_interval > 0
    ),
    timeframe_recurrence_unit       VARCHAR(32),
    timeframe_note                  TEXT,

    cost_type                       VARCHAR(32) NOT NULL,
    cost_amount                     REAL CHECK (
        cost_amount IS NULL OR cost_amount >= 0
    ),
    cost_currency                   VARCHAR(32) NOT NULL DEFAULT 'EUR',
    cost_unit                       TEXT,
    cost_note                       TEXT,

    min_participants                INTEGER NOT NULL CHECK (
        min_participants > 0
    ),
    max_participants                INTEGER NOT NULL CHECK (
        max_participants >= min_participants
    ),

    link_id                         UUID,

    CHECK (
        (
            timeframe_recurrence_interval IS NULL
            AND timeframe_recurrence_unit IS NULL
        )
        OR
        (
            timeframe_recurrence_interval IS NOT NULL
            AND timeframe_recurrence_unit IS NOT NULL
        )
    ),

    CHECK (
        (cost_type = 'free' AND (cost_amount IS NULL OR cost_amount = 0))
        OR
        (cost_type = 'paid' AND cost_amount IS NOT NULL AND cost_amount > 0)
    ),

    FOREIGN KEY (institution_id) REFERENCES institution(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,
    FOREIGN KEY (offer_type) REFERENCES offer_type(name)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT,
    FOREIGN KEY (timeframe_recurrence_unit) REFERENCES recurrence_unit(name)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT,
    FOREIGN KEY (cost_type) REFERENCES cost_type(name)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT,
    FOREIGN KEY (cost_currency) REFERENCES currency(name)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT,
    FOREIGN KEY (agent_id) REFERENCES agent(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,
    FOREIGN KEY (address_id) REFERENCES address(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,
    FOREIGN KEY (link_id) REFERENCES link(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL
);

-- The join tables use VARCHAR instead of TEXT for the value columns: MariaDB
-- can't put a TEXT column into a primary key or a plain index.

CREATE TABLE IF NOT EXISTS offer_location (
    offer_id    UUID NOT NULL,
    location    VARCHAR(32) NOT NULL,

    PRIMARY KEY (offer_id, location),
    FOREIGN KEY (offer_id) REFERENCES offer(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,
    FOREIGN KEY (location) REFERENCES location(name)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS offer_target_group (
    offer_id        UUID NOT NULL,
    target_group    VARCHAR(64) NOT NULL CHECK (length(trim(target_group)) > 0),

    PRIMARY KEY (offer_id, target_group),
    FOREIGN KEY (offer_id) REFERENCES offer(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS offer_sdg (
    offer_id    UUID NOT NULL,
    sdg         INTEGER NOT NULL CHECK (sdg BETWEEN 1 AND 17),

    PRIMARY KEY (offer_id, sdg),
    FOREIGN KEY (offer_id) REFERENCES offer(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE
);

-- InnoDB indexes every foreign-key column by itself, and the join tables'
-- primary keys start with offer_id. These are for filtering by value.
CREATE INDEX IF NOT EXISTS idx_offer_location_location
    ON offer_location(location);

CREATE INDEX IF NOT EXISTS idx_offer_target_group_target_group
    ON offer_target_group(target_group);

CREATE INDEX IF NOT EXISTS idx_offer_sdg_sdg
    ON offer_sdg(sdg);
