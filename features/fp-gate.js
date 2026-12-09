// tells fp.js (which runs in the page and can't read extension settings) whether this site gets the scrambler.
// the answer is also remembered in the site's storage so fp.js knows it instantly on the next load.
chrome.storage.sync.get({ fp: false, fpSkip: [] }, c => {
  const h = location.hostname, on = c.fp && !c.fpSkip.some(s => h === s || h.endsWith("." + s));
  try { on ? localStorage.setItem("__bfp", "1") : localStorage.removeItem("__bfp"); } catch {}
  document.dispatchEvent(new CustomEvent("buffer-fp", { detail: on ? "on" : "off" }));
});
