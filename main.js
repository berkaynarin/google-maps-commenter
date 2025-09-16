const { chromium } = require('playwright');

// Configuration
const ACCOUNT1 = {
  email: 'your.first.account@gmail.com',
  password: 'your_password_1'
};

const ACCOUNT2 = {
  email: 'your.second.account@gmail.com',
  password: 'your_password_2'
};

// Direct Google Maps URL for the place to review
const PLACE_URL = 'https://maps.google.com/maps/place/your-place-url-here';

async function loginToGoogle(page, credentials) {
  try {
    console.log(`🔐 Starting login process for ${credentials.email}`);

    // Navigate to Google Sign In
    await page.goto('https://accounts.google.com', { waitUntil: 'networkidle' });

    // Wait for email input and enter email
    const emailSelector = 'input[type="email"], input[id="identifierId"], #identifierId';
    await page.waitForSelector(emailSelector, { visible: true, timeout: 10000 });
    await page.fill(emailSelector, credentials.email);
    console.log(`📧 Entered email: ${credentials.email}`);

    // Click Next button for email
    const nextButtonSelectors = [
      '#identifierNext',
      'button:has-text("Next")',
      '[data-continue-as-guest="false"]',
      'input[type="submit"][value="Next"]'
    ];

    for (const selector of nextButtonSelectors) {
      try {
        await page.click(selector, { timeout: 2000 });
        break;
      } catch (e) {
        continue; // Try next selector
      }
    }

    // Wait for password page to load
    await page.waitForTimeout(2000);

    // Wait for password field and enter password
    const passwordSelector = 'input[type="password"], input[name="password"], #password';
    await page.waitForSelector(passwordSelector, { visible: true, timeout: 15000 });
    await page.fill(passwordSelector, credentials.password);
    console.log(`🔒 Entered password`);

    // Click Next button for password
    const passwordNextSelectors = [
      '#passwordNext',
      'button:has-text("Next")',
      'input[type="submit"][value="Next"]',
      'button[type="submit"]'
    ];

    for (const selector of passwordNextSelectors) {
      try {
        await page.click(selector, { timeout: 2000 });
        break;
      } catch (e) {
        continue; // Try next selector
      }
    }

    // Wait for potential 2FA or security checks
    await page.waitForTimeout(3000);

    // Check if we're asked for 2FA verification
    const twoFactorSelectors = [
      'input[type="tel"]', // Phone verification
      'input[aria-label*="code"]',
      'input[placeholder*="code"]',
      '[data-challenge-id]'
    ];

    let requires2FA = false;
    for (const selector of twoFactorSelectors) {
      try {
        await page.waitForSelector(selector, { visible: true, timeout: 3000 });
        requires2FA = true;
        console.log(`⚠️  2FA verification required for ${credentials.email}`);
        console.log(`   Please complete 2FA manually in the browser window`);

        // Wait longer for manual 2FA completion
        await page.waitForTimeout(30000);
        break;
      } catch (e) {
        continue;
      }
    }

    // Wait for successful login - look for various success indicators
    const successSelectors = [
      '[data-ogpc]', // Google services indicator
      'a[href*="myaccount.google.com"]',
      'img[alt*="Google Account"]',
      '[aria-label*="Google Account"]'
    ];

    let loginSuccess = false;
    for (const selector of successSelectors) {
      try {
        await page.waitForSelector(selector, { visible: true, timeout: 5000 });
        loginSuccess = true;
        break;
      } catch (e) {
        continue;
      }
    }

    // Alternative check: see if we're redirected to a Google service
    const currentUrl = page.url();
    if (currentUrl.includes('myaccount.google.com') ||
        currentUrl.includes('accounts.google.com/b/0/ManageAccount') ||
        !currentUrl.includes('signin')) {
      loginSuccess = true;
    }

    if (loginSuccess) {
      console.log(`✅ Successfully logged in as ${credentials.email}`);
    } else {
      console.log(`⚠️  Login status unclear for ${credentials.email} - proceeding anyway`);
    }

  } catch (error) {
    console.error(`❌ Login failed for ${credentials.email}:`, error.message);
    console.log(`   Current URL: ${page.url()}`);

    // Take screenshot for debugging
    await page.screenshot({
      path: `login-error-${credentials.email.replace(/[@.]/g, '-')}.png`
    });

    throw error;
  }
}

