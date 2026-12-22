import { clearCookie } from '../../server/admin';
import { route, send } from '../../server/http';

export default route(['POST'], (_req, res) => send(res, 200, { ok: true }, { 'set-cookie': clearCookie() }));
