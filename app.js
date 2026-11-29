(function () {
  var root = document.documentElement;
  var site = document.querySelector('.site');
  var content = document.getElementById('content');
  var nameToggle = document.getElementById('name-toggle');
  var menuState = document.getElementById('menu-state');
  var themeToggle = document.getElementById('theme-toggle');
  var navLinks = document.querySelectorAll('.primary-nav a[data-page]');
  var pages = document.querySelectorAll('.page[data-page]');
  var PAGES = ['home', 'experiences', 'projects', 'contact'];

  // ----- Navigation toggle (the name) -----
  function setNavOpen(open) {
    site.classList.toggle('nav-collapsed', !open);
    nameToggle.setAttribute('aria-expanded', String(open));
    menuState.textContent = open ? '(menu open)' : '(menu closed)';
  }

  nameToggle.addEventListener('click', function () {
    setNavOpen(nameToggle.getAttribute('aria-expanded') !== 'true');
  });

  // ----- Theme switch -----
  function setTheme(theme) {
    root.setAttribute('data-theme', theme);
    var next = theme === 'dark' ? 'light' : 'dark';
    themeToggle.textContent = next === 'light' ? 'Light' : 'Dark';
    themeToggle.setAttribute('aria-label', 'Switch to ' + next + ' theme');
  }

  themeToggle.addEventListener('click', function () {
    setTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
  });

  // ----- Page routing (hash based; only <main> content changes) -----
  function currentPage() {
    var id = location.hash.replace('#', '');
    return PAGES.indexOf(id) === -1 ? 'home' : id;
  }

  function showPage(id, moveFocus) {
    pages.forEach(function (page) {
      page.hidden = page.dataset.page !== id;
    });
    navLinks.forEach(function (link) {
      if (link.dataset.page === id) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    content.scrollTop = 0;
    var title = id.charAt(0).toUpperCase() + id.slice(1);
    document.title = id === 'home' ? 'Jayden Lee' : title + ' · Jayden Lee';
    if (moveFocus) content.focus({ preventScroll: true });
  }

  // Placeholder links (href="#") shouldn't navigate back to Home.
  document.addEventListener('click', function (e) {
    var link = e.target.closest('a[href="#"]');
    if (link) e.preventDefault();
  });

  window.addEventListener('hashchange', function () {
    showPage(currentPage(), true);
  });

  setTheme('dark');
  setNavOpen(true);
  showPage(currentPage(), false);
})();
