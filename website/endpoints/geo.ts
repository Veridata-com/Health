/** The visitor's country, so the quiz can preselect it. Nothing is stored. */
import { geo, route, send } from '../server/http';

export default route(['GET'], (req, res) => send(res, 200, { country: geo(req).country }));
