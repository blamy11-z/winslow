// Pages live after the #, so the site can sit on any static host. The part after # never reaches a server, which
// matters here: a letter's link carries its secret.
const read = () => {
  const [page = '', arg = '', link = ''] = location.hash.replace(/^#\/?/, '').split('/');
  return { page: page || 'home', arg, link };
};

/** `#/l/12/abc` is `{ page: 'l', arg: '12', link: 'abc' }`. */
export const route = $state(read());

addEventListener('hashchange', () => {
  Object.assign(route, read());
  scrollTo({ top: 0, behavior: 'instant' });
});

export const go = (path: string): void => {
  location.hash = '/' + path;
  // The event comes a moment later. Until then the page that was left would be shown once more.
  Object.assign(route, read());
};

export const linkTo = (path: string): string => `${location.origin}${location.pathname}#/${path}`;
