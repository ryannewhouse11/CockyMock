INSERT INTO cockymock.teams (id, name)
VALUES ('00000000-0000-4000-8000-000000000001', 'CockyMock Development Team')
ON CONFLICT (id) DO NOTHING;

INSERT INTO cockymock.app_users (id, first_name, last_name, email) VALUES
('00000000-0000-4000-8000-000000000002', 'Alex', 'Smith', 'captain@example.com'),
('00000000-0000-4000-8000-000000000003', 'Jordan', 'Taylor', 'member@example.com')
ON CONFLICT (id) DO NOTHING;

INSERT INTO cockymock.memberships (team_id, user_id, role) VALUES
('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','CAPTAIN'),
('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003','MEMBER')
ON CONFLICT (user_id, team_id) DO NOTHING;
