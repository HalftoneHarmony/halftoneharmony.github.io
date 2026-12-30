/* ═══════════════════════════════════════════════
   KIM KIHYUN, portfolio interactions
   ═══════════════════════════════════════════════ */
(function () {
  "use strict";

  var prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var saveData = !!(navigator.connection && navigator.connection.saveData);
  /* 움직임 줄이기나 데이터 절약을 켠 사람에게는 영상을 자동으로 틀지 않는다 */
  var calm = prefersReduced || saveData;
  var hasIO = "IntersectionObserver" in window;
  /* 터치 기기에는 재생 표시와 INDEX 사진을 보여 준다 (styles.css의 .touch) */
  if (!finePointer) document.documentElement.classList.add("touch");

  function each(list, fn) { Array.prototype.forEach.call(list, fn); }
  function tryPlay(video, onFail) {
    var p = video.play();
    if (p && p.catch) p.catch(function () { if (onFail) onFail(); });
  }
  function lightboxOpen() { return document.body.classList.contains("lb-lock"); }

  /* ── 첫 화면 글자: 폰트가 준비되면 나타난다 ── */
  function markLoaded() { document.body.classList.add("loaded"); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(markLoaded);
  setTimeout(markLoaded, 900);

  /* ── 배경 영상 공통 (첫 화면, 마지막 화면)
        화면에 보일 때만 재생하고, 벗어나거나 작품을 크게 볼 때는 멈춘다 ── */
  var backdrops = [];
  var quiet = calm; /* 첫 화면의 멈춤 버튼을 누른 상태: 아래쪽 영상도 저절로 움직이지 않는다 */
  function syncBackdrops() { backdrops.forEach(function (b) { b.sync(); }); }
  function makeBackdrop(video, opts) {
    var state = { visible: false, paused: !!opts.startPaused, ready: false };
    function setPaused(v) {
      state.paused = v;
      if (opts.onChange) opts.onChange(v);
    }
    video.addEventListener("playing", function () { video.classList.add("on"); });
    /* 인터넷이 느려 두 번 끊기면 사진으로 돌아가고 버튼을 재생으로 바꾼다. 다 받은 뒤의 잠깐 멈칫, 시작과 되감기는 뺀다 */
    var stalls = 0;
    video.addEventListener("waiting", function () {
      var b = video.buffered;
      if (video.currentTime < 0.3 || (b.length && b.end(b.length - 1) > video.duration - 0.5)) return;
      stalls += 1;
      if (stalls < 2) return;
      stalls = 0;
      video.classList.remove("on");
      setPaused(true);
      video.pause();
    });
    var api = {
      state: state,
      sync: function () {
        if (state.ready && state.visible && !state.paused && !(opts.follow && quiet) && !lightboxOpen()) {
          if (!video.getAttribute("src")) video.src = opts.src();
          tryPlay(video, function () {
            /* 저전력 모드 등으로 자동 재생이 막히면 사진 상태로 두고 버튼을 재생으로 바꾼다 */
            if (video.paused && !lightboxOpen() && state.visible) setPaused(true);
          });
        } else if (!video.paused) {
          video.pause();
        }
      },
      reload: function () {
        if (!video.getAttribute("src")) return;
        video.classList.remove("on");
        video.src = opts.src();
        api.sync();
      },
      toggle: function () {
        setPaused(!state.paused);
        state.ready = true;
        api.sync();
      }
    };
    setPaused(state.paused);
    if (hasIO) {
      new IntersectionObserver(function (entries) {
        state.visible = entries[entries.length - 1].isIntersecting;
        api.sync();
      }, { threshold: 0.05 }).observe(video.parentNode);
    } else {
      state.visible = true;
    }
    /* 첫 사진과 글자를 먼저 띄운 뒤에 영상을 받는다 */
    function ready() { state.ready = true; api.sync(); }
    if (document.readyState === "complete") ready();
    else window.addEventListener("load", ready);
    backdrops.push(api);
    return api;
  }

  var heroVideo = document.getElementById("heroVideo");
  var heroPause = document.getElementById("heroPause");
  if (heroVideo && heroPause) {
    var portrait = window.matchMedia("(max-aspect-ratio: 1/1)");
    var hero = makeBackdrop(heroVideo, {
      startPaused: calm,
      src: function () { return heroVideo.getAttribute(portrait.matches ? "data-port" : "data-land"); },
      onChange: function (paused) {
        heroPause.classList.toggle("is-paused", paused);
        heroPause.setAttribute("aria-label", paused ? "배경 영상 재생하기" : "배경 영상 멈추기");
      }
    });
    heroPause.addEventListener("click", function () {
      hero.toggle();
      quiet = hero.state.paused;
      if (quiet) each(document.querySelectorAll(".card-media.playing"), stopPreview);
      syncBackdrops();
    });
    /* 폰을 돌리면 방향에 맞는 영상으로 바꾼다 */
    var onTurn = function () { hero.reload(); };
    if (portrait.addEventListener) portrait.addEventListener("change", onTurn);
    else if (portrait.addListener) portrait.addListener(onTurn);
  }
  var outroVideo = document.getElementById("outroVideo");
  if (outroVideo && !calm) {
    var narrow = window.matchMedia("(max-width: 440px)"); /* 폰은 가운데만 자른 가벼운 파일 */
    makeBackdrop(outroVideo, {
      follow: true,
      src: function () { return outroVideo.getAttribute(narrow.matches ? "data-src-m" : "data-src"); }
    });
  }

  /* ── 스크롤 등장 ── */
  var revealEls = document.querySelectorAll(".rv");
  if (hasIO && !prefersReduced) {
    var io = new IntersectionObserver(function (entries) {
      var batch = 0;
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.style.transitionDelay = Math.min(batch * 50, 200) + "ms";
        entry.target.classList.add("in");
        io.unobserve(entry.target);
        batch += 1;
      });
    }, { threshold: 0, rootMargin: "0px 0px -8% 0px" });
    each(revealEls, function (el) { io.observe(el); });
  } else {
    each(revealEls, function (el) { el.classList.add("in"); });
  }

  /* ── 상단 메뉴 ── */
  var nav = document.getElementById("nav");
  function onScroll() {
    if (!lightboxOpen()) nav.classList.toggle("scrolled", window.scrollY > 32);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* 지금 보고 있는 섹션 표시 */
  var navLinks = document.querySelectorAll(".nav-links a");
  if (hasIO && navLinks.length) {
    var sectionMap = {};
    each(navLinks, function (a) {
      var sec = document.getElementById(a.getAttribute("href").slice(1));
      if (sec) sectionMap[sec.id] = a;
    });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        each(navLinks, function (a) {
          a.classList.remove("active");
          a.removeAttribute("aria-current");
        });
        var link = sectionMap[entry.target.id];
        if (link) {
          link.classList.add("active");
          link.setAttribute("aria-current", "true");
        }
      });
    }, { rootMargin: "-40% 0px -55% 0px" });
    Object.keys(sectionMap).concat(["top", "contact"]).forEach(function (id) {
      var sec = document.getElementById(id);
      if (sec) spy.observe(sec);
    });
  }

  /* ── 모바일 메뉴 ── */
  var menuBtn = document.getElementById("menuBtn");
  var menuOverlay = document.getElementById("menuOverlay");
  var pageRegions = document.querySelectorAll("#main, .footer");
  function setInert(list, on) {
    each(list, function (el) {
      if (on) el.setAttribute("inert", "");
      else el.removeAttribute("inert");
    });
  }
  function setMenu(open) {
    document.body.classList.toggle("menu-open", open);
    menuBtn.textContent = open ? "CLOSE" : "MENU";
    menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
    menuOverlay.setAttribute("aria-hidden", open ? "false" : "true");
    /* 메뉴가 열린 동안 뒤 내용은 키보드와 화면 낭독기가 건너뛰고, 뒤 화면도 밀리지 않는다 */
    setInert(pageRegions, open);
    document.documentElement.style.overflow = open ? "hidden" : "";
  }
  menuBtn.addEventListener("click", function () {
    setMenu(!document.body.classList.contains("menu-open"));
  });
  each(document.querySelectorAll(".nav-logo, .menu-list a"), function (a) {
    a.addEventListener("click", function () {
      if (!document.body.classList.contains("menu-open")) return;
      /* 긴 페이지를 훑고 지나가지 않고 바로 그 자리로 간다 (지나가는 사진을 받지 않아 데이터도 아낀다) */
      var root = document.documentElement.style;
      root.scrollBehavior = "auto";
      setTimeout(function () { root.scrollBehavior = ""; }, 200);
      setMenu(false);
    });
  });
  /* 메뉴를 연 채로 화면이 넓어지면 닫는다 */
  window.addEventListener("resize", function () {
    if (document.body.classList.contains("menu-open") && !menuBtn.offsetParent) setMenu(false);
  });

  /* ── 카드 미리보기: 마우스는 올리면, 터치는 화면에 보이면 재생 ── */
  var mediaCards = Array.prototype.filter.call(
    document.querySelectorAll(".card-media"),
    function (card) { return card.querySelector("video"); }
  );
  var smallScreen = window.matchMedia("(max-width: 680px)").matches;
  function playPreview(card) {
    var v = card.querySelector("video");
    card.setAttribute("data-want", "1");
    if (!v.getAttribute("src")) {
      v.src = (smallScreen && v.getAttribute("data-src-m")) || v.getAttribute("data-src");
      v.addEventListener("playing", function () {
        if (card.hasAttribute("data-want")) card.classList.add("playing");
      });
    } else if (!v.paused) {
      card.classList.add("playing");
    }
    tryPlay(v, function () { card.classList.remove("playing"); });
  }
  function stopPreview(card) {
    var v = card.querySelector("video");
    card.removeAttribute("data-want");
    card.classList.remove("playing");
    v.pause();
  }
  var vio = null;
  if (!calm) {
    if (finePointer) {
      mediaCards.forEach(function (card) {
        card.addEventListener("mouseenter", function () { playPreview(card); });
        card.addEventListener("mouseleave", function () { stopPreview(card); });
      });
    } else if (hasIO) {
      vio = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) { if (!lightboxOpen() && !quiet) playPreview(entry.target); }
          else stopPreview(entry.target);
        });
      }, { threshold: 0.6 });
      mediaCards.forEach(function (card) { vio.observe(card); });
    }
  }

  /* ── 라이트박스 (영상·사진 크게 보기) ── */
  var lightbox = document.getElementById("lightbox");
  var lbStage = document.getElementById("lbStage");
  var lbCaption = document.getElementById("lbCaption");
  var lbLink = document.getElementById("lbLink");
  var lbClose = document.getElementById("lbClose");
  var lbPrev = document.getElementById("lbPrev");
  var lbNext = document.getElementById("lbNext");
  var behind = document.querySelectorAll(".skip-link, .nav, .menu-overlay, #main, .footer");
  var lastFocus = null;
  var gallery = null; /* {items:[{src,alt,caption}], index} */
  var lockScrollY = 0;
  var lockWidth = 0;
  var openedAt = 0;

  /* HTML에 넣기 전 특수문자 처리 */
  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  }
  function youTubeId(url) {
    var m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([\w-]{11})/);
    return m ? m[1] : null;
  }
  function vimeoId(url) {
    var m = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    return m ? m[1] : null;
  }
  function setCaption(title, credit) {
    lbCaption.innerHTML = (title ? "<strong>" + esc(title) + "</strong>" : "") +
      (title && credit ? "<br>" : "") + (credit ? esc(credit) : "");
  }
  function setLink(url) {
    if (url) { lbLink.href = url; lbLink.hidden = false; }
    else { lbLink.hidden = true; lbLink.removeAttribute("href"); }
  }

  /* 사파리는 버튼을 눌러도 포커스를 주지 않는다. 누른 버튼을 직접 기억했다가 닫을 때 돌아간다 */
  var opener = null;
  document.addEventListener("click", function (e) {
    var film = e.target.closest(".film");
    opener = e.target.closest("button") || (film && film.querySelector(".card-media"));
  }, true);

  function openLightbox(html) {
    if (!lightboxOpen()) {
      lastFocus = opener || document.activeElement;
      lockScrollY = window.scrollY;
      lockWidth = window.innerWidth;
      openedAt = Date.now();
      /* 폰의 뒤로 가기가 사이트를 떠나지 않고 이 창만 닫게 한다 */
      try {
        history.scrollRestoration = "manual";
        history.pushState({ viewer: 1 }, "");
      } catch (err) { /* 파일을 바로 연 상태 등에서는 이 기능만 빠진다 */ }
    }
    each(document.querySelectorAll(".card-media.playing"), stopPreview);
    lbStage.innerHTML = html;
    lightbox.classList.add("open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.classList.add("lb-lock");
    document.body.style.top = -lockScrollY + "px";
    setInert(behind, true);
    syncBackdrops();
    lbClose.focus();
  }
  /* 닫으면 영상 내려받기도 멈춘다 (다음 작품이 늦게 뜨지 않게) */
  function dropVideo() {
    var v = lbStage.querySelector("video");
    if (!v) return;
    v.pause();
    v.removeAttribute("src");
    v.load();
  }
  function closeLightbox(fromBack) {
    if (!lightboxOpen()) return;
    dropVideo();
    lightbox.classList.remove("open", "has-nav", "loading");
    lightbox.setAttribute("aria-hidden", "true");
    gallery = null;
    lbStage.innerHTML = "";
    setLink(null);
    setInert(behind, false);
    document.body.classList.remove("lb-lock");
    document.body.style.top = "";
    /* 보던 위치로 바로 되돌린다 */
    var root = document.documentElement.style;
    root.scrollBehavior = "auto";
    window.scrollTo(0, lockScrollY);
    /* 창을 연 뒤 폰을 돌렸으면 길이가 달라졌으니 누른 카드를 찾아간다 */
    if (window.innerWidth !== lockWidth && lastFocus) lastFocus.scrollIntoView({ block: "center" });
    root.scrollBehavior = "";
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    syncBackdrops();
    /* 화면에 보이는 미리보기를 다시 돌린다 */
    if (vio) mediaCards.forEach(function (card) { vio.unobserve(card); vio.observe(card); });
    if (fromBack !== true && history.state && history.state.viewer) history.back();
  }
  window.addEventListener("popstate", function (e) {
    /* 새로고침이나 '앞으로 가기' 뒤에는 옛 표시가 남아 있을 수 있다. 표시와 상관없이 창이 열려 있으면 닫는다 */
    if (lightboxOpen()) closeLightbox(true);
    if (e.state && e.state.viewer) return;
    /* 브라우저는 이 신호 바로 뒤에 스스로 스크롤을 옮긴다 (크롬은 주소의 #자리로, 사파리는 옛 자리로). 그 일이 끝난 뒤에 자동으로 되돌린다 */
    setTimeout(function () { if (!lightboxOpen()) history.scrollRestoration = "auto"; }, 0);
  });

  function playFrame(src, title) {
    openLightbox('<iframe src="' + esc(src) + '" title="' + esc(title) + '" ' +
      'allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" ' +
      'referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>');
    lightbox.classList.add("loading");
    lbStage.querySelector("iframe").addEventListener("load", function () {
      lightbox.classList.remove("loading");
    });
  }
  function playSource(src, title, credit, start) {
    lightbox.classList.remove("has-nav", "loading");
    gallery = null;
    var yt = youTubeId(src);
    var vm = vimeoId(src);
    var sec = parseInt(start, 10) || 0;
    if (yt) {
      var watch = "https://youtu.be/" + yt + (sec ? "?t=" + sec : "");
      if (location.protocol === "file:") {
        /* 파일을 바로 연 상태에서는 유튜브가 재생을 막는다. 링크로 안내한다 */
        openLightbox('<div class="lb-msg"><strong>' + esc(title) + "</strong>" +
          "<p>인터넷 주소로 접속하면 이 화면에서 바로 재생됩니다.</p>" +
          '<a class="btn btn--solid" href="' + esc(watch) + '" target="_blank" rel="noopener">유튜브에서 보기</a></div>');
      } else {
        playFrame("https://www.youtube-nocookie.com/embed/" + yt +
          "?autoplay=1&rel=0&playsinline=1&hl=ko" + (sec ? "&start=" + sec : ""), title);
      }
      setLink(watch);
    } else if (vm) {
      playFrame("https://player.vimeo.com/video/" + vm + "?autoplay=1", title);
      setLink(null);
    } else {
      openLightbox('<video src="' + esc(src) + '" controls autoplay playsinline></video>');
      setLink(null);
      var v = lbStage.querySelector("video");
      lightbox.classList.add("loading");
      v.addEventListener("loadeddata", function () { lightbox.classList.remove("loading"); }, { once: true });
      v.addEventListener("error", function () {
        lightbox.classList.remove("loading");
        lbStage.innerHTML = '<div class="lb-msg"><strong>영상을 불러오지 못했습니다</strong>' +
          "<p>인터넷 연결을 확인하고 다시 눌러 주세요.</p></div>";
      }, { once: true });
    }
    setCaption(title, credit);
  }

  /* 낭독기에 '누르면 창이 열린다'고 알려 준다 */
  each(document.querySelectorAll("button[data-video], button[data-caption], .card-media"), function (el) {
    el.setAttribute("aria-haspopup", "dialog");
  });

  /* 재생: 카드(.film)의 사진·제목, 또는 data-video가 붙은 버튼 */
  document.addEventListener("click", function (e) {
    var direct = e.target.closest("button[data-video]");
    var part = e.target.closest(".card-media, .film-title");
    var el = direct || (part && part.closest(".film"));
    if (!el) return;
    var src = (el.getAttribute("data-video") || "").trim();
    var title = el.getAttribute("data-title") || "";
    if (!src) {
      openLightbox('<div class="lb-msg"><strong>' + esc(title) + "</strong>" +
        "<p>아직 영상이 연결되지 않은 작품입니다.</p></div>");
      setCaption("", "");
      setLink(null);
      return;
    }
    playSource(src, title, el.getAttribute("data-credit") || "", el.getAttribute("data-start"));
  });

  /* 사진 묶음: data-gallery 이름이 같은 사진끼리 ← → 로 넘긴다 */
  function showGalleryItem(i) {
    if (!gallery) return;
    var n = gallery.items.length;
    gallery.index = (i + n) % n;
    var item = gallery.items[gallery.index];
    /* 큰 사진이 오는 동안 이미 받아 둔 목록 사진을 같은 자리에 깔아 둔다 */
    lbStage.innerHTML = '<img src="' + esc(item.src) + '" alt="' + esc(item.alt) + '" style="aspect-ratio:' +
      item.w + "/" + item.h + ";width:min(100%,1920px,calc(var(--lb-h)*" + item.w + "/" + item.h +
      '));background:url(&quot;' + esc(item.thumb) + '&quot;) center/cover">';
    lbCaption.textContent = item.caption + " · " + (gallery.index + 1) + " / " + n;
    var items = gallery.items;
    var at = gallery.index;
    lbStage.querySelector("img").addEventListener("load", function () {
      this.removeAttribute("style"); /* 원래 크기 규칙으로 돌아간다 */
      /* 큰 사진이 다 온 뒤에 앞뒤 사진을 미리 받아 둔다 */
      [at + 1, at - 1].forEach(function (j) { new Image().src = items[(j + n) % n].src; });
    }, { once: true });
  }
  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-gallery] button[data-caption]");
    if (!btn) return;
    var name = btn.closest("[data-gallery]").getAttribute("data-gallery");
    var list = Array.prototype.slice.call(
      document.querySelectorAll('[data-gallery="' + name + '"] button[data-caption]')
    );
    var items = list.map(function (b) {
      var img = b.querySelector("img");
      return {
        src: b.getAttribute("data-full") || img.getAttribute("src"),
        alt: img.getAttribute("alt") || "",
        caption: b.getAttribute("data-caption") || "",
        thumb: img.currentSrc || img.src,
        w: img.getAttribute("width"),
        h: img.getAttribute("height")
      };
    });
    openLightbox("");
    setLink(null);
    gallery = { items: items, index: 0 };
    lightbox.classList.add("has-nav");
    showGalleryItem(list.indexOf(btn));
  });
  lbPrev.addEventListener("click", function () { if (gallery) showGalleryItem(gallery.index - 1); });
  lbNext.addEventListener("click", function () { if (gallery) showGalleryItem(gallery.index + 1); });

  /* 터치: 사진을 옆으로 밀어 넘기기 */
  var touchX = null;
  var touchY = 0;
  lbStage.addEventListener("touchstart", function (e) {
    touchX = gallery && e.touches.length === 1 ? e.touches[0].clientX : null;
    touchY = e.touches[0].clientY;
  }, { passive: true });
  lbStage.addEventListener("touchend", function (e) {
    if (touchX === null || !gallery) return;
    var dx = e.changedTouches[0].clientX - touchX;
    var dy = e.changedTouches[0].clientY - touchY;
    touchX = null;
    /* 옆으로 민 손짓만 넘기기로 본다 */
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) showGalleryItem(gallery.index + (dx < 0 ? 1 : -1));
  }, { passive: true });

  lbClose.addEventListener("click", closeLightbox);
  /* 재생 막대를 끌다가 영상 밖에서 손을 떼면 사파리는 빈 곳을 누른 것으로 본다. 누르기 시작한 곳도 빈 곳일 때만 닫는다 */
  function isBackdrop(el) { return el === lightbox || el === lbStage; }
  var pressedOn = null;
  /* 사파리는 재생 막대를 누른 신호를 도중에 끊으므로, 끝에 true를 넣어 먼저 받는다 */
  lightbox.addEventListener("mousedown", function (e) { pressedOn = e.target; }, true);
  lightbox.addEventListener("click", function (e) {
    /* 작품을 두 번 눌렀을 때 두 번째 누름이 창을 닫지 않게 한다 */
    if (Date.now() - openedAt < 500) return;
    if (isBackdrop(e.target) && isBackdrop(pressedOn)) closeLightbox();
  });
  document.addEventListener("keydown", function (e) {
    /* Enter를 길게 눌러도 한 번만 */
    if (e.repeat && e.key === "Enter" && e.target.closest && e.target.closest("button")) { e.preventDefault(); return; }
    var open = lightbox.classList.contains("open");
    if (e.key === "Escape") {
      if (open) closeLightbox();
      else if (document.body.classList.contains("menu-open")) { setMenu(false); menuBtn.focus(); }
      return;
    }
    if (!open) return;
    if (gallery) {
      if (e.key === "ArrowLeft") showGalleryItem(gallery.index - 1);
      if (e.key === "ArrowRight") showGalleryItem(gallery.index + 1);
    }
    /* 뒤 화면은 inert로 막혀 있어 Tab이 새지 않는다. inert를 모르는 옛 브라우저에서만 직접 가둔다 */
    if (e.key === "Tab" && !("inert" in document.body)) {
      var focusables = Array.prototype.filter.call(
        lightbox.querySelectorAll("button, a[href], video, iframe"),
        function (el) { return el.offsetParent !== null; }
      );
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      var inside = lightbox.contains(document.activeElement);
      if (e.shiftKey && (!inside || document.activeElement === first)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (!inside || document.activeElement === last)) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  /* ── 다큐 스틸 띠: 좌우 버튼 ── */
  var track = document.getElementById("stripTrack");
  var stripPrev = document.getElementById("stripPrev");
  var stripNext = document.getElementById("stripNext");
  if (track && stripPrev && stripNext) {
    var goal = null;
    var goalTimer = null;
    /* disabled로 끄면 끝에 닿는 순간 키보드 포커스가 사라져서 aria-disabled를 쓴다 */
    var syncStrip = function () {
      stripPrev.setAttribute("aria-disabled", track.scrollLeft < 8 ? "true" : "false");
      stripNext.setAttribute("aria-disabled", track.scrollLeft > track.scrollWidth - track.clientWidth - 8 ? "true" : "false");
    };
    /* 빨리 여러 번 눌러도 누른 만큼 간다 */
    var moveStrip = function (dir) {
      var max = track.scrollWidth - track.clientWidth;
      goal = Math.max(0, Math.min(max, (goal === null ? track.scrollLeft : goal) + dir * track.clientWidth * 0.8));
      track.scrollTo({ left: goal, behavior: prefersReduced ? "auto" : "smooth" });
      clearTimeout(goalTimer);
      goalTimer = setTimeout(function () { goal = null; }, 600);
    };
    stripPrev.addEventListener("click", function () { moveStrip(-1); });
    stripNext.addEventListener("click", function () { moveStrip(1); });
    track.addEventListener("scroll", syncStrip, { passive: true });
    window.addEventListener("resize", syncStrip);
    /* 키보드로 간 사진이 반쯤 가려져 있으면 다 보이게 민다 */
    track.addEventListener("keyup", function (e) {
      var item = e.key === "Tab" && e.target.closest(".dstill");
      if (!item) return;
      var a = item.getBoundingClientRect();
      var t = track.getBoundingClientRect();
      if (a.left < t.left || a.right > Math.min(t.right, window.innerWidth)) track.scrollLeft += a.left - t.left - 4;
    });
    syncStrip();
  }

  /* ── 사진 더 보기 ── */
  var stillsMore = document.getElementById("stillsMore");
  var stillsRest = document.getElementById("stillsRest");
  if (stillsMore && stillsRest) {
    stillsMore.addEventListener("click", function () {
      stillsRest.classList.add("open");
      stillsMore.setAttribute("aria-expanded", "true");
      stillsMore.parentNode.hidden = true;
      var firstNew = stillsRest.querySelector("button");
      if (firstNew) firstNew.focus({ preventScroll: true });
    });
  }

  /* ── INDEX: 마우스를 올리면 썸네일 ── */
  var idxThumb = document.getElementById("idxThumb");
  if (finePointer && idxThumb) {
    var idxImg = idxThumb.querySelector("img");
    var placeThumb = function (e) {
      var x = Math.min(e.clientX + 28, window.innerWidth - 430);
      var y = Math.max(e.clientY - 24, 260);
      idxThumb.style.transform = "translate(" + x + "px," + y + "px) translate(0,-100%)";
    };
    each(document.querySelectorAll(".idx-btn"), function (btn) {
      btn.addEventListener("mouseenter", function (e) {
        var t = btn.getAttribute("data-thumb");
        if (!t) return;
        idxImg.src = t;
        placeThumb(e);
        idxThumb.classList.add("on");
      });
      btn.addEventListener("mousemove", placeThumb);
      btn.addEventListener("mouseleave", function () { idxThumb.classList.remove("on"); });
      btn.addEventListener("click", function () { idxThumb.classList.remove("on"); });
    });
  }

  if (!finePointer) {
    each(document.querySelectorAll(".idx-btn[data-thumb]"), function (btn) {
      var pic = document.createElement("img");
      pic.className = "idx-pic";
      pic.alt = "";
      pic.loading = "lazy";
      pic.src = btn.getAttribute("data-thumb");
      btn.insertBefore(pic, btn.firstChild);
    });
  }

  /* ── 이메일 복사 버튼 (id="mailBtn" data-mail="주소") ── */
  var mailBtn = document.getElementById("mailBtn");
  var toast = document.getElementById("toast");
  var toastTimer = null;
  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove("show"); }, 2000);
  }
  if (mailBtn) {
    mailBtn.addEventListener("click", function () {
      var mail = mailBtn.getAttribute("data-mail");
      var fallback = function () { window.location.href = "mailto:" + mail; };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(mail).then(function () {
          showToast("이메일이 복사되었습니다");
        }, fallback);
      } else {
        fallback();
      }
    });
  }

  /* 다른 사이트에 갔다가 뒤로 돌아오면 사파리는 배경 영상을 멈춘 채 둔다. 한 번 껐다 켠다 */
  window.addEventListener("pageshow", function (e) {
    if (!e.persisted) return;
    each(document.querySelectorAll("#main video"), function (v) {
      if (!v.paused) { v.pause(); tryPlay(v); }
    });
  });

  /* ── 연도 ── */
  document.getElementById("year").textContent = new Date().getFullYear();
})();
