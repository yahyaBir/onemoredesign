/* Slow camera-pan on project photos (the movement itself is CSS: .is-panning).
   Project list: the section on screen pans. Homepage tiles pan on hover in CSS;
   touch screens have no hover, so there the tile on screen pans. */
(() => {
    'use strict';

    if (!('IntersectionObserver' in window)) return;

    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)');
    const sections = [...document.querySelectorAll('.project-showcase')];
    const tiles = [...document.querySelectorAll('.project-tile')];
    if (!sections.length && !tiles.length) return;

    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            const isTile = entry.target.classList.contains('project-tile');
            const on = entry.isIntersecting && !(isTile && canHover.matches);
            entry.target.classList.toggle('is-panning', on);
        });
    }, { threshold: 0.55 });

    sections.forEach((section) => observer.observe(section));
    tiles.forEach((tile) => observer.observe(tile));
})();
