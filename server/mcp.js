// MCP stdio。stdout 只写一行一个的 JSON-RPC 响应，诊断信息走 stderr。
import { createInterface } from 'node:readline';
import { once } from 'node:events';

const MODERN = '2026-07-28';
const LEGACY = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const supportedVersions = [MODERN, ...LEGACY];
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const error = (id, code, message, data) => ({ jsonrpc: '2.0', id, error: { code, message, data } });
const capabilities = { tools: {} };
const instructions = '只处理用户指定范围内的果园任务。写入前先读取最新 revision，遇到冲突重新核对。完成后提交结果到“待检验”，由用户验收。';

export async function serveMcp({ version, tools, call, input = process.stdin, output = process.stdout }) {
  const serverInfo = { name: 'guoyuan', title: '果园 Orchard', version };
  const meta = { 'io.modelcontextprotocol/serverInfo': serverInfo };
  let legacyVersion, ready = false;

  function handle(message) {
    const { id, method, params = {} } = message ?? {};
    const validId = typeof id === 'string' || Number.isSafeInteger(id);
    if (message?.jsonrpc !== '2.0' || typeof method !== 'string' || 'result' in message || 'error' in message ||
        (id !== undefined && !validId))
      return error(validId ? id : undefined, -32600, 'Invalid request');
    // 所有通知都没有响应，也绝不能通过无 id 的 tools/call 触发写入。
    if (id === undefined) {
      if (method === 'notifications/initialized' && legacyVersion && object(params)) ready = true;
      return;
    }
    if (!object(params) || (params._meta !== undefined && !object(params._meta)))
      return error(id, -32602, 'Invalid params');

    // 新协议逐请求确认版本与能力。旧协议仅在 initialize 时协商一次。
    const requested = params._meta?.['io.modelcontextprotocol/protocolVersion'];
    const client = params._meta?.['io.modelcontextprotocol/clientCapabilities'];
    const modern = requested !== undefined || client !== undefined || method === 'server/discover';
    const ok = result => ({ jsonrpc: '2.0', id, result: modern ? { resultType: 'complete', _meta: meta, ...result } : result });
    if (modern) {
      if (typeof requested !== 'string' || !object(client))
        return error(id, -32602, 'Expected protocolVersion and clientCapabilities in params._meta');
      if (requested !== MODERN)
        return error(id, -32022, 'Unsupported protocol version', { requested, supported: supportedVersions });
      if (method === 'server/discover') return ok({ supportedVersions, capabilities, instructions });
    } else if (method === 'initialize') {
      if (typeof params.protocolVersion !== 'string') return error(id, -32602, 'Expected protocolVersion');
      if (legacyVersion) return error(id, -32600, 'Already initialized');
      legacyVersion = LEGACY.includes(params.protocolVersion) ? params.protocolVersion : LEGACY[0];
      return ok({ protocolVersion: legacyVersion, capabilities, serverInfo, instructions });
    } else if (!ready && method !== 'ping') {
      return error(id, -32602, 'Send initialize and notifications/initialized or supply MCP request metadata');
    }

    if (method === 'ping') return ok({});
    if (method === 'tools/list') {
      if (params.cursor !== undefined) return error(id, -32602, 'Invalid cursor');
      return ok({ tools });
    }
    if (method !== 'tools/call') return error(id, -32601, 'Method not found');
    const { name, arguments: args = {} } = params;
    if (typeof name !== 'string' || !object(args)) return error(id, -32602, 'Expected tool name and argument object');
    if (!tools.some(t => t.name === name)) return error(id, -32602, 'Unknown tool: ' + name);
    try {
      const result = call(name, args);
      return ok({ content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: result });
    } catch (e) {
      return ok({ isError: true, content: [{ type: 'text', text: String(e?.message ?? e) }] });
    }
  }

  function receive(line) {
    let message;
    try { message = JSON.parse(line); }
    catch { return error(undefined, -32700, 'Parse error'); }
    // 只有 2025-03-26 版要求接收 JSON-RPC 批次。
    if (legacyVersion === '2025-03-26' && Array.isArray(message) && message.length) {
      const replies = message.map(handle).filter(Boolean);
      return replies.length ? replies : undefined;
    }
    return handle(message);
  }

  const lines = createInterface({ input, terminal: false, crlfDelay: Infinity });
  for await (const line of lines) {
    const reply = receive(line);
    if (reply && !output.write(JSON.stringify(reply) + '\n')) await once(output, 'drain');
  }
}
