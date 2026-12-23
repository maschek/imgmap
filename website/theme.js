// Before the page is shown, so that it does not flash. The same setting as in the rest of maschek.hu; without one, that of the device.
try {
	const theme = localStorage.getItem('appearance');
	if (theme === 'light' || theme === 'dark') { document.documentElement.dataset.theme = theme; }
} catch { /* storage is not allowed */ }
