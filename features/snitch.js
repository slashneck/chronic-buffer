// Buffer feature: tracker snitch. counts the known trackers a page loads and shows the number on the cat icon.
// only looks at what the page already loaded. nothing gets sent anywhere.
(() => {
  if (window !== top) return;
  const LIST = [
    ["google-analytics.com", "Google Analytics"], ["googletagmanager.com", "Google Tag Manager"], ["doubleclick.net", "Google ads (DoubleClick)"],
    ["googlesyndication.com", "Google AdSense"], ["googleadservices.com", "Google Ads"], ["connect.facebook.net", "Meta Pixel"],
    ["facebook.com/tr", "Meta Pixel"], ["hotjar.com", "Hotjar (records ur mouse)"], ["clarity.ms", "Microsoft Clarity (records ur mouse)"],
    ["bat.bing.com", "Bing Ads"], ["analytics.tiktok.com", "TikTok Pixel"], ["snap.licdn.com", "LinkedIn Insight"],
    ["ct.pinterest.com", "Pinterest Tag"], ["sc-static.net", "Snapchat Pixel"], ["static.ads-twitter.com", "X/Twitter Ads"],
    ["segment.com", "Segment"], ["segment.io", "Segment"], ["mixpanel.com", "Mixpanel"], ["amplitude.com", "Amplitude"],
    ["criteo.com", "Criteo"], ["criteo.net", "Criteo"], ["taboola.com", "Taboola"], ["outbrain.com", "Outbrain"],
    ["scorecardresearch.com", "Comscore"], ["quantserve.com", "Quantcast"], ["adnxs.com", "Xandr ads"],
    ["amazon-adsystem.com", "Amazon Ads"], ["mc.yandex.ru", "Yandex Metrica"], ["fullstory.com", "FullStory (records ur session)"],
    ["mouseflow.com", "Mouseflow (records ur mouse)"], ["newrelic.com", "New Relic"], ["nr-data.net", "New Relic"],
    ["sentry.io", "Sentry"], ["intercom.io", "Intercom"], ["hs-analytics.net", "HubSpot"], ["hubspot.com", "HubSpot"],
    ["rubiconproject.com", "Rubicon ads"], ["pubmatic.com", "PubMatic ads"], ["openx.net", "OpenX ads"], ["moatads.com", "Moat ads"],
    ["chartbeat.com", "Chartbeat"], ["chartbeat.net", "Chartbeat"], ["permutive.com", "Permutive"], ["permutive.app", "Permutive"],
    ["omtrdc.net", "Adobe Analytics"], ["demdex.net", "Adobe Audience Manager"], ["2o7.net", "Adobe Analytics"], ["adobedtm.com", "Adobe Launch"],
    ["optimizely.com", "Optimizely"], ["branch.io", "Branch"], ["cxense.com", "Cxense"], ["parsely.com", "Parse.ly"], ["parse.ly", "Parse.ly"],
    ["krxd.net", "Salesforce Krux"], ["bluekai.com", "Oracle BlueKai"], ["adsrvr.org", "The Trade Desk"], ["casalemedia.com", "Index Exchange ads"],
    ["3lift.com", "TripleLift ads"], ["teads.tv", "Teads ads"], ["smartadserver.com", "Smart ads"], ["yieldmo.com", "Yieldmo ads"],
    ["media.net", "Media.net ads"], ["sharethrough.com", "Sharethrough ads"], ["id5-sync.com", "ID5 tracking ID"], ["liveramp.com", "LiveRamp"],
    ["rlcdn.com", "LiveRamp"], ["tapad.com", "Tapad"], ["bounceexchange.com", "Wunderkind"], ["zeotap.com", "Zeotap"], ["ioam.de", "INFOnline"],
    ["xiti.com", "AT Internet"], ["cdn.cookielaw.org", "OneTrust (consent tracking)"], ["onetrust.com", "OneTrust"], ["tiqcdn.com", "Tealium"],
    ["adform.net", "Adform"], ["yahoo.com/beacon", "Yahoo ads"], ["ads.yahoo.com", "Yahoo ads"], ["analytics.yahoo.com", "Yahoo ads"]
  ];
  const found = new Set();
  const check = url => { for (const [d, n] of LIST) if (url.includes(d)) { if (!found.has(n)) { found.add(n); send(); } return; } };
  let t; const send = () => { clearTimeout(t); t = setTimeout(() => chrome.runtime.sendMessage({ snitch: [...found] }).catch(() => {}), 300); };
  for (const e of performance.getEntriesByType("resource")) check(e.name);
  try { new PerformanceObserver(l => l.getEntries().forEach(e => check(e.name))).observe({ type: "resource", buffered: true }); } catch {}
  chrome.runtime.onMessage.addListener((m, _, reply) => { if (m && m.snitchList) reply([...found]); });
  send();
})();
