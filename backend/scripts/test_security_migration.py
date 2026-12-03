"""Validate the P0 SQL migration in a disposable local PostgreSQL cluster.

No DATABASE_URL or application environment files are read. No TCP listener is
opened. PostgreSQL binaries must be installed on PATH.
"""
import json
from pathlib import Path
import shutil
import subprocess
import tempfile


def run(args, **kwargs):
    result = subprocess.run(args, text=True, capture_output=True, check=False, **kwargs)
    if result.returncode:
        raise RuntimeError(result.stderr or result.stdout)
    return result.stdout


def main():
    binaries = {name: shutil.which(name) for name in ('initdb', 'pg_ctl', 'psql')}
    if not all(binaries.values()):
        raise RuntimeError('Install PostgreSQL and put initdb, pg_ctl, and psql on PATH.')
    with tempfile.TemporaryDirectory(prefix='portfolify-security-db-') as directory:
        base = Path(directory)
        data = base / 'data'
        socket = base / 'socket'
        socket.mkdir()
        started = False
        try:
            run([binaries['initdb'], '-D', str(data), '--auth=trust', '--no-locale'])
            run([binaries['pg_ctl'], '-D', str(data), '-l', str(base / 'server.log'),
                 '-o', f"-k {socket} -c listen_addresses=''", '-w', 'start'])
            started = True
            psql = [binaries['psql'], '-h', str(socket), '-d', 'postgres', '-v', 'ON_ERROR_STOP=1']
            run(psql, input='''
CREATE TABLE users (id text PRIMARY KEY);
CREATE TABLE portfolios (id text PRIMARY KEY, user_id text REFERENCES users(id), schema_data jsonb, chat_history jsonb);
CREATE TABLE portfolio_versions (id text PRIMARY KEY, portfolio_id text REFERENCES portfolios(id), snapshot_data jsonb);
INSERT INTO users VALUES ('owner'), ('other');
INSERT INTO portfolios VALUES ('p', 'owner',
'{"meta":{"title":"Keep this"},"aiChatbot":{"enabled":true,"apiKey":"remove-me"},"sections":[{"data":{"name":"Sam","accessToken":"remove-too"}}]}',
'[{"role":"user","content":"Keep chat","api_key":"remove-chat-key"}]');
INSERT INTO portfolio_versions VALUES ('v','p','{"aiChatbot":{"apiKey":"old-secret"},"sections":[]}');
''')
            migration = (Path(__file__).resolve().parents[1] / 'src/db/migrations/0001_p0_security.sql').read_text()
            run(psql, input=migration)
            run(psql, input='''
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM portfolios WHERE schema_data::text LIKE '%remove-%' OR chat_history::text LIKE '%remove-%') THEN RAISE EXCEPTION 'credentials survived'; END IF;
  IF EXISTS (SELECT 1 FROM portfolio_versions WHERE snapshot_data::text LIKE '%old-secret%') THEN RAISE EXCEPTION 'snapshot credential survived'; END IF;
  IF (SELECT schema_data->'meta'->>'title' FROM portfolios WHERE id='p') <> 'Keep this' THEN RAISE EXCEPTION 'content changed'; END IF;
  IF (SELECT schema_data->'sections'->0->'data'->>'name' FROM portfolios WHERE id='p') <> 'Sam' THEN RAISE EXCEPTION 'nested content changed'; END IF;
END $$;
INSERT INTO portfolio_chatbot_settings VALUES ('p','owner',true,'openai','gpt-4o-mini','enc:test');
INSERT INTO oauth_states VALUES ('hash','owner',now()+interval '15 minutes');
DELETE FROM oauth_states WHERE state_hash='hash' AND user_id='owner' AND expires_at > now();
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM oauth_states WHERE state_hash='hash') THEN RAISE EXCEPTION 'state not consumed'; END IF;
END $$;
''')
            run(psql, input=migration)
            print(json.dumps({'migration': 'passed', 'checks': ['schema creation', 'nested credential removal', 'snapshot cleanup', 'content preserved', 'state consumption', 'repeat application']}))
        finally:
            if started:
                run([binaries['pg_ctl'], '-D', str(data), '-m', 'fast', '-w', 'stop'])


if __name__ == '__main__':
    main()
