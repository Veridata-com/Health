// Claude's connector: POST JSON-RPC to /mcp/<MCP_TOKEN>. See server/mcp.ts.
import { same } from '../server/auth';
import { HttpError, query, readJson, route, send } from '../server/http';
import { handle } from '../server/mcp';

export default route(['POST', 'GET', 'DELETE'], async (req, res) => {
  const bearer = (req.headers.authorization ?? '').replace(/^Bearer\s+/i, '');
  if (!process.env.MCP_TOKEN) throw new HttpError(503, 'Set MCP_TOKEN in Vercel to connect Claude.');
  if (!same(query(req).get('token'), process.env.MCP_TOKEN) && !same(bearer, process.env.MCP_TOKEN)) throw new HttpError(401, 'Not allowed.');
  // Stateless server: no event stream to open and no session to end.
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' }, { allow: 'POST' });
  const body = await readJson<unknown>(req, 1_000_000);
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.map((m) => handle(m)))).filter(Boolean);
    if (!out.length) return void res.writeHead(202).end();
    return send(res, 200, out);
  }
  const out = await handle(body as never);
  if (!out) return void res.writeHead(202).end();
  send(res, 200, out);
});
