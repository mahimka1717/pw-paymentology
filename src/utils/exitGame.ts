/**
 * The X closes the game and returns to the page it was launched from. Opened in its own tab, that tab is closed,
 * which shows the tab the game was opened from. Otherwise, or where the browser doesn't allow closing the tab, the
 * game navigates to the launch page. Navigation, not history.back(): the game adds its own screens to
 * the browser history (so the browser's Back steps through them), and going back would only undo the last step.
 *
 * On the portal the game runs in an iframe on the portal's own page, so the whole tab is sent on, not just the
 * frame: to the page that linked to the game page, or the portal's home page when there is none.
 */
const portalHome = 'https://www.theissueracademy.com/';

function launchPage(page: Window) {
  const referrer = page.document.referrer;
  if (!referrer) return null;
  try {
    const url = new URL(referrer);
    // Only a page on the same site: a search engine or a link from elsewhere isn't where the game was launched.
    if (url.origin !== page.location.origin || url.href === page.location.href) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function exitGame() {
  let page: Window = window;
  let readable = true;
  try {
    if (window.top && window.top !== window) {
      void window.top.location.href; // throws when the embedding page is on another site
      page = window.top;
    }
  } catch {
    readable = false;
  }

  if (!readable) {
    // An embedding page on another site can't be read, but can still be navigated from a click inside the frame.
    try {
      window.top!.location.href = portalHome;
    } catch {
      window.location.href = portalHome;
    }
    return;
  }

  // Browsers only let a page close a tab that a link or a script opened (or one with no history behind it).
  try {
    page.close();
  } catch {
    // Not allowed: navigate instead.
  }
  if (page.closed) return;

  const embedded = page !== window;
  page.location.href = launchPage(page) ?? (embedded ? `${page.location.origin}/` : portalHome);
}
