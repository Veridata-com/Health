// The support playbook, bundled from ../support-playbook.md so Claude always gets the current text.
import playbook from '../support-playbook.md';

export const PLAYBOOK: string = playbook;

/** Added below every reply Claude sends on its own, so people know and can ask for a person. */
export const CLAUDE_FOOTER = {
  en: 'This reply was written with help from our assistant, following our support guide. If you would like a person to look at it, just reply and say so.',
  es: 'Esta respuesta se escribió con ayuda de nuestro asistente, siguiendo nuestra guía de soporte. Si prefieres que la revise una persona, responde y dínoslo.',
};
