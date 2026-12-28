/*
  DreamyVibes shared helpers: window.DV
  Loaded by every template (and every couple's invitation copied from one) before its own script:
      <script src="../../assets/lib/dv.js"></script>
  (one more ../ from templates/<type>/<name>/, for example templates/wedding/ambari/).
  The path is relative so it works from templates/<type>/<name>/, public/invitations/wedding/<slug>/ and staging/<name>/,
  and from a folder opened straight from the disk.

  DV.lite      a genuinely low-end phone: 2 GB of memory, or 4 GB with 4 cores; data saver; 2G.
               Pages drop costly paint effects (filters, frosted glass) and use fewer particles.
  DV.mid       a mid-range phone or weaker (Chrome reports 4 GB of memory or less; includes lite).
               Everything still moves; pages drop only what is redrawn on every frame,
               such as frosted-glass blurs behind floating buttons and the film-grain overlay.
  DV.reduce    the visitor asked their device for less motion.
               Add ?lite, ?mid or ?full to the address to preview or force a tier.
               <html> gets the classes "lite" and "mid" to match, for the stylesheets.

  DV.onScreen(elements, className, margin)  keeps className on each element while it is on
               (or within `margin` of) the screen: used to pause endless animations nobody can see.
  DV.pauseOffscreen(elements, margin)       pauses every CSS animation inside those parts of the page while
               they are well off-screen. Every running animation (even one the graphics chip runs) is restyled
               on each frame the page draws, so dozens of sparkles and petals far down the page made scrolling
               stutter. Nothing visible changes: they carry on from where they were when scrolled back to.
  DV.calendar(events, fileName, appName)    downloads one .ics calendar file with every event.
  DV.download(blob, fileName)               saves a Blob as a file.
  DV.afterLoad(fn)                          runs fn once the page has loaded and the browser is idle.
  DV.adapt(delayMs)                         a check on the phone itself: a moment after the opening, the page
               watches ~1.5 s of its own frames; if more than a third come late it switches to the mid-range
               version (html.mid) for the rest of the visit, and for the next pages in the same session.
               Memory alone misjudges many phones (lots of mid-range phones report 8 GB).
  DV.slowNet   the phone reports a slow connection (2G-like, under 0.4 Mbps, or data saver on).
  (no call needed) the opening film loader: a template's film (video#film, #doorVideo) is downloaded whole
               before the guest can open it, under a soft loading medallion, so on any connection it plays
               from memory without a single stall; see "the opening film" below.
  DV.preloadLater(audio)                    an <audio> made with preload="metadata" downloads in full once the
               page has loaded and a film still downloading can play through, so the photos and the film come
               first (never interrupts a song already playing).
*/
(() => {
  'use strict';
  const root = document.documentElement;
  const nav = navigator, conn = nav.connection || {}, q = location.search;
  const mem = nav.deviceMemory, cores = nav.hardwareConcurrency;   /* deviceMemory: Chrome only */
  const full = /[?&]full\b/.test(q);
  const lite = !full && !!(/[?&]lite\b/.test(q) || (mem && mem <= 2) || (mem && mem <= 4 && cores && cores <= 4) ||
    conn.saveData || /(^|-)2g/.test(conn.effectiveType || ''));
  let slowBefore = false;   /* this phone already struggled earlier in the session (DV.adapt) */
  try { slowBefore = sessionStorage.getItem('dv-mid') === '1'; } catch (e) { /* storage blocked */ }
  const mid = !full && !!(lite || /[?&]mid\b/.test(q) || (mem && mem <= 4) || slowBefore);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.toggle('lite', lite);
  root.classList.toggle('mid', mid);

  const onScreen = (elements, className = 'is-near', margin = '20% 0px') => {
    const list = typeof elements === 'string' ? document.querySelectorAll(elements) : elements;
    if (!('IntersectionObserver' in window)) {
      list.forEach(el => el.classList.add(className));
      return null;
    }
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => en.target.classList.toggle(className, en.isIntersecting));
    }, { rootMargin: margin });
    list.forEach(el => io.observe(el));
    return io;
  };

  let pauseRule = false;
  const pauseOffscreen = (elements, margin = '30% 0px') => {
    if (!('IntersectionObserver' in window)) return null;
    if (!pauseRule) {
      pauseRule = true;
      const st = document.createElement('style');
      st.textContent = '.dv-paused, .dv-paused *, .dv-paused *::before, .dv-paused *::after { animation-play-state: paused !important; }';
      document.head.appendChild(st);
    }
    const list = typeof elements === 'string' ? document.querySelectorAll(elements) : elements;
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => en.target.classList.toggle('dv-paused', !en.isIntersecting));
    }, { rootMargin: margin });
    list.forEach(el => io.observe(el));
    return io;
  };

  const download = (blob, fileName) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  };

  /* events: [{ uid, start, end, title, location, description }]
     start/end: a Date, a timestamp or an ISO date-time; end defaults to 3 hours after start.
     Times are written in UTC, so every phone shows them right wherever the guest lives. */
  const calendar = (events, fileName = 'celebrations', appName = 'Invitation') => {
    const stamp = d => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const text = s => String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\r?\n/g, '\\n');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//DreamyVibes//${appName}//EN`, 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    const now = stamp(Date.now());
    events.forEach((ev, i) => {
      const start = new Date(ev.start).getTime();
      if (!isFinite(start)) return;
      const end = ev.end ? new Date(ev.end).getTime() : start + 3 * 3600e3;
      lines.push('BEGIN:VEVENT',
        `UID:${ev.uid || `${start}-${i}`}@dreamyvibes.in`,
        `DTSTAMP:${now}`,
        `DTSTART:${stamp(start)}`,
        `DTEND:${stamp(end)}`,
        `SUMMARY:${text(ev.title)}`);
      if (ev.location) lines.push(`LOCATION:${text(ev.location)}`);
      if (ev.description) lines.push(`DESCRIPTION:${text(ev.description)}`);
      lines.push('END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    const name = String(fileName).replace(/[^a-z0-9-]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'celebrations';
    download(new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' }), `${name}.ics`);
  };

  const afterLoad = fn => {
    const idle = () => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 2500 }) : setTimeout(fn, 400));
    if (document.readyState === 'complete') idle();
    else addEventListener('load', idle, { once: true });
  };

  /* settles once the opening film is in memory (or the page goes on without it): a song waits for it */
  let releaseFilm = () => {};
  const filmSettled = new Promise(resolve => { releaseFilm = resolve; });

  const preloadLater = media => filmSettled.then(() => afterLoad(() => {
    const go = () => {
      if (!media || !media.paused || media.currentTime > 0 || media.preload === 'auto') return;
      media.preload = 'auto';
      media.load();   /* changing preload alone does not resume a download the browser has parked */
    };
    /* "loaded" does not wait for videos: a film still downloading (the opening one) would have to share a
       slow connection with the whole song. So the song waits until each such film can play to its end
       without stopping (or ends, or fails), and never more than 20 s. A tap plays the song at once anyway. */
    const films = [...document.querySelectorAll('video')].filter(v => v.networkState === 2 && v.readyState < 4);
    if (!films.length) { go(); return; }
    let left = films.length, started = false;
    const start = () => { if (!started) { started = true; go(); } };
    films.forEach(v => {
      let counted = false;
      const one = () => { if (counted) return; counted = true; if (--left <= 0) start(); };
      ['canplaythrough', 'ended', 'error'].forEach(type => v.addEventListener(type, one, { once: true }));
      if (v.readyState >= 4) one();
    });
    setTimeout(start, 20000);
  }));

  let adapting = false;
  const adapt = (delayMs = 0) => {
    if (full || reduce || adapting || root.classList.contains('mid') || /[?&](mid|lite)\b/.test(q)) return;
    adapting = true;
    setTimeout(() => {
      const gaps = [];
      let last = 0;
      const step = t => {
        if (document.hidden) return;   /* a hidden tab says nothing about the phone */
        if (last) gaps.push(t - last);
        last = t;
        if (gaps.length < 90) { requestAnimationFrame(step); return; }
        /* the screen's own rhythm (60, 90 or 120 Hz) is about the 20th-percentile gap; "late" is 1.7 times that */
        const sorted = gaps.slice().sort((a, b) => a - b), beat = sorted[Math.floor(sorted.length * .2)];
        const late = gaps.filter(g => g > beat * 1.7).length / gaps.length;
        if (late > 1 / 3) {
          root.classList.add('mid');
          try { sessionStorage.setItem('dv-mid', '1'); } catch (e) { /* storage blocked */ }
        }
      };
      requestAnimationFrame(step);
    }, delayMs);
  };

  /* ---------- the opening film: downloaded whole first, so it never stutters ----------
     Every film template opens on a picture with a tap target (#open, Gauri Shankar's #curtain, Padharo Sa's
     #door) and plays its film (video#film, #doorVideo) on the tap. Streamed on a slow connection, the film
     froze on its first frames and then jerked along. So here the film is fetched in full first, under a soft
     loading medallion with a progress ring, while the tap target stays hidden; only once the whole film is in
     memory (a blob: URL) does the medallion bloom away and the tap target fade in. The film then plays from
     memory, and cannot stall. Its <source>s are set aside meanwhile, so the browser never downloads it twice
     (a template asking for it early only loads an empty element), and come back if anything goes wrong, so the
     template's own streaming and fallbacks take over as before. If the wait runs long, the medallion offers
     to open the invitation at once without the film (it presses #skip, which shows the film's last frame).
     Left alone: reduced motion (the templates skip the film), a page opened from the disk, a link straight
     to a part of the page, browsers without streaming fetch. */
  const slowNet = !!(conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '') || (conn.downlink > 0 && conn.downlink < .4));
  const filmVideo = () => {
    const v = document.getElementById('film') || document.getElementById('doorVideo');
    return v && v.tagName === 'VIDEO' ? v : null;
  };
  let preloaded = false;   /* the film plays from memory */

  const LOADER_CSS = `
html.dv-film-wait :is(#open, #curtain, #door) { pointer-events: none !important; }
html.dv-film-wait #open, html.dv-film-wait :is(.curtain__hint, .curtain__glow, .curtain__spinner, .door__hint, .door__glow, .door__spinner) { opacity: 0 !important; transition: opacity .35s ease !important; }
html.dv-film-arrive #open, html.dv-film-arrive :is(.curtain__hint, .curtain__glow, .door__hint, .door__glow) { transition: opacity 1.1s cubic-bezier(.2,.7,.2,1) .25s !important; }
.dvl { position: fixed; inset: 0; z-index: 2147483000; display: grid; place-items: center; pointer-events: none; color: #3d2a16;
  font-family: "Cormorant Garamond", Cormorant, "Playfair Display", Georgia, "Times New Roman", serif; -webkit-tap-highlight-color: transparent; }
.dvl__box { display: flex; flex-direction: column; align-items: center; gap: 18px; animation: dvl-in .9s cubic-bezier(.2,.7,.2,1) both;
  transition: opacity .7s ease, transform .9s cubic-bezier(.2,.7,.2,1), filter .7s ease; }
.dvl.is-out .dvl__box { opacity: 0; transform: scale(1.14); filter: blur(8px); }
.dvl__medal { position: relative; width: 136px; height: 136px; border-radius: 50%;
  background: radial-gradient(circle at 50% 40%, rgba(255,253,248,.96), rgba(250,239,219,.9) 72%);
  -webkit-backdrop-filter: blur(12px) saturate(1.2); backdrop-filter: blur(12px) saturate(1.2);
  box-shadow: 0 22px 60px -16px rgba(58,34,10,.5), 0 0 0 1px rgba(184,137,59,.38) inset, 0 0 0 7px rgba(255,250,240,.28); }
.dvl__medal::after { content: ""; position: absolute; inset: -18px; border-radius: 50%; pointer-events: none;
  background: radial-gradient(circle, rgba(232,190,110,.35), transparent 65%); animation: dvl-breathe 3.2s ease-in-out infinite; z-index: -1; }
.dvl__medal svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.dvl__track { fill: none; stroke: rgba(184,137,59,.16); stroke-width: 1.6; }
.dvl__arc { fill: none; stroke: url(#dvl-gold); stroke-width: 2.6; stroke-linecap: round; }
.dvl__petals { transform-origin: 68px 68px; animation: dvl-spin 18s linear infinite; }
.dvl__petals ellipse { fill: url(#dvl-gold); opacity: .22; animation: dvl-glow 2.4s ease-in-out infinite; }
.dvl__seeds { transform-origin: 68px 68px; animation: dvl-spin 11s linear infinite reverse; }
.dvl__seeds circle { fill: #c99a4b; opacity: .55; }
.dvl__bindu { fill: #b8862f; transform-origin: 68px 68px; animation: dvl-pulse 1.6s ease-in-out infinite; }
.dvl__words { display: flex; flex-direction: column; align-items: center; gap: 7px; min-width: 230px; max-width: 86vw; padding: 11px 24px 12px;
  border-radius: 22px; background: rgba(255,251,243,.92); -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
  box-shadow: 0 12px 34px -16px rgba(58,34,10,.45), 0 0 0 1px rgba(184,137,59,.24) inset; text-align: center; }
.dvl__line { margin: 0; font-style: italic; font-size: 20px; line-height: 1.2; letter-spacing: .01em; transition: opacity .45s ease, transform .45s ease; }
.dvl__line.is-swap { opacity: 0; transform: translateY(5px); }
.dvl__pct { margin: 0; font: 600 10px/1 Manrope, "Segoe UI", system-ui, sans-serif; letter-spacing: .3em; text-transform: uppercase; color: #9a7130; }
.dvl__skip { pointer-events: auto; margin: 3px 0 0; padding: 6px 10px; border: 0; background: none; cursor: pointer; color: #7a5224;
  font: 500 12.5px/1.35 Manrope, "Segoe UI", system-ui, sans-serif; letter-spacing: .02em; text-decoration: underline; text-underline-offset: 3px; text-decoration-color: rgba(122,82,36,.4); }
.dvl__skip[hidden] { display: none; }
.dvl__skip:focus-visible { outline: 2px solid #b8862f; outline-offset: 2px; border-radius: 8px; }
@keyframes dvl-in { from { opacity: 0; transform: scale(.92); filter: blur(6px); } }
@keyframes dvl-spin { to { transform: rotate(360deg); } }
@keyframes dvl-glow { 0%, 100% { opacity: .22; } 30% { opacity: 1; } }
@keyframes dvl-pulse { 0%, 100% { transform: scale(1); opacity: .85; } 50% { transform: scale(1.35); opacity: 1; } }
@keyframes dvl-breathe { 0%, 100% { transform: scale(.9); opacity: .55; } 50% { transform: scale(1.06); opacity: 1; } }
`;
  const PHRASES = ['Preparing your invitation', 'Setting the scene', 'Scattering the petals', 'Lighting the lamps',
    'Adding the final touches', 'Worth the wait, we promise'];

  /* the medallion: a mandala of twelve petals lit one after another, a progress ring round it */
  const makeLoader = canSkip => {
    const R = 62, C = 2 * Math.PI * R;
    let petals = '', seeds = '';
    for (let i = 0; i < 12; i++) {
      petals += `<ellipse cx="68" cy="38" rx="4.4" ry="12.5" transform="rotate(${i * 30} 68 68)" style="animation-delay:${(i * .2).toFixed(2)}s"/>`;
      seeds += `<circle cx="68" cy="52" r="1.6" transform="rotate(${i * 30 + 15} 68 68)"/>`;
    }
    const el = document.createElement('div');
    el.className = 'dvl';
    el.innerHTML = `<div class="dvl__box" role="status" aria-label="Loading the invitation">
  <div class="dvl__medal" aria-hidden="true"><svg viewBox="0 0 136 136">
    <defs><linearGradient id="dvl-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e3bd72"/><stop offset=".55" stop-color="#b8862f"/><stop offset="1" stop-color="#8a5f1c"/></linearGradient></defs>
    <circle class="dvl__track" cx="68" cy="68" r="${R}"/>
    <circle class="dvl__arc" cx="68" cy="68" r="${R}" stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${C.toFixed(2)}" transform="rotate(-90 68 68)"/>
    <g class="dvl__petals">${petals}</g><g class="dvl__seeds">${seeds}</g>
    <circle class="dvl__bindu" cx="68" cy="68" r="4.2"/>
  </svg></div>
  <div class="dvl__words">
    <p class="dvl__line" aria-hidden="true">${PHRASES[0]}</p>
    <p class="dvl__pct" aria-hidden="true">Loading</p>
    ${canSkip ? '<button class="dvl__skip" type="button" hidden>Slow network? Open without the film</button>' : ''}
  </div>
</div>`;
    const arc = el.querySelector('.dvl__arc'), line = el.querySelector('.dvl__line'), pct = el.querySelector('.dvl__pct');
    let shown = 0, goal = 0, raf = 0, phrase = 0, sure = false, finished = false;
    const draw = () => {
      shown += (goal - shown) * (finished ? .25 : .1);
      if (Math.abs(goal - shown) < .05) shown = goal;
      arc.setAttribute('stroke-dashoffset', (C * (1 - shown / 100)).toFixed(2));
      if (!finished) pct.textContent = sure ? `Loading · ${Math.floor(shown)}%` : 'Loading';
      raf = shown === goal ? 0 : requestAnimationFrame(draw);
    };
    const to = (p, known) => { sure = known; goal = Math.max(goal, Math.min(p, 99)); if (!raf) raf = requestAnimationFrame(draw); };
    const say = text => {
      line.classList.add('is-swap');
      setTimeout(() => { line.textContent = text; line.classList.remove('is-swap'); }, 450);
    };
    const words = setInterval(() => { if (phrase < PHRASES.length - 1) say(PHRASES[++phrase]); }, 2800);
    return {
      el, to,
      skip: el.querySelector('.dvl__skip'),
      done(then) {
        clearInterval(words);
        finished = true; goal = 100; if (!raf) raf = requestAnimationFrame(draw);
        pct.textContent = 'Ready';
        say('Your invitation awaits');
        setTimeout(() => { el.classList.add('is-out'); then(); setTimeout(() => el.remove(), 950); }, 650);
      },
      drop() { clearInterval(words); cancelAnimationFrame(raf); el.classList.add('is-out'); setTimeout(() => el.remove(), 950); }
    };
  };

  /* the source the browser itself would pick: the first whose media query and type fit */
  const pickSource = video => {
    const own = video.getAttribute('src');
    if (own) return { url: own, type: '' };
    for (const s of video.querySelectorAll('source')) {
      const media = s.getAttribute('media'), type = s.getAttribute('type') || '';
      if (media && !matchMedia(media).matches) continue;
      if (type && !video.canPlayType(type)) continue;
      if (s.getAttribute('src')) return { url: s.getAttribute('src'), type };
    }
    return null;
  };

  const filmLoader = video => {
    if (!video || reduce || location.protocol === 'file:' || !window.fetch || !window.ReadableStream || !window.Blob || !URL.createObjectURL) return false;
    if (location.hash.length > 1 && location.hash !== '#home') return false;   /* the template skips the film */
    const pick = pickSource(video);
    if (!pick) return false;
    const url = new URL(pick.url, location.href), frag = url.hash;
    url.hash = '';

    /* set the film's own sources aside until it is in memory: nothing downloads it twice */
    const sources = [...video.querySelectorAll('source')], ownSrc = video.getAttribute('src');
    const wasLoading = video.networkState !== 0;
    sources.forEach(s => s.remove());
    if (ownSrc) video.removeAttribute('src');
    if (wasLoading) { try { video.load(); } catch (e) { /* nothing was playing */ } }

    if (!document.getElementById('dvl-style')) {
      const st = document.createElement('style');
      st.id = 'dvl-style';
      st.textContent = LOADER_CSS;
      document.head.appendChild(st);
    }
    const skipBtn = document.getElementById('skip');
    const ui = makeLoader(!!skipBtn);
    document.body.appendChild(ui.el);
    root.classList.add('dv-film-wait');

    let waiting = true, blobUrl = '';
    const ctrl = 'AbortController' in window ? new AbortController() : null;
    const started = Date.now();
    const timers = [];

    /* a tap (or Enter) on the hidden tap target while the film is still on its way does nothing */
    const TAPS = '#open, #curtain, #door';
    const block = e => {
      if (!waiting || !e.target.closest || !e.target.closest(TAPS)) return;
      if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    addEventListener('click', block, true);
    addEventListener('keydown', block, true);

    const release = () => {
      waiting = false;
      timers.forEach(clearTimeout);
      removeEventListener('click', block, true);
      removeEventListener('keydown', block, true);
      root.classList.remove('dv-film-wait');
      root.classList.add('dv-film-arrive');
      setTimeout(() => root.classList.remove('dv-film-arrive'), 1600);
      releaseFilm();
    };
    /* anything wrong: the film's own sources come back and the template streams it, as it always did */
    const fallBack = reason => {
      if (!waiting) return;
      if (window.console) console.warn('[film] streaming the film instead of loading it first: ' + reason);
      preloaded = false;
      try { if (ctrl) ctrl.abort(); } catch (e) { /* already done */ }
      if (blobUrl) { video.removeAttribute('src'); URL.revokeObjectURL(blobUrl); blobUrl = ''; }
      if (ownSrc) video.setAttribute('src', ownSrc);
      sources.forEach(s => video.appendChild(s));
      video.preload = 'auto';
      try { video.load(); } catch (e) { /* the template's own fallbacks take it from here */ }
      ui.drop();
      release();
    };

    if (ui.skip) {
      ui.skip.addEventListener('click', () => {
        if (!waiting) return;
        try { if (ctrl) ctrl.abort(); } catch (e) { /* already done */ }
        ui.drop();
        release();
        skipBtn.click();   /* the template shows the film's last frame and the invitation */
      });
    }

    let got = 0, total = 0;
    /* a long wait: offer to open the invitation without the film, sooner if the rest is still far off */
    const offer = () => { if (waiting && ui.skip) ui.skip.hidden = false; };
    timers.push(setTimeout(() => {
      const rate = got / ((Date.now() - started) / 1000);
      const eta = total && rate > 0 ? (total - got) / rate : Infinity;
      if (eta > 12) offer();
    }, 12000));
    timers.push(setTimeout(offer, 25000));
    /* no size from the server: the ring creeps on by itself */
    const creep = setInterval(() => {
      if (!waiting || total) { clearInterval(creep); return; }
      ui.to(90 * (1 - Math.exp(-(Date.now() - started) / 20000)), false);
    }, 250);

    fetch(url.href, { signal: ctrl ? ctrl.signal : undefined, credentials: 'same-origin' })
      .then(res => {
        const type = (res.headers.get('content-type') || '').split(';')[0].trim();
        if (!res.ok || !res.body) throw new Error('HTTP ' + res.status);
        if (type && !/^(video|application\/octet-stream)/.test(type)) throw new Error('not a video: ' + type);
        total = Number(res.headers.get('content-length')) || 0;
        const reader = res.body.getReader(), chunks = [];
        const pump = () => reader.read().then(({ done, value }) => {
          if (done) return new Blob(chunks, { type: type || pick.type.split(';')[0] || 'video/mp4' });
          chunks.push(value);
          got += value.length;
          if (total) ui.to(got / total * 100, true);
          return pump();
        });
        return pump();
      })
      .then(blob => {
        if (!waiting) return;
        preloaded = true;
        blobUrl = URL.createObjectURL(blob);
        let ready = false;
        const show = () => {
          if (ready || !waiting) return;
          ready = true;
          video.removeEventListener('error', broke);
          ui.done(release);
        };
        const broke = () => fallBack('the downloaded film would not decode');
        video.addEventListener('error', broke, { once: true });
        ['loadeddata', 'canplay', 'canplaythrough'].forEach(t => video.addEventListener(t, show, { once: true }));
        /* a film that starts a little way in (src="film.mp4#t=0.5") still does from memory */
        const t0 = parseFloat((/t=([\d.]+)/.exec(frag) || [])[1]);
        if (t0 > 0) video.addEventListener('loadedmetadata', () => { if (video.currentTime < t0 - .01 && video.paused) video.currentTime = t0; }, { once: true });
        video.preload = 'auto';
        video.src = blobUrl + frag;
        setTimeout(show, 3000);   /* some phones report nothing until the tap: it is all in memory anyway */
      })
      .catch(err => { if (waiting) fallBack(err && err.message || String(err)); });
    return true;
  };

  /* Streamed films only (when the loader above stood aside or fell back): if the film has not started moving
     10 s after the tap (at once where the phone reports a slow connection), or stops for 8 s on the way, Skip
     is pressed for the guest and the film's download stopped, so the connection goes to the pictures. */
  const filmGuard = (video, loading) => {
    const skip = document.getElementById('skip');
    if (!video || !skip) return;
    let armed = false, moved = false, best = 0, lastMove = 0, timer = 0;
    const stop = () => { clearInterval(timer); timer = 0; };
    const dropFilm = () => {
      if (!video.paused) return;
      try {
        video.preload = 'none';
        video.querySelectorAll('source').forEach(src => src.remove());
        video.removeAttribute('src');
        video.load();
      } catch (e) { /* the picture covers it anyway */ }
    };
    const check = () => {
      if (preloaded || video.paused || video.ended) { stop(); return; }
      if (document.hidden) { lastMove = Date.now(); return; }
      if (video.currentTime > best + .05) { best = video.currentTime; lastMove = Date.now(); moved = true; return; }
      if (Date.now() - lastMove < (moved ? 8000 : slowNet ? 600 : 10000)) return;
      stop();
      skip.click();
      setTimeout(dropFilm, 2000);
    };
    video.addEventListener('play', () => {
      if (armed || preloaded) return;
      armed = true;
      best = video.currentTime;
      lastMove = Date.now();
      timer = setInterval(check, 500);
    });
    if (!loading) {
      /* a template that wants its film early (data-preload="auto") gets it now that nothing loads it first */
      if (video.getAttribute('data-preload') === 'auto' && !slowNet) { video.preload = 'auto'; try { video.load(); } catch (e) { /* plays on the tap */ } }
      /* where the phone knows its connection is too slow to stream the film, it is not downloaded at all */
      if (slowNet) dropFilm();
    }
  };

  /* before the template's own script, so the film's sources are set aside before anything asks for them */
  const startFilm = () => {
    const video = filmVideo();
    let loading = false;
    try { loading = filmLoader(video); } catch (e) { if (window.console) console.warn('[film] loader', e); }
    filmGuard(video, loading);
    if (!loading) releaseFilm();
  };
  if (filmVideo() && document.body) startFilm();
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startFilm, { once: true });
  else startFilm();

  window.DV = Object.freeze({
    lite, reduce, slowNet, onScreen, pauseOffscreen, calendar, download, afterLoad, preloadLater, adapt,
    /* true from the start on a modest phone, or once DV.adapt has seen this one struggle */
    get mid() { return mid || root.classList.contains('mid'); }
  });
})();
