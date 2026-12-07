import { test, expect } from '@playwright/test';

test('home and article catalog expose usable static content', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Vận hành server.' })).toBeVisible();
  await expect(page.locator('.tool-number')).toHaveCount(0);

  await page.goto('/articles/');
  await expect(page.locator('[data-article-card]').first()).toBeVisible();
  await expect(page.locator('[data-page-numbers]')).not.toBeEmpty();
  await page.getByRole('button', { name: 'Security' }).click();
  await expect(page.locator('[data-article-count]')).toContainText('bài');
});

test('Nginx PHP-FPM profile generates a socket-backed config', async ({ page }) => {
  await page.goto('/tools/nginx/');
  await page.locator('[data-field="mode"]').selectOption('php-fpm');
  await expect(page.locator('[data-output]')).toContainText('fastcgi_pass unix:/run/php/php8.3-fpm.sock');
  await expect(page.locator('[data-error]')).toHaveText('');
});

test('article reader creates TOC and reading progress', async ({ page }) => {
  await page.goto('/articles/docker/compose-production/');
  await expect(page.locator('[data-toc-list] a').first()).toBeVisible();
  const progress = page.locator('[data-reading-progress]');
  await expect(progress).toBeAttached();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect.poll(async () => progress.evaluate((element) => element.style.transform)).not.toBe('scaleX(0)');
});
