/**
 * Free support lines shown on the support screen after a positive mood
 * screen. Each number was checked on CHECKED_ON at the operator's website,
 * a government page or the operator's Find A Helpline entry (source). Countries
 * with no checked line get the emergency number (112 unless EMERGENCY lists
 * another) and the advice to talk to a doctor.
 */
import type { Country } from '@/data/registry';

export const CHECKED_ON = '2026-12-12';

export interface Helpline {
  name: string;
  number: string;
  /** Dialable form for the tel: link. */
  dial: string;
  hours: { en: string; nl: string };
  source: string;
}

const ALWAYS = { en: 'Day and night, free', nl: 'Dag en nacht, gratis' };

export const HELPLINES: Partial<Record<Country, Helpline[]>> = {
  NL: [{ name: '113 Zelfmoordpreventie', number: '113', dial: '113', hours: ALWAYS, source: 'https://www.113.nl' }],
  DE: [
    { name: 'TelefonSeelsorge', number: '0800 111 0 111', dial: '08001110111', hours: ALWAYS, source: 'https://www.telefonseelsorge.de' },
    { name: 'TelefonSeelsorge', number: '0800 111 0 222', dial: '08001110222', hours: ALWAYS, source: 'https://www.telefonseelsorge.de' },
  ],
  BE: [
    { name: 'Zelfmoordlijn 1813', number: '1813', dial: '1813', hours: ALWAYS, source: 'https://www.zelfmoord1813.be' },
    { name: 'Centre de Prévention du Suicide', number: '0800 32 123', dial: '080032123', hours: ALWAYS, source: 'https://www.preventionsuicide.be' },
  ],
  DK: [{ name: 'Livslinien', number: '70 201 201', dial: '70201201', hours: { en: 'Daily 09:00 to 05:00', nl: 'Dagelijks 09:00 tot 05:00' }, source: 'https://www.livslinien.dk' }],
  SE: [{ name: 'Självmordslinjen (Mind)', number: '90101', dial: '90101', hours: ALWAYS, source: 'https://mind.se' }],
  EE: [{ name: 'Eluliin', number: '126', dial: '126', hours: { en: 'Evenings, from 19:00', nl: "'s Avonds, vanaf 19:00" }, source: 'https://findahelpline.com/organizations/emotsionaalse-toe-telefon-eluliin' }],
  HU: [{ name: 'Lelki Elsősegély', number: '116 123', dial: '116123', hours: ALWAYS, source: 'https://sos116-123.hu' }],
  SI: [{ name: 'Zaupni telefon Samarijan', number: '116 123', dial: '116123', hours: ALWAYS, source: 'https://findahelpline.com/organizations/zaupni-telefon-samarijan' }],
  CZ: [{ name: 'Linka první psychické pomoci', number: '116 123', dial: '116123', hours: ALWAYS, source: 'https://findahelpline.com/organizations/linka-prvni-psychicke-pomoci' }],
  FR: [{ name: '3114', number: '3114', dial: '3114', hours: ALWAYS, source: 'https://3114.fr' }],
  ES: [{ name: 'Línea 024', number: '024', dial: '024', hours: ALWAYS, source: 'https://www.sanidad.gob.es/linea024/home.htm' }],
  AT: [{ name: 'TelefonSeelsorge', number: '142', dial: '142', hours: ALWAYS, source: 'https://www.telefonseelsorge.at' }],
  FI: [{ name: 'MIELI Crisis Helpline', number: '09 2525 0111', dial: '0925250111', hours: ALWAYS, source: 'https://mieli.fi' }],
  US: [{ name: '988 Suicide & Crisis Lifeline', number: '988', dial: '988', hours: ALWAYS, source: 'https://988lifeline.org' }],
  CA: [{ name: '9-8-8 Suicide Crisis Helpline', number: '988', dial: '988', hours: ALWAYS, source: 'https://988.ca' }],
  UK: [{ name: 'Samaritans', number: '116 123', dial: '116123', hours: ALWAYS, source: 'https://www.samaritans.org' }],
  MX: [{ name: 'Línea de la Vida', number: '800 911 2000', dial: '8009112000', hours: ALWAYS, source: 'https://www.gob.mx/salud/conadic' }],
  BR: [{ name: 'CVV', number: '188', dial: '188', hours: ALWAYS, source: 'https://cvv.org.br' }],
};

/** Emergency numbers where they differ from 112. */
const EMERGENCY: Partial<Record<Country, string>> = { US: '911', CA: '911', MX: '911', AR: '911', UK: '999', BR: '192', CN: '120', JP: '119' };

export function emergencyFor(country: string | undefined): string {
  return (country && EMERGENCY[country as Country]) || '112';
}

export function helplinesFor(country: string | undefined): Helpline[] {
  return (country && HELPLINES[country as Country]) || [];
}
