const { Builder, By, until } = require("selenium-webdriver");
const { Select } = require("selenium-webdriver/lib/select");

(async function closePopup() {
  let driver = await new Builder().forBrowser("chrome").build();

  try {
    await driver.get(
      "https://sarathi.parivahan.gov.in/sarathiservice/stateSelection.do",
    );

    // 1. Wait until the button is actually VISIBLE and then click it
    const closeBtn = await driver.wait(
      until.elementIsVisible(
        driver.findElement(By.xpath('//*[@id="updatemobileno"]//button')),
      ),
      10000,
    );
    await closeBtn.click();

    // 2. Select State (increased timeout slightly just in case)
    const selectElement = await driver.wait(
      until.elementLocated(By.id("stfNameId")),
      5000,
    );

    // Ensure it's visible before interacting
    await driver.wait(until.elementIsVisible(selectElement), 5000);

    const select = new Select(selectElement);
    await select.selectByValue("GJ");

    console.log("Successfully selected Gujarat!");

    // 2. wait until the buttin is actually visible after selecting state and then click it
    // //*[@id="contactless_statepopup"]/div/div/div[1]/button
    const closeBtn2 = await driver.wait(
      until.elementIsVisible(
        driver.findElement(
          By.xpath('//*[@id="contactless_statepopup"]/div/div/div[1]/button'),
        ),
      ),
      10000,
    );
    await closeBtn2.click();

    console.log("successfully reached at home page ");

    // 1. Define the XPath for the next button/link
    const nextLinkXpath = '//*[@id="bdheight"]/section[2]/div/div/div[3]/div/a';

    // 2. Wait for the element to be located AND visible before clicking
    const nextLink = await driver.wait(
      until.elementLocated(By.xpath(nextLinkXpath)),
      15000, // Giving it a bit more time for the page to transition
    );

    await driver.wait(until.elementIsVisible(nextLink), 10000);

    // 3. Perform the click
    await nextLink.click();
    console.log("directing to `Apply for DL Renewal`");
    
    //*[@id="bdheight"]/div/div/div[2]/div[6]/input[1]
    // next continue button for driving licence form 

    const continueBtn = await driver.wait(
        until.elementLocated(By.xpath('//*[@id="bdheight"]/div/div/div[2]/div[6]/input[1]')),
        15000,
    )
    await continueBtn.click();
    console.log("click successfull ");
    


  } catch (err) {
    console.error("Error details:", err.message);
  } finally {
    // await driver.quit();
  }
})();
