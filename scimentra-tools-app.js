(function (global) {
  'use strict';
  const doc = global.document;
  const page = doc.getElementById('main-page');
  if (!page) return;

  const cards = Array.from(page.querySelectorAll('.tool-card'));
  const search = doc.getElementById('app-tool-search');
  const count = doc.getElementById('app-tool-count');
  const empty = doc.getElementById('app-no-tools');
  const scope = doc.getElementById('app-scope-summary');
  const topic = doc.getElementById('topic-input');
  const navigation = Array.from(page.querySelectorAll('[data-app-section]'));
  const fullButton = doc.getElementById('app-fullscreen-button');
  const fullLabel = doc.getElementById('app-fullscreen-label');
  const message = doc.getElementById('app-live-message');
  const account = doc.getElementById('app-account-menu');
  const root = doc.documentElement;
  let messageTimer;
  let scrollPending = false;

  function filterTools() {
    const query = search.value.trim().toLocaleLowerCase();
    let available = 0, matching = 0;
    for (const card of cards) {
      // Role visibility belongs to the existing access flow, not the search.
      const allowed = card.style.display !== 'none';
      const matches = allowed && (!query || card.textContent.toLocaleLowerCase().includes(query));
      if (allowed) available++;
      if (matches) matching++;
      card.hidden = !matches;
    }
    count.textContent = (query ? matching + ' of ' + available : available) + (available === 1 ? ' tool' : ' tools');
    empty.hidden = matching !== 0;
  }

  function updateScope() {
    const checks = Array.from(page.querySelectorAll('.subtopic-check'));
    const selected = checks.filter(check => check.checked).length;
    scope.textContent = checks.length
      ? selected === checks.length ? 'All ' + checks.length + ' subheadings' : selected + ' of ' + checks.length + ' selected'
      : topic.value.trim() ? 'Custom topic' : 'Whole chapter';
  }

  function syncNavigation() {
    scrollPending = false;
    const header = page.querySelector('.tools-app-header');
    const tools = doc.getElementById('tools-panel');
    const atTools = tools.getBoundingClientRect().top <= header.getBoundingClientRect().bottom + 120;
    for (const button of navigation) {
      const active = button.dataset.appSection === (atTools ? 'tools-panel' : 'chapter-panel');
      if (active) button.setAttribute('aria-current', 'location');
      else button.removeAttribute('aria-current');
    }
  }

  function scheduleNavigation() {
    if (scrollPending) return;
    scrollPending = true;
    global.requestAnimationFrame(syncNavigation);
  }

  for (const button of navigation) {
    button.addEventListener('click', () => {
      const target = doc.getElementById(button.dataset.appSection);
      const reduced = global.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      target.scrollIntoView({behavior: reduced ? 'instant' : 'smooth', block: 'start'});
      target.focus({preventScroll: true});
      // Do not add history entries: Back must still return from the AI tool.
    });
  }

  function notify(text) {
    global.clearTimeout(messageTimer);
    message.textContent = text;
    message.hidden = false;
    messageTimer = global.setTimeout(() => { message.hidden = true; }, 4500);
  }

  function syncFullscreen() {
    const active = doc.fullscreenElement === root;
    fullButton.setAttribute('aria-pressed', String(active));
    fullLabel.textContent = active ? 'Exit full screen' : 'Full screen';
  }

  fullButton.hidden = typeof root.requestFullscreen !== 'function' || doc.fullscreenEnabled === false;
  fullButton.addEventListener('click', async () => {
    try {
      if (doc.fullscreenElement === root) await doc.exitFullscreen();
      else await root.requestFullscreen({navigationUI: 'hide'});
    } catch (_) {
      notify('Full screen is unavailable here. You can keep using all the tools.');
    }
    syncFullscreen();
  });
  doc.addEventListener('fullscreenchange', syncFullscreen);

  search.addEventListener('input', filterTools);
  topic.addEventListener('input', updateScope);
  page.addEventListener('change', updateScope);
  page.addEventListener('click', event => {
    if (account.open && !account.contains(event.target)) account.open = false;
  });
  global.addEventListener('scroll', scheduleNavigation, {passive: true});
  global.addEventListener('resize', scheduleNavigation);
  global.addEventListener('pageshow', () => { filterTools(); updateScope(); syncFullscreen(); scheduleNavigation(); });

  if (global.MutationObserver) {
    new global.MutationObserver(filterTools).observe(page.querySelector('.tools-grid'), {
      subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['style']
    });
    new global.MutationObserver(() => {
      const visible = page.style.display !== 'none';
      doc.body.classList.toggle('tools-app-visible', visible);
      if (!visible) account.open = false;
      if (!visible && doc.fullscreenElement === root) doc.exitFullscreen().catch(() => {});
      if (visible) { filterTools(); updateScope(); scheduleNavigation(); }
    }).observe(page, {attributes: true, attributeFilter: ['style']});
    // Select All, Clear All and history restoration update the checklist in code.
    // Their existing count is the shared signal for both scripted and direct changes.
    new global.MutationObserver(updateScope).observe(doc.getElementById('subtopics-count'), {
      subtree: true, childList: true, characterData: true
    });
  }
  doc.body.classList.toggle('tools-app-visible', page.style.display !== 'none');
  filterTools();
  updateScope();
  syncFullscreen();
  scheduleNavigation();
})(window);
