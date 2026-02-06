const { chromium } = require("playwright");
const { buildScenarios, normalizeAnswers } = require("./src/scenarios");

const DEFAULT_URL = "https://app.greenspacehealth.com/sample/inq";

function parseArgs(argv) {
  const args = { url: DEFAULT_URL, answers: "random", headless: false };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--url") args.url = argv[i + 1];
    if (token === "--answers") args.answers = argv[i + 1];
    if (token === "--headless") args.headless = true;
  }
  args.answers = normalizeAnswers(args.answers);
  return args;
}

function log(message) {
  process.stdout.write(`${message}\n`);
}

function emitPreview(buffer, note = "") {
  const payload = {
    image: buffer.toString("base64"),
    note
  };
  process.stdout.write(`__PREVIEW__${JSON.stringify(payload)}\n`);
}

async function pickOption(container, strategy) {
  const buttons = container.locator("button:visible");
  const raw = await buttons.evaluateAll((nodes) =>
    nodes.map((node) => ({
      text: (node.innerText || "").trim(),
      aria: (node.getAttribute("aria-label") || "").trim(),
      disabled: node.disabled
    }))
  );

  const candidates = raw
    .map((item, index) => ({ ...item, index }))
    .filter((item) => !item.disabled)
    .filter((item) => (item.text || item.aria).length > 0)
    .filter((item) => !/next|submit|continue|ok|back|previous|start/i.test(item.text + " " + item.aria));

  if (candidates.length === 0) return false;

  let target = candidates[0];
  if (strategy === "random") {
    target = candidates[Math.floor(Math.random() * candidates.length)];
  }

  await buttons.nth(target.index).click();
  return true;
}

async function fillText(container) {
  const input = container.locator("input[type='text']:visible, textarea:visible").first();
  if (await input.count() === 0) return false;
  await input.fill("Test response");
  return true;
}

async function clickNext(container, page) {
  const nextButton = container.locator("button:visible", { hasText: /next|submit|continue|ok|done/i }).first();
  if (await nextButton.count()) {
    await nextButton.click();
    return true;
  }
  await page.keyboard.press("Enter");
  return true;
}

async function isComplete(page) {
  const thankYou = page.locator("text=/thank you|submitted|complete/i");
  if (await thankYou.count()) return true;
  const url = page.url();
  if (/thanks|complete|submitted/i.test(url)) return true;
  return false;
}

async function runScenario(browser, scenario) {
  log(`--- ${scenario.name} ---`);
  const page = await browser.newPage();
  await page.goto(scenario.url, { waitUntil: "domcontentloaded" });
  emitPreview(await page.screenshot({ type: "jpeg", quality: 55 }), "Loaded form");

  let idleCount = 0;
  for (let step = 1; step <= 50; step += 1) {
    const question = page.locator("[data-qa='question']").first();
    const container = (await question.count()) ? question : page.locator("body");

    const answered = (await pickOption(container, scenario.strategy)) || (await fillText(container));
    if (!answered) {
      idleCount += 1;
      log(`Step ${step}: No obvious inputs found. Attempting to continue.`);
    } else {
      idleCount = 0;
      log(`Step ${step}: Answered (${scenario.strategy}).`);
    }

    await clickNext(container, page);
    await page.waitForTimeout(800);
    emitPreview(await page.screenshot({ type: "jpeg", quality: 55 }), `Step ${step}`);

    if (await isComplete(page)) {
      log("Form appears complete.");
      emitPreview(await page.screenshot({ type: "jpeg", quality: 55 }), "Form complete");
      await page.close();
      return true;
    }

    if (idleCount >= 3) {
      log("Stopping early: unable to find inputs repeatedly.");
      await page.close();
      return false;
    }
  }

  log("Stopping after 50 steps.");
  await page.close();
  return false;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const scenarios = buildScenarios(args.url, args.answers);
  log(`URL: ${args.url}`);
  log(`Answer strategy: ${args.answers}`);
  log(`Headless: ${args.headless}`);

  const browser = await chromium.launch({ headless: args.headless });
  let failures = 0;

  for (const scenario of scenarios) {
    const ok = await runScenario(browser, scenario);
    if (!ok) failures += 1;
  }

  await browser.close();
  if (failures > 0) {
    log(`${failures} scenario(s) failed.`);
    process.exit(1);
  }
  log("All scenarios passed.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
