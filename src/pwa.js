let registration;
let deferredInstall;
let waitingWorker;
let initialized = false;
let reloadForUpdate = false;
let lastUpdateCheck = 0;
const subscribers = new Set();
let state = {
  supported: false, enabled: false, registered: false, offlineReady: false,
  installAvailable: false, installed: false, updateAvailable: false,
  version: null, error: null,
};

function publish(change) {
  state = { ...state, ...change };
  for (const callback of subscribers) {
    try { callback({ ...state }); } catch { /* UI observers cannot stop registration. */ }
  }
}
export function pwaStatus() { return { ...state }; }
export function onPwaState(callback) {
  subscribers.add(callback);
  try { callback({ ...state }); } catch { /* Observer errors do not stop the app. */ }
  return () => subscribers.delete(callback);
}
export function isInstalled() {
  return Boolean(globalThis.navigator?.standalone || globalThis.matchMedia?.('(display-mode: fullscreen)').matches || globalThis.matchMedia?.('(display-mode: standalone)').matches);
}

async function queryOfflineStatus(worker = registration?.active, type = 'GET_STATUS') {
  if (!worker) return;
  const channel = new MessageChannel();
  try {
    const info = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Offline status timeout')), type==='REPAIR_CACHE'?120000:10000);
      channel.port1.onmessage = event => { clearTimeout(timeout); resolve(event.data); };
      worker.postMessage({ type }, [channel.port2]);
    });
    if (info?.type === 'PWA_STATUS') publish({ offlineReady: info.offlineReady === true, version: info.version || null, error: info.offlineReady ? null : 'Nekatere datoteke brez povezave manjkajo. Vključite internet in izberite Ponovi pripravo.' });
  } catch {
    // A worker may have been replaced during the query; do not claim readiness.
  } finally { channel.port1.close(); }
}

function watchInstalling(worker) {
  if (!worker) return;
  worker.addEventListener('statechange', () => {
    if (worker.state === 'installed' && registration?.active) {
      waitingWorker = worker;
      publish({ updateAvailable: true });
    }
    if (worker.state === 'redundant' && !registration?.active) publish({ error: 'Priprava igre brez povezave ni uspela. Preverite povezavo in poskusite znova.' });
    if (worker.state === 'activated') queryOfflineStatus(worker);
  });
}

export async function initPwa({ enabled = import.meta.env?.PROD === true } = {}) {
  if (typeof window === 'undefined' || initialized) return;
  initialized = true;
  const supported = 'serviceWorker' in navigator && window.isSecureContext;
  publish({ supported, enabled, installed: isInstalled() });
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredInstall = event;
    publish({ installAvailable: true });
  });
  window.addEventListener('appinstalled', () => {
    deferredInstall = null;
    publish({ installed: true, installAvailable: false });
  });
  if (!enabled || !supported) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloadForUpdate) { window.location.reload(); return; }
    queryOfflineStatus();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - lastUpdateCheck > 60000) {
      lastUpdateCheck = Date.now();
      registration?.update().catch(() => {});
    }
  });
  try {
    const root = new URL(import.meta.env?.BASE_URL || './', document.baseURI);
    registration = await navigator.serviceWorker.register(new URL('sw.js', root), { scope: root.href, updateViaCache: 'none' });
    publish({ registered: true, error: null });
    if (registration.waiting) {
      waitingWorker = registration.waiting;
      publish({ updateAvailable: true });
    }
    watchInstalling(registration.installing);
    registration.addEventListener('updatefound', () => watchInstalling(registration.installing));
    if (registration.active) await queryOfflineStatus();
    navigator.serviceWorker.ready.then(ready => {
      if (ready.scope === registration.scope) queryOfflineStatus(ready.active);
    }).catch(() => {});
  } catch {
    publish({ error: 'Priprava igre brez povezave ni uspela. Preverite povezavo in poskusite znova.' });
  }
}

/** Invoke only from the adult's install-button click. Never prompt children. */
export async function installPwa() {
  if (!deferredInstall) return { outcome: 'unavailable' };
  const event = deferredInstall;
  deferredInstall = null;
  publish({ installAvailable: false });
  try {
    await event.prompt();
    return await event.userChoice;
  } catch { return { outcome: 'unavailable' }; }
}

/** Do not replace an active game until an adult explicitly accepts the update. */
export function applyPwaUpdate() {
  const worker = registration?.waiting || waitingWorker;
  if (!worker) return false;
  reloadForUpdate = true;
  worker.postMessage({ type: 'SKIP_WAITING' });
  return true;
}

export async function refreshPwa() {
  if (!registration) { initialized = false; return initPwa({ enabled: state.enabled }); }
  try { await registration.update(); await queryOfflineStatus(registration.active, 'REPAIR_CACHE'); }
  catch { publish({ error: 'Preverite internetno povezavo in poskusite znova.' }); }
}
