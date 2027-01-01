/**
 * Finds the new address of a trail page that used to be a file of its own. GitHub Pages can't
 * redirect a pattern, so the 404 page asks this for every address it is shown for.
 *
 * @param path The path asked for.
 * @param search Its query string.
 * @returns The new address, or null when the page never existed.
 */
export function movedTo(path: string, search = ''): string | null {
  const page = path.replace(/\.html$/, '').replace(/\/$/, '');
  const psa = page.match(/^\/alerts\/(tpto-psa-\d+)$/i);
  if (psa) {
    const params = new URLSearchParams({ id: psa[1].toUpperCase() });
    const stage = new URLSearchParams(search).get('stage');
    if (stage) params.set('stage', stage);
    return `/alerts?${params}`;
  }
  const year = page.match(/^\/stages\/(\d+)\/(\d{4})$/);
  return year ? `/stages/${year[1]}?year=${year[2]}` : null;
}
