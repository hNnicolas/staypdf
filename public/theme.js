// Applies the colour theme chosen by hand before the first paint.
try {
  const theme = localStorage.getItem('staypdf-theme');
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
} catch {
  // Storage is blocked: the system theme applies.
}
