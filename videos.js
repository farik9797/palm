/* Видео о городах: до клика только обложка, по клику плеер YouTube (youtube-nocookie, без cookie до запуска). */
document.querySelectorAll('.video[data-yt]').forEach((b) => b.addEventListener('click', () => {
  const f = document.createElement('iframe');
  f.src = `https://www.youtube-nocookie.com/embed/${b.dataset.yt}?autoplay=1&rel=0`;
  f.title = b.getAttribute('aria-label');
  f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  f.allowFullscreen = true;
  f.className = 'video__frame';
  b.replaceWith(f);
  f.focus();
}));
