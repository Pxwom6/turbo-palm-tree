// Browser end-to-end test: boots the real game in headless Chromium and walks
// through every menu and mode with the keyboard. Fails on any page error.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { serve } from '../tools/shot.mjs';

const require = createRequire(import.meta.url);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch (e) { /* skipped below */ }

test('menus, versus, training and arcade run without errors', { skip: !chromium && 'playwright not available', timeout: 240000 }, async () => {
  const { srv, url } = await serve();
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errors.push(m.text()); });
  try {
    await page.goto(url + '/index.html');
    await page.waitForFunction(() => window.__ready, null, { timeout: 60000 });
    const wait = (ms) => page.waitForTimeout(ms);
    const key = async (k, n = 1) => { for (let i = 0; i < n; i++) { await page.keyboard.down(k); await wait(50); await page.keyboard.up(k); await wait(80); } };
    const scene = () => page.evaluate(() => { const s = window.__game.app.scene; return s && s.constructor.name; });
    await wait(600);
    await key('Enter'); await wait(500);
    assert.equal(await scene(), 'MainMenuScene');
    // Visit every menu page and come back.
    for (let i = 3; i <= 5; i++) {
      await key('KeyS', i); await key('KeyJ'); await wait(400);
      await key('ArrowRight'); await key('KeyD'); await key('KeyS'); await key('KeyD'); await wait(150);
      await key('Escape'); await wait(500);
      assert.equal(await scene(), 'MainMenuScene', 'back from menu item ' + i);
      await key('KeyW', 6);
    }
    // Versus: P1 + three CPUs, random stage, play a few seconds, pause, quit.
    await key('KeyJ'); await wait(500);
    assert.equal(await scene(), 'CharSelectScene');
    await key('KeyJ');
    await key('KeyL'); await key('KeyD'); await key('KeyJ');
    await key('KeyL'); await key('KeyD', 2); await key('KeyJ');
    await key('KeyL'); await key('KeyS'); await key('KeyJ');
    await key('Enter'); await wait(500);
    assert.equal(await scene(), 'StageSelectScene');
    await wait(2500); // thumbnails
    await key('KeyA'); await key('KeyJ');
    await page.waitForFunction(() => { const s = window.__game.app.scene; return s && s.phase === 'fight' && s.world.frame > 400; }, null, { timeout: 60000 });
    await page.keyboard.down('KeyD'); await key('KeyJ', 3); await page.keyboard.up('KeyD');
    await key('Enter'); await wait(200);
    assert.ok(await page.evaluate(() => window.__game.app.scene.paused));
    await key('KeyS', 3); await key('KeyJ'); await wait(800);
    assert.equal(await scene(), 'CharSelectScene');
    await key('Escape'); await key('KeyK', 2); await wait(800);
    // Training
    const go = async (name) => { await page.evaluate((n) => window.__game.app.go(n), name); await wait(500); };
    await go('training');
    await key('KeyJ'); await key('KeyJ'); await key('Enter'); await wait(500); await key('KeyJ');
    await page.waitForFunction(() => { const s = window.__game.app.scene; return s && s.phase === 'fight' && s.world.frame > 120; }, null, { timeout: 60000 });
    // Arcade: first battle starts.
    await go('arcade');
    await key('KeyJ'); await key('Enter'); await wait(500);
    assert.equal(await scene(), 'ArcadeScene');
    await key('KeyJ'); await wait(800); await key('KeyJ');
    await page.waitForFunction(() => { const s = window.__game.app.scene; return s && s.phase === 'fight' && s.world.frame > 200; }, null, { timeout: 60000 });
    for (const n of ['howto', 'options', 'rules', 'soundtest']) await go(n);
    assert.deepEqual(errors, []);
    assert.deepEqual(await page.evaluate(() => window.__errors), []);
  } finally {
    await browser.close(); srv.close();
  }
});
