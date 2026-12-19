(function () {
  try {
    var saved = localStorage.getItem('bengalgrid_theme');
    if (saved === 'dark') {
      document.documentElement.classList.add('dark');
    }
  } catch (e) {
    // Ignore storage access errors
  }
})();
