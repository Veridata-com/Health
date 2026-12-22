// Prints the current login code for the local test key (npm run dev only).
import { createHmac } from 'node:crypto';

const key = Buffer.from('12345678901234567890');
const msg = Buffer.alloc(8);
msg.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
const h = createHmac('sha1', key).update(msg).digest();
const o = h[h.length - 1] & 0xf;
console.log(String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0'));
