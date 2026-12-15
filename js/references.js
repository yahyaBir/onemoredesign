/* Seamless, accessible marquee for homepage reference logos. */
(() => {
    'use strict';

    const track = document.querySelector('.references__track');
    const group = track?.querySelector('.references__group');
    if (!track || !group) return;

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const duplicate = group.cloneNode(true);
    duplicate.setAttribute('aria-hidden', 'true');
    duplicate.querySelectorAll('img').forEach((image) => {
        image.alt = '';
        image.setAttribute('loading', 'lazy');
    });
    track.append(duplicate);

    function updateMotion() {
        track.classList.toggle('is-static', motion.matches);
    }

    updateMotion();
    if (typeof motion.addEventListener === 'function') {
        motion.addEventListener('change', updateMotion);
    } else if (typeof motion.addListener === 'function') {
        motion.addListener(updateMotion);
    }
})();
