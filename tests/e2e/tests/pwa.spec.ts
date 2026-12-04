import { expect, test } from "@playwright/test";

/**
 * PWA installability (issue #48): a valid web app manifest is served and
 * linked from index.html, with the required icons (192, 512 and a
 * maskable 512). No service worker in this issue — installability only.
 */

/**
 * Given the app is served
 * When I load the page
 * Then index.html links the manifest, sets the theme-color meta and an
 * apple-touch-icon
 * And the manifest is valid: name, short_name, start_url, display,
 * background_color, theme_color and the three icons
 * And every icon is served as a PNG of its declared size
 * So that Chrome DevTools/Lighthouse report the app as installable.
 */
test("the app serves a valid manifest with icons, making it installable", async ({ page }) => {
  await page.goto("/");

  const manifestHref = await page.locator('link[rel="manifest"]').getAttribute(
    "href",
  );
  expect(manifestHref).toBeTruthy();
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
    "content",
    "#6170a3",
  );
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
    "href",
    "icons/icon-192.png",
  );

  const manifestUrl = new URL(manifestHref!, page.url());
  const response = await page.request.get(manifestUrl.toString());
  expect(response.status()).toBe(200);
  const manifest = await response.json();

  expect(manifest.name).toBeTruthy();
  expect(manifest.short_name).toBe("boekjehokje");
  expect(manifest.start_url).toBeTruthy();
  expect(manifest.display).toBe("standalone");
  expect(manifest.background_color).toBeTruthy();
  expect(manifest.theme_color).toBe("#6170a3");

  const sizes = manifest.icons.map((icon: { sizes: string }) => icon.sizes);
  expect(sizes).toContain("192x192");
  expect(sizes).toContain("512x512");
  const maskable = manifest.icons.find(
    (icon: { purpose?: string }) => icon.purpose === "maskable",
  );
  expect(maskable).toBeTruthy();
  expect(maskable.sizes).toBe("512x512");

  for (const icon of manifest.icons) {
    const iconResponse = await page.request.get(
      new URL(icon.src, manifestUrl).toString(),
    );
    expect(iconResponse.status(), `icon ${icon.src} is served`).toBe(200);
    expect(iconResponse.headers()["content-type"]).toContain("image/png");
    const buffer = await iconResponse.body();
    // PNG magic bytes
    expect([...buffer.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
    // width and height from the IHDR chunk (bytes 16..24)
    const width = buffer.readUInt32BE(16);
    const height = buffer.readUInt32BE(20);
    const [w, h] = icon.sizes.split("x").map(Number);
    expect([width, height], `icon ${icon.src} has its declared size`).toEqual([
      w,
      h,
    ]);
  }
});
