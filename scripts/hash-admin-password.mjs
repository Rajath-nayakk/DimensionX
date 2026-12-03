import crypto from 'node:crypto';
import readline from 'node:readline';

const ITERATIONS = 150000;

function hashPassword(password) {
  if (!password || password.length < 12) {
    throw new Error('Administrator password must be at least 12 characters long.');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.pbkdf2Sync(password, salt, ITERATIONS, 32, 'sha256').toString('hex');
  return `pbkdf2_sha256$${ITERATIONS}$${salt}$${derived}`;
}

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
rl.question('Enter new DimensionX Admin Password (min 12 chars): ', (pw) => {
  try {
    const formatted = hashPassword(pw.trim());
    console.log('\nGenerated ADMIN_PASSWORD_HASH (store in Cloudflare Pages secret or .dev.vars):');
    console.log(formatted);
    console.log('\nTo generate ADMIN_SESSION_SECRET:');
    console.log(crypto.randomBytes(48).toString('hex'));
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  } finally {
    rl.close();
  }
});
