(() => {
  const line = document.querySelector('.page-head > :is(.eyebrow,.g-type), .reading article > .meta');
  const share = document.getElementById('share-link').content.firstElementChild;
  const url = document.querySelector('link[rel="canonical"]').href;
  const button = share.querySelector('button');
  const message = share.querySelector('[role="status"]');
  const field = share.querySelector('input');
  const native = typeof navigator.share === 'function';
  button.children[native ? 1 : 0].remove();
  button.title = native ? button.dataset.share : button.dataset.copy;
  button.setAttribute('aria-label', button.title);
  line.append(share);

  let clear;
  button.addEventListener('click', async () => {
    if (native) {
      try {
        await navigator.share({url});
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      clearTimeout(clear);
      message.textContent = message.dataset.copied;
      clear = setTimeout(() => { message.textContent = ''; }, 2300);
    } catch {
      field.value = url;
      field.hidden = false;
      field.focus();
      field.select();
    }
  });
  field.addEventListener('blur', () => { field.hidden = true; });
  field.addEventListener('keydown', event => {
    if (event.key === 'Escape') button.focus();
  });
})();
