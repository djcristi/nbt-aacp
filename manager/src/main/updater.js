// SPDX-License-Identifier: GPL-3.0-only
// find a newer Manager on GitHub, download it and hand over to it
const { createHash } = require('node:crypto');
const fs = require('node:fs/promises');
const { join } = require('node:path');
const { InstallError } = require('#nbt/errors');
const { askGitHub, receive, releaseFile } = require('./github');
const swaps = { win32: require('./manager-swap'), darwin: require('./manager-swap-mac') };

const REPOSITORY = require('../../../package.json').mynbtReleaseRepository ?? 'Kammelleon/myNBT-iD4-Apps';
const RELEASES_PAGE = `https://github.com/${REPOSITORY}/releases`;
const LARGEST = 300 * 1024 * 1024;
const TAG = /^v(\d+\.\d+\.\d+(?:-mac\.(\d+))?)$/;
const WIN_ASSET = /^myNBT-Apps-Manager(-[\d.]+)?\.exe$/;
const WIN_STAGED = /^(\d+\.\d+\.\d+)\.exe$/;
const MAC_ASSET = /^myNBT-Apps-Manager(-[\d.]+(?:-mac\.\d+)?)?-mac-(arm64|x64)\.zip$/;
const MAC_STAGED = /^(\d+\.\d+\.\d+(?:-mac\.\d+)?)-mac-(arm64|x64)\.zip$/;

function assetFits(platform, arch) {
  if (platform !== 'darwin') return name => WIN_ASSET.test(name);
  return name => MAC_ASSET.exec(name)?.[2] === arch;
}

function stagedName(version, platform, arch) {
  return platform === 'darwin' ? version + '-mac-' + arch + '.zip' : version + '.exe';
}

function newer(version, than) {
      const parse = text => {
        const [, base, rev] = /^(\d+\.\d+\.\d+)(?:-mac\.(\d+))?$/.exec(text) ?? [];
        if (!base) return null;
        return [...base.split('.').map(part => parseInt(part, 10)), rev === undefined ? 0 : parseInt(rev, 10)];
      };
      const [a, b] = [version, than].map(parse);
      if (!a || !b) return false;
      const index = [0, 1, 2, 3].find(place => a[place] !== b[place]);
      return index !== undefined && a[index] > b[index];
}

function readManager(release, current, platform = process.platform, arch = process.arch) {
  const version = TAG.exec(release?.tag_name ?? '')?.[1];
  const file = releaseFile(release, REPOSITORY, assetFits(platform, arch), LARGEST);
  if (release?.draft || release?.prerelease || !version || !file || !newer(version, current)) return null;
  return { version, ...file, notes: String(release.body ?? '').slice(0, 20000) };
}

// writes the release's file to path; what does not match GitHub's size and checksum is deleted
async function fetchWhole(fetch, release, path, onProgress) {
  const part = path + '.part';
  const hash = createHash('sha256');
  const file = await fs.open(part, 'w');
  try {
    await receive(fetch, release, async (chunk, done) => {
      hash.update(chunk);
      await file.writeFile(chunk);
      onProgress(done);
    }).catch(error => {
      throw new InstallError('The download failed: ' + error.message + '.');
    }).finally(() => file.close());
    if (hash.digest('hex') !== release.sha256) {
      throw new InstallError('The download arrived damaged: its checksum differs from GitHub\'s.');
    }
    await fs.rename(part, path);
  } catch (error) {
    await fs.rm(part, { force: true });
    throw error;
  }
}

// exe: the Manager's file on this PC (on macOS the .app bundle); replaces: this program is a new version that still
// has to take that place. takeLock: waits for the lock that keeps a second Manager from starting
class ManagerUpdater {
  #found = null;
  #finished;
  #downloading;

  constructor({ version, exe, replaces = false, folder, fetch, takeLock, start, limit,
    platform = process.platform, arch = process.arch }) {
    Object.assign(this, { version, exe, replaces, folder, fetch, takeLock, start, limit, platform, arch });
    this.swap = swaps[platform] ?? swaps.win32;
  }

  #staged() {
    return join(this.folder, stagedName(this.#found.version, this.platform, this.arch));
  }

  #isReady() {
    return this.swap.holds(this.#staged(), this.#found.sha256);
  }

  // keeps only a finished download of a later version for this system; the one this program runs from stays locked
  // until the next start
  async #tidy() {
    for (const name of await fs.readdir(this.folder).catch(() => [])) {
      const win = WIN_STAGED.exec(name)?.[1];
      const mac = MAC_STAGED.exec(name);
      const keep = win ? newer(win, this.version) : mac ? mac[2] === this.arch && newer(mac[1], this.version) : false;
      if (name.endsWith('.part') || ((win || mac) && !keep)) {
        await fs.rm(join(this.folder, name), { force: true }).catch(() => {});
      }
    }
  }

  // true when this program has replaced an older Manager; a reloaded window gets the same answer
  finish() {
    this.#finished ??= this.#arrive();
    return this.#finished;
  }

  async #arrive() {
    const { exe, folder, takeLock, limit } = this;
    if (this.replaces) await this.swap.takePlace({ exe, folder, takeLock, limit });
    else await this.swap.dropIncoming(exe);
    await this.#tidy();
    return this.replaces;
  }

  async check() {
    this.#found = readManager(await askGitHub(this.fetch, REPOSITORY + '/releases/latest'), this.version,
      this.platform, this.arch);
    if (!this.#found) return null;
    const { version, notes } = this.#found;
    return { version, notes, ready: await this.#isReady() };
  }

  // a reloaded window may ask again while the first download still runs
  download(onProgress) {
    this.#downloading ??= this.#download(onProgress).finally(() => { this.#downloading = undefined; });
    return this.#downloading;
  }

  async #download(onProgress) {
    if (!this.#found) throw new InstallError('No newer version is known.');
    if (await this.#isReady()) return;
    await this.swap.checkWritable(this.exe);
    await fs.mkdir(this.folder, { recursive: true });
    await fetchWhole(this.fetch, this.#found, this.#staged(), onProgress);
  }

  // resolves once the new version runs, so this program can close
  async restart() {
    if (!this.#found) throw new InstallError('No newer version is known.');
    const file = this.#staged();
    if (!await this.#isReady()) {
      await fs.rm(file, { force: true });
      throw new InstallError('The downloaded file is missing or damaged. Download it again.');
    }
    const { exe, folder, start, limit } = this;
    await this.swap.startNew({ exe, file, sha256: this.#found.sha256, folder, start, limit });
  }
}

module.exports = { RELEASES_PAGE, REPOSITORY, ManagerUpdater };
