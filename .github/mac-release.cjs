const { execFileSync } = require('node:child_process');
const pkg = require('../package.json');
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const test = pkg.mynbtChannel === 'test';
const branch = test ? 'apps-macos-port-test' : 'apps-macos-port';
if (process.env.GITHUB_REF && process.env.GITHUB_REF !== 'refs/heads/' + branch) {
  throw new Error('Wrong branch for ' + branch);
}
const prefix = 'v' + pkg.version + (test ? '-mac-test.' : '-mac.');
const latest = git('tag', '--list', '--sort=-version:refname', prefix + '*').split('\n')
  .find(tag => /^[1-9]\d*$/.test(tag.slice(prefix.length)));
const paths = [
  'package.json', 'package-lock.json', 'manager/src', 'manager/assets', 'apps/*/app.json',
  'apps/*/installer/*.js', ':(exclude)apps/*/installer/tests/**', 'platform/ecu-identify/variants.json',
  'platform/ecu-profiles/profiles.json', 'platform/ecu-profiles/values.json',
  ...pkg.build.files.filter(file => file.startsWith('docs/images/')),
];
if (test) paths.push('tools/build/test-dashboard.zip');
const changed = !latest || git('diff', '--name-only', latest, 'HEAD', '--', ...paths);
if (changed) {
  const revision = latest ? Number(latest.slice(prefix.length)) + 1 : 1;
  console.log(prefix.slice(1) + revision);
} else {
  console.error('Same app as ' + latest + '; skipping build and release.');
}
