// scripts/init.mjs
import { readFileSync, writeFileSync, copyFileSync, existsSync, rmSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

const name = process.argv[2];
if (!name || !/^[a-z0-9][a-z0-9-]*$/.test(name)) {
  console.error('Usage: node scripts/init.mjs <project-name>  (lowercase, hyphens)');
  process.exit(1);
}
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
pkg.name = name;
pkg.version = '0.1.0';
writeFileSync('package.json', JSON.stringify(pkg, null, 2) + '\n');
if (!existsSync('.env')) {
  copyFileSync('.env.example', '.env');
  const secret = randomBytes(48).toString('base64url');
  writeFileSync('.env', readFileSync('.env', 'utf8').replace(/JWT_SECRET=.*/, `JWT_SECRET=${secret}`));
  console.log('Created .env with a generated JWT_SECRET.');
}
console.log(`Project renamed to "${name}".`);
console.log('Next: docker compose up -d && npm run db:migrate && npm run dev');
rmSync('scripts/init.mjs', { force: true });
