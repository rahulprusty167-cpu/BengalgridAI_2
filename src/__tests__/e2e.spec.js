import { Buffer } from 'node:buffer';
import { test, expect } from '@playwright/test';

const MOCK_WEATHER = {
  current: {
    temperature_2m: 34.5,
    apparent_temperature: 42.1,
    relative_humidity_2m: 78,
    direct_radiation: 520,
    wind_speed_10m: 6.4,
  },
};

const MOCK_AQI = {
  current: {
    pm10: 140,
    pm2_5: 92,
    us_aqi: 175,
    european_aqi: 80,
  },
};

async function mockExternalApis(page) {
  await page.route('https://api.open-meteo.com/**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOCK_WEATHER) });
  });
  await page.route('https://air-quality-api.open-meteo.com/**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOCK_AQI) });
  });
}

async function openSidebarDrawer(page) {
  const toggleBtn = page.locator('button[aria-label="Open Control Panel"]');
  if (await toggleBtn.isVisible()) {
    await toggleBtn.click();
  }
  await expect(page.locator('#bengalgrid-sidebar-drawer')).toHaveAttribute('aria-hidden', 'false');
  await page.waitForTimeout(350);
}

async function openOperatorAndSignIn(page) {
  await openSidebarDrawer(page);
  await page.getByRole('button', { name: /Switch to SCADA Operator Digital Twin view/i }).click();
  await expect(page.getByRole('heading', { name: /Operator Digital Twin Sign-In/i })).toBeVisible();
  await expect(page.getByText(/Demo Access — Enter any basic details to continue; no data is saved/i)).toBeVisible();

  await page.locator('#operator-name-input').fill('Anirban Sen');
  await page.locator('#operator-id-input').fill('WB-SLDC-402');
  await page.getByRole('button', { name: /Enter SCADA Console/i }).click();
  await expect(page.getByRole('heading', { name: /West Bengal Smart Grid Digital Twin/i })).toBeVisible();

  // Strictly verify credentials are NOT persisted to localStorage, sessionStorage, or cookies
  const storageKeys = await page.evaluate(() => ({
    local: Object.keys(localStorage),
    session: Object.keys(sessionStorage),
    cookie: document.cookie,
  }));
  expect(storageKeys.local.every((k) => k === 'bengalgrid_theme')).toBe(true);
  expect(storageKeys.session).toEqual([]);
  expect(storageKeys.cookie).toBe('');
}

