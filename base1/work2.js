const { Builder, By, until } = require("selenium-webdriver");
const { Select } = require("selenium-webdriver/lib/select");
const chrome = require("selenium-webdriver/chrome");
const fs = require('fs');
const Tesseract = require('tesseract.js'); // Keeping Tesseract

// --- HELPER 1: Wait for Page to Fully Load ---
async function waitForPageLoad(driver, timeout = 15000) {
  await driver.wait(async () => {
    const readyState = await driver.executeScript("return document.readyState");
    return readyState === "complete";
  }, timeout, "Page did not load fully within timeout.");
}

// --- HELPER 2: Handle popups safely without crashing ---
async function closePopupIfExists(driver, xpath, timeout = 5000) {
  try {
    const popupBtn = await driver.wait(until.elementLocated(By.xpath(xpath)), timeout);
    await driver.wait(until.elementIsVisible(popupBtn), timeout);
    await popupBtn.click();
    console.log("-> Optional popup detected and closed.");
  } catch (err) {
    if (err.name === "TimeoutError") {
      console.log("-> No popup appeared. Moving on...");
    } else {
      throw err; 
    }
  }
}

// --- HELPER 3: Robust Button Clicker ---
async function clickButton(driver, xpath, timeout = 10000) {
  try {
    const button = await driver.wait(until.elementLocated(By.xpath(xpath)), timeout);
    await driver.wait(until.elementIsVisible(button), timeout);
    await button.click();
    console.log(`-> Clicked successfully: ${xpath}`);
  } catch (err) {
    if (err.name === 'ElementClickInterceptedError' || err.name === 'ElementNotInteractableError') {
      console.log(`-> Standard click blocked. Forcing JS click on: ${xpath}`);
      const button = await driver.findElement(By.xpath(xpath));
      await driver.executeScript("arguments[0].click();", button);
    } else {
      console.error(`-> Failed to click element: ${xpath}`);
      throw err; 
    }
  }
}


(async function sarathiAutomation() {
    
    let options = new chrome.Options();
    // Automatically grant/block camera and mic permissions
    options.setUserPreferences({
      "profile.default_content_setting_values.media_stream_camera": 2, // 2 = Block
      "profile.default_content_setting_values.media_stream_mic": 2     // 2 = Block
    });
    
    let driver = await new Builder()
      .forBrowser("chrome")
      .setChromeOptions(options)
      .build();

  try {
    console.log("1. Navigating to Sarathi portal...");
    await driver.get("https://sarathi.parivahan.gov.in/sarathiservice/stateSelection.do");
    await waitForPageLoad(driver);

    console.log("2. Checking for initial popup...");
    await closePopupIfExists(driver, '//*[@id="updatemobileno"]//button', 5000);

    console.log("3. Selecting state (Rajasthan)...");
    const selectElement = await driver.wait(until.elementLocated(By.id("stfNameId")), 10000);
    await driver.wait(until.elementIsVisible(selectElement), 5000);
    const select = new Select(selectElement);
    await select.selectByValue("RJ");
    
    await waitForPageLoad(driver);
    console.log("-> Successfully selected State!");

    console.log("4. Checking for contactless service popup...");
    await closePopupIfExists(driver, '//*[@id="contactless_statepopup"]/div/div/div[1]/button', 5000);

    console.log("5. Directing to 'Apply for DL Renewal'...");
    const nextLinkLocator = By.xpath('//*[@id="bdheight"]/section[2]/div/div/div[3]/div/a');
    const nextLink = await driver.wait(until.elementLocated(nextLinkLocator), 15000);
    await driver.wait(until.elementIsVisible(nextLink), 10000);
    await nextLink.click();
    
    await waitForPageLoad(driver); 

    console.log("6. Clicking Continue button...");
    const continueBtnLocator = By.xpath('//*[@id="bdheight"]/div/div/div[2]/div[6]/input[1]');
    const continueBtn = await driver.wait(until.elementLocated(continueBtnLocator), 15000);
    await driver.wait(until.elementIsVisible(continueBtn), 10000);
    await continueBtn.click();
    
    await waitForPageLoad(driver);
    console.log("-> Click successful. Ready to fill out the form!");

    // ==========================================
    // FILLING FORM
    // ==========================================

    console.log("7. Entering DL Number...");
    const dlInput = await driver.wait(until.elementLocated(By.xpath('//*[@id="dlno"]')), 10000);
    await driver.wait(until.elementIsVisible(dlInput), 5000);
    await dlInput.sendKeys("RJ54 20250000001");

    console.log("8. Entering Date of Birth...");
    const dobInput = await driver.wait(until.elementLocated(By.xpath('//*[@id="dob"]')), 10000);
    await driver.wait(until.elementIsVisible(dobInput), 5000);
    await dobInput.sendKeys("04-05-2006"); 
    console.log("-> Form fields filled successfully!");

    // ==========================================
    // AUTOMATED CAPTCHA HANDLING
    // ==========================================
    console.log("9. Extracting CAPTCHA image...");
    const captchaImgElement = await driver.wait(until.elementLocated(By.xpath('//*[@id="capimg"]')), 10000);
    await driver.wait(until.elementIsVisible(captchaImgElement), 5000);
    
    // Save image to disk for Tesseract to read
    const captchaBase64 = await captchaImgElement.takeScreenshot();
    fs.writeFileSync("captcha.png", captchaBase64, "base64");
    console.log("-> Saved captcha.png locally.");

    console.log("10. Running Tesseract OCR on CAPTCHA...");
    // Run OCR. The logger shows the progress bar in your terminal.
    const { data: { text } } = await Tesseract.recognize(
      'captcha.png',
      'eng',
      { logger: m => console.log(`OCR Progress: ${(m.progress * 100).toFixed(0)}%`) }
    );

    // Clean up the text: remove spaces, newlines, and weird characters
    const cleanCaptchaText = text.replace(/[^a-zA-Z0-9]/g, '');
    console.log(`-> Raw OCR Output: "${text.trim()}"`);
    console.log(`-> Cleaned Text to input: "${cleanCaptchaText}"`);

    // Enter the automated text
    console.log("11. Entering CAPTCHA...");
    const captchaInput = await driver.wait(until.elementLocated(By.xpath('//*[@id="entCaptha"]')), 5000);
    await captchaInput.sendKeys(cleanCaptchaText);
    
    console.log("-> Form complete! Ready to submit.");

    // ==========================================
    // SUBMITTING
    // ==========================================
    await clickButton(driver , '//*[@id="PrivacyPolicyTermsofService"]' , 15000);
    await clickButton(driver , '//*[@id="GetDLDetails"]' , 15000);

  } catch (err) {
    console.error("CRITICAL ERROR:", err);
  } finally {
    // await driver.quit(); 
  }
})();