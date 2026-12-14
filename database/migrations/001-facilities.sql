CREATE TABLE buildings (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code varchar(12) NOT NULL UNIQUE CONSTRAINT building_code_format CHECK (code ~ '^[A-Z0-9][A-Z0-9-]{1,11}$'),
    name varchar(80) NOT NULL CHECK (length(trim(name)) > 0),
    area varchar(80) NOT NULL CHECK (length(trim(area)) > 0)
);

CREATE TABLE equipment (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    building_id integer NOT NULL REFERENCES buildings (id),
    tag varchar(18) NOT NULL UNIQUE CONSTRAINT equipment_tag_format CHECK (tag ~ '^[A-Z0-9][A-Z0-9-]{1,17}$'),
    name varchar(80) NOT NULL CHECK (length(trim(name)) > 0),
    room varchar(80) NOT NULL CHECK (length(trim(room)) > 0),
    category varchar(24) NOT NULL CHECK (category IN ('Electrical', 'Plumbing', 'Heating & cooling', 'General')),
    UNIQUE (id, building_id)
);

ALTER TABLE requests
    ADD COLUMN building_id integer REFERENCES buildings (id),
    ADD COLUMN equipment_id integer,
    ADD CONSTRAINT request_equipment_requires_building CHECK (equipment_id IS NULL OR building_id IS NOT NULL),
    ADD CONSTRAINT request_equipment_building FOREIGN KEY (equipment_id, building_id) REFERENCES equipment (id, building_id);

CREATE INDEX equipment_building_idx ON equipment (building_id);
CREATE INDEX requests_building_idx ON requests (building_id);
CREATE INDEX requests_equipment_idx ON requests (equipment_id);

INSERT INTO buildings (code, name, area) VALUES
    ('NORTH', 'North Building', 'Campus entrance'),
    ('WEST', 'West Building', 'West courtyard'),
    ('LIB', 'Library', 'Central campus'),
    ('EAST', 'East Building', 'Teaching wing');

INSERT INTO equipment (building_id, tag, name, room, category) VALUES
    ((SELECT id FROM buildings WHERE code = 'NORTH'), 'NTH-DC-01', 'Entrance door closer', 'Main entrance', 'General'),
    ((SELECT id FROM buildings WHERE code = 'WEST'), 'WST-SK-01', 'Break room sink', 'Break room', 'Plumbing'),
    ((SELECT id FROM buildings WHERE code = 'LIB'), 'LIB-LT-02', 'Reading room light fixtures', 'Level 2', 'Electrical');

UPDATE requests AS request
SET building_id = building.id
FROM buildings AS building
WHERE lower(trim(split_part(split_part(request.location, ' · ', 1), ',', 1))) = lower(building.name);

GRANT SELECT, INSERT, UPDATE (name, area) ON buildings TO facilities_app;
GRANT SELECT, INSERT, UPDATE (name, room, category) ON equipment TO facilities_app;
GRANT USAGE ON SEQUENCE buildings_id_seq, equipment_id_seq TO facilities_app;
