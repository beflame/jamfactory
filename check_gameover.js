const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844 });
  await page.goto('http://localhost:8080/hub.html', { waitUntil: 'networkidle0' });

  // Click Play
  await page.click('#btn-play');
  await new Promise(r => setTimeout(r, 300));

  // Tap to start the game
  await page.click('canvas');
  await new Promise(r => setTimeout(r, 200));

  // Let ball run in one direction without tapping — it will fall off
  // Wait for fall + game over sequence
  await new Promise(r => setTimeout(r, 4000));

  await page.screenshot({ path: 'gameover_screenshot.png', fullPage: false });
  console.log('Screenshot saved to gameover_screenshot.png');
  await browser.close();
})();
