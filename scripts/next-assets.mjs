import { cp, mkdir, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const source = join(root, 'dist');
const target = join(root, 'public');
await mkdir(target, { recursive: true });
for (const item of await readdir(source, { withFileTypes: true })) {
  if (item.name === 'assets' || /\.(css|js)$/.test(item.name)) {
    await cp(join(source, item.name), join(target, item.name), { recursive: true });
  }
}
// Only public browser configuration belongs here. Private API keys stay on the server.
const fields = {
  supabaseUrl: 'NEXT_PUBLIC_SUPABASE_URL', supabaseAnonKey: 'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  quoteFeedUrl: 'NEXT_PUBLIC_QUOTE_FEED_URL', contactEmail: 'NEXT_PUBLIC_CONTACT_EMAIL',
  whatsappNumber: 'NEXT_PUBLIC_WHATSAPP_NUMBER', businessHours: 'NEXT_PUBLIC_BUSINESS_HOURS',
  coachPhoto: 'NEXT_PUBLIC_COACH_PHOTO'
};
const overrides = Object.fromEntries(Object.entries(fields).filter(([, key]) => process.env[key])
  .map(([field, key]) => [field, process.env[key]]));
await writeFile(join(target, 'deployment-config.js'), 'window.TD_CONFIG=' + JSON.stringify(overrides) + ';\n');
