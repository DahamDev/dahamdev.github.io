// Three tilted tori, projected onto the page as light-emitting particles.
(() => {
    const canvas = document.querySelector('.orbits');
    const context = canvas.getContext('2d');
    // Keep the diffuse light at low resolution and the particle grid sharp.
    const halo = canvas.cloneNode();
    const glow = halo.getContext('2d');
    if (!context || !glow) return;
    canvas.before(halo);

    const intro = document.querySelector('.intro');
    const toggle = document.querySelector('.motion');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const tau = Math.PI * 2;
    let width, height, top, bottom, scale;
    let time = 0, previous = 0, frame;
    let paused = reduced.matches, visible = false;
    let pointerX = 0, pointerY = 0, driftX = 0, driftY = 0;

    const bloom = document.createElement('canvas');
    bloom.width = bloom.height = 64;
    const brush = bloom.getContext('2d');
    const gradient = brush.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, '#95c4ff');
    gradient.addColorStop(.16, '#7ba6ff99');
    gradient.addColorStop(.36, '#3b68ff4a');
    gradient.addColorStop(.64, '#2441d516');
    gradient.addColorStop(1, '#1735ff00');
    brush.fillStyle = gradient;
    brush.fillRect(0, 0, 64, 64);

    function light(x, y, size, alpha) {
        glow.globalAlpha = alpha;
        glow.drawImage(bloom, x - size / 2, y - size / 2, size, size);
    }

    function particle(x, y, size, alpha) {
        context.globalAlpha = alpha;
        context.fillRect(x - size / 2, y - size / 2, size, size);
    }

    // A depth-spaced field of tiny specks gives the rings a still point of reference.
    const stars = Array.from({ length: 300 }, () => ({
        x: Math.random(), y: Math.random(), depth: Math.random()
    }));

    function ring(cx, cy, radius, direction, phase) {
        const tube = radius * .15;
        const tilt = .79 + .035 * Math.sin(time * .43 + phase) + driftY * .05;
        const depth = Math.sqrt(1 - tilt * tilt);
        const steps = Math.round(radius / 4.2);
        const rows = 36;
        const roll = .16 * time + phase;
        const motion = time * .12;
        const offset = motion - Math.floor(motion * steps) / steps;
        const start = Math.ceil(1.65 * steps);

        for (let i = -start; i <= start; i++) {
            const u = i / steps + offset;
            const sin = Math.sin(u), cos = Math.cos(u);
            const twist = Math.sin(3 * u + roll * 3);
            const thickness = tube * (1 + .08 * twist);
            const x = radius * sin;
            const y = radius * tilt * (cos - 1) + tube * .18 * twist;
            const z = radius * depth * (cos - 1);
            const perspective = 1 / (1 - z / (6 * radius));
            const intensity = .82 + .18 * Math.cos(5 * u - time * .65 + phase);
            const fade = Math.max(0, Math.min(1, cos * 1.45 + .28));
            const py = cy + direction * y * perspective;
            if (py < -tube * 3 || py > height + tube * 3) continue;

            if (i % 2 === 0) {
                light(cx + x * perspective, py, tube * 7.5, .16 * intensity * fade);
            }
            const turn = roll + .24 * Math.sin(2 * u + time * .38);
            for (let j = 0; j < rows; j++) {
                // Move the sample grid around both axes. The surface normal controls
                // the brightness and size of each point as it turns away from us.
                const v = j * tau / rows + turn;
                const radial = Math.cos(v), axial = Math.sin(v);
                const front = cos * radial * depth + axial * tilt;
                if (front <= 0) continue;
                const zoom = 1 / (1 - (z + thickness * front) / (6 * radius));
                const px = cx + (x + thickness * sin * radial) * zoom;
                const pointY = cy + direction * (y + thickness * (cos * radial * tilt - axial * depth)) * zoom;
                if (pointY < -6 || pointY > height + 6) continue;

                const shine = .63 + .37 * Math.cos(5 * v - 1.5 * u + .5 * time);
                const strength = (.16 + .84 * front) * intensity * shine * fade;
                const size = (2 + 1.5 * front) * scale * zoom;
                if (front > .6 && shine > .64) {
                    light(px, pointY, scale * 40, (shine - .64) * strength * Math.min(1, (front - .6) * 4));
                }
                particle(px, pointY, size, strength);
            }
        }
    }

    function draw() {
        context.clearRect(0, 0, width, height);
        glow.clearRect(0, 0, width, height);
        for (let i = 0; i < Math.min(width / 5, stars.length); i++) {
            const { x, y, depth } = stars[i];
            particle(x * width + driftX * 12 * depth, y * height + driftY * 12 * depth,
                .6 + depth, .1 + .35 * depth);
        }
        const center = width / 2;
        const radius = 224 * scale;
        const shift = Math.min(Math.max(width * .22, 154), 338);
        ring(center + driftX * 9, top - 18, radius, 1, 0);
        for (const side of [-1, 1]) {
            ring(center + side * shift - driftX * 8, bottom - 4, radius, -1, side * 2);
        }
    }

    function resize() {
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        if (!width || !height) return;
        top = intro.offsetTop;
        bottom = top + intro.offsetHeight;
        scale = Math.min(1.1, Math.max(.63, width / 1440));
        const ratio = Math.min(devicePixelRatio, 2);
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        context.scale(ratio, ratio);
        context.fillStyle = '#e2efff';
        context.globalCompositeOperation = 'lighter';
        halo.width = Math.ceil(width / 5);
        halo.height = Math.ceil(height / 5);
        glow.scale(halo.width / width, halo.height / height);
        glow.globalCompositeOperation = 'lighter';
        draw();
    }

    function animate(now) {
        frame = requestAnimationFrame(animate);
        if (now - previous < 1000 / 30 - 1) return;
        time += Math.min(.06, (now - previous) / 1000);
        previous = now;
        driftX += (pointerX - driftX) * .08;
        driftY += (pointerY - driftY) * .08;
        draw();
    }

    function update() {
        cancelAnimationFrame(frame);
        toggle.classList.toggle('paused', paused);
        toggle.setAttribute('aria-label', paused ? 'Play animation' : 'Pause animation');
        if (visible && !document.hidden && !paused) {
            previous = performance.now();
            frame = requestAnimationFrame(animate);
        }
    }

    window.addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse' || paused || !visible) return;
        pointerX = event.clientX / width * 2 - 1;
        pointerY = event.clientY / innerHeight * 2 - 1;
    });
    toggle.addEventListener('click', () => {
        paused = !paused;
        update();
    });
    reduced.addEventListener('change', () => {
        paused = reduced.matches;
        update();
    });
    document.addEventListener('visibilitychange', update);
    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        update();
    }).observe(canvas);
    new ResizeObserver(resize).observe(canvas);
    toggle.hidden = false;
    update();
})();
