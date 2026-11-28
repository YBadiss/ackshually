// The spec's navigation, shared by every page in docs/spec/. Include it as the first thing in <main>:
// <script src="nav.js"></script> (or ../nav.js from screens/). Plain script, so pages work opened from disk.
(() => {
  const me = document.currentScript;
  const root = me.getAttribute('src').replace(/nav\.js$/, '');
  const here = location.pathname.split('/').slice(-2).join('/');
  const links = [
    ['index.html', '1 Product'], ['screens.html', '2 Screens'], ['style.html', '3 Style'],
    ['contract.html', '4 Answer contract'], ['architecture.html', '5 Architecture'], ['milestones.html', '6 Milestones'],
    ['../decisions/', '7 Decisions'], ['open-items.html', '8 Open items'],
  ];
  const on = href => here.endsWith(href) || (href === 'screens.html' && here.startsWith('screens/'));
  me.insertAdjacentHTML('beforebegin', `<nav class="toc">${links.map(([href, label]) =>
    `<a href="${root}${href}"${on(href) ? ' class="on"' : ''}>${label}</a>`).join('')}</nav>`);
})();
