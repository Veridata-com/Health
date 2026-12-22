/**
 * Receives every email sent to the domain. It does as little as possible, so
 * it stays inside the free plan's CPU limit: keep the original message in
 * Supabase Storage, then tell the inbox where it is. The inbox reads it,
 * works out the thread and stores attachments.
 *
 * If the inbox can't be reached, a copy goes to BACKUP_TO (when set) and the
 * original stays in storage, so no mail is lost.
 */
export interface Env {
  INBOUND_URL: string;
  INBOUND_SECRET: string;
  SUPABASE_URL: string;
  SUPABASE_SECRET_KEY: string;
  BACKUP_TO?: string;
}

const MAX_BYTES = 25 * 1024 * 1024;

function supabaseHeaders(key: string): Record<string, string> {
  // The older service_role key is a JWT and also goes in Authorization.
  return key.startsWith('eyJ') ? { apikey: key, authorization: `Bearer ${key}` } : { apikey: key };
}

export default {
  async email(message: ForwardableEmailMessage, env: Env): Promise<void> {
    if (message.rawSize > MAX_BYTES) {
      message.setReject('Message too large');
      return;
    }
    try {
      const raw = await new Response(message.raw).arrayBuffer();
      const day = new Date().toISOString().slice(0, 10);
      const path = `raw/${day}/${crypto.randomUUID()}.eml`;

      const stored = await fetch(`${env.SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/mail/${path}`, {
        method: 'POST',
        headers: { ...supabaseHeaders(env.SUPABASE_SECRET_KEY), 'content-type': 'message/rfc822' },
        body: raw,
      });
      if (!stored.ok) throw new Error(`storage answered ${stored.status}: ${await stored.text()}`);

      const told = await fetch(env.INBOUND_URL, {
        method: 'POST',
        headers: { authorization: `Bearer ${env.INBOUND_SECRET}`, 'content-type': 'application/json' },
        body: JSON.stringify({ path, to: message.to, from: message.from }),
      });
      if (!told.ok) throw new Error(`inbox answered ${told.status}: ${await told.text()}`);
    } catch (err) {
      console.error('Inbound mail failed', message.to, err);
      if (env.BACKUP_TO) {
        await message.forward(env.BACKUP_TO);
        return;
      }
      // Without a backup, let it fail: the sender gets a bounce instead of
      // the mail vanishing silently. Set BACKUP_TO to avoid this.
      throw err;
    }
  },
};
