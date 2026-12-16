// Run from the repository root with node --test tests/portfolio.test.mjs
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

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

test('the mountain backdrop is a static, self-contained vector illustration', () => {
    assert.match(home, /src="\/images\/alpine-ridge\.svg"/);
    const ridge = read('images/alpine-ridge.svg');
    assert.match(ridge, /<path\b/);
    assert.doesNotMatch(ridge, /<(?:image|animate\w*|script|foreignObject)\b|data:image|\bhref=/i);
});

test('the header grid is the only motion and respects reduced motion', () => {
    const [, stylesheet] = home.match(/rel="stylesheet" href="([^"]+)"/);
    const css = read(stylesheet);
    assert.doesNotMatch(home, /<canvas|requestAnimationFrame|data-alpine-scene/);
    assert.match(css, /prefers-reduced-motion:\s*no-preference\)\s*{\s*\.hero::before\s*{\s*animation:\s*grid/);
    assert.equal(css.match(/@keyframes/g)?.length, 1);
});
