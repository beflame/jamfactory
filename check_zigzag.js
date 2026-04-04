const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844 });
  await page.goto('http://localhost:8080/hub.html', { waitUntil: 'networkidle0' });

  // Click Play button
  await page.click('#btn-play');
  await new Promise(r => setTimeout(r, 500));

  // Screenshot of ZigZag game
  await page.screenshot({ path: 'zigzag_screenshot.png', fullPage: false });

  // Check that game-container is visible and app is hidden
  const appDisplay = await page.$eval('#app', el => getComputedStyle(el).display);
  const gcDisplay = await page.$eval('#game-container', el => getComputedStyle(el).display);
  console.log('app display:', appDisplay, '| game-container display:', gcDisplay);

  // Check canvas exists
  const hasCanvas = (await page.$('canvas')) !== null;
  console.log('Canvas exists:', hasCanvas);

  // Check for JS errors
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));

  await browser.close();
  if (errors.length) console.log('JS Errors:', errors);
  else console.log('No JS errors detected');
  console.log('Screenshot saved to zigzag_screenshot.png');
})();
