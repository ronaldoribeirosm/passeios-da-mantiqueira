/* accessibility.js v1 — Passeios da Mantiqueira
   Core script: reads user accessibility preferences from localStorage
   and applies classes to <html> on every page.
   Include in <head> without defer/async for zero-flash behavior. */
(function () {
  try {
    var prefs = JSON.parse(localStorage.getItem('passeios-a11y') || '{}');
    var h = document.documentElement;
    h.classList.remove('a11y-font-medium', 'a11y-font-large');
    if (prefs.fontSize === 'medium') h.classList.add('a11y-font-medium');
    else if (prefs.fontSize === 'large') h.classList.add('a11y-font-large');
    if (prefs.highContrast) h.classList.add('a11y-high-contrast');
    else h.classList.remove('a11y-high-contrast');
    if (prefs.reduceMotion) h.classList.add('a11y-reduce-motion');
    else h.classList.remove('a11y-reduce-motion');
  } catch (e) {}
})();
