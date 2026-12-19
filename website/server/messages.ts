/**
 * The API's error messages in Spanish. The website sends its language in the
 * x-nunio-lang header; errors keep their English text everywhere else.
 */
import type { IncomingMessage } from 'node:http';

export type Lang = 'en' | 'es';

export function langOf(req: IncomingMessage): Lang {
  const v = req.headers['x-nunio-lang'];
  return (Array.isArray(v) ? v[0] : v) === 'es' ? 'es' : 'en';
}

const ES: Record<string, string> = {
  'Finish the quiz first.': 'Termina primero el test.',
  'Checkout could not open. Try again in a moment.': 'No se pudo abrir el pago. Vuelve a intentarlo en un momento.',
  'A few answers are missing. Go back and check age, sex and country.': 'Faltan algunas respuestas. Vuelve atrás y revisa edad, sexo y país.',
  'Your answers were not found in this browser. Open the link on the device you took the quiz on.':
    'No encontramos tus respuestas en este navegador. Abre el enlace en el dispositivo donde hiciste el test.',
  'The payment has not gone through yet. Refresh in a moment.': 'El pago aún no se ha completado. Recarga en un momento.',
  'This payment belongs to different answers.': 'Este pago corresponde a otras respuestas.',
  'That email address looks incomplete.': 'A ese correo parece que le falta algo.',
  'Payments are not switched on yet. Please check back soon.': 'Los pagos aún no están activos. Vuelve a mirar pronto.',
  'That payment link is not valid.': 'Ese enlace de pago no es válido.',
  'Signups are not switched on yet. Please try again soon.': 'La lista de espera aún no está activa. Vuelve a intentarlo pronto.',
  'The database did not answer. Try again in a moment.': 'La base de datos no respondió. Vuelve a intentarlo en un momento.',
  'Something went wrong on our side. Try again in a moment.': 'Algo falló por nuestra parte. Vuelve a intentarlo en un momento.',
};

/** An error message in the request's language. */
export function say(req: IncomingMessage, message: string): string {
  return langOf(req) === 'es' ? (ES[message] ?? message) : message;
}
