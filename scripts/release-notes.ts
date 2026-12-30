// Prints the notes of a version, taken from CHANGELOG.md. Fails when it has none, or no date.
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const { version } = JSON.parse(readFileSync(new URL('package.json', root), 'utf8')) as { version: string };
const changelog = readFileSync(new URL('CHANGELOG.md', root), 'utf8');
const section = changelog.split(/^## /m).find((part) => part.startsWith(`[${version}] - `));
if (!section || !/^\S+ - \d{4}-\d{2}-\d{2}\n/.test(section)) {
  console.error(`CHANGELOG.md needs a "## [${version}] - YYYY-MM-DD" section.`);
  process.exit(1);
}
// GitHub shows every line break of a release.
const notes = section.slice(section.indexOf('\n')).replace(/\n +/g, ' ').trim();
const site = 'https://staypdf.vercel.app';
const readme = 'https://github.com/hNnicolas/staypdf#run-it';
console.log(
  `The version online at ${site}. To run it yourself, download the source code below and follow the [README](${readme}).\n\n${notes}`,
);
