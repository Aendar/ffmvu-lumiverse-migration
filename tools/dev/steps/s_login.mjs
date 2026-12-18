export default async (p, { pw }) => {
  await p.goto('http://127.0.0.1:7860/', { waitUntil: 'networkidle' });
  if (await p.locator('input[type=password]').count()) {
    await p.fill('input[placeholder="Enter your username"]', 'tester');
    await p.fill('input[type=password]', pw);
    await p.click('button:has-text("Sign In")');
    await p.waitForTimeout(5000);
  }
};
