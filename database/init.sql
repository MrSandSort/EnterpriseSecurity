CREATE TABLE requests (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title varchar(100) NOT NULL CHECK (length(trim(title)) > 0),
    location varchar(80) NOT NULL CHECK (length(trim(location)) > 0),
    category varchar(24) NOT NULL CHECK (category IN ('Electrical', 'Plumbing', 'Heating & cooling', 'General')),
    priority varchar(12) NOT NULL CHECK (priority IN ('Normal', 'High', 'Urgent')),
    description varchar(1000) NOT NULL CHECK (length(trim(description)) > 0),
    status varchar(16) NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'In progress', 'Resolved')),
    created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO requests (title, location, category, priority, description, status, created_at) VALUES
    ('Door closer needs adjustment', 'North Building · Main entrance', 'General', 'Normal', 'The entrance door was closing too quickly. The closer was adjusted and tested.', 'Resolved', now() - interval '2 days'),
    ('Reading room lights flickering', 'Library · Level 2', 'Electrical', 'Normal', 'The two fixtures above the west study tables flicker after switching on.', 'In progress', now() - interval '1 day'),
    ('Water leaking under sink', 'West Building · Break room', 'Plumbing', 'Urgent', 'Water is pooling in the cabinet beneath the sink. The area has been marked to prevent slips.', 'Open', now() - interval '3 hours');
