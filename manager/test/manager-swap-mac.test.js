// SPDX-License-Identifier: GPL-3.0-only
// the hand-over from the old macOS Manager to the new one
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { startNew, takePlace } = require('#main/manager-swap-mac');

const macOnly = process.platform !== 'darwin';
const running = new Promise(() => {});
const takeLock = async () => {};

async function appBundle(parent, name, mark) {
  const bundle = join(parent, name + '.app');
  await fs.mkdir(join(bundle, 'Contents', 'MacOS'), { recursive: true });
  await fs.writeFile(join(bundle, 'Contents', 'Info.plist'),
    '<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0"><dict><key>CFBundleExecutable</key>' +
    '<string>' + name + '</string></dict></plist>\n');
  await fs.writeFile(join(bundle, 'Contents', 'MacOS', name), mark);
  return bundle;
}

async function setup(t) {
  const place = await fs.mkdtemp(join(__dirname, 'swap-mac-'));
  t.after(() => fs.rm(place, { force: true, recursive: true }));
  const exe = await appBundle(place, 'MyManager', 'old');
  const stage = join(place, 'new');
  await fs.mkdir(stage);
  const fresh = await appBundle(stage, 'MyManager', 'new');
  const zip = join(place, '1.3.5-mac-arm64.zip');
  execFileSync('/usr/bin/ditto', ['-c', '-k', '--keepParent', fresh, zip]);
  const folder = join(place, 'update');
  await fs.mkdir(folder);
  const file = join(folder, '1.3.5-mac-arm64.zip');
  await fs.rename(zip, file);
  const sha256 = createHash('sha256').update(await fs.readFile(file)).digest('hex');
  return { exe, place, folder, file, sha256, args: { exe, file, sha256, folder, limit: 800 } };
}

const leftovers = async parent => (await fs.readdir(parent)).filter(name => name.includes('.mynbt-'));

test('the new app takes the old bundle\'s place once it answers', { skip: macOnly }, async t => {
  const { exe, folder, place, args } = await setup(t);
  let swapped;
  await startNew({ ...args, start(started, target) {
    assert.equal(target, exe);
    assert.ok(started.endsWith('.mynbt-update'));
    swapped = takePlace({ exe, folder, takeLock, limit: 800 });
    return { ended: running, stop: assert.fail };
  } });
  await swapped;
  assert.equal(await fs.readFile(join(exe, 'Contents', 'MacOS', 'MyManager'), 'utf8'), 'new');
  assert.deepEqual(await leftovers(place), []);
});

test('a new app that closes at once leaves the old bundle untouched', { skip: macOnly }, async t => {
  const { exe, place, args } = await setup(t);
  const start = () => ({ ended: Promise.reject(new Error('it closed again')), stop: async () => {} });
  await assert.rejects(startNew({ ...args, start }), /did not start: it closed again/);
  assert.equal(await fs.readFile(join(exe, 'Contents', 'MacOS', 'MyManager'), 'utf8'), 'old');
  assert.deepEqual(await leftovers(place), []);
});

test('a damaged download is refused before anything is extracted', { skip: macOnly }, async t => {
  const { exe, place, args } = await setup(t);
  await fs.writeFile(args.file, 'damaged');
  await assert.rejects(startNew({ ...args, start: assert.fail }), /missing or damaged/);
  assert.equal(await fs.readFile(join(exe, 'Contents', 'MacOS', 'MyManager'), 'utf8'), 'old');
  assert.deepEqual(await leftovers(place), []);
});
