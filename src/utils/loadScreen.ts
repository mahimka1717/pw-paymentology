/**
 * Loads a lazily split screen (game, result), recovering when its file is gone.
 *
 * Each build gives its files new names, and the host only serves the current build's. A tab opened before a new
 * build went live then can't load a screen it hasn't fetched yet, and the page went blank. So: one retry for a
 * dropped connection, then a reload, which brings the new build (the game restarts, but nothing goes blank).
 * Once per build, so a file that is missing for another reason doesn't reload the page over and over.
 */
const reloadKey = 'issuer-challenge-reloaded-for';
const retryDelayMs = 1000;

function reloadOnce() {
  const build = import.meta.url;
  try {
    if (window.sessionStorage.getItem(reloadKey) === build) return false;
    window.sessionStorage.setItem(reloadKey, build);
  } catch {
    // No storage, no way to tell a second reload from the first: don't risk a loop.
    return false;
  }
  window.location.reload();
  return true;
}

export async function loadScreen<T>(load: () => Promise<T>): Promise<T> {
  try {
    return await load();
  } catch {
    await new Promise(resolve => setTimeout(resolve, retryDelayMs));
    try {
      return await load();
    } catch (error) {
      // Keeps the loading state on screen until the reload replaces the page.
      if (reloadOnce()) return new Promise<T>(() => undefined);
      throw error;
    }
  }
}
