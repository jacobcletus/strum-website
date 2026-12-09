/*!
 * Strum Media shared tracking (GA4 + Meta Pixel)
 * One file for every page. Loaded with <script defer src="/strum-tracking.js">.
 *
 * GA4 tag (G-L6NXGCSZXF) stays in each page <head> and sends page_view itself.
 * This file adds the Meta Pixel and every custom interaction event, sending
 * each interaction to GA4 and Meta from the same trigger.
 *
 * Rules:
 *  - every event fires at most once per page view (Lead/generate_lead once per session)
 *  - engagement timers only count while the tab is visible and the visitor was active in the last 15s
 *  - autoplaying muted videos never count until the visitor plays or unmutes them
 *  - watched % is built from real playback time, so seeking cannot trigger milestones
 *  - no personal information is sent: no form values, no query strings except UTMs
 *  - any error inside this file is caught and never affects the site
 *
 * Optional hooks for new pages (e.g. the showcase page):
 *  <a ... data-track-cta data-cta-location="hero">      count any element as an enquiry CTA
 *  <video ... data-video-id="construction_showreel" data-video-title="Construction showreel">
 *  <body data-page-category="showcase" data-service-category="construction">   override page labels
 *  window.StrumTracking.trackVideo(videoEl)   register a video added after load
 */
