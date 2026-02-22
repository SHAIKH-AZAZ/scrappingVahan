const { Builder, By, until } = require("selenium-webdriver");
const { Select } = require("selenium-webdriver/lib/select");
const chrome = require("selenium-webdriver/chrome");
const fs = require('fs');

// Added to allow typing in the terminal for CAPTCHA
const readline = require("readline").createInterface({
  input: process.stdin,
  output: process.stdout
});
const askQuestion = (query) => new Promise(resolve => readline.question(query, resolve));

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

// ==========================================================
// MAIN AUTOMATION SCRIPT
// ==========================================================
(async function sarathiAutomation() {
    let options = new chrome.Options();
    
    // Automatically block camera/mic permissions
    options.setUserPreferences({
      "profile.default_content_setting_values.media_stream_camera": 2, 
      "profile.default_content_setting_values.media_stream_mic": 2     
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
    await clickButton(driver, '//*[@id="bdheight"]/section[2]/div/div/div[3]/div/a', 15000);
    await waitForPageLoad(driver); 

    console.log("6. Clicking Continue button...");
    await clickButton(driver, '//*[@id="bdheight"]/div/div/div[2]/div[6]/input[1]', 15000);
    await waitForPageLoad(driver);
    console.log("-> Ready to fill out the form!");

    console.log("7. Entering DL Number...");
    const dlInput = await driver.wait(until.elementLocated(By.xpath('//*[@id="dlno"]')), 10000);
    await driver.wait(until.elementIsVisible(dlInput), 5000);
    await dlInput.sendKeys("RJ54 20250000001");

    console.log("8. Entering Date of Birth...");
    const dobInput = await driver.wait(until.elementLocated(By.xpath('//*[@id="dob"]')), 10000);
    await driver.wait(until.elementIsVisible(dobInput), 5000);
    await dobInput.sendKeys("04-05-2006"); 
    console.log("-> Form fields filled successfully!");

    console.log("9. Extracting CAPTCHA image...");
    const captchaImgElement = await driver.wait(until.elementLocated(By.xpath('//*[@id="capimg"]')), 10000);
    await driver.wait(until.elementIsVisible(captchaImgElement), 5000);
    const captchaBase64 = await captchaImgElement.takeScreenshot();
    fs.writeFileSync("captcha.png", captchaBase64, "base64");

    console.log("\n=======================================================");
    console.log("🚨 ACTION REQUIRED: I saved the CAPTCHA as 'captcha.png'.");
    console.log("Please open it in your file explorer to see what it says.");
    const manualCaptchaText = await askQuestion("👉 Type the CAPTCHA here and press Enter: ");
    console.log("=======================================================\n");

    console.log("Entering CAPTCHA...");
    const captchaInput = await driver.wait(until.elementLocated(By.xpath('//*[@id="entCaptha"]')), 5000);
    await captchaInput.sendKeys(manualCaptchaText);
    
    // Close the terminal input stream as soon as we are done with it
    readline.close(); 
    console.log("-> CAPTCHA entered.");

    console.log("10. Submitting Form...");
    // Accept Privacy Policy
    await clickButton(driver, '//*[@id="PrivacyPolicyTermsofService"]', 15000);
    // Click Get DL Details
    await clickButton(driver, '//*[@id="GetDLDetails"]', 15000);
    
    // Wait for the resulting page/data to load
    await waitForPageLoad(driver);
    console.log("-> Form submitted successfully!");

  } catch (err) {
    console.error("CRITICAL ERROR:", err);
    
    // Optional: Fail-safe close for readline if an error happens before we close it naturally
    readline.close();
  } finally {
    // await driver.quit(); 
  }
})();