// Run from the repository root with node --test tests/portfolio.test.mjs
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';

const output = mkdtempSync(join(tmpdir(), 'portfolio-'));
after(() => rmSync(output, { recursive: true, force: true }));
execFileSync('hugo', ['--destination', output]);
const read = path => readFileSync(join(output, path), 'utf8');
const home = read('index.html');

test('the homepage links to working local pages and assets', () => {
    for (const [, url] of home.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
        const path = url.endsWith('/') ? url + 'index.html' : url;
        assert.ok(existsSync(join(output, path)), path);
    }
    assert.match(home, /href="\/files\/cv.pdf" download/);
});

test('the portfolio content and controls are available without the animation script', () => {
    assert.match(home, /<h1[^>]*>Daham Navinda <span>Software Engineer<\/span><\/h1>/);
    assert.match(home, /<canvas[^>]*aria-hidden="true"/);
    assert.match(home, /<button[^>]*aria-label="Pause animation" hidden/);
    assert.doesNotMatch(read('blog/index.html'), /<canvas|orbits\.min/);
});

test('expertise pairs each specialty with its tools and links to the work history', () => {
    const [, section] = home.match(/<section[^>]*aria-labelledby="expertise-title">([\s\S]*?)<\/section>/);
    const specialties = Array.from(section.matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/g), match => match.slice(1));
    assert.deepEqual(specialties, [
        ['Backend Engineering', 'Java · Python'],
        ['Cloud Architecture', 'AWS · Terraform'],
        ['Container Orchestration', 'Kubernetes · Docker'],
        ['Observability', 'CloudWatch · Prometheus']
    ]);
    assert.match(section, /href="\/experience\/"/);
});

test('the rings respect reduced motion, the pause control and page visibility', () => {
    const [, script] = home.match(/<script defer src="(\/js\/orbits[^"]+)"/);
    const events = {};
    const on = (name, callback) => { events[name] = callback; };
    const motion = { matches: true, addEventListener: on };
    const toggle = {
        classList: { toggle() {} }, addEventListener: on,
        setAttribute(name, value) { this[name] = value; }
    };
    let draws = 0;
    const context = {
        scale() {}, clearRect() {}, drawImage() {},
        createRadialGradient: () => ({ addColorStop() {} }),
        fillRect() { draws++; }
    };
    const canvas = {
        clientWidth: 390, clientHeight: 650, getContext: () => context,
        cloneNode: () => ({ getContext: () => context }), before() {}
    };
    const elements = { '.orbits': canvas, '.motion': toggle, '.intro': { offsetTop: 136, offsetHeight: 356 } };
    const document = {
        hidden: false, addEventListener: on, createElement: () => canvas,
        querySelector: selector => elements[selector]
    };
    const frames = new Set();
    runInNewContext(read(script), {
        document, window: { addEventListener: on }, devicePixelRatio: 1, performance,
        matchMedia(query) {
            assert.match(query, /prefers-reduced-motion:\s*reduce/);
            return motion;
        },
        ResizeObserver: class { constructor(callback) { this.observe = callback; } },
        IntersectionObserver: class {
            constructor(callback) { events.intersect = isIntersecting => callback([{ isIntersecting }]); }
            observe() {}
        },
        requestAnimationFrame(callback) { frames.add(callback); return callback; },
        cancelAnimationFrame(callback) { frames.delete(callback); }
    });

    events.intersect(true);
    assert.ok(draws > 1, 'a still frame is painted even with reduced motion');
    assert.equal(frames.size, 0);
    assert.equal(toggle['aria-label'], 'Play animation');
    motion.matches = false;
    events.change();
    assert.equal(frames.size, 1);
    const before = draws;
    const [animate] = frames;
    animate(performance.now() + 50);
    assert.ok(draws > before);
    assert.equal(toggle['aria-label'], 'Pause animation');
    events.click();
    assert.equal(frames.size, 0);
    events.click();
    assert.equal(frames.size, 1);
    events.intersect(false);
    assert.equal(frames.size, 0);
    events.intersect(true);
    document.hidden = true;
    events.visibilitychange();
    assert.equal(frames.size, 0);
});
