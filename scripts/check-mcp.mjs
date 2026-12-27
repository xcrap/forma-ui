import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { patience } from './patience.mjs';

// One long-lived process. Notifications, malformed requests and one bad lookup
// must leave the following request and its ID intact.
export function checkMcp(bin, catalog) {
  const request = (id, method, params) => JSON.stringify({ jsonrpc: '2.0', id, method, params });
  const call = (id, name, args) => request(id, 'tools/call', { name, arguments: args });
  const meta = { 'io.modelcontextprotocol/protocolVersion': '2026-07-28' };
  const input =
    [
      request(0, 'initialize', {
        protocolVersion: '2025-11-25',
        capabilities: {},
        clientInfo: { name: 'test', version: '1' },
      }),
      request(undefined, 'notifications/initialized'),
      request('tools', 'tools/list'),
      call(2, 'forma_info'),
      call(3, 'forma_search', { query: 'confirm delete' }),
      call(4, 'forma_docs', { id: 'button', format: 'react' }),
      call(5, 'forma_docs', { id: 'unknown-thing' }),
      call(6, 'forma_docs', { id: 'button', path: './file' }),
      call(7, 'unknown', {}),
      request(8, 'resources/list'),
      '{',
      request(9, 'server/discover', { _meta: meta }),
      request(10, 'ping', { _meta: meta }),
      request(11, 'server/discover', {
        _meta: { 'io.modelcontextprotocol/protocolVersion': '1900-01-01' },
      }),
      call(12, 'forma_docs', { id: 'dialog', format: 'html' }),
    ].join('\n') + '\n';
  const result = spawnSync(bin, ['mcp'], { input, encoding: 'utf8', timeout: patience });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  const replies = result.stdout
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
  assert.deepEqual(
    replies.map((r) => r.id),
    [0, 'tools', 2, 3, 4, 5, 6, 7, 8, null, 9, 10, 11, 12],
  );
  assert.ok(replies.every((r) => r.jsonrpc === '2.0'));
  assert.equal(replies[0].result.protocolVersion, '2025-11-25');
  assert.equal(replies[0].result.serverInfo.version, catalog.version);
  assert.deepEqual(
    replies[1].result.tools.map((t) => t.name),
    ['forma_search', 'forma_docs', 'forma_info'],
  );
  assert.ok(
    replies[1].result.tools.every(
      (t) => t.annotations.readOnlyHint && !t.annotations.openWorldHint,
    ),
  );
  const read = (i) => JSON.parse(replies[i].result.content[0].text);
  assert.equal(read(2).buildId, catalog.buildId);
  assert.equal(read(3).results[0].id, 'alert-dialog');
  assert.match(read(4).code, /<Button/);
  assert.equal(replies[5].result.isError, true);
  assert.deepEqual(
    replies.slice(6, 10).map((r) => r.error.code),
    [-32602, -32602, -32601, -32700],
  );
  assert.deepEqual(replies[10].result.supportedVersions, ['2026-07-28']);
  assert.equal(replies[11].result.resultType, 'complete');
  assert.equal(replies[12].error.code, -32022);
  assert.match(read(13).code, /data-fui="dialog"/);
}
