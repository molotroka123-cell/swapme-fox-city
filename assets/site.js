/* SwapMe Fox City landing: no cookies, no hidden analytics, no auto-redirect. */
(function () {
  "use strict";
  var BASE_GAME_URL = "https://www.roblox.com/games/124887751218092";
  var SITE_BASE = "https://molotroka123-cell.github.io/swapme-fox-city/";
  var lang = document.documentElement.lang === "en" ? "en" : "ru";

  /* Play buttons: ?src= / ?utm_source= picks the matching Roblox Share Link from share-links.js. */
  var allowedSources = new Set(["tiktok", "youtube", "yt_shorts", "telegram", "devforum", "instagram", "pinterest", "reddit", "discord", "creator", "x", "google", "friend", "direct"]);
  var params = new URLSearchParams(window.location.search);
  var rawSource = (params.get("src") || params.get("utm_source") || "").trim().toLowerCase();
  var aliases = { search: "google", shorts: "yt_shorts", youtube_shorts: "yt_shorts", tg: "telegram", twitter: "x" };
  var normalizedSource = aliases[rawSource] || rawSource;
  var source = allowedSources.has(normalizedSource) ? normalizedSource : "direct";
  var configured = window.FOX_CITY_SHARE_LINKS || {};
  var candidate = configured[source];
  function safeRobloxUrl(value) {
    if (typeof value !== "string") return null;
    try {
      var parsed = new URL(value);
      if (parsed.protocol !== "https:" || !["roblox.com", "www.roblox.com"].includes(parsed.hostname)) return null;
      return parsed.href;
    } catch (_) { return null; }
  }
  var playUrl = safeRobloxUrl(candidate) || BASE_GAME_URL;
  document.querySelectorAll("[data-play]").forEach(function (link) {
    link.href = playUrl;
    link.rel = "noopener noreferrer";
  });

  /* Lazy looping clips: nothing is downloaded until the clip is near the viewport. */
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var videos = Array.prototype.slice.call(document.querySelectorAll("video[data-src]"));
  function load(video) {
    if (!video.getAttribute("src")) {
      video.setAttribute("src", video.getAttribute("data-src"));
      video.load();
    }
  }
  if (reduceMotion) {
    /* No autoplay: show the poster with controls; preload="none" keeps it from downloading until tapped. */
    videos.forEach(function (v) { v.controls = true; v.preload = "none"; load(v); });
  } else if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var v = entry.target;
        if (entry.isIntersecting) {
          load(v);
          var p = v.play();
          if (p && p.catch) p.catch(function () { v.controls = true; });
        } else if (!v.paused) {
          v.pause();
        }
      });
    }, { rootMargin: "200px 0px" });
    videos.forEach(function (v) { io.observe(v); });
  } else {
    videos.forEach(function (v) { v.controls = true; v.setAttribute("src", v.getAttribute("data-src")); });
  }

  /* Copy / share helpers (creator page). */
  var status = document.getElementById("action-status");
  function message(value) { if (status) status.textContent = value; }
  function copyText(value) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(value);
    return Promise.reject(new Error("clipboard unavailable"));
  }
  document.querySelectorAll("[data-copy-caption]").forEach(function (button) {
    button.addEventListener("click", function () {
      var el = document.getElementById(button.getAttribute("data-copy-caption"));
      if (!el) return;
      copyText(el.textContent.trim()).then(function () {
        message(lang === "ru" ? "Текст скопирован, вставь его в свой пост." : "Caption copied, paste it into your post.");
      }).catch(function () {
        message(lang === "ru" ? "Не удалось скопировать, выдели текст вручную." : "Copy failed, select the text manually.");
      });
    });
  });
  var share = document.getElementById("share-site");
  if (share) share.addEventListener("click", function () {
    var url = SITE_BASE + "?src=friend";
    if (navigator.share) {
      navigator.share({ title: "SwapMe Fox City", text: lang === "ru" ? "Пошли играть в Fox City 🦊" : "Let's play Fox City 🦊", url: url })
        .catch(function () { /* User cancelled sharing. */ });
    } else {
      copyText(url).then(function () {
        message(lang === "ru" ? "Ссылка скопирована." : "Link copied.");
      }).catch(function () {
        message(lang === "ru" ? "Скопируй адрес сайта вручную." : "Copy the page address manually.");
      });
    }
  });
})();
