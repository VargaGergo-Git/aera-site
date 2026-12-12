(() => {
  const section = document.getElementById('screenshots');
  const buttons = section.querySelectorAll('button[data-preview]');
  const preview = look => {
    section.dataset.previewMode = look;
    buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.preview === look));
  };
  preview(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  buttons.forEach(b => b.addEventListener('click', () => preview(b.dataset.preview)));
  const messages = document.getElementById('descriptions').dataset;
  document.querySelectorAll('[data-copy]').forEach(button => {
    let timer;
    const label = button.querySelector('span');
    const original = label.textContent;
    const article = document.getElementById(button.dataset.copy);
    button.addEventListener('click', async () => {
      clearTimeout(timer);
      try {
        await navigator.clipboard.writeText(article.innerText.trim());
        label.textContent = messages.copied;
      } catch {
        const range = document.createRange();
        range.selectNodeContents(article);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        label.textContent = messages.selected;
      }
      timer = setTimeout(() => { label.textContent = original; }, 2600);
    });
  });
})();