(function () {
  'use strict';

  var CONFIG = {
    pixelId: '1561585678852948',
    activeWindowMs: 15000,      // visitor counts as "active" for 15s after any interaction
    intentWindowMs: 1500,       // a play within 1.5s of a click/tap/key counts as intentional
    leadPath: '/thank-you',
    utmKeys: ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'],
    debug: /[?&]strum_debug=1/.test(location.search)
  };

  function log() {
    if (CONFIG.debug && window.console) {
      try { console.log.apply(console, ['[StrumTracking]'].concat([].slice.call(arguments))); } catch (e) {}
    }
  }

  function safe(fn) {
    return function () {
      try { return fn.apply(this, arguments); } catch (e) { log('error', e); }
    };
  }

  function store(kind) {
    try { var s = window[kind]; var k = '__st'; s.setItem(k, '1'); s.removeItem(k); return s; } catch (e) { return null; }
  }
  var SS = store('sessionStorage');
  var LS = store('localStorage');

  // Opt-out switch (for a future privacy-page link): localStorage strum_tracking_optout = "1"
  var OPTED_OUT = !!(LS && LS.getItem('strum_tracking_optout') === '1');

  /* ---------------- Page labels ---------------- */

  function cleanPath(p) {
    p = (p || '/').replace(/\.html$/, '').replace(/\/index$/, '/');
    if (p.length > 1) p = p.replace(/\/+$/, '');
    return p || '/';
  }

  var PATH = cleanPath(location.pathname);
  var SLUG = PATH === '/' ? 'home' : PATH.split('/').pop();

  function pageCategory() {
    var b = document.body && document.body.getAttribute('data-page-category');
    if (b) return b;
    if (PATH === '/') return 'home';
    if (/^showcase/.test(SLUG)) return 'showcase';
    if (SLUG === 'services' || /^service-/.test(SLUG)) return 'service';
    if (/-media$/.test(SLUG)) return 'industry';
    if (SLUG === 'projects' || /^project-/.test(SLUG)) return 'project';
    if (/^blog/.test(SLUG)) return 'blog';
    if (SLUG === 'contact') return 'contact';
    if (SLUG === 'thank-you') return 'thank_you';
    if (SLUG === 'about') return 'about';
    return 'other';
  }

  function serviceCategory(cat) {
    var b = document.body && document.body.getAttribute('data-service-category');
    if (b) return b;
    if (cat === 'service' && SLUG !== 'services') return SLUG.replace(/^service-/, '');
    if (cat === 'industry') return SLUG.replace(/-media$/, '');
    if (cat === 'project' && SLUG !== 'projects') return SLUG.replace(/^project-/, '');
    return '';
  }

  var PAGE = {};

  /* ---------------- Senders ---------------- */

  var fired = {};

  function baseParams() {
    var p = { page_path: PATH, page_category: PAGE.category };
    if (PAGE.service) p.service_category = PAGE.service;
    return p;
  }

  function merge(a, b) {
    var o = {}, k;
    for (k in a) if (Object.prototype.hasOwnProperty.call(a, k)) o[k] = a[k];
    for (k in b) if (Object.prototype.hasOwnProperty.call(b, k) && b[k] !== '' && b[k] != null) o[k] = b[k];
    return o;
  }

  function sendGA(name, params) {
    if (typeof window.gtag !== 'function') return;
    try { window.gtag('event', name, params); } catch (e) {}
  }

  function sendMeta(name, params, standard) {
    if (OPTED_OUT || typeof window.fbq !== 'function') return;
    try { window.fbq(standard ? 'track' : 'trackCustom', name, params); } catch (e) {}
  }

  /**
   * Fire one interaction to both platforms, once per key.
   * opts: { key, ga, meta, metaStandard, params, gaParams, metaParams }
   */
  function fire(opts) {
    var key = opts.key || opts.ga || opts.meta;
    if (fired[key]) return false;
    fired[key] = true;
    var p = merge(baseParams(), opts.params || {});
    if (opts.ga) sendGA(opts.ga, merge(p, opts.gaParams || {}));
    if (opts.meta) sendMeta(opts.meta, merge(p, opts.metaParams || {}), !!opts.metaStandard);
    log('fire', key, p);
    return true;
  }

  /* ---------------- Meta Pixel ---------------- */

  function loadPixel() {
    if (OPTED_OUT || window.fbq) return;
    /* Meta Pixel base code */
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0;
      t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    // Stop Meta auto-collecting button clicks and form field metadata (prevents duplicates and stray data)
    window.fbq('set', 'autoConfig', false, CONFIG.pixelId);
    window.fbq('init', CONFIG.pixelId);
    window.fbq('track', 'PageView');
  }

  /* ---------------- UTM attribution ---------------- */

  function readUtms() {
    var q = new URLSearchParams(location.search), out = {}, any = false;
    CONFIG.utmKeys.forEach(function (k) {
      var v = q.get(k);
      if (v) { out[k] = v.slice(0, 100); any = true; }
    });
    return any ? out : null;
  }

  function getUtms() {
    if (!SS) return readUtms() || {};
    try { return JSON.parse(SS.getItem('strum_utm') || '{}'); } catch (e) { return {}; }
  }

  function saveUtms() {
    var u = readUtms();
    if (u && SS) {
      u.landing_page = PATH;
      try { SS.setItem('strum_utm', JSON.stringify(u)); } catch (e) {}
    }
  }

  // Pass campaign info into the GHL form so leads can be traced to the ad
  function passUtmsToForm() {
    var u = getUtms(), keys = CONFIG.utmKeys.filter(function (k) { return u[k]; });
    if (!keys.length) return;
    var frames = document.querySelectorAll('iframe[src*="leadconnectorhq.com/widget/form"], iframe[src*="msgsndr.com/widget/form"]');
    [].forEach.call(frames, function (f) {
      var src = f.getAttribute('src') || '';
      if (/[?&]utm_source=/.test(src)) return;
      var add = keys.map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(u[k]); }).join('&');
      f.setAttribute('src', src + (src.indexOf('?') > -1 ? '&' : '?') + add);
    });
  }

  /* ---------------- Activity + engagement timers ---------------- */

  var lastActive = Date.now();
  var lastGesture = 0;
  var playingIntentional = 0;

  function markActive() { lastActive = Date.now(); }
  function markGesture() { lastGesture = Date.now(); markActive(); }

  function isActive() {
    if (document.visibilityState && document.visibilityState !== 'visible') return false;
    return playingIntentional > 0 || (Date.now() - lastActive) < CONFIG.activeWindowMs;
  }

  function startEngagementTimer() {
    var seconds = 0;
    var timer = setInterval(safe(function () {
      if (!isActive()) return;
      seconds += 1;
      if (seconds === 30) fire({ key: 'eng30', ga: 'engaged_30s', meta: 'EngagedVisitor30', params: { engaged_seconds: 30 } });
      if (seconds === 60) {
        fire({ key: 'eng60', ga: 'engaged_60s', meta: 'EngagedVisitor60', params: { engaged_seconds: 60 } });
        clearInterval(timer);
      }
    }), 1000);
  }

  /* ---------------- Scroll depth ---------------- */

  function startScroll() {
    var userScrolled = false;
    var check = safe(function () {
      if (!userScrolled) return;
      var doc = document.documentElement;
      var h = Math.max(doc.scrollHeight, document.body ? document.body.scrollHeight : 0) - window.innerHeight;
      if (h <= 0) return;
      var pct = (window.pageYOffset || doc.scrollTop) / h * 100;
      if (pct >= 50) fire({ key: 's50', ga: 'scroll_50', params: { percent_scrolled: 50 } });
      if (pct >= 75) fire({ key: 's75', ga: 'scroll_75', meta: 'DeepScroll', params: { percent_scrolled: 75 } });
      if (pct >= 90) fire({ key: 's90', ga: 'scroll_90', params: { percent_scrolled: 90 } });
    });
    var ticking = false;
    window.addEventListener('scroll', function () {
      userScrolled = true;
      markActive();
      if (ticking) return;
      ticking = true;
      setTimeout(function () { ticking = false; check(); }, 250);
    }, { passive: true });
  }

  /* ---------------- Video ---------------- */

  var videoCount = 0;

  function videoInfo(v) {
    var src = v.currentSrc || v.getAttribute('src') || '';
    if (!src) { var s = v.querySelector('source'); if (s) src = s.getAttribute('src') || ''; }
    var file = (src.split('?')[0].split('/').pop() || '').replace(/\.[a-z0-9]+$/i, '');
    var id = v.getAttribute('data-video-id') || file || ('video_' + v.__stIndex);
    var title = v.getAttribute('data-video-title') || v.getAttribute('aria-label') || v.getAttribute('title') || id;
    return { video_id: id.slice(0, 100), video_title: title.slice(0, 100) };
  }

  function trackVideo(v) {
    if (!v || v.__stTracked) return;
    v.__stTracked = true;
    v.__stIndex = ++videoCount;
    var intentional = false, watched = 0, lastTime = null, playing = false;

    function key(s) { return 'v' + v.__stIndex + '_' + s; }

    function begin() {
      if (intentional) return;
      intentional = true;
      lastTime = v.currentTime;
      var info = videoInfo(v);
      fire({ key: key('start'), ga: 'video_start', meta: 'ShowcaseVideoStart',
        params: merge(info, { video_progress: 0 }), gaParams: { video_percent: 0 } });
    }

    function milestones() {
      var d = v.duration;
      if (!d || !isFinite(d) || d <= 0) return;
      var pct = Math.min(100, watched / d * 100);
      var info = videoInfo(v);
      if (pct >= 25) fire({ key: key('25'), ga: 'video_25', params: merge(info, { video_progress: 25 }), gaParams: { video_percent: 25 } });
      if (pct >= 50) fire({ key: key('50'), ga: 'video_50', meta: 'ShowcaseVideo50', params: merge(info, { video_progress: 50 }), gaParams: { video_percent: 50 } });
      if (pct >= 75) fire({ key: key('75'), ga: 'video_75', params: merge(info, { video_progress: 75 }), gaParams: { video_percent: 75 } });
      if (pct >= 95) fire({ key: key('100'), ga: 'video_complete', meta: 'ShowcaseVideoComplete', params: merge(info, { video_progress: 100 }), gaParams: { video_percent: 100 } });
    }

    v.addEventListener('play', safe(function () {
      if (!intentional && (Date.now() - lastGesture) < CONFIG.intentWindowMs) begin();
      if (intentional && !playing) { playing = true; playingIntentional++; }
      lastTime = v.currentTime;
    }));
    v.addEventListener('volumechange', safe(function () {
      if (!v.muted && !v.paused && (Date.now() - lastGesture) < CONFIG.intentWindowMs) {
        begin();
        if (!playing) { playing = true; playingIntentional++; }
      }
    }));
    function stop() { if (playing) { playing = false; playingIntentional = Math.max(0, playingIntentional - 1); } }
    v.addEventListener('pause', safe(stop));
    v.addEventListener('ended', safe(function () { stop(); lastTime = 0; milestones(); }));
    v.addEventListener('seeking', safe(function () { lastTime = null; }));
    v.addEventListener('seeked', safe(function () { lastTime = v.currentTime; }));
    v.addEventListener('timeupdate', safe(function () {
      if (!intentional || v.paused) return;
      var t = v.currentTime;
      if (lastTime != null) {
        var delta = t - lastTime;
        // only count normal forward playback; loops reset, seeks are ignored
        if (delta > 0 && delta <= 2 * Math.max(1, v.playbackRate || 1)) watched += delta;
      }
      lastTime = t;
      markActive();
      milestones();
    }));
  }

  /* ---------------- CTA clicks ---------------- */

  function ctaLocation(el) {
    var explicit = el.closest('[data-cta-location]');
    if (explicit) return explicit.getAttribute('data-cta-location');
    if (el.closest('header, nav, .nav, .site-header')) return 'header';
    if (el.closest('footer')) return 'footer';
    if (el.closest('.ig-fab, .fab')) return 'floating';
    var sec = el.closest('section, [id]');
    if (sec) {
      var label = sec.id || (typeof sec.className === 'string' ? sec.className.split(/\s+/)[0] : '');
      if (label) return ('section_' + label).slice(0, 60);
    }
    return 'body';
  }

  function onClick(e) {
    markGesture();
    var el = e.target && e.target.closest ? e.target.closest('a, button, [data-track-cta]') : null;
    if (!el) return;
    var href = el.getAttribute('href') || '';
    var type = '';
    if (el.hasAttribute('data-track-cta')) type = el.getAttribute('data-track-cta') || 'custom';
    else if (/^tel:/i.test(href)) type = 'phone';
    else if (/^mailto:/i.test(href)) type = 'email';
    else if (href) {
      try {
        var u = new URL(href, location.href);
        if (u.hostname === location.hostname && /^\/contact(\.html)?\/?$/.test(u.pathname)) type = 'contact_page';
      } catch (err) {}
    }
    if (!type) return;
    var loc = ctaLocation(el);
    var text = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (type === 'phone' || type === 'email') text = type; // never send contact details as text
    // one event per CTA location + type per page view (repeat clicks are not new intent)
    fire({ key: 'cta_' + type + '_' + loc, ga: 'cta_click', meta: 'CTAClick',
      params: { cta_type: type, cta_location: loc, cta_text: text } });
  }

  /* ---------------- Enquiry form start ---------------- */

  function startFormWatch() {
    var frames = document.querySelectorAll('iframe[src*="leadconnectorhq.com/widget/form"], iframe[src*="msgsndr.com/widget/form"]');
    if (!frames.length) return;
    function formName(f) { return (f.getAttribute('data-form-name') || f.getAttribute('title') || 'enquiry').slice(0, 60); }
    // The form lives in a GHL iframe, so a click into it shows up as the page losing focus to that iframe
    window.addEventListener('blur', safe(function () {
      setTimeout(safe(function () {
        var a = document.activeElement;
        if (a && a.tagName === 'IFRAME' && [].indexOf.call(frames, a) > -1) {
          if (fire({ key: 'form_start', ga: 'form_start', meta: 'FormStart', params: { form_name: formName(a) } }) && SS) {
            try { SS.setItem('strum_form_started', '1'); } catch (e) {}
          }
        }
      }), 0);
    }));
  }

  /* ---------------- Lead (thank-you page only) ---------------- */

  function maybeLead() {
    if (PATH !== CONFIG.leadPath) return;
    // Only count a lead once per session, and only for a real visit (not a direct hit with no history)
    var already = SS && SS.getItem('strum_lead_sent') === '1';
    if (already) { log('lead already sent this session'); return; }
    var ref = document.referrer || '';
    var cameFromForm = /leadconnectorhq\.com|msgsndr\.com|\/contact/.test(ref) ||
      (SS && (SS.getItem('strum_form_started') === '1' || SS.getItem('strum_seen') === '1'));
    if (!cameFromForm) { log('lead skipped: no form/session evidence'); return; }
    var u = getUtms();
    var params = { form_name: 'STRUM WEBSITE ENQUIRY' };
    if (u.utm_source) params.lead_source = u.utm_source;
    if (u.utm_campaign) params.lead_campaign = u.utm_campaign;
    if (u.utm_content) params.lead_content = u.utm_content;
    fire({ key: 'lead', ga: 'generate_lead', meta: 'Lead', metaStandard: true, params: params });
    if (SS) { try { SS.setItem('strum_lead_sent', '1'); } catch (e) {} }
  }

  /* ---------------- ViewContent ---------------- */

  function maybeViewContent() {
    if (['showcase', 'service', 'industry', 'project'].indexOf(PAGE.category) === -1) return;
    fire({ key: 'viewcontent', meta: 'ViewContent', metaStandard: true,
      params: {}, metaParams: { content_name: (document.title || '').slice(0, 100), content_category: PAGE.category, content_ids: [SLUG], content_type: 'page' } });
  }

  /* ---------------- Boot ---------------- */

  var boot = safe(function () {
    PAGE.category = pageCategory();
    PAGE.service = serviceCategory(PAGE.category);

    // Attach page labels to GA4's own events (page_view etc.) from here on
    if (typeof window.gtag === 'function') {
      try { window.gtag('set', { page_category: PAGE.category, service_category: PAGE.service || undefined }); } catch (e) {}
    }

    saveUtms();
    loadPixel();
    maybeViewContent();
    maybeLead();
    if (SS) { try { SS.setItem('strum_seen', '1'); } catch (e) {} }

    ['mousemove', 'keydown', 'touchstart', 'wheel'].forEach(function (t) {
      var throttled = 0;
      window.addEventListener(t, function () {
        var n = Date.now();
        if (n - throttled > 1000) { throttled = n; markActive(); }
      }, { passive: true });
    });
    document.addEventListener('click', safe(onClick), true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') markGesture(); }, true);
    // Only count a press on a video or a control as a gesture (a finger landing to scroll is not intent)
    document.addEventListener('pointerdown', function (e) {
      var t = e.target;
      if (t && t.closest && t.closest('video, button, a, [role="button"]')) markGesture(); else markActive();
    }, true);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') markActive(); });

    startEngagementTimer();
    startScroll();
    [].forEach.call(document.querySelectorAll('video'), trackVideo);
    passUtmsToForm();
    startFormWatch();
    log('ready', PAGE);
  });

  window.StrumTracking = {
    trackVideo: safe(trackVideo),
    optOut: function () { if (LS) { try { LS.setItem('strum_tracking_optout', '1'); } catch (e) {} } },
    optIn: function () { if (LS) { try { LS.removeItem('strum_tracking_optout'); } catch (e) {} } }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
