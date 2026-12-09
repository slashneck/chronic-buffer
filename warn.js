// download check: buffer paused a download that looked risky. u decide.
const q = new URLSearchParams(location.search), id = +q.get("id");
const WHY = {
  double: "this file pretends to be one thing but is a program. the name has two endings, and only the last one counts. classic malware trick.",
  risky: "this is a file that can run code on ur pc (a program, script or shortcut). only keep it if u know exactly where it came from.",
  http: "this came over an unencrypted connection (http). someone on the network could have swapped it on the way."
};
document.getElementById("why").textContent = WHY[q.get("why")] || WHY.risky;
document.getElementById("name").textContent = q.get("name") || "?";
let from = q.get("from") || ""; try { from = new URL(from).hostname; } catch {}
document.getElementById("from").textContent = from ? "from: " + from : "";
document.getElementById("keep").onclick = () => chrome.downloads.resume(id).finally(() => window.close());
document.getElementById("del").onclick = () => chrome.downloads.cancel(id).then(() => chrome.downloads.erase({ id })).finally(() => window.close());
