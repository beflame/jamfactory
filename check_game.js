const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844 });
  await page.goto('http://localhost:8080/hub.html', { waitUntil: 'networkidle0' });

  // Click Play
  await page.click('#btn-play');
  await new Promise(r => setTimeout(r, 2000));
  await page.screenshot({ path: 'game_screenshot.png' });
  console.log('Game screenshot saved');

  await browser.close();
})();
