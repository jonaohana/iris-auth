#!/usr/bin/env node
// Makes one BREAK_GLASS_ACCOUNTS entry: node site-access-server/scripts/break-glass-entry.mjs you@example.com
// Asks the password (hidden, at least 12 characters), makes a fresh authenticator secret, and prints:
//   - the env entry to paste into BREAK_GLASS_ACCOUNTS (several entries: join with ;)
//   - an otpauth:// link to add to your authenticator app (1Password, Google Authenticator, Authy...)
// Nothing is written to disk or sent anywhere. Keep the password and the authenticator somewhere that does NOT depend on
// Firebase or your Google account (a password manager), or the emergency way in fails exactly when you need it.
import { randomBytes } from 'node:crypto';
import { createInterface } from 'node:readline';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const { hashSitePassword } = await import(pathToFileURL(join(here, '..', 'dist', 'password.js')).href);
const { base32Encode } = await import(pathToFileURL(join(here, '..', 'dist', 'breakGlass.js')).href);

const email = (process.argv[2] || '').trim().toLowerCase();
if (!/^[^\s@]+@[^\s@]+$/.test(email)) { console.error('Usage: node break-glass-entry.mjs you@example.com'); process.exit(1); }

function askHidden(q) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => { if (s.includes(q)) rl.output.write(s); };
    rl.question(q, (a) => { rl.close(); process.stdout.write('\n'); resolve(a); });
  });
}

const pw = await askHidden('Emergency password (12+ characters): ');
if (pw.trim().length < 12) { console.error('Too short: use at least 12 characters.'); process.exit(1); }
if ((await askHidden('Again: ')) !== pw) { console.error('The two passwords differ.'); process.exit(1); }

const hash = await hashSitePassword(pw);
const secret = base32Encode(randomBytes(20));
const label = encodeURIComponent(`iris emergency:${email}`);
console.log('\nBREAK_GLASS_ACCOUNTS entry (keep it secret, like a password):\n');
console.log(`${email}|${hash}|${secret}`);
console.log('\nAdd to your authenticator app (paste the link, or type the secret by hand):\n');
console.log(`otpauth://totp/${label}?secret=${secret}&issuer=iris%20emergency&algorithm=SHA1&digits=6&period=30`);
console.log(`\nSecret: ${secret}\n`);
