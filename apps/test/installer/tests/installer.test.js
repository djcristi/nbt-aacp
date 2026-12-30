// SPDX-License-Identifier: GPL-3.0-only
// installer, channel selection, catalog discovery and isolated uninstall checks for Test
const test = require('node:test');
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { discoverApps } = require('#main/apps');
const channels = require('../channels');
const { validatePayload } = require('../payload');
const paths = require('../paths');
const descriptor = require('../descriptor');

const ROOT = resolve(__dirname, '../../../..');

test('Test app is discovered in catalog with selective name and order', () => {
  const apps = discoverApps(ROOT);
  const app = apps.get('test');
  assert.ok(app);
  assert.equal(app.name, 'Test');
  assert.equal(app.fileCount, paths.PAYLOAD.length);
  assert.equal(paths.NAME, 'Test');
  assert.equal(paths.PREFIX, 'test');
  assert.equal(paths.LIBRARY, 'libTest.so');
});

test('D70BX7A0 (F10 B47 0F1F90) produces temporary-list channels for the 5 verified signals', () => {
  const out = channels.prepareFiles({ '12': 'D70BX7A0' });
  const text = out.channels.toString('utf8');
  assert.equal(text, [
    '12 428D 2 0.00025 1 6 0 list',
    '12 461B 2 0.01 1 -100 0 list',
    '12 4517 2 0.01 1 -100 0 list',
    '12 4841 2 0.15259 1 0 0 list',
    '12 4CF0 2 0.030518 1 0 0 list',
    '',
  ].join('\n'));
  assert.deepEqual(JSON.parse(out.tables.toString('utf8')), { '12': 'D70BX7A0' });
  assert.deepEqual(channels.match(text, out.tables.toString('utf8')), { '12': 'D70BX7A0' });
});

test('no table selected leaves channels empty so the reader stays off', () => {
  assert.deepEqual(channels.prepareFiles({ '12': '' }), { channels: null, tables: null });
});

test('Test payload validation refuses foreign library or wrong manifest', () => {
  const bad = Object.fromEntries(paths.PAYLOAD.map(name => [name, Buffer.from('x')]));
  assert.throws(() => validatePayload(bad, new Map()));
});

test('Test uninstall removes only Test managed files and logs', async () => {
  const removed = [];
  const commands = [];
  let dirRemoved = false;
  const nbt = {
    paths,
    directoryExists: async () => true,
    validateFiles: async () => {},
    exists: async () => false,
    remove: async name => removed.push(name),
    removeDirectory: async () => { dirRemoved = true; },
    run: async cmd => { commands.push(cmd); return ''; },
  };
  await descriptor.uninstall(nbt, () => {});
  assert.ok(removed.includes('armed'));
  assert.ok(removed.includes('Test.manifest'));
  assert.ok(removed.includes('libTest.so'));
  assert.ok(removed.includes('channels'));
  assert.ok(removed.every(item => !/BoostSport|Battery|Temperatures|NbtAndroidAuto/i.test(item)));
  assert.ok(commands.every(cmd => !/boost-sport|battery|temperatures|NbtAndroidAuto/i.test(cmd)));
  assert.equal(dirRemoved, true);
});
