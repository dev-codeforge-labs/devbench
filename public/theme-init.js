// Keep the storage key and mode resolution in sync with ThemeService.
(() => {
  let mode;
  try {
    mode = localStorage.getItem('devbench.theme');
  } catch {
    // Use the system preference when storage is unavailable.
  }
  const dark =
    mode === 'dark' ||
    (mode !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
})();
