/* Видео о городах: по клику на обложку плеер YouTube (youtube-nocookie) открывается в попапе <dialog>. */
(() => {
  const ru = document.documentElement.lang === 'ru';
  const dlg = document.createElement('dialog');
  dlg.className = 'vmodal';
  dlg.innerHTML = `<button type="button" class="vmodal__close">${ru ? 'Закрыть' : 'Close'}</button><div class="vmodal__box"></div>`;
  document.body.append(dlg);
  const box = dlg.querySelector('.vmodal__box');
  dlg.querySelector('.vmodal__close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (ev) => { if (ev.target === dlg) dlg.close(); }); // клик по фону
  dlg.addEventListener('close', () => { box.textContent = ''; }); // убрать iframe, чтобы звук остановился

  document.querySelectorAll('.video[data-yt]').forEach((b) => b.addEventListener('click', () => {
    const f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${b.dataset.yt}?autoplay=1&rel=0`;
    f.title = b.getAttribute('aria-label');
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    f.className = 'vmodal__frame';
    box.replaceChildren(f);
    dlg.showModal();
  }));
})();
