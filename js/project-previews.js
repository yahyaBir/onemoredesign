/* Animate homepage project stills with a crossfaded, directional Ken Burns loop. */
(() => {
    'use strict';

    const tiles = [...document.querySelectorAll('.project-tile[data-project-frames]')];
    if (!tiles.length) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const canHover = window.matchMedia('(hover: hover)');
    const states = new WeakMap();
    const frameDuration = 4800;

    function loadFrame(image, source, done) {
        if (image.dataset.source === source && image.complete) {
            done();
            return;
        }

        image.onload = done;
        image.onerror = done;
        image.dataset.source = source;
        image.src = source;
    }

    function stop(tile) {
        const state = states.get(tile);
        if (!state) return;
        state.running = false;
        state.generation += 1;
        clearTimeout(state.timer);
        state.layers.forEach((layer) => layer.classList.remove('is-active'));
        state.activeLayer = -1;
    }

    function start(tile) {
        const state = states.get(tile);
        if (!state || state.running || reducedMotion.matches || document.hidden) return;

        state.running = true;
        state.generation += 1;
        const generation = state.generation;
        state.frameIndex = 0;
        state.activeLayer = 0;

        function showNext() {
            if (!state.running || generation !== state.generation || !isEligible(tile, state)) return;

            const nextLayerIndex = 1 - state.activeLayer;
            const nextFrameIndex = (state.frameIndex + 1) % state.frames.length;
            const nextLayer = state.layers[nextLayerIndex];

            loadFrame(nextLayer, state.frames[nextFrameIndex], () => {
                if (!state.running || generation !== state.generation || !isEligible(tile, state)) return;
                state.layers[state.activeLayer].classList.remove('is-active');
                nextLayer.classList.toggle('is-reverse', state.frameIndex % 2 === 0);
                nextLayer.classList.add('is-active');
                state.activeLayer = nextLayerIndex;
                state.frameIndex = nextFrameIndex;
                state.timer = setTimeout(showNext, frameDuration);
            });
        }

        loadFrame(state.layers[0], state.frames[0], () => {
            if (!state.running || generation !== state.generation || !isEligible(tile, state)) return;
            state.layers[0].classList.remove('is-reverse');
            state.layers[0].classList.add('is-active');
            state.timer = setTimeout(showNext, frameDuration);
        });
    }

    function isEligible(tile, state) {
        const interactionActive = canHover.matches
            ? state.hovered || state.focused
            : state.visible;
        return interactionActive && !document.hidden && !reducedMotion.matches;
    }

    tiles.forEach((tile) => {
        const detailFrames = (tile.dataset.projectFrames || '').split('|').filter(Boolean);
        const poster = tile.querySelector(':scope > img:not(.project-tile__slide)');
        const posterSource = poster?.currentSrc || poster?.src;
        const frames = posterSource ? [posterSource, ...detailFrames] : detailFrames;
        if (frames.length < 2) return;

        const layers = [0, 1].map((index) => {
            const image = document.createElement('img');
            image.className = `project-tile__slide project-tile__slide--${index === 0 ? 'a' : 'b'}`;
            image.alt = '';
            image.setAttribute('aria-hidden', 'true');
            image.width = 1280;
            image.height = 1280;
            image.decoding = 'async';
            image.loading = 'eager';
            image.draggable = false;
            tile.append(image);
            return image;
        });

        const state = {
            frames,
            layers,
            frameIndex: 0,
            activeLayer: -1,
            hovered: false,
            focused: false,
            visible: false,
            running: false,
            generation: 0,
            timer: null
        };
        states.set(tile, state);

        tile.addEventListener('mouseenter', () => {
            state.hovered = true;
            if (isEligible(tile, state)) start(tile);
        });
        tile.addEventListener('mouseleave', () => {
            state.hovered = false;
            if (!isEligible(tile, state)) stop(tile);
        });
        tile.addEventListener('focusin', () => {
            state.focused = true;
            if (isEligible(tile, state)) start(tile);
        });
        tile.addEventListener('focusout', (event) => {
            if (tile.contains(event.relatedTarget)) return;
            state.focused = false;
            if (!isEligible(tile, state)) stop(tile);
        });
    });

    if ('IntersectionObserver' in window && !canHover.matches) {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                const state = states.get(entry.target);
                if (!state) return;
                state.visible = entry.isIntersecting;
                if (isEligible(entry.target, state)) start(entry.target);
                else stop(entry.target);
            });
        }, { threshold: 0.45 });
        tiles.forEach((tile) => observer.observe(tile));
        window.addEventListener('pagehide', () => observer.disconnect(), { once: true });
    } else if (!canHover.matches) {
        tiles.forEach((tile) => {
            const state = states.get(tile);
            if (!state) return;
            state.visible = true;
            start(tile);
        });
    }

    function stopAll() {
        tiles.forEach(stop);
    }
    document.addEventListener('visibilitychange', () => {
        if (document.hidden || reducedMotion.matches) stopAll();
        else tiles.forEach((tile) => {
            const state = states.get(tile);
            if (state && isEligible(tile, state)) start(tile);
        });
    });

    const onMotionChange = () => {
        if (reducedMotion.matches) {
            stopAll();
            return;
        }
        tiles.forEach((tile) => {
            const state = states.get(tile);
            if (state && isEligible(tile, state)) start(tile);
        });
    };
    if (typeof reducedMotion.addEventListener === 'function') {
        reducedMotion.addEventListener('change', onMotionChange);
    } else if (typeof reducedMotion.addListener === 'function') {
        reducedMotion.addListener(onMotionChange);
    }
    window.addEventListener('pagehide', stopAll, { once: true });
})();
