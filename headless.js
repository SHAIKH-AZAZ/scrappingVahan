const { Builder, By, until } = require("selenium-webdriver");
const { Select } = require("selenium-webdriver/lib/select");
const chrome = require("selenium-webdriver/chrome");
const fs = require('fs');
const Tesseract = require('tesseract.js');


// Added to allow typing in the terminal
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
    // If it throws a timeout, the popup just didn't appear. That's totally fine.
    if (err.name === "TimeoutError") {
      console.log("-> No popup appeared. Moving on...");
    } else {
      throw err; // Re-throw if it's a real error (like disconnected browser)
    }
  }
}


// --- HELPER 3: Robust Button Clicker ---
async function clickButton(driver, xpath, timeout = 10000) {
  try {
    // 1. Wait for the element to exist in the HTML DOM
    const button = await driver.wait(until.elementLocated(By.xpath(xpath)), timeout);
    
    // 2. Wait for it to be actually visible on the screen
    await driver.wait(until.elementIsVisible(button), timeout);
    
    // 3. Attempt a standard click
    await button.click();
    console.log(`-> Clicked successfully: ${xpath}`);

  } catch (err) {
    // 4. Fallback: If standard click is intercepted/blocked, force click via JavaScript
    if (err.name === 'ElementClickInterceptedError' || err.name === 'ElementNotInteractableError') {
      console.log(`-> Standard click blocked. Forcing JS click on: ${xpath}`);
      const button = await driver.findElement(By.xpath(xpath));
      await driver.executeScript("arguments[0].click();", button);
    } else {
      // If the error is a Timeout (element never appeared), throw the error to stop the script
      console.error(`-> Failed to click element: ${xpath}`);
      throw err; 
    }
  }
}



(async function sarathiAutomation() {
    
    let options = new chrome.Options();
    // This tells Chrome to automatically grant camera/mic permissions without asking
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

    // Check for the first popup (Update Mobile Number)
    console.log("2. Checking for initial popup...");
    await closePopupIfExists(driver, '//*[@id="updatemobileno"]//button', 5000);

    // Select State
    console.log("3. Selecting state (Gujarat)...");
    const selectElement = await driver.wait(until.elementLocated(By.id("stfNameId")), 10000);
    await driver.wait(until.elementIsVisible(selectElement), 5000);
    const select = new Select(selectElement);
    await select.selectByValue("RJ");
    
    // The page usually reloads after selecting a state, so wait for it
    await waitForPageLoad(driver);
    console.log("-> Successfully selected Gujarat!");

    // Check for the second popup (Contactless State)
    console.log("4. Checking for contactless service popup...");
    await closePopupIfExists(driver, '//*[@id="contactless_statepopup"]/div/div/div[1]/button', 5000);

    // Click 'Apply for DL Renewal'
    console.log("5. Directing to 'Apply for DL Renewal'...");
    const nextLinkLocator = By.xpath('//*[@id="bdheight"]/section[2]/div/div/div[3]/div/a');
    const nextLink = await driver.wait(until.elementLocated(nextLinkLocator), 15000);
    await driver.wait(until.elementIsVisible(nextLink), 10000);
    await nextLink.click();
    
    await waitForPageLoad(driver); // Wait for the instructions page to load

    // Click 'Continue'
    console.log("6. Clicking Continue button...");
    const continueBtnLocator = By.xpath('//*[@id="bdheight"]/div/div/div[2]/div[6]/input[1]');
    const continueBtn = await driver.wait(until.elementLocated(continueBtnLocator), 15000);
    await driver.wait(until.elementIsVisible(continueBtn), 10000);
    await continueBtn.click();
    
    await waitForPageLoad(driver);
    console.log("-> Click successful. Ready to fill out the form!");


    // filling form 

    console.log("7. Entering DL Number...");
    const dlInput = await driver.wait(until.elementLocated(By.xpath('//*[@id="dlno"]')), 10000);
    await driver.wait(until.elementIsVisible(dlInput), 5000);
    await dlInput.sendKeys("RJ54 20250000001");

    // 8. Enter Date of Birth
    console.log("8. Entering Date of Birth...");
    const dobInput = await driver.wait(until.elementLocated(By.xpath('//*[@id="dob"]')), 10000);
    await driver.wait(until.elementIsVisible(dobInput), 5000);
    
    // Using DD-MM-YYYY format as required by the site's placeholder
    await dobInput.sendKeys("04-05-2006"); 

    console.log("-> Form fields filled successfully!");

    // 9. Handle CAPTCHA
    console.log("9. Extracting CAPTCHA image...");
    
    // Locate the CAPTCHA image using your XPath
    const captchaImgElement = await driver.wait(until.elementLocated(By.xpath('//*[@id="capimg"]')), 10000);
    await driver.wait(until.elementIsVisible(captchaImgElement), 5000);
    
    // Take a screenshot of just the CAPTCHA element and save it
    const captchaBase64 = await captchaImgElement.takeScreenshot();
    fs.writeFileSync("captcha.png", captchaBase64, "base64");

    // Pause the script and ask for manual input
    console.log("\n=======================================================");
    console.log("🚨 ACTION REQUIRED: I saved the CAPTCHA as 'captcha.png'.");
    console.log("Please open it in your file explorer to see what it says.");
    const manualCaptchaText = await askQuestion("👉 Type the CAPTCHA here and press Enter: ");
    console.log("=======================================================\n");

    // Enter the typed text into the CAPTCHA input field using your XPath
    console.log("Entering CAPTCHA...");
    const captchaInput = await driver.wait(until.elementLocated(By.xpath('//*[@id="entCaptha"]')), 5000);
    await captchaInput.sendKeys(manualCaptchaText);

    // Close the terminal input stream
    readline.close();

    console.log("-> Form complete! Ready to submit.");


    await clickButton(driver , '//*[@id="PrivacyPolicyTermsofService"]' , 15000);

    await clickButton(driver , '//*[@id="GetDLDetails"]' , 15000);




  } catch (err) {
    console.error("CRITICAL ERROR:", err);
  } finally {
    // await driver.quit(); // Keep open for now so you can see the result
  }
})();