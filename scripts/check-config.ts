// A published site must not show unknown legal information.
import { missingValues } from '../src/config/site.ts';

const missing = missingValues();
const release = process.env.STAYPDF_RELEASE === '1' || process.env.VERCEL_ENV === 'production';
if (missing.length > 0) {
  const list = missing.map((value) => `  - ${value}`).join('\n');
  const text = `src/config/site.ts still has values to fill in:\n${list}`;
  if (release) {
    console.error(`${text}\nThe production build stops here.`);
    process.exit(1);
  }
  console.warn(`${text}\nThey stay visible on the pages. A production build would fail.`);
}