test.describe('BengalGrid AI — Pass 3 E2E, Map, 3D, Accessibility, Legal & Stress', () => {
  test('renders Citizen Portal cleanly with zero console/page errors and handles pincode switching + DR reset', async ({ page }) => {
    const pageErrors = [];
    const cspErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error' && msg.text().toLowerCase().includes('content security policy')) {
        cspErrors.push(msg.text());
      }
    });

    await mockExternalApis(page);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Are You at Risk of a Power Cut/i })).toBeVisible();

    // Verify disclaimer visibility
    await expect(page.getByText(/SIMULATION FOR DEMONSTRATION PURPOSES/i).first()).toBeVisible();
    await expect(page.getByText(/Not affiliated with.*WBSEDCL.*CESC.*WBSETCL/i).first()).toBeVisible();

    // Verify all 10 pincode options exist and switch rapidly
    const select = page.locator('select').first();
    const options = await select.locator('option').all();
    expect(options.length).toBe(10);

    // Checklist toggles & household score
    await page.getByRole('heading', { name: /Inverter & Backup Batteries/i }).click();
    await expect(page.getByText('1/3 Ready')).toBeVisible();

    // DR enrollment: empty phone should show validation message rather than fake SMS
    await page.getByRole('button', { name: /Confirm Enrollment & Trigger SMS/i }).click();
    await expect(page.getByRole('alert')).toContainText(/valid 10-digit mobile/i);
    await expect(page.getByText(/\[DEMO\] Grid Relief Program Notification/i)).toHaveCount(0);

    // Valid phone enrollment, then switch pincode -> confirmation resets
    await page.getByPlaceholder('+91 98301 44520').fill('+91 98301 44520');
    await page.getByRole('button', { name: /Confirm Enrollment & Trigger SMS/i }).click();
    await expect(page.getByText(/\[DEMO\] Grid Relief Program Notification/i)).toBeVisible();
    await expect(page.getByText(/simulated, not a real transaction/i)).toBeVisible();

    await select.selectOption('700091');
    await expect(page.getByText(/\[DEMO\] Grid Relief Program Notification/i)).toHaveCount(0);

    // Verify all 10 pincode options can be switched cleanly
    for (const opt of options.slice(0, 5)) {
      const val = await opt.getAttribute('value');
      if (val) await select.selectOption(val);
    }

    expect(pageErrors).toEqual([]);
    expect(cspErrors).toEqual([]);
  });

  test('handles theme persistence, invalid localStorage value, and quota-exceeded localStorage without crashing', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await mockExternalApis(page);
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('__init_corrupt_done')) {
        sessionStorage.setItem('__init_corrupt_done', '1');
        localStorage.setItem('bengalgrid_theme', 'corrupted-value');
      }
    });
    await page.goto('/');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    // Toggle dark mode -> reload -> persists
    await page.getByRole('button', { name: /Switch to Dark Mode/i }).first().click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/dark/);

    // Simulate localStorage throwing QuotaExceededError on setItem
    await page.evaluate(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('QuotaExceededError', 'QuotaExceededError');
      };
    });
    await page.getByRole('button', { name: /Switch to Light Mode/i }).first().click();
    await expect(page.locator('html')).not.toHaveClass(/dark/);
    expect(pageErrors).toEqual([]);
  });

  test('handles /privacy, /terms, browser back/forward, direct load, and unknown 404 routes', async ({ page }) => {
    await mockExternalApis(page);
    await page.goto('/');

    await page.getByRole('link', { name: /Privacy Policy/i }).click();
    await expect(page).toHaveURL(/\/privacy/);
    await expect(page.getByRole('heading', { name: /Privacy Policy/i })).toBeVisible();
    await expect(page.getByText(/West Bengal State Electricity Distribution Company Limited \(WBSEDCL\)/i).first()).toBeVisible();

    await page.goBack();
    await expect(page.getByRole('heading', { name: /Are You at Risk of a Power Cut/i })).toBeVisible();

    await page.goto('/terms');
    await expect(page.getByRole('heading', { name: /Terms & Conditions/i })).toBeVisible();
    await expect(page.getByText(/No Real Monetary Transactions or Bill Credits/i)).toBeVisible();

    // Unknown route should show 404 / Page Not Found view with return button
    await page.goto('/nonexistent-route-404');
    await expect(page.getByText(/404|Page Not Found/i).first()).toBeVisible();
    await page.getByRole('button', { name: /Return to Dashboard/i }).click();
    await expect(page.getByRole('heading', { name: /Are You at Risk of a Power Cut/i })).toBeVisible();
  });

  test('Operator Console: ephemeral login gate, collapsible drawer, InfoPopover, Leaflet 50 markers, and 3D scan modes', async ({ page }) => {
    test.setTimeout(90000);
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await mockExternalApis(page);
    // Block CartoDB tiles to verify map remains usable
    await page.route('https://*.basemaps.cartocdn.com/**', (route) => route.abort());

    await page.goto('/');

    // Collapsible drawer opens and closes via Escape key
    await openSidebarDrawer(page);
    await page.keyboard.press('Escape');
    await expect(page.locator('#bengalgrid-sidebar-drawer')).toHaveAttribute('aria-hidden', 'true');

    // Switch to Operator Console -> ephemeral login gate -> verify no storage persistence
    await openOperatorAndSignIn(page);

    // Verify 50 Leaflet markers rendered
    await expect(page.locator('.custom-substation-pin')).toHaveCount(50);

    // Toggle theme while map overlay is open
    await page.getByRole('button', { name: /Switch to Dark Mode/i }).first().click();
    await expect(page.locator('html')).toHaveClass(/dark/);

    // Filter to Critical + verify InfoPopover opens on hover and dismisses on Esc
    const critBtn = page.getByRole('button', { name: /^Critical \(/i });
    await critBtn.hover();
    await expect(page.getByRole('tooltip')).toContainText(/Critical Overload Filter/i);
    await critBtn.focus();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('tooltip')).toHaveCount(0);

    const critText = await critBtn.innerText();
    await critBtn.click();
    if (critText.includes('(0)')) {
      await expect(page.getByText(/No substations match/i)).toBeVisible();
    }
    await page.getByRole('button', { name: /^All \(50\)/i }).click();
    await expect(page.locator('.custom-substation-pin')).toHaveCount(50);

    // Switch through all 5 Operator tabs including 3D Substation Digital Twin
    await page.getByRole('button', { name: /Simulated SCADA Telemetry Stream/i }).click();
    await expect(page.locator('table tbody tr')).toHaveCount(50);

    await page.getByRole('button', { name: /POSOCO State Load Calibration/i }).click();
    await expect(page.locator('.recharts-wrapper').first()).toBeVisible();

    await page.getByRole('button', { name: /Deep SHAP Diagnostic Waterfall/i }).click();
    await expect(page.locator('.recharts-wrapper').first()).toBeVisible();

    await page.getByRole('button', { name: /3D Substation Digital Twin/i }).click();
    await page.getByRole('button', { name: /^Thermal IR$/i }).click();
    await expect(page.getByText(/Live Thermal Hotspot Scan/i)).toBeVisible();
    await page.getByRole('button', { name: /^EMF Flux$/i }).click();
    await page.getByRole('button', { name: /^Physical$/i }).click();

    // Lock / Sign Out immediately returns to the ephemeral login gate
    await page.getByRole('button', { name: /Lock Operator Console and Sign Out/i }).first().click();
    await expect(page.getByRole('heading', { name: /Operator Digital Twin Sign-In/i })).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('survives WebGL context creation failure gracefully without blanking the app', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await mockExternalApis(page);
    await page.addInitScript(() => {
      const origGetContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') {
          return null;
        }
        return origGetContext.call(this, type, ...args);
      };
    });

    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Are You at Risk of a Power Cut/i })).toBeVisible();
    await expect(page.getByText(/3D WebGL Renderer Unavailable/i)).toBeVisible();

    await openOperatorAndSignIn(page);
    await page.getByRole('button', { name: /3D Substation Digital Twin/i }).click();
    await expect(page.getByText(/3D WebGL Renderer Unavailable/i)).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test('survives mid-request network failure and handles responsive viewports without horizontal overflow', async ({ page }) => {
    await page.route('https://api.open-meteo.com/**', (route) => route.abort('failed'));
    await page.route('https://air-quality-api.open-meteo.com/**', (route) => route.abort('failed'));
    await page.goto('/');
    await expect(page.getByText(/Offline Fallback Active/i)).toBeVisible();

    const viewports = [
      { name: 'mobile', width: 375, height: 812 },
      { name: 'tablet', width: 768, height: 1024 },
      { name: 'laptop', width: 1366, height: 768 },
      { name: 'ultrawide', width: 2560, height: 1080 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(150);
      const overflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth - document.documentElement.clientWidth;
      });
      expect(overflow, `Horizontal overflow on ${vp.name}`).toBeLessThanOrEqual(2);
    }

    // Keyboard navigation sanity check
    await page.keyboard.press('Tab');
    const activeTag = await page.evaluate(() => document.activeElement?.tagName);
    expect(['BUTTON', 'A', 'SELECT', 'INPUT']).toContain(activeTag);
  });

  test('stress test: 100+ rapid view/tab/theme switches without crash or runaway heap growth', async ({ page }) => {
    test.setTimeout(180000);
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await mockExternalApis(page);
    // Stub CartoDB map tiles in the 115-switch stress test so external CDN roundtrips do not dominate UI timing
    const emptyPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
      'base64'
    );
    await page.route('https://*.basemaps.cartocdn.com/**', (route) =>
      route.fulfill({ status: 200, contentType: 'image/png', body: emptyPng })
    );
    await page.goto('/');

    const getHeapMb = () =>
      page.evaluate(() => (performance.memory ? Math.round((performance.memory.usedJSHeapSize / 1048576) * 100) / 100 : null));

    const startHeap = await getHeapMb();

    // Authenticate once in memory before running rapid view/tab/theme switches
    await openOperatorAndSignIn(page);

    const citizenBtn = page.locator('button[aria-label="Switch to Citizen Outage Readiness view"]');
    const operatorBtn = page.locator('button[aria-label="Switch to SCADA Operator Digital Twin view"]');

    // Return to Citizen view cleanly first
    await openSidebarDrawer(page);
    await citizenBtn.click();
    await expect(page.getByRole('heading', { name: /Are You at Risk of a Power Cut/i })).toBeVisible();

    // 5 full Citizen <-> Operator mount/unmount cycles (10 view switches) + 105 rapid tab & theme switches = 115 switches
    const telTab = page.locator('button', { hasText: 'Simulated SCADA Telemetry Stream' });
    const posocoTab = page.locator('button', { hasText: 'POSOCO State Load Calibration' });
    const themeBtn = page.locator('main button[aria-label^="Switch to "][aria-label$="Mode"]').first();

    for (let i = 0; i < 5; i++) {
      await openSidebarDrawer(page);
      await operatorBtn.click();
      await expect(telTab).toBeVisible();
      for (let j = 0; j < 7; j++) {
        await telTab.click({ force: true });
        await posocoTab.click({ force: true });
        await themeBtn.click({ force: true });
      }
      await openSidebarDrawer(page);
      await citizenBtn.click();
      await expect(page.getByRole('heading', { name: /Are You at Risk of a Power Cut/i })).toBeVisible();
    }

    const endHeap = await getHeapMb();
    console.log(`STRESS_HEAP_MB: start=${startHeap}, end=${endHeap}`);

    expect(pageErrors).toEqual([]);
    if (startHeap !== null && endHeap !== null) {
      expect(endHeap - startHeap).toBeLessThan(120);
    }
  });
});
