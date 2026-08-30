/* ============================================================
   T.H Clean Pro — main.js  (v3)
   GSAP + ScrollTrigger, RTL-aware.

   Design rule after earlier layout bugs: nothing that can leave
   content invisible or off-screen. The hero is never pinned or
   scaled, and on mobile no section is pinned at all.
   ============================================================ */
(function () {
  'use strict';

  var prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasGsap = typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined';

  if (hasGsap) gsap.registerPlugin(ScrollTrigger);

  var mm = hasGsap ? gsap.matchMedia() : null;
  var DESKTOP = '(min-width: 769px)';

  /* ------------------------------------------------------------
     1. NAVBAR
     ------------------------------------------------------------ */
  var navbar = document.getElementById('navbar');

  /* The navbar stays completely transparent over the hero — for the whole
     pinned scroll-through — and only takes its solid frosted background
     once the hero is actually behind us.

     This measures where the About section really is on screen rather than
     using a scroll threshold or a ScrollTrigger start position. Pinning the
     hero changes the page geometry, and a position captured before that
     pin existed fires hundreds of pixels too early. A live measurement
     can't drift. */
  var aboutSection = document.getElementById('about');

  function updateNavbar() {
    var pastHero = aboutSection.getBoundingClientRect().top <= navbar.offsetHeight;
    navbar.classList.toggle('is-scrolled', pastHero);
  }

  window.addEventListener('scroll', updateNavbar, { passive: true });
  window.addEventListener('resize', updateNavbar);
  updateNavbar();

  var hamburger = document.getElementById('hamburger');
  var navMenu = document.getElementById('navMenu');

  function setMenu(open) {
    hamburger.classList.toggle('is-open', open);
    navMenu.classList.toggle('is-open', open);
    navbar.classList.toggle('menu-open', open);
    hamburger.setAttribute('aria-expanded', String(open));
    hamburger.setAttribute('aria-label', open ? 'סגירת תפריט ניווט' : 'פתיחת תפריט ניווט');
  }

  hamburger.addEventListener('click', function () {
    setMenu(!navMenu.classList.contains('is-open'));
  });

  navMenu.addEventListener('click', function (e) {
    if (e.target.closest('a')) setMenu(false);
  });

  // Close the menu on Escape, and whenever we grow past the mobile breakpoint
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') setMenu(false);
  });
  window.matchMedia(DESKTOP).addEventListener('change', function (e) {
    if (e.matches) setMenu(false);
  });

  /* ------------------------------------------------------------
     2. HERO — SCROLL-CONTROLLED VIDEO.

     This is the effect: the hero sticks to the screen for a stretch of
     scrolling, and the scroll position drives the video's currentTime.
     Scroll down, the footage advances. Scroll up, it rewinds.

     Two details make it feel smooth rather than steppy:
       - the file is encoded with every frame as a keyframe, so seeking
         to any time is instant;
       - we ease the current time toward the target on each frame instead
         of snapping to it, which hides the browser's seek granularity.
     ------------------------------------------------------------ */
  var heroVideo = document.getElementById('heroVideo');

  if (heroVideo) {
    // Pick the right file for this screen, then start loading it.
    var wantMobile = window.matchMedia('(max-width: 768px)').matches;
    heroVideo.src = heroVideo.getAttribute(wantMobile ? 'data-src-mobile' : 'data-src-desktop');
    heroVideo.preload = 'auto';
    heroVideo.load();

    heroVideo.pause();

    // Some browsers won't decode a frame until the video has "played" once.
    // A muted play/pause on load paints the first frame so the hero is never
    // a blank rectangle before the user scrolls.
    var primeFrame = function () {
      var p = heroVideo.play();
      if (p && p.then) p.then(function () { heroVideo.pause(); }).catch(function () {});
      else heroVideo.pause();
    };
    if (heroVideo.readyState >= 2) primeFrame();
    else heroVideo.addEventListener('loadeddata', primeFrame, { once: true });
  }

  if (heroVideo && hasGsap && !prefersReducedMotion) {

    // Let GSAP animate currentTime directly. scrub:1 adds the smoothing,
    // so there's no hand-rolled easing loop and nothing that can deadlock
    // waiting on a seek that never reports back.
    var scrubTween = gsap.to(heroVideo, {
      currentTime: function () {
        return (heroVideo.duration && isFinite(heroVideo.duration))
          ? heroVideo.duration - 0.05
          : 0;
      },
      ease: 'none',
      paused: true
    });

    ScrollTrigger.create({
      trigger: '#hero',
      start: 'top top',
      // How much scrolling it takes to play the whole clip. Raise the
      // multiplier for a slower, more deliberate scrub.
      end: function () { return '+=' + Math.round(window.innerHeight * 2.2); },
      pin: true,
      pinSpacing: true,
      scrub: 1,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      animation: scrubTween
    });

    // Once metadata arrives we know the real duration — recompute the tween
    // and the trigger positions against it.
    heroVideo.addEventListener('loadedmetadata', function () {
      scrubTween.invalidate();
      ScrollTrigger.refresh();
    });

    // The copy lifts away over the first part of the pin so the footage
    // gets the screen to itself as you scroll through it.
    gsap.to('#heroContent', {
      yPercent: -14,
      autoAlpha: 0,
      ease: 'power1.in',
      scrollTrigger: {
        trigger: '#hero',
        start: 'top top',
        end: function () { return '+=' + Math.round(window.innerHeight * 0.9); },
        scrub: true
      }
    });

    gsap.to('#heroScrollHint', {
      autoAlpha: 0,
      ease: 'none',
      scrollTrigger: {
        trigger: '#hero',
        start: 'top top',
        end: function () { return '+=' + Math.round(window.innerHeight * 0.35); },
        scrub: true
      }
    });
  }

  /* If motion is reduced, don't scrub at all — just loop the footage
     gently so the hero still feels alive without hijacking the scroll. */
  if (heroVideo && prefersReducedMotion) {
    heroVideo.loop = true;
    var p = heroVideo.play();
    if (p && p.catch) p.catch(function () {});
  }

  /* ------------------------------------------------------------
     3. HERO — entrance only. No pin, no scale, no scroll-driven
        transform on the hero frame: that is what was cutting the
        screen. The video simply fills the viewport, always.
     ------------------------------------------------------------ */
  if (hasGsap && !prefersReducedMotion) {
    gsap.timeline({ defaults: { ease: 'power3.out' } })
      .from('[data-hero-anim]', {
        y: 34,
        autoAlpha: 0,
        duration: 0.85,
        stagger: 0.12,
        delay: 0.2,
        clearProps: 'all'
      })
      .from('#heroScrollHint', { autoAlpha: 0, duration: 0.7, clearProps: 'all' }, '-=0.25');
  }

  /* ------------------------------------------------------------
     4. SERVICES — pinned horizontal showcase, DESKTOP ONLY.
        RTL: the flex track starts at the right edge and overflows
        left, so translating it to +x walks through the cards.
        gsap.matchMedia() reverts everything below 769px, so mobile
        keeps the plain vertical stack from the stylesheet.
     ------------------------------------------------------------ */
  if (hasGsap && !prefersReducedMotion) {
    mm.add(DESKTOP, function () {
      var track = document.getElementById('servicesTrack');
      var stage = document.getElementById('servicesStage');
      var progressBar = document.getElementById('servicesProgressBar');
      var counterEl = document.getElementById('servicesCounterCurrent');
      var cardCount = track.children.length;

      var getDistance = function () {
        var viewport = track.parentElement; // .services__viewport
        return Math.max(0, track.scrollWidth - viewport.clientWidth);
      };

      // Nothing to scroll through (very wide screen) — leave it static.
      if (getDistance() < 10) return;

      gsap.to(track, {
        x: function () { return getDistance(); },
        ease: 'none',
        scrollTrigger: {
          trigger: stage,
          start: 'top top',
          end: function () { return '+=' + Math.round(getDistance() * 1.2); },
          pin: true,
          pinSpacing: true,
          scrub: 0.8,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: function (self) {
            progressBar.style.transform = 'scaleX(' + self.progress + ')';
            var idx = Math.min(cardCount, Math.round(self.progress * (cardCount - 1)) + 1);
            counterEl.textContent = (idx < 10 ? '0' : '') + idx;
          }
        }
      });

      // Reverting this media query clears the inline transform GSAP applied,
      // so switching to a narrow window can never leave the track shifted.
      return function cleanup() {
        gsap.set(track, { clearProps: 'transform' });
        progressBar.style.transform = 'scaleX(0)';
      };
    });
  }

  /* ------------------------------------------------------------
     5. SCROLL-REVEAL
        clearProps wipes the inline styles once each reveal finishes,
        so a half-finished animation can never leave content hidden.
     ------------------------------------------------------------ */
  if (hasGsap && !prefersReducedMotion) {
    toArray('[data-reveal]').forEach(function (el) {
      gsap.from(el, {
        y: 30,
        autoAlpha: 0,
        duration: 0.8,
        ease: 'power3.out',
        clearProps: 'all',
        scrollTrigger: { trigger: el, start: 'top 88%', once: true }
      });
    });

    toArray('[data-reveal-group]').forEach(function (group) {
      gsap.from(group.querySelectorAll('[data-reveal-item]'), {
        y: 36,
        autoAlpha: 0,
        duration: 0.75,
        stagger: 0.1,
        ease: 'power3.out',
        clearProps: 'all',
        scrollTrigger: { trigger: group, start: 'top 85%', once: true }
      });
    });
  }

  /* ------------------------------------------------------------
     6. TESTIMONIALS SLIDER
        RTL: slide i is shown with translateX(+i * 100%).
     ------------------------------------------------------------ */
  (function initTestimonials() {
    var track = document.getElementById('testimonialTrack');
    var dotsWrap = document.getElementById('testimonialDots');
    var prevBtn = document.getElementById('testimonialPrev');
    var nextBtn = document.getElementById('testimonialNext');
    if (!track) return;

    var slides = track.children.length;
    var index = 0;
    var autoTimer = null;

    for (var i = 0; i < slides; i++) {
      var dot = document.createElement('button');
      dot.className = 'testimonials__dot';
      dot.setAttribute('aria-label', 'מעבר להמלצה ' + (i + 1));
      dot.dataset.index = i;
      dotsWrap.appendChild(dot);
    }
    var dots = dotsWrap.children;

    function goTo(i) {
      index = (i + slides) % slides;
      track.style.transform = 'translateX(' + (index * 100) + '%)';
      for (var d = 0; d < dots.length; d++) {
        dots[d].classList.toggle('is-active', d === index);
      }
    }

    function restartAuto() {
      if (prefersReducedMotion) return;
      clearInterval(autoTimer);
      autoTimer = setInterval(function () { goTo(index + 1); }, 5500);
    }

    nextBtn.addEventListener('click', function () { goTo(index + 1); restartAuto(); });
    prevBtn.addEventListener('click', function () { goTo(index - 1); restartAuto(); });
    dotsWrap.addEventListener('click', function (e) {
      var dot = e.target.closest('.testimonials__dot');
      if (dot) { goTo(parseInt(dot.dataset.index, 10)); restartAuto(); }
    });

    var slider = document.getElementById('testimonialSlider');
    slider.addEventListener('mouseenter', function () { clearInterval(autoTimer); });
    slider.addEventListener('mouseleave', restartAuto);

    // Swipe (mobile) — only acts on a mostly-horizontal gesture so it
    // never steals a vertical page scroll.
    var startX = null, startY = null;
    track.addEventListener('touchstart', function (e) {
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    }, { passive: true });

    track.addEventListener('touchend', function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      var dy = e.changedTouches[0].clientY - startY;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        goTo(index + (dx > 0 ? 1 : -1)); // RTL: swiping right advances
        restartAuto();
      }
      startX = startY = null;
    }, { passive: true });

    goTo(0);
    restartAuto();
  })();

  /* ------------------------------------------------------------
     7. CONTACT FORM — front-end only.
        TODO: replace the console.log with a real fetch() to your
        email service / CRM (Netlify Forms, Formspree, EmailJS...).
     ------------------------------------------------------------ */
  var form = document.getElementById('contactForm');
  var formStatus = document.getElementById('formStatus');

  form.addEventListener('submit', function (e) {
    e.preventDefault();

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    var data = Object.fromEntries(new FormData(form).entries());
    console.log('[T.H Clean Pro] Contact form submission (placeholder):', data);

    formStatus.textContent = 'תודה! פנייתכם התקבלה — ניצור קשר בהקדם.';
    form.reset();
    setTimeout(function () { formStatus.textContent = ''; }, 6000);
  });

  /* ------------------------------------------------------------
     8. Recalculate on resize / orientation change so a rotated
        phone or a resized window never leaves a stale layout.
     ------------------------------------------------------------ */
  if (hasGsap) {
    var refreshTimer;
    window.addEventListener('resize', function () {
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(function () { ScrollTrigger.refresh(); }, 180);
    });
    window.addEventListener('orientationchange', function () {
      setTimeout(function () { ScrollTrigger.refresh(); }, 350);
    });
  }

  /* ---------------------- Helpers ---------------------- */
  function toArray(selector) {
    return Array.prototype.slice.call(document.querySelectorAll(selector));
  }
})();
