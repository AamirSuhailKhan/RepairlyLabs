import { openAppDatabase, getSettingsAsync, launchReadiness } from '../src/data.mjs';
import { DATA_DIR } from '../src/config.mjs';

const db = await openAppDatabase({ dir: DATA_DIR });
try {
  const settings = await getSettingsAsync(db);
  const readiness = launchReadiness(settings);

  const checks = [
    ['Business name', Boolean(settings.business_name)],
    ['City', Boolean(settings.city)],
    ['Phone or WhatsApp', Boolean(settings.phone || settings.whatsapp)],
    ['Email', Boolean(settings.email)],
    ['Address', Boolean(settings.address)],
    ['Hours', Boolean(settings.hours)],
    ['Specific privacy contact', Boolean(settings.privacy_contact && !settings.privacy_contact.includes('Use the contact form'))],
    ['Service terms', Boolean(settings.terms && settings.terms.length >= 80)],
    ['Warranty policy', Boolean(settings.warranty && settings.warranty.length >= 40)]
  ];

  let failed = 0;
  for (const [name, ok] of checks) {
    if (ok) {
      console.log(`PASS ${name}`);
    } else {
      failed++;
      console.error(`FAIL ${name}`);
    }
  }

  const sampleCount = (await db.get('SELECT COUNT(*) AS n FROM products WHERE active=1 AND sample=1')).n;
  const verifiedCount = (await db.get('SELECT COUNT(*) AS n FROM products WHERE active=1 AND sample=0')).n;

  if (sampleCount > 0) {
    console.warn(`WARN ${sampleCount} active sample products still exist in database (hidden from public storefront).`);
  }
  if (verifiedCount === 0) {
    console.warn('WARN No verified live products; parts flow uses enquiry-only mode.');
  }

  if (!readiness.ready || failed > 0) {
    console.error(`Launch check failed: ${failed} required item(s) missing (${readiness.missing.join(', ')}).`);
    process.exitCode = 1;
  } else {
    console.log('Launch check passed.');
  }
} finally {
  await db.close?.();
}
