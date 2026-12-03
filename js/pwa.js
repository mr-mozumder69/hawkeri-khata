// Install (Add to Home Screen) support.

export const pwa = { prompt: null, installed: false };

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  pwa.prompt = e;
});

window.addEventListener('appinstalled', () => {
  pwa.prompt = null;
  pwa.installed = true;
});

export async function installApp() {
  if (!pwa.prompt) return false;
  pwa.prompt.prompt();
  const { outcome } = await pwa.prompt.userChoice;
  if (outcome === 'accepted') pwa.prompt = null;
  return outcome === 'accepted';
}
