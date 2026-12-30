// SPDX-License-Identifier: GPL-3.0-only
// which macOS release the Manager takes, and the file it keeps, against a pretend GitHub
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { ManagerUpdater, MAC_REPOSITORY: REPOSITORY } = require('#main/updater');

const API = 'https://api.github.com/repos/djcristi/nbt-aacp/releases/latest';
const FILES = 'https://github.com/' + REPOSITORY + '/releases/download/';
const NEW = Buffer.from('new mac Manager');
const SUM = 'sha256:' + createHash('sha256').update(NEW).digest('hex');

function file(version, arch, ext = 'zip') {
  return { name: `myNBT-Apps-Manager-${version}-mac-${arch}.${ext}`, size: NEW.length,
    browser_download_url: FILES + 'v' + version + '/' + arch + '.' + ext, digest: SUM };
}

function release(version, archs = ['arm64', 'x64']) {
  return { tag_name: 'v' + version, draft: false, prerelease: false, body: 'mac notes',
    assets: archs.flatMap(arch => [file(version, arch), file(version, arch, 'dmg')]) };
}

async function setup(t) {
  const place = await fs.mkdtemp(join(__dirname, 'updater-mac-'));
  t.after(() => fs.rm(place, { force: true, recursive: true }));
  const [exe, folder] = [join(place, 'Apps.app'), join(place, 'update')];
  await fs.mkdir(exe);
  const github = { answer: release('1.3.5'), asked: [] };
  async function fetch(url) {
    github.asked.push(url);
    return url === API ? Response.json(github.answer) : new Response(NEW);
  }
  const open = (version = '1.3.4', arch = 'arm64') => new ManagerUpdater({ version, exe, folder, fetch,
    takeLock: async () => {}, platform: 'darwin', arch });
  return { exe, folder, github, open };
}

test('a Mac takes the zip built for its processor, never the dmg or the other one', async t => {
  const { open } = await setup(t);
  assert.deepEqual(await open().check(), { version: '1.3.5', notes: 'mac notes', ready: false });
  assert.equal(REPOSITORY, 'djcristi/nbt-aacp');
  assert.equal((await open('1.3.4', 'x64').check()).version, '1.3.5');
});

test('only the architecture and a verifiable file are accepted', async t => {
  const { github, open } = await setup(t);
  github.answer = release('1.3.5', ['arm64']);
  assert.equal((await open('1.3.4', 'x64').check()), null);
  assert.equal((await open('1.3.4', 'arm64').check()).version, '1.3.5');
  github.answer = { ...release('1.3.5'), assets: release('1.3.5').assets.map(asset =>
    asset.name.endsWith('.zip') ? { ...asset, digest: null } : asset) };
  assert.equal(await open().check(), null);
  github.answer = release('1.3.4');
  assert.equal(await open().check(), null);
});

test('the download is kept under a macOS name and a later start sees it ready', async t => {
  const { exe, folder, open } = await setup(t);
  const updater = open();
  await updater.check();
  const parts = [];
  await updater.download(part => parts.push(part));
  assert.equal(parts.at(-1), 1);
  assert.deepEqual(await fs.readdir(folder), ['1.3.5-mac-arm64.zip']);
  assert.equal(await open().check().then(found => found.ready), true);
  await fs.writeFile(exe + '.mynbt-update', 'half');
  assert.equal(await open().finish(), false);
  assert.deepEqual((await fs.readdir(join(exe, '..'))).filter(name => name.includes('.mynbt-')), []);
});

test('Test only offers the newest matching prerelease, even on the next page', async t => {
  const { exe, folder } = await setup(t);
  function candidate(version, arch = 'arm64') {
    const name = 'myNBT-Apps-Manager-Test-' + version + '-mac-' + arch + '.zip';
    const asset = { name, size: NEW.length, digest: SUM, browser_download_url: FILES + 'v' + version + '/' + name };
    return { tag_name: 'v' + version, prerelease: true, assets: [asset] };
  }
  const first = Array(100).fill(release('9.9.9-mac.2'));
  const chosen = candidate('1.4.2-mac-test.10');
  const last = [candidate('2.0.0-mac-test.1', 'x64'), { ...candidate('3.0.0-mac-test.1'), draft: true },
    { ...candidate('4.0.0-mac-test.1'), prerelease: false }, candidate('2026.1.1'), chosen, candidate('1.4.2-mac-test.9')];
  const fetch = async url => {
    if (url === chosen.assets[0].browser_download_url) return new Response(NEW);
    assert.ok(url.startsWith('https://api.github.com/repos/' + REPOSITORY + '/releases?per_page=100&page='));
    return Response.json(url.endsWith('=1') ? first : last);
  };
  const open = version => new ManagerUpdater({ exe, folder, version, fetch, platform: 'darwin', arch: 'arm64', channel: 'test' });
  const app = open('1.4.2-mac-test.8');
  assert.equal((await app.check()).version, '1.4.2-mac-test.10');
  await app.download(() => {});
  assert.equal((await app.check()).ready, true);
  assert.equal(await open('1.4.2-mac-test.10').check(), null);
  last.push(candidate('2.0.0-mac-test.1'));
  assert.equal((await app.check()).version, '2.0.0-mac-test.1');
});


test('a start keeps only a newer download for this Mac', async t => {
  const { folder, open } = await setup(t);
  await fs.mkdir(folder);
  for (const name of ['1.3.3-mac-arm64.zip', '1.3.4-mac-arm64.zip', '1.3.5-mac-x64.zip', '1.3.5-mac-arm64.zip',
    '1.3.5-mac-arm64.zip.part']) {
    await fs.writeFile(join(folder, name), '');
  }
  assert.equal(await open().finish(), false);
  assert.deepEqual(await fs.readdir(folder), ['1.3.5-mac-arm64.zip']);
});

test('a Mac compares the upstream version first and the macOS revision second', async t => {
  const { github, folder, open } = await setup(t);
  for (const [running, published, offered] of [
    ['1.3.3-mac.1', '1.4.2-mac.1', true],
    ['1.3.3', '1.3.3-mac.1', true],
    ['1.3.3-mac.1', '1.3.3-mac.2', true],
    ['1.3.3-mac.2', '1.3.3-mac.1', false],
    ['1.3.3-mac.2', '1.3.3-mac.2', false],
    ['1.3.3-mac.9', '1.3.3-mac.10', true],
    ['1.3.3-mac.2', '1.3.4-mac.1', true],
    ['1.3.3-mac.2', '1.3.4', true],
    ['1.3.4-mac.1', '1.3.3-mac.9', false],
    ['1.3.3-mac.1', '2.0.0-mac.1', true],
  ]) {
    github.answer = release(published);
    assert.equal(Boolean(await open(running).check()), offered, running + ' to ' + published);
  }
  github.answer = release('1.3.3-mac.2');
  const updater = open('1.3.3-mac.1');
  await updater.check();
  await updater.download(() => {});
  assert.deepEqual(await fs.readdir(folder), ['1.3.3-mac.2-mac-arm64.zip']);
  assert.equal(await open('1.3.3-mac.1').check().then(found => found.ready), true);
  assert.equal(await open('1.3.3-mac.2').finish(), false);
  assert.deepEqual(await fs.readdir(folder), []);
});
