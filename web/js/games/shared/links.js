// Links to a game for sharing. On the real site (the page's canonical address is this origin) they use /play/<game>,
// which the Worker serves with that game's link preview (worker/share.js); anywhere else (a local server, a copy
// hosted elsewhere) the plain #play= link.
export function playLink(param) {
  const canon = document.querySelector('link[rel="canonical"]')?.href;
  let same = false;
  try { same = !!canon && new URL(canon).origin === location.origin; } catch { /* no canonical */ }
  return same ? `${location.origin}/play/${param}` : `${location.origin}${location.pathname}#play=${param}`;
}
