// Copies the pure access code from @iris/auth (../src/access) into src/shared before every build, so the deployed
// function and every app read roles with exactly the same rules. src/shared is generated: edit ../src/access instead.
const fs = require('fs');
const path = require('path');
const from = path.join(__dirname, '..', '..', 'src', 'access');
const to = path.join(__dirname, '..', 'src', 'shared');
fs.mkdirSync(to, { recursive: true });
for (const f of ['claims.ts', 'accessDoc.ts']) {
  const banner = '// GENERATED from iris-auth/src/access/' + f + ' by scripts/copy-shared.js. Do not edit here.\n';
  fs.writeFileSync(path.join(to, f), banner + fs.readFileSync(path.join(from, f), 'utf8'));
}
console.log('copied shared access code → src/shared');
