// Run interactively. The bot token is never printed or passed as a process argument.
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir, networkInterfaces } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const projectRoot = fileURLToPath(new URL('../', import.meta.url));
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
const project = 'cprluwubsbishqwexlso';
const expectedBot = 'pereplet_bookshelf_bot';
async function readSecret(prompt) {
  if (!process.stdin.isTTY) throw new Error('Run this script in an interactive terminal.');
  process.stdout.write(prompt);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.setEncoding('utf8');
  return new Promise((resolve, reject) => {
    let value = '';
    const finish = () => { process.stdin.off('data', input); process.stdin.setRawMode(false); process.stdin.pause(); process.stdout.write('\n'); };
    const input = text => {
      for (const character of text) {
        if (character === '\u0003') { finish(); reject(new Error('Cancelled.')); return; }
        if (character === '\r' || character === '\n') { finish(); resolve(value.trim()); return; }
        if (character === '\u007f' || character === '\b') value = value.slice(0,-1);
        else if (/^[0-9a-z:_-]$/i.test(character)) value += character;
      }
    };
    process.stdin.on('data', input);
  });
}
function cli(args) {
  const result = spawnSync('npx', ['--yes','supabase@latest',...args], {stdio:'inherit', cwd:projectRoot});
  if (result.error || result.status !== 0) throw new Error('Supabase command failed. Check that `npx supabase login` has completed.');
}
let folder;
try {
  const token = await readSecret('Paste the token for @pereplet_bookshelf_bot (input is hidden): ');
  if (!/^\d+:[a-z0-9_-]{25,}$/i.test(token)) throw new Error('The token format is invalid.');
  const me = await fetch(`https://api.telegram.org/bot${token}/getMe`, {signal:AbortSignal.timeout(15000)}).then(response=>response.json());
  if (!me.ok || me.result?.username?.toLowerCase() !== expectedBot) throw new Error('This token does not belong to @pereplet_bookshelf_bot.');
  const webhookSecret = randomBytes(32).toString('hex');
  const origins = new Set(['http://127.0.0.1:4173','http://localhost:4173','http://127.0.0.1:4174','http://localhost:4174','http://127.0.0.1:4175','http://localhost:4175','https://geometry-software.github.io']);
  for (const addresses of Object.values(networkInterfaces())) for (const address of addresses || []) {
    if (address.family === 'IPv4' && !address.internal) for (const port of [4173,4174,4175]) origins.add(`http://${address.address}:${port}`);
  }
  folder = await mkdtemp(join(tmpdir(),'pereplet-bot-'));
  const secretsPath = join(folder,'bot.secrets');
  await writeFile(secretsPath, `TELEGRAM_BOT_TOKEN=${token}\nTELEGRAM_BOT_USERNAME=${expectedBot}\nTELEGRAM_WEBHOOK_SECRET=${webhookSecret}\nBOOKSHELF_ALLOWED_ORIGINS=${[...origins].join(',')}\n`, {mode:0o600});
  cli(['secrets','set','--project-ref',project,'--env-file',secretsPath]);
  cli(['functions','deploy','telegram-auth','--project-ref',project,'--no-verify-jwt']);
  const webhook = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
    method:'POST', headers:{'Content-Type':'application/json'}, signal:AbortSignal.timeout(15000),
    body:JSON.stringify({url:`https://${project}.supabase.co/functions/v1/telegram-auth?action=webhook`,secret_token:webhookSecret,allowed_updates:['message']})
  }).then(response=>response.json());
  if (!webhook.ok) throw new Error('Could not connect the Telegram webhook.');
  console.log('Bot connected: @' + expectedBot + '. Tell the agent setup is complete so account rules can be activated.');
} catch (error) {
  console.error(error instanceof Error && !error.message.includes('bot') ? error.message : 'Could not complete bot setup. Check the token and Supabase login.');
  process.exitCode = 1;
} finally {
  if (folder) await rm(folder,{recursive:true,force:true});
}
