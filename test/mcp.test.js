import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough, Readable } from 'node:stream';
import { serveMcp } from '../server/mcp.js';

const tools = [{ name: 'echo', inputSchema: { type: 'object' } }];
const request = (id, method, params) => ({ jsonrpc: '2.0', id, method, params });
const initialize = protocolVersion => request(0, 'initialize', {
  protocolVersion, capabilities: {}, clientInfo: { name: 'test', version: '1' }
});
const initialized = request(undefined, 'notifications/initialized');

async function exchange(...messages) {
  const bytes = Buffer.from(messages.map(m => typeof m === 'string' ? m : JSON.stringify(m)).join('\r\n') + '\r\n');
  const split = bytes.indexOf('果') + 1; // 允许 UTF-8 字符跨两次读取。
  const input = Readable.from([bytes.subarray(0, split), bytes.subarray(split)]);
  const output = new PassThrough({ highWaterMark: 16 });
  let text = '';
  output.setEncoding('utf8').on('data', data => { text += data; });
  const calls = [];
  await serveMcp({ input, output, tools, version: '1', call(name, args) {
    calls.push({ name, args });
    if (args.fail) throw new Error('revision conflict');
    return args;
  } });
  const replies = text.split('\n');
  assert.equal(replies.pop(), '');
  return { calls, replies: replies.map(line => JSON.parse(line)) };
}

test('MCP 协商旧版，工具按顺序执行，结果同时提供 JSON 文本和结构化内容', async () => {
  const args = { title: '果园\n测试' };
  const { calls, replies } = await exchange(initialize('2025-06-18'), initialized,
    request('list', 'tools/list'), request(2, 'tools/call', { name: 'echo', arguments: args }),
    request(3, 'tools/call', { name: 'echo', arguments: { fail: true } }), request(4, 'ping'));
  assert.deepEqual(replies.map(r => r.id), [0, 'list', 2, 3, 4]);
  assert.equal(replies[0].result.protocolVersion, '2025-06-18');
  assert.deepEqual(replies[0].result.capabilities, { tools: {} });
  assert.deepEqual(replies[1].result.tools, tools);
  assert.equal(calls.length, 2);
  assert.deepEqual(replies[2].result.structuredContent, args);
  assert.deepEqual(JSON.parse(replies[2].result.content[0].text), args);
  assert.equal(replies[3].result.isError, true);
  assert.equal(replies[3].result.content[0].text, 'revision conflict');
  assert.deepEqual(replies[4].result, {});
});

test('MCP 拒绝无效请求，通知和未完成初始化的请求不会触发写入', async () => {
  const invoke = id => request(id, 'tools/call', { name: 'echo' });
  const { calls, replies } = await exchange('bad JSON', null, invoke(1), initialize('unknown'), invoke(2), initialized,
    invoke(undefined), invoke(null), invoke(1.5), request(3, 'tools/call', { name: 'echo', arguments: [] }),
    request(4, 'tools/call', { name: 'missing' }), request(5, 'unknown'), [invoke(6)], { ...invoke(7), result: {} },
    request(8, 'ping'));
  assert.deepEqual(calls, []);
  assert.equal(replies[3].result.protocolVersion, '2025-11-25');
  assert.deepEqual(replies.map(r => r.error?.code),
    [-32700, -32600, -32602, undefined, -32602, -32600, -32600, -32602, -32602, -32601, -32600, -32600, undefined]);
  assert.equal(replies.at(-1).id, 8);
});

test('MCP 2025-03-26 收到批次后只应答有 id 的请求', async () => {
  const { replies } = await exchange(initialize('2025-03-26'), [initialized, request(1, 'ping'), request(2, 'tools/list')]);
  assert.deepEqual(replies[1].map(r => r.result), [{}, { tools }]);
});

test('MCP 新协议逐次确认元数据，允许直接调用，支持发现和版本协商', async () => {
  const metadata = version => ({ 'io.modelcontextprotocol/protocolVersion': version, 'io.modelcontextprotocol/clientCapabilities': {} });
  const _meta = metadata('2026-07-28');
  const invoke = (id, meta) => request(id, 'tools/call', { name: 'echo', _meta: meta });
  const { calls, replies } = await exchange(invoke(1, _meta), request(2, 'server/discover', { _meta }),
    invoke(3, metadata('unknown')), invoke(4), invoke(5, { 'io.modelcontextprotocol/protocolVersion': '2026-07-28' }),
    request(6, 'tools/list', { _meta }));
  assert.deepEqual(calls, [{ name: 'echo', args: {} }]);
  assert.equal(replies[0].result.resultType, 'complete');
  const discover = replies[1].result;
  assert.equal(discover._meta['io.modelcontextprotocol/serverInfo'].name, 'guoyuan');
  assert.ok(discover.supportedVersions.includes('2026-07-28'));
  assert.equal(replies[2].error.code, -32022);
  assert.deepEqual(replies[2].error.data, { requested: 'unknown', supported: discover.supportedVersions });
  assert.equal(replies[3].error.code, -32602);
  assert.equal(replies[4].error.code, -32602);
  assert.deepEqual(replies[5].result.tools, tools);
});
