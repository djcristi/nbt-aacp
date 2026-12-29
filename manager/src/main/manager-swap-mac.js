// SPDX-License-Identifier: GPL-3.0-only
// put a downloaded macOS Manager in the place of the running app. A .app cannot be overwritten in place while it
// runs, so the new version is extracted next to the old one, starts from there and swaps the two folders after the
// old one has closed (macOS allows renaming a running app).
const { execFile, spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const { basename, dirname, join } = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { InstallError } = require('#nbt/errors');
const { holds } = require('./manager-swap');

// names the app to replace in the new version's environment
const REPLACES = 'MYNBT_MANAGER_FILE';
const START_LIMIT = 120000;
const UNLOCK_LIMIT = 60000;
const PAUSE = 200;

const incoming = bundle => bundle + '.mynbt-update';
const backup = bundle => bundle + '.mynbt-old';
const marker = folder => join(folder, 'started');

const dropIncoming = bundle => fs.rm(incoming(bundle), { force: true, recursive: true }).catch(() => {});

async function checkWritable(bundle) {
  const test = incoming(bundle) + '.check';
  try {
    await fs.writeFile(test, '');
  } catch {
    throw new InstallError('This Mac doesn\'t let the Manager change the app in its folder, ' + dirname(bundle) + '.');
  } finally {
    await fs.rm(test, { force: true }).catch(() => {});
  }
}

function run(command, args) {
  return new Promise((resolve, reject) => {
    execFile(command, args, { timeout: 120000, maxBuffer: 4 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) reject(new Error(basename(command) + ' failed: ' + String(stderr || error.message).trim()));
      else resolve(stdout);
    });
  });
}

// unzip the release package and put its one .app where the new version starts from
async function extract(zip, folder, bundle) {
  const place = await fs.mkdtemp(join(folder, 'extract-'));
  try {
    await run('/usr/bin/ditto', ['-x', '-k', zip, place]);
    const apps = (await fs.readdir(place)).filter(name => name.endsWith('.app'));
    if (apps.length !== 1) throw new InstallError('The downloaded file does not hold one app.');
    await fs.rm(incoming(bundle), { force: true, recursive: true });
    await fs.rename(join(place, apps[0]), incoming(bundle));
  } finally {
    await fs.rm(place, { force: true, recursive: true }).catch(() => {});
  }
}

async function binaryOf(bundle) {
  try {
    const plist = join(bundle, 'Contents', 'Info.plist');
    const name = (await run('/usr/bin/plutil', ['-extract', 'CFBundleExecutable', 'raw', '-o', '-', plist])).trim();
    if (name) return join(bundle, 'Contents', 'MacOS', name);
  } catch { /* fall back to the name this program runs under */ }
  return join(bundle, 'Contents', 'MacOS', basename(process.execPath));
}

async function launch(bundle, target) {
  const child = spawn(await binaryOf(bundle), process.argv.slice(1), { cwd: '/', detached: true, stdio: 'ignore',
    env: { ...process.env, [REPLACES]: target } });
  const ended = new Promise((_, reject) => {
    child.once('error', reject);
    child.once('exit', () => reject(new Error('it closed again')));
  });
  child.unref();
  return { ended, stop: () => new Promise(resolve => {
    try { process.kill(child.pid, 'SIGTERM'); } catch { /* already gone */ }
    resolve();
  }) };
}

async function seen(path, limit) {
  for (let waited = 0; waited < limit; waited += PAUSE) {
    if (await fs.access(path).then(() => true, () => false)) return;
    await delay(PAUSE);
  }
  throw new Error('it did not answer');
}

// resolves once the new version runs; until then the old app stays untouched
async function startNew({ exe, file, sha256, folder, start = launch, limit = START_LIMIT }) {
  await fs.rm(marker(folder), { force: true });
  try {
    if (!await holds(file, sha256)) throw new InstallError('The downloaded file is missing or damaged. Download it again.');
    await fs.mkdir(folder, { recursive: true });
    await extract(file, folder, exe);
    let program;
    try {
      program = await start(incoming(exe), exe);
      await Promise.race([program.ended, seen(marker(folder), limit)]);
    } catch (error) {
      await program?.stop();
      throw new InstallError('The new version did not start: ' + error.message + '.');
    }
  } catch (error) {
    await dropIncoming(exe);
    throw error;
  }
}

// called by the new version: says that it runs, then takes the old app's place once its lock is free
async function takePlace({ exe, folder, takeLock, limit = UNLOCK_LIMIT }) {
  await fs.writeFile(marker(folder), '');
  await takeLock();
  for (let waited = 0; ; waited += PAUSE) {
    const old = backup(exe);
    await fs.rm(old, { force: true, recursive: true }).catch(() => {});
    try {
      await fs.rename(exe, old);
    } catch (error) {
      if (waited >= limit) {
        await dropIncoming(exe);
        throw new InstallError('The new version runs, but the old app could not be moved aside (' + error.code +
          '). Close the old Manager and open the new version again.');
      }
      await delay(PAUSE);
      continue;
    }
    try {
      await fs.rename(incoming(exe), exe);
    } catch (error) {
      await fs.rename(old, exe).catch(() => {});
      if (error.code === 'ENOENT' || waited >= limit) {
        await dropIncoming(exe);
        throw new InstallError('The new version runs, but the old app could not be replaced (' + error.code +
          '). The next start opens the old version again.');
      }
      await delay(PAUSE);
      continue;
    }
    await fs.rm(old, { force: true, recursive: true }).catch(() => {});
    return;
  }
}

module.exports = { REPLACES, checkWritable, dropIncoming, holds, startNew, takePlace };
