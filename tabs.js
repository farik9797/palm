/* Вкладки на странице объекта (ARIA tabs): клик, стрелки, Home/End, ссылка вида #tab-price. Без JS видны все панели. */
(() => {
  const bar = document.querySelector('.tabs__bar');
  if (!bar) return;
  const tabs = [...bar.querySelectorAll('[role=tab]')];
  const show = (tab, focus) => {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    bar.scrollTo({ left: tab.offsetLeft - bar.offsetLeft - 16, behavior: 'smooth' });   // на телефоне полоска прокручивается к выбранной
    if (focus) tab.focus({ preventScroll: true });
  };
  document.documentElement.classList.add('js-tabs');
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => { show(t); history.replaceState(null, '', '#' + t.id); });
    t.addEventListener('keydown', (e) => {
      const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (n === undefined) return;
      e.preventDefault(); show(tabs[(n + tabs.length) % tabs.length], true);
    });
  });
  show(document.getElementById(location.hash.slice(1)) && tabs.find((t) => '#' + t.id === location.hash) || tabs[0]);
})();
