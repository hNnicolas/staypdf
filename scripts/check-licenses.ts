// Fails when a dependency uses a licence this project does not accept.
import { execFileSync } from 'node:child_process';

const SHIPPED = ['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', 'Zlib', '0BSD', 'OFL-1.1'];
/** Tools that only run on a developer's computer. */
const TOOLS = [...SHIPPED, 'MPL-2.0', 'BlueOak-1.0.0', 'CC0-1.0', 'CC-BY-4.0', 'Python-2.0', 'Unlicense'];

type Report = Record<string, { name: string }[]>;

function refused(args: string[], accepted: string[]): string[] {
  const output = execFileSync('pnpm', ['licenses', 'list', '--json', ...args], { encoding: 'utf8' });
  return Object.entries(JSON.parse(output) as Report).flatMap(([license, packages]) => {
    const choices = license.replace(/[()]/g, '').split(' OR ');
    const fine = choices.some((choice) => choice.split(' AND ').every((part) => accepted.includes(part.trim())));
    return fine ? [] : packages.map(({ name }) => `${name}: ${license}`);
  });
}

const problems = [...new Set([...refused(['--prod'], SHIPPED), ...refused([], TOOLS)])];
if (problems.length > 0) {
  console.error(`Licences to review:\n${problems.join('\n')}`);
  process.exit(1);
}
console.log('All licences are accepted.');
