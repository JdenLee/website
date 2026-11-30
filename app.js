/*
 * Site behaviour: renders content.js into the page sections, hash routing,
 * the name-based navigation toggle and the theme switch.
 *
 * Routes:  #home  #experiences  #experiences/<id>  #projects  #contact
 */
(function () {
  'use strict';

  var SITE = window.SITE;
  var PAGES = ['home', 'experiences', 'projects', 'contact'];

  var root = document.documentElement;
  var site = document.querySelector('.site');
  var content = document.getElementById('content');
  var nameToggle = document.getElementById('name-toggle');
  var menuState = document.getElementById('menu-state');
  var themeToggle = document.getElementById('theme-toggle');
  var navLinks = document.querySelectorAll('.primary-nav a[data-page]');
  var sections = {};
  document.querySelectorAll('.page[data-page]').forEach(function (el) {
    sections[el.dataset.page] = el;
  });

  // ---------- Rendering helpers ----------
  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function link(l) {
    var external = /^https?:/.test(l.href);
    return '<a href="' + esc(l.href) + '"' +
      (external ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + esc(l.label) + '</a>';
  }

  function joinDot(items) { return items.join('<span class="sep"> · </span>'); }

  function block(label, body) {
    return '<section class="block"><h2 class="label">' + esc(label) + '</h2>' + body + '</section>';
  }

  function list(items, cls) {
    if (!items || !items.length) return '';
    return '<ul class="' + cls + '">' + items.map(function (p) {
      return '<li>' + esc(p) + '</li>';
    }).join('') + '</ul>';
  }

  function pageHeader(title, count) {
    return '<header class="page-header"><h1 class="page-title">' + esc(title) + '</h1>' +
      (count != null ? '<span class="page-count">' + pad(count) + '</span>' : '') + '</header>' +
      (SITE.sampleNote ? '<p class="note">' + esc(SITE.sampleNote) + '</p>' : '');
  }

  // ---------- Pages ----------
  function renderHome() {
    var p = SITE.profile;
    sections.home.innerHTML = '<div class="inner">' +
      '<h1 class="profile-name">' + esc(p.fullName) + '</h1>' +
      '<p class="profile-headline">' + esc(p.headline) + '</p>' +
      '<p class="profile-org">' + esc(p.organization) + ' · ' + esc(p.field) + '</p>' +
      '<p class="profile-location">' + esc(p.location) + '</p>' +
      block('about', '<p>' + esc(p.about) + '</p>') +
      block('interests', '<p>' + joinDot(p.interests.map(esc)) + '</p>') +
      block('links', '<p>' + joinDot(p.links.map(link)) + '</p>') +
      '</div>';
  }

  // Experiences: a list pane and a detail pane in one section. On wide
  // screens opening an experience slides the list left and shows the detail
  // beside it (split view); on narrow screens the detail replaces the list.
  var splitQuery = window.matchMedia('(min-width: 900px)');
  function isSplit() { return splitQuery.matches; }

  function renderExperiences() {
    var rows = SITE.experiences.map(function (e, i) {
      return '<li><a class="row" href="#experiences/' + esc(e.id) + '" data-id="' + esc(e.id) + '">' +
        '<span class="row-index">' + pad(i + 1) + '</span>' +
        '<span class="row-main">' +
          '<span class="row-title">' + esc(e.organization) + '</span>' +
          '<span class="row-sub">' + esc(e.role) + '</span>' +
        '</span>' +
        '<span class="row-meta">' +
          '<span>' + esc(e.dates) + '</span>' +
          (e.location ? '<span>' + esc(e.location) + '</span>' : '') +
        '</span>' +
        '<span class="row-arrow" aria-hidden="true">→</span>' +
      '</a></li>';
    }).join('');

    sections.experiences.innerHTML = '<div class="inner exp">' +
      '<div class="exp-list">' +
        pageHeader('Experiences', SITE.experiences.length) +
        '<ol class="archive">' + rows + '</ol>' +
      '</div>' +
      '<div class="exp-detail" aria-live="polite"></div>' +
    '</div>';
  }

  function showExperience(e) {
    var wrap = sections.experiences.querySelector('.exp');
    var pane = wrap.querySelector('.exp-detail');
    wrap.classList.toggle('is-open', !!e);
    sections.experiences.querySelectorAll('.row').forEach(function (r) {
      var on = !!e && r.dataset.id === e.id;
      r.classList.toggle('is-active', on);
      if (on) r.setAttribute('aria-current', 'true'); else r.removeAttribute('aria-current');
      // clicking the open experience again closes it
      r.setAttribute('href', on ? '#experiences' : '#experiences/' + r.dataset.id);
    });
    if (!e) return;

    var i = SITE.experiences.indexOf(e);
    var meta = [esc(e.dates)];
    if (e.location) meta.push(esc(e.location));
    pane.innerHTML = '<article class="detail">' +
        '<div class="detail-bar">' +
          '<a class="back" href="#experiences"><span aria-hidden="true">←</span> ' +
            '<span class="back-wide">Close</span><span class="back-narrow">All experiences</span></a>' +
          '<span class="detail-position">' + pad(i + 1) + ' / ' + pad(SITE.experiences.length) + '</span>' +
        '</div>' +
        '<h1 class="detail-title" tabindex="-1">' + esc(e.organization) + '</h1>' +
        '<p class="detail-role">' + esc(e.role) + '</p>' +
        '<p class="detail-meta">' + joinDot(meta) + '</p>' +
        (e.description ? '<div class="detail-body"><p>' + esc(e.description) + '</p></div>' : '') +
        (e.contributions && e.contributions.length
          ? block('contributions', list(e.contributions, 'points')) : '') +
        (e.skills && e.skills.length
          ? block('skills & subjects', '<p>' + joinDot(e.skills.map(esc)) + '</p>') : '') +
        (e.links && e.links.length
          ? block('links', '<p>' + joinDot(e.links.map(link)) + '</p>') : '') +
      '</article>';
    pane.scrollTop = 0;
    pane.classList.remove('is-swapping');
    void pane.offsetWidth;
    pane.classList.add('is-swapping');           // gentle fade when switching experiences
  }

  function renderProjects() {
    var items = SITE.projects.map(function (p, i) {
      var meta = [esc(p.category)].concat(p.technologies.map(esc));
      return '<li class="project">' +
        '<div class="project-head">' +
          '<span class="row-index">' + pad(i + 1) + '</span>' +
          '<h2 class="project-title">' + esc(p.name) + '</h2>' +
          '<span class="project-date">' + esc(p.date) + '</span>' +
        '</div>' +
        '<div class="project-body">' +
          '<p class="project-meta">' + joinDot(meta) + '</p>' +
          '<p>' + esc(p.description) + '</p>' +
          list(p.points, 'points') +
          (p.links.length ? '<p class="project-links">' + joinDot(p.links.map(link)) + '</p>' : '') +
        '</div>' +
      '</li>';
    }).join('');

    sections.projects.innerHTML = '<div class="inner">' +
      pageHeader('Projects', SITE.projects.length) +
      '<ol class="projects">' + items + '</ol></div>';
  }

  function renderContact() {
    var rows = SITE.contact.map(function (c) {
      return '<div><dt>' + esc(c.label) + '</dt><dd>' + link({ label: c.value, href: c.href }) + '</dd></div>';
    }).join('');
    sections.contact.innerHTML = '<div class="inner">' +
      '<header class="page-header"><h1 class="page-title">Contact</h1></header>' +
      '<dl class="contact-list">' + rows + '</dl></div>';
  }

  // ---------- Navigation toggle (the name) ----------
  function setNavOpen(open) {
    site.classList.toggle('nav-collapsed', !open);
    nameToggle.setAttribute('aria-expanded', String(open));
    menuState.textContent = open ? '(menu open)' : '(menu closed)';
  }

  nameToggle.addEventListener('click', function () {
    setNavOpen(nameToggle.getAttribute('aria-expanded') !== 'true');
  });

  // ---------- Theme switch ----------
  function setTheme(theme) {
    root.setAttribute('data-theme', theme);
    var next = theme === 'dark' ? 'light' : 'dark';
    themeToggle.textContent = next;
    themeToggle.setAttribute('aria-label', 'Switch to ' + next + ' theme');
  }

  themeToggle.addEventListener('click', function () {
    setTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
  });

  // ---------- Routing ----------
  var state = { page: null, experience: null };
  var listScroll = 0;

  function parseHash() {
    var parts = location.hash.replace(/^#/, '').split('/');
    var page = PAGES.indexOf(parts[0]) === -1 ? 'home' : parts[0];
    var experience = null;
    if (page === 'experiences' && parts[1]) {
      experience = SITE.experiences.filter(function (e) { return e.id === parts[1]; })[0] || null;
    }
    return { page: page, experience: experience };
  }

  function enter(section) {
    section.classList.add('is-entering');
    void section.offsetWidth; // restart the fade
    section.classList.remove('is-entering');
  }

  function route(initial) {
    var next = parseHash();
    var prev = state;
    var pageChanged = next.page !== prev.page;
    var expChanged = next.experience !== prev.experience;
    if (!pageChanged && !expChanged) return;

    if (prev.page === 'experiences' && !prev.experience && !isSplit()) listScroll = content.scrollTop;

    Object.keys(sections).forEach(function (id) {
      sections[id].hidden = id !== next.page;
    });
    navLinks.forEach(function (a) {
      if (a.dataset.page === next.page) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });

    if (next.page === 'experiences') {
      if (pageChanged || !sections.experiences.querySelector('.exp')) renderExperiences();
      showExperience(next.experience);
    }

    var returningToList = !pageChanged && next.page === 'experiences' && !next.experience;
    var withinExperiences = !pageChanged && next.page === 'experiences';
    if (withinExperiences && isSplit()) {
      // split view: the list stays put while experiences open and close
    } else {
      content.scrollTop = returningToList ? listScroll : 0;
    }
    if (!withinExperiences || !isSplit()) enter(sections[next.page]);

    var title = next.experience ? next.experience.organization
      : next.page.charAt(0).toUpperCase() + next.page.slice(1);
    document.title = next.page === 'home' ? SITE.name : title + ' · ' + SITE.name;

    if (window.Art) window.Art.show(next.page);
    if (SITE.places && SITE.places[next.page]) {
      var label = next.page.charAt(0).toUpperCase() + next.page.slice(1);
      document.getElementById('place').innerHTML = esc(label) + '<span class="place-rule"></span>' + esc(SITE.places[next.page]);
    }

    if (!initial) {
      if (next.experience) {
        sections.experiences.querySelector('.exp-detail .detail-title').focus({ preventScroll: true });
      } else if (returningToList && prev.experience) {
        var row = sections.experiences.querySelector('.row[data-id="' + prev.experience.id + '"]');
        if (row) row.focus({ preventScroll: true });
      } else {
        content.focus({ preventScroll: true });
      }
    }

    state = next;
  }

  // Placeholder links (href="#") shouldn't navigate back to Home.
  document.addEventListener('click', function (e) {
    if (e.target.closest('a[href="#"]')) e.preventDefault();
  });

  // Escape returns from an experience to the list.
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && state.experience) location.hash = '#experiences';
  });

  window.addEventListener('hashchange', function () { route(false); });
  var onSplitChange = function () { content.scrollTop = 0; };
  if (splitQuery.addEventListener) splitQuery.addEventListener('change', onSplitChange);

  // ---------- Init ----------
  document.getElementById('site-name').textContent = SITE.name;
  renderHome();
  renderProjects();
  renderContact();
  setTheme('dark');
  setNavOpen(true);
  route(true);

  // Used by editor.html's live preview: re-render everything from window.SITE.
  window.App = {
    rerender: function () {
      SITE = window.SITE;
      document.getElementById('site-name').textContent = SITE.name;
      renderHome();
      renderProjects();
      renderContact();
      state = { page: null, experience: null };
      route(true);
    }
  };
})();