async function interactWithGoogleMaps(page, accountName) {
  try {
    console.log(`🗺️  Navigating to place URL for ${accountName}`);

    // Navigate directly to the place URL
    await page.goto(PLACE_URL, { waitUntil: 'networkidle' });

    // Wait for place details to load
    await page.waitForTimeout(3000);

    // Look for Reviews tab/section
    const reviewsButton = await page.getByText('Reviews', { exact: false }).first();
    if (reviewsButton) {
      await reviewsButton.click();
      await page.waitForTimeout(2000);
      console.log(`📝 Opened reviews section for ${accountName}`);

      // Check if user can write a review (look for "Write a review" button)
      const writeReviewButton = await page.getByText('Write a review', { exact: false }).first();
      if (writeReviewButton) {
        console.log(`✅ [${accountName}] Can write a review for this place`);

        // Demonstration: Click to open review dialog (but don't submit)
        await writeReviewButton.click();
        await page.waitForTimeout(2000);

        // Take a screenshot for demonstration
        await page.screenshot({
          path: `review-dialog-${accountName.replace(/\s/g, '-')}.png`
        });

        // Close the review dialog (ESC key or find close button)
        await page.keyboard.press('Escape');
        console.log(`📸 Screenshot saved for ${accountName} review dialog`);
      } else {
        console.log(`⚠️  [${accountName}] Cannot write a review (may have already reviewed)`);
      }
    }

    // Scroll through existing reviews
    const reviewsContainer = await page.locator('[role="feed"]').first();
    if (reviewsContainer) {
      console.log(`📜 Loading existing reviews for ${accountName}`);

      // Scroll to load more reviews
      for (let i = 0; i < 3; i++) {
        await reviewsContainer.evaluate(el => el.scrollBy(0, 500));
        await page.waitForTimeout(1000);
      }

      // Count visible reviews
      const reviews = await page.locator('[data-review-id]').count();
      console.log(`✅ [${accountName}] Found ${reviews} reviews loaded`);
    }
    
    // Take a screenshot of the final state
    await page.screenshot({ 
      path: `maps-interaction-${accountName.replace(/\s/g, '-')}.png`,
      fullPage: true 
    });
    
  } catch (error) {
    console.error(`✗ Maps interaction failed for ${accountName}:`, error.message);
  }
}

async function main() {
  console.log('Starting Google Maps Automation Demo...\n');
  
  // Launch browser with improved automation settings
  const browser = await chromium.launch({
    headless: false,
    slowMo: 150, // Slow down actions for more natural behavior
    args: [
      '--disable-blink-features=AutomationControlled',
      '--disable-features=VizDisplayCompositor',
      '--disable-extensions',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--disable-web-security',
      '--disable-features=VizDisplayCompositor',
      '--disable-background-timer-throttling',
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding'
    ]
  });
  
  try {
    // SCENARIO 1: First Google Account
    console.log('=== Account 1 ===');
    const context1 = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      extraHTTPHeaders: {
        'Accept-Language': 'en-US,en;q=0.9'
      },
      javaScriptEnabled: true,
      permissions: ['geolocation']
    });
    const page1 = await context1.newPage();
    
    await loginToGoogle(page1, ACCOUNT1);
    await interactWithGoogleMaps(page1, 'Account1');
    
    // Keep first account context open
    
    // SCENARIO 2: Second Google Account (in parallel context)
    console.log('\n=== Account 2 ===');
    const context2 = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      extraHTTPHeaders: {
        'Accept-Language': 'en-US,en;q=0.9'
      },
      javaScriptEnabled: true,
      permissions: ['geolocation']
    });
    const page2 = await context2.newPage();
    
    await loginToGoogle(page2, ACCOUNT2);
    await interactWithGoogleMaps(page2, 'Account2');
    
    console.log('\n✓ Demo completed! Check the screenshots.');
    
    // Keep browser open for 10 seconds to observe
    await page1.waitForTimeout(10000);
    
  } catch (error) {
    console.error('Demo failed:', error);
  } finally {
    await browser.close();
  }
}

// Run the demo
main().catch(console.error);