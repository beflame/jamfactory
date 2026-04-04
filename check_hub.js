const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844 });
  await page.goto('http://localhost:8080/hub.html',
    { waitUntil: 'networkidle0' });
  await page.screenshot({
    path: 'hub_screenshot.png',
    fullPage: false
  });
  await browser.close();
  console.log('Screenshot saved to hub_screenshot.png');
})();
