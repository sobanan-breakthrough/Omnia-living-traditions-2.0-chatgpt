import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Local Miniflare recovery only. Open the existing SQLite database read-only,
// take a consistent in-memory snapshot, then export and restore that snapshot.
// Default output contains counts only; private SQL is not printed or retained.
const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const python = String.raw`
import hashlib, json, pathlib, sqlite3, sys, datetime, os
root = pathlib.Path(sys.argv[1])
keep = sys.argv[2] == 'true'
tables = ['app_settings','app_users','entities','sources','events','saved_events','saved_entities','follows','learning_plans','plan_steps','journal_entries','organisation_claims','organisation_memberships','event_submissions','content_reports','change_outbox','notifications','source_runs','review_items','audit_log','rate_limits','email_jobs']
phase = 'find_existing_local_database'
source = snapshot = restored = None
try:
    candidates = []
    persistence = root / '.wrangler/state/v3/d1'
    for candidate in sorted(persistence.rglob('*.sqlite')):
        connection = sqlite3.connect(candidate.resolve().as_uri() + '?mode=ro', uri=True, timeout=10)
        present = {row[0] for row in connection.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        if set(tables).issubset(present):
            candidates.append(candidate)
        connection.close()
    assert len(candidates) == 1, 'Require exactly one existing application database'
    phase = 'readonly_snapshot'
    source = sqlite3.connect(candidates[0].resolve().as_uri() + '?mode=ro', uri=True, timeout=10)
    source.execute('PRAGMA query_only=ON')
    snapshot = sqlite3.connect(':memory:')
    source.backup(snapshot)
    source.close()
    source = None
    def counts(connection):
        return {table: connection.execute('SELECT COUNT(*) FROM "' + table + '"').fetchone()[0] for table in tables}
    expected = counts(snapshot)
    assert expected['entities'] > 0 and expected['events'] > 0 and expected['sources'] > 0
    phase = 'logical_export_and_isolated_restore'
    sql = '\n'.join(snapshot.iterdump())
    assert len(sql) > 100
    restored = sqlite3.connect(':memory:')
    restored.executescript(sql)
    restored.execute('PRAGMA foreign_keys=ON')
    assert restored.execute('PRAGMA integrity_check').fetchall() == [('ok',)]
    assert not restored.execute('PRAGMA foreign_key_check').fetchall()
    recovered = counts(restored)
    assert expected == recovered
    def digest(connection, table):
        rows = []
        for row in connection.execute('SELECT * FROM "' + table + '"'):
            serialised = json.dumps(list(row), ensure_ascii=False, separators=(',', ':'), default=lambda value: {'blob': value.hex()})
            rows.append(serialised)
        return hashlib.sha256('\n'.join(sorted(rows)).encode()).digest()
    assert all(digest(snapshot, table) == digest(restored, table) for table in tables)
    hosts = restored.execute('SELECT COUNT(*) FROM events e LEFT JOIN entities i ON i.id=e.institution_id WHERE i.id IS NULL').fetchone()[0]
    sources = restored.execute('SELECT COUNT(*) FROM events e LEFT JOIN sources s ON s.id=e.source_id WHERE s.id IS NULL').fetchone()[0]
    assert hosts == 0 and sources == 0
    if keep:
        directory = root / '.sites-runtime/recovery'
        directory.mkdir(parents=True, exist_ok=True, mode=0o700)
        filename = 'local-d1-' + datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%S%fZ') + '.sql'
        fd = os.open(directory / filename, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, 'w', encoding='utf-8') as output:
            output.write(sql)
    print(json.dumps({'status':'passed','scope':'existing local Miniflare SQLite snapshot exported and restored into isolated memory','checkedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceDatabaseMutated':False,'integrity':'ok','foreignKeyViolations':0,'unresolvedEventHosts':hosts,'unresolvedEventSources':sources,'applicationRowsIdentical':True,'tableCounts':recovered,'exportRetained':keep,'hostedRecoveryVerified':False}, indent=2))
except Exception as error:
    # SQLite messages can contain private SQL: report only phase and class.
    print(json.dumps({'status':'failed','phase':phase,'errorType':type(error).__name__,'sourceResetAttempted':False,'hostedRecoveryVerified':False}), file=sys.stderr)
    sys.exit(1)
finally:
    for connection in (source, snapshot, restored):
        if connection is not None:
            connection.close()
`;
const result = spawnSync('python3', ['-c', python, projectRoot, String(process.argv.includes('--keep-export'))], {
  encoding: 'utf8', timeout: 45_000, maxBuffer: 1024 * 1024,
});
if (result.stdout) process.stdout.write(result.stdout);
if (result.stderr) process.stderr.write(result.stderr);
if (result.error) process.stderr.write(JSON.stringify({ status: 'failed', phase: 'python_runtime', reason: 'Python 3 is required and the local check must finish within 45 seconds.', hostedRecoveryVerified: false }) + '\n');
process.exitCode = result.status ?? 1;

