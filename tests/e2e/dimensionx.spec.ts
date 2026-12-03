import { expect, test } from '@playwright/test';

test.describe('DimensionX End-to-End Verification', () => {
  test('landing page loads cleanly with responsive layout and no horizontal overflow', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Measure anything/i })).toBeVisible();
    await expect(page.getByText(/Mode C — Universal Reference/i).first()).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(hasHorizontalOverflow).toBe(false);
    expect(errors).toEqual([]);
  });

  test('measurement workspace gracefully activates Universal Reference fallback when WebXR is absent', async ({
    page,
  }) => {
    await page.goto('/measure');
    await expect(page.getByText(/Universal Reference Planar Measurement/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Open Rear Camera/i })).toBeVisible();
  });

  test('fit checker and construction tools compute real outputs', async ({ page }) => {
    await page.goto('/tools?tab=fit-checker');
    await expect(page.getByText(/Smart Fit Checker/i)).toBeVisible();
    await expect(page.getByText('Likely Fits', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Construction' }).click();
    await expect(page.getByText(/Estimated Tile Requirement/i)).toBeVisible();
    await expect(page.getByText(/55 tiles/i)).toBeVisible();
  });

  test('admin route requires server authentication and never exposes analytics publicly', async ({
    page,
  }) => {
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: /DimensionX Admin Analytics/i })).toBeVisible();
    await expect(page.getByLabel(/Administrator Password/i)).toBeVisible();
    await expect(page.getByText(/Total Visits/i)).toHaveCount(0);
  });
});
