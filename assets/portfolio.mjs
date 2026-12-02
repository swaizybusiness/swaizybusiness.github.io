const mobileMenu = document.querySelector('.mobile-menu');
if (mobileMenu) {
  mobileMenu.addEventListener('click', event => {
    if (event.target.closest('nav a')) mobileMenu.open = false;
  });
  document.addEventListener('click', event => {
    if (mobileMenu.open && !mobileMenu.contains(event.target)) mobileMenu.open = false;
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && mobileMenu.open) {
      mobileMenu.open = false;
      mobileMenu.querySelector('summary').focus();
    }
  });
  matchMedia('(min-width: 73.01rem)').addEventListener('change', event => {
    if (event.matches) mobileMenu.open = false;
  });
}

document.querySelectorAll('[data-language-link]').forEach(link => {
  const base = link.getAttribute('href');
  const setLink = () => { link.setAttribute('href', base + location.hash); };
  setLink();
  window.addEventListener('hashchange', setLink);
});

const printButton = document.querySelector('[data-print]');
if (printButton) {
  printButton.hidden = false;
  printButton.addEventListener('click', () => window.print());
}

const copyButton = document.querySelector('[data-copy-link]');
if (copyButton) {
  const status = document.querySelector('[data-copy-status]');
  const fallback = document.querySelector('.share-fallback');
  copyButton.hidden = false;
  copyButton.addEventListener('click', async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(copyButton.dataset.copyLink);
      fallback.hidden = true;
      status.textContent = status.dataset.copied;
    } catch {
      status.textContent = status.dataset.fallback;
      fallback.hidden = false;
      fallback.focus();
      fallback.select();
    }
  });
}

const gallery = document.querySelector('.photo-dialog');
if (gallery?.showModal) {
  const photo = gallery.querySelector('img');
  const caption = gallery.querySelector('figcaption');
  const close = gallery.querySelector('button');
  let trigger;
  for (const link of document.querySelectorAll('[data-gallery]')) {
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || gallery.open) return;
      event.preventDefault();
      trigger = link;
      photo.src = link.href;
      photo.alt = link.querySelector('img').alt;
      caption.textContent = link.closest('figure').querySelector('figcaption p').textContent;
      gallery.showModal();
      close.focus();
    });
  }
  close.addEventListener('click', () => gallery.close());
  gallery.addEventListener('click', event => { if (event.target === gallery) gallery.close(); });
  gallery.addEventListener('close', () => { photo.removeAttribute('src'); trigger?.focus(); });
}
