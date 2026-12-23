// Rooktest: opent alle hoofdpagina's en meldt JS-fouten. Gebruik: npx next build && npx next start -p 3456, dan node scripts/smoke.js (vereist playwright).
import { createRequire } from 'module';
const load = createRequire(import.meta.url); // playwright staat globaal (NODE_PATH)
const { chromium } = load('playwright');
(async () => {
  const b = await chromium.launch();
  const routes = ['/', '/series', '/films', '/search?q=test', '/ranglijsten', '/challenge', '/links', '/creators', '/brands', '/upload', '/studio', '/login', '/mijn-lijst', '/genre/sci-fi', '/v/123e4567-e89b-12d3-a456-426614174000', '/serie/123e4567-e89b-12d3-a456-426614174000', '/@someone', '/embed/123e4567-e89b-12d3-a456-426614174000', '/nope-404', '/terms', '/privacy', '/reset-password'];
  for (const r of routes) {
    const p = await b.newPage();
    const errs = [];
    p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
    p.on('console', m => { if (m.type() === 'error' && !/supabase|Failed to load resource|ERR_|net::/.test(m.text())) errs.push(m.text().slice(0, 200)); });
    try { await p.goto((process.env.BASE || 'http://localhost:3456') + r, { waitUntil: 'domcontentloaded', timeout: 20000 }); await p.waitForTimeout(2500); } catch (e) { errs.push('NAV ' + e.message.slice(0,100)); }
    console.log(r, errs.length ? errs.join(' | ') : 'ok');
    await p.close();
  }
  await b.close();
})();
