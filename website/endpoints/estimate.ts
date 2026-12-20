/**
 * Works out the free result: the number and its range, plus counts for the
 * locked report. Answers are used for this calculation only, never stored.
 */
import { cleanAnswers, compute } from '../server/model';
import { HttpError, readJson, route, send } from '../server/http';

export default route(['POST'], async (req, res) => {
  const body = await readJson<{ answers?: unknown }>(req, 8000);
  const answers = cleanAnswers(body.answers);
  if (!answers) throw new HttpError(400, 'A few answers are missing. Go back and check age, sex and country.');
  const { free } = compute(answers);
  send(res, 200, { result: free });
});
