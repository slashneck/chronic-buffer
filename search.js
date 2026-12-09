// image search, part 2: takes the image buffer saved for this search and hands it to google lens or saucenao.
// links go straight there; pasted / cropped images get uploaded through a normal form post (same as using their site).
const q = new URLSearchParams(location.search), engine = q.get("e"), id = q.get("id");
const msg = t => { document.getElementById("msg").textContent = t; };
const ENGINES = {
  google: { url: u => "https://lens.google.com/uploadbyurl?url=" + encodeURIComponent(u), action: "https://lens.google.com/v3/upload", field: "encoded_image" },
  sauce: { url: u => "https://saucenao.com/search.php?url=" + encodeURIComponent(u), action: "https://saucenao.com/search.php", field: "file" },
};
chrome.storage.session.get(id, async c => {
  const img = c[id], E = ENGINES[engine];
  if (!img || !E) return msg("lost the image somewhere. try again?");
  const pic = document.getElementById("pic"); pic.src = img.data || img.url; pic.onload = () => pic.hidden = false;
  addEventListener("dragstart", e => e.preventDefault());
  if (img.url) return setTimeout(() => location.replace(E.url(img.url)), 600);
  const blob = await (await fetch(img.data)).blob();
  const file = new File([blob], "buffer." + (blob.type.split("/")[1] || "png"), { type: blob.type || "image/png" });
  const form = Object.assign(document.createElement("form"), { method: "POST", action: E.action, enctype: "multipart/form-data" });
  const input = Object.assign(document.createElement("input"), { type: "file", name: E.field });
  const dt = new DataTransfer(); dt.items.add(file); input.files = dt.files;
  form.append(input); document.body.append(form);
  setTimeout(() => chrome.storage.session.remove(id), 5000); // the image is only kept for the search
  form.submit();
});
