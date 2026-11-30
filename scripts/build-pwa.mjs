#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function filesUnder(directory) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
  const files = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await filesUnder(file));
    else if (entry.isFile()) files.push(file);
  }
  return files;
}

function localReference(reference, fromFile) {
  const value = reference.trim().replaceAll('&amp;', '&');
  if (!value || /^(?:data:|https?:|mailto:|#|\/\/)/i.test(value)) return null;
  const clean = value.split(/[?#]/, 1)[0];
  if (!clean) return null;
  const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(fromFile), clean));
  if (resolved === '..' || resolved.startsWith('../') || resolved.startsWith('/')) return null;
  return resolved;
}

function referencesIn(text, file) {
  const references = [];
  const add = value => {
    const resolved = localReference(value, file);
    if (resolved) references.push(resolved);
  };
  if (file.endsWith('.html')) {
    for (const match of text.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)) add(match[1]);
  }
  // Vite's emitted JS chunks use static/dynamic import specifiers and preload
  // strings; CSS uses url() and @import. Restricting traversal to these
  // references avoids pulling assets belonging to another HTML entrypoint.
  if (/\.(?:js|mjs|css)$/.test(file)) {
    for (const match of text.matchAll(/\b(?:import|export)\s*[^;]*?\bfrom\s*["']([^"']+)["']/g)) add(match[1]);
    for (const match of text.matchAll(/\bimport\s*\(\s*["']([^"']+)["']\s*\)/g)) add(match[1]);
    if (/\.(?:js|mjs)$/.test(file)) {
      for (const match of text.matchAll(/["'](\.{1,2}\/[^"']+\.(?:m?js|css)(?:[?#][^"']*)?)["']/g)) add(match[1]);
    }
    for (const match of text.matchAll(/(?:url\(\s*["']?|@import\s+["'])([^"')]+)["']?\s*\)?/gi)) add(match[1]);
  }
  return references;
}

/** Collect the index entrypoint and only the emitted files reachable from it. */
export async function collectAssets(distDir = path.join(projectRoot, 'dist')) {
  const assets = new Set(['./', './index.html', './manifest.webmanifest']);
  const indexFile = path.join(distDir, 'index.html');
  const pending = ['index.html'];
  const visited = new Set();

  while (pending.length) {
    const relative = pending.pop();
    if (visited.has(relative)) continue;
    visited.add(relative);
    const absolute = path.join(distDir, ...relative.split('/'));
    let content;
    try {
      content = await readFile(absolute, 'utf8');
    } catch (error) {
      if (error.code === 'ENOENT') throw new Error(`PWA entry dependency is missing: ${relative}`);
      throw error;
    }
    for (const reference of referencesIn(content, relative)) {
      // The worker is generated after Vite's build and must not be included in
      // its own precache/version hash.
      if (reference === 'sw.js' || reference.endsWith('/sw.js')) continue;
      const target = path.join(distDir, ...reference.split('/'));
      try {
        if (!(await stat(target)).isFile()) continue;
      } catch (error) {
        if (error.code === 'ENOENT') throw new Error(`PWA entry dependency is missing: ${reference}`);
        throw error;
      }
      assets.add(`./${reference}`);
      if (/\.(?:js|mjs|css)$/.test(reference)) pending.push(reference);
    }
  }

  // Icons and all bundled Slovenian audio are core, even when not directly
  // linked in HTML. The audio credits and catalogue manifest are included too.
  for (const file of await filesUnder(path.join(distDir, 'icons'))) {
    assets.add(`./${path.relative(distDir, file).split(path.sep).join('/')}`);
  }
  const audioDir = path.join(distDir, 'audio', 'sl');
  const audioFiles = await filesUnder(audioDir);
  const audioCore = audioFiles.filter(file => /\.mp3$/i.test(file) || /(?:^|[\\/])(?:credits\.md|manifest\.json)$/i.test(file));
  if (!audioCore.some(file => /\.mp3$/i.test(file))) throw new Error('No Slovenian audio MP3 files found in dist/audio/sl');
  for (const file of audioCore) {
    assets.add(`./${path.relative(distDir, file).split(path.sep).join('/')}`);
  }

  for (const required of ['manifest.webmanifest', 'audio/sl/credits.md', 'audio/sl/manifest.json']) {
    try {
      if (!(await stat(path.join(distDir, required))).isFile()) throw new Error();
    } catch {
      throw new Error(`Required PWA resource is missing: ${required}`);
    }
  }
  // Verify the separately referenced entry document exists even when no
  // other traversal step happened to open it.
  await stat(indexFile);
  return [...assets].sort((a, b) => a.localeCompare(b));
}

/** Hash names and bytes, so audio-only changes necessarily produce a new SW. */
export async function buildVersion(assets, distDir = path.join(projectRoot, 'dist')) {
  const hash = createHash('sha256');
  // A caching-logic change needs a new cache too, even if game assets match.
  hash.update(await readFile(fileURLToPath(import.meta.url)));
  for (const url of [...assets].sort((a, b) => a.localeCompare(b))) {
    const relative = url === './' ? 'index.html' : url.replace(/^\.\//, '');
    const bytes = await readFile(path.join(distDir, ...relative.split('/')));
    hash.update(`${relative.length}:`).update(relative).update(`:${bytes.length}:`).update(bytes);
  }
  return hash.digest('hex').slice(0, 16);
}

/** Produce a self-contained, scope-relative service worker. */
export function renderServiceWorker(assets, version) {
  return `// Generated by scripts/build-pwa.mjs; do not edit by hand.\n` +
`const VERSION = ${JSON.stringify(version)};\n` +
`const ASSETS = ${JSON.stringify(assets)};\n` +
`const APP_ID = 'sovicin-crkovni-vrtec';\n` +
`const scopeURL = new URL(self.registration.scope);\n` +
`const cachePrefix = APP_ID + ':' + scopeURL.href + ':';\n` +
`const CACHE_NAME = cachePrefix + VERSION;\n` +
`const assetURLs = new Map(ASSETS.filter(path => path !== './').map(path => { const url = new URL(path, scopeURL); return [url.pathname, url.href]; }));\n` +
`const shellURL = new URL('./', scopeURL).href;\n` +
`const indexURL = new URL('./index.html', scopeURL).href;\n` +
`const audioPaths = new Set([...assetURLs].filter(([pathname]) => /\\.mp3$/i.test(pathname)).map(([pathname]) => pathname));\n` +
`self.addEventListener('install', event => {\n` +
`  event.waitUntil((async () => {\n` +
`    const cache = await caches.open(CACHE_NAME);\n` +
`    const queue = ASSETS.map(path => new URL(path, scopeURL).href);\n` +
`    let cursor = 0;\n` +
`    const results = await Promise.allSettled(Array.from({ length: Math.min(8, queue.length) }, async () => {\n` +
`        while (cursor < queue.length) {\n` +
`          const url = queue[cursor++];\n` +
`          const response = await fetch(url, { cache: 'reload', credentials: 'same-origin' });\n` +
`          if (!response.ok || response.status !== 200 || response.type === 'opaque') throw new Error('PWA precache failed: ' + url + ' (' + response.status + ')');\n` +
`          await cache.put(url, response);\n` +
`        }\n` +
`      }));\n` +
`    const failure = results.find(result => result.status === 'rejected');\n` +
`    if (failure) { await caches.delete(CACHE_NAME); throw failure.reason; }\n` +
`  })());\n` +
`});\n` +
`self.addEventListener('activate', event => {\n` +
`  event.waitUntil((async () => {\n` +
`    for (const name of await caches.keys()) if (name.startsWith(cachePrefix) && name !== CACHE_NAME) await caches.delete(name);\n` +
`    await self.clients.claim();\n` +
`  })());\n` +
`});\n` +
`self.addEventListener('message', event => {\n` +
`  const port = event.ports && event.ports[0];\n` +
`  if (event.data && event.data.type === 'SKIP_WAITING') { self.skipWaiting(); return; }\n` +
`  if (event.data && ['GET_STATUS', 'REPAIR_CACHE'].includes(event.data.type) && port) {\n` +
`    event.waitUntil((async () => {\n` +
`      const cache = await caches.open(CACHE_NAME);\n` +
`      if (event.data.type === 'REPAIR_CACHE') {\n` +
`        const missing = []; for (const path of ASSETS) { const url = new URL(path, scopeURL).href; if (!(await cache.match(url))) missing.push(url); }\n` +
`        let cursor = 0; await Promise.all(Array.from({ length: Math.min(8, missing.length) }, async () => { while (cursor < missing.length) { const url = missing[cursor++]; try { const response = await fetch(url, { cache: 'reload' }); if (response.status === 200 && response.type !== 'opaque') await cache.put(url, response); } catch {} } }));\n` +
`      }\n` +
`      const keys = await cache.keys(); const present = new Set(keys.map(request => request.url));\n` +
`      const offlineReady = ASSETS.every(path => present.has(new URL(path, scopeURL).href));\n` +
`      port.postMessage({ type: 'PWA_STATUS', version: VERSION, offlineReady, cachedFiles: keys.length });\n` +
`    })());\n` +
`  }\n` +
`});\n` +
`function inScope(url) { return url.origin === scopeURL.origin && url.pathname.startsWith(scopeURL.pathname); }\n` +
`function cachedAudioRange(response, range) {\n` +
`  return response.arrayBuffer().then(buffer => {\n` +
`    const size = buffer.byteLength;\n` +
`    const invalid = () => new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size, 'Accept-Ranges': 'bytes' } });\n` +
`    const match = /^bytes=(\\d*)-(\\d*)$/i.exec(range.trim());\n` +
`    if (!match || (!match[1] && !match[2])) return invalid();\n` +
`    let start, end;\n` +
`    if (!match[1]) { const suffix = Number(match[2]); if (!Number.isSafeInteger(suffix) || suffix <= 0) return invalid(); start = Math.max(size - suffix, 0); end = size - 1; }\n` +
`    else { start = Number(match[1]); end = match[2] ? Number(match[2]) : size - 1; if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || end < start) return invalid(); end = Math.min(end, size - 1); }\n` +
`    const headers = new Headers(response.headers); headers.delete('Content-Encoding'); headers.set('Accept-Ranges', 'bytes'); headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + size); headers.set('Content-Length', String(end - start + 1));\n` +
`    return new Response(buffer.slice(start, end + 1), { status: 206, statusText: 'Partial Content', headers });\n` +
`  });\n` +
`}\n` +
`self.addEventListener('fetch', event => {\n` +
`  const request = event.request;\n` +
`  if (request.method !== 'GET') return;\n` +
`  const requestURL = new URL(request.url);\n` +
`  if (!inScope(requestURL)) return;\n` +
`  const isRoot = requestURL.pathname === scopeURL.pathname || requestURL.pathname === indexURL.replace(scopeURL.origin, '');\n` +
`  if (request.mode === 'navigate') {\n` +
`    if (!isRoot) return;\n` +
`    event.respondWith((async () => { try { const response = await fetch(request); if (response.ok) return response; throw new Error('Navigation unavailable'); } catch { const cache = await caches.open(CACHE_NAME); return (await cache.match(shellURL)) || (await cache.match(indexURL)) || Response.error(); } })());\n` +
`    return;\n` +
`  }\n` +
`  const canonical = assetURLs.get(requestURL.pathname);\n` +
`  if (!canonical) return;\n` +
`  event.respondWith((async () => {\n` +
`    const cache = await caches.open(CACHE_NAME);\n` +
`    const cached = await cache.match(canonical);\n` +
`    const range = request.headers.get('Range');\n` +
`    if (cached && audioPaths.has(requestURL.pathname) && range) return cachedAudioRange(cached, range);\n` +
`    if (cached && !range) return cached;\n` +
`    try {\n` +
`      const response = await fetch(request);\n` +
`      if (response.status === 200 && response.type !== 'opaque' && !range) await cache.put(canonical, response.clone());\n` +
`      return response;\n` +
`    } catch (error) { if (cached) return cached; throw error; }\n` +
`  })());\n` +
`});\n`;
}

export async function buildPwa(distDir = path.join(projectRoot, 'dist')) {
  const assets = await collectAssets(distDir);
  const version = await buildVersion(assets, distDir);
  await writeFile(path.join(distDir, 'sw.js'), renderServiceWorker(assets, version), 'utf8');
  const info = { app: 'sovicin-crkovni-vrtec', version, offlineReady: true, cachedFiles: assets.length, assets };
  await writeFile(path.join(distDir, 'pwa-info.json'), `${JSON.stringify(info, null, 2)}\n`, 'utf8');
  console.log(`PWA ${version}: ${assets.length} resources precached (${assets.filter(path => /\.mp3$/i.test(path)).length} MP3 files).`);
  return info;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await buildPwa();
}
