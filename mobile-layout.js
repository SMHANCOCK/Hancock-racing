/* Responsive viewport adapter shared by the race shell, circuits and motorway.
   Updates only on viewport changes; never runs in the render loop. */
(() => {
  'use strict';
  const root = document.documentElement;
  const coarse = window.matchMedia('(pointer: coarse)');
  const mobile = () => coarse.matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 1 && /Mac/i.test(navigator.platform || ''));
  let frame = 0, probe, last = '';
  const readParent = () => {
    try { return window.parent !== window ? window.parent.hancockViewport : null; }
    catch { return null; }
  };
  function update() {
    frame = 0;
    const parent = readParent();
    const isMobile = mobile() || !!parent?.mobile;
    root.classList.toggle('hrc-mobile', isMobile);
    if (!isMobile) return;
    const vv = window.visualViewport;
    const zoomed = vv && Math.abs(vv.scale - 1) > .025;
    // iOS Safari can report an iframe viewport wider than its visible parent
    // when intrinsic content expands the iframe. Use the shell's actual
    // viewport as a ceiling instead of letting the child grow past the notch.
    const measuredWidth = Math.max(1, Math.floor(!zoomed && vv?.width || window.innerWidth || root.clientWidth));
    const measuredHeight = Math.max(1, Math.floor(!zoomed && vv?.height || window.innerHeight || root.clientHeight));
    const width = Math.min(measuredWidth, parent?.width || measuredWidth);
    const height = Math.min(measuredHeight, parent?.height || measuredHeight);
    if (!probe) {
      probe = document.createElement('div');
      probe.setAttribute('aria-hidden', 'true');
      probe.style.cssText = 'position:fixed;inset:0 auto auto 0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
      document.body.appendChild(probe);
    }
    const computed = getComputedStyle(probe);
    const inset = name => Math.max(0, parseFloat(computed[name]) || 0);
    // The shell sizes its iframe to the visual viewport. Its safe-area insets
    // are not reliably exposed inside iOS iframes; inherit them once.
    const safe = ['Top','Right','Bottom','Left'].map((side,i) => Math.max(inset('padding'+side), parent?.safe?.[i] || 0));
    // Android punch-hole cutouts should not shift or shrink the racing UI.
    // On iOS (and other touch devices), protect both sides equally so a
    // landscape notch never moves the layout's centre away from the screen.
    const lateral = /Android/i.test(navigator.userAgent) ? 0 : Math.max(safe[1], safe[3]);
    safe[1] = safe[3] = lateral;
    const key = [width,height,...safe].join(',');
    if (key === last) return;
    last = key;
    root.style.setProperty('--hrc-vw', width+'px');
    root.style.setProperty('--hrc-vh', height+'px');
    ['t','r','b','l'].forEach((side,i) => root.style.setProperty('--hrc-safe-'+side, safe[i]+'px'));
    window.hancockViewport = { mobile:true, width, height, safe };
    // Parent safe-area changes need notification even when the iframe size
    // does not change (e.g. rotating between the two landscape directions).
    if (root.dataset.hrcPage === 'shell') {
      const child = document.getElementById('game');
      try { child?.contentWindow?.postMessage({hancockViewportChanged:true}, location.origin); } catch {}
    }
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(update); }
  window.addEventListener('resize', schedule, {passive:true});
  window.addEventListener('orientationchange', schedule, {passive:true});
  window.addEventListener('pageshow', schedule);
  window.visualViewport?.addEventListener('resize', schedule, {passive:true});
  window.visualViewport?.addEventListener('scroll', schedule, {passive:true});
  document.addEventListener('fullscreenchange', schedule);
  document.addEventListener('webkitfullscreenchange', schedule);
  window.addEventListener('message', event => {
    if (event.origin === location.origin && event.source === window.parent && event.data?.hancockViewportChanged) schedule();
  });
  coarse.addEventListener?.('change', schedule);
  update();
})();
