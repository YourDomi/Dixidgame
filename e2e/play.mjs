// Plays a whole game in real browsers: node e2e/play.mjs [url] [players] [folder for screenshots] [drinks]
import { createRequire } from "node:module";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const [url = "http://localhost:3000", count = "4", shots, drinks] = process.argv.slice(2);
const NAMES = ["Ada", "Bo", "Cleo", "Dries", "Elif", "Finn", "Gus", "Hanne"].slice(0, Number(count));
const CLUES = ["Sunday, far too early", "What my mother warned me about", "Almost home", "The quiet part", "Not again", "Second chance"];

const browser = await chromium.launch();
const problems = [];
const seats = await Promise.all(NAMES.map(async (name, i) => {
  const { defaultBrowserType: _, ...phone } = devices["iPhone 13"];
  const context = await browser.newContext(i === 1 ? { viewport: { width: 1280, height: 860 } } : { ...phone, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => problems.push(`${name}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && problems.push(`${name}: ${m.text()}`));
  return { name, page };
}));
const taken = new Set();
const shot = async (name, page) => {
  if (!shots || taken.has(name)) return;
  taken.add(name);
  await page.waitForTimeout(1900);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (wide > 0) problems.push(`${name}: page is ${wide}px too wide`);
  await page.screenshot({ path: `${shots}/${name}.png`, fullPage: /reveal|give|over|poured|water|lobby|home/.test(name) });
};
const all = (fn) => Promise.all(seats.map(fn));
const phase = (page) => page.evaluate(() => document.documentElement.dataset.phase);
const until = async (page, phases) => {
  try {
    await page.waitForFunction((p) => p.includes(document.documentElement.dataset.phase), phases, { timeout: 20000 });
  } catch {
    const said = await page.locator(".toast").allTextContents();
    throw new Error(`round ${round + 1}: waited for ${phases}, still at ${await phase(page)} ${said.join(" ")}`);
  }
};
let round = 0;

const [host, desk] = seats;
await host.page.goto(url);
await shot("home-phone", host.page);
await host.page.getByLabel("Your name").fill(host.name);
await host.page.getByRole("button", { name: "Start a new game" }).click();
await host.page.waitForURL(/\/g\/[A-Z]{4}$/);
const id = host.page.url().slice(-4);
console.log("game", id);
await all(async ({ name, page }, i) => {
  if (!i) return;
  if (i === 1) {
    await page.goto(url);
    await shot("home-desk", page);
    await page.getByLabel("Your name").fill(name);
    await page.getByLabel("Game id, four letters").fill(id.toLowerCase());
    await page.getByRole("button", { name: "Join", exact: true }).click();
  } else {
    await page.goto(`${url}/g/${id}`);
    await page.getByLabel("Your name").fill(name);
    if (i === 2) await shot("join-phone", page);
    await page.getByRole("button", { name: "Join the game" }).click();
  }
  await page.getByText("At the table").waitFor();
});
await host.page.getByText(`${NAMES.length} of 8`).waitFor();
await host.page.getByRole("radio", { name: "15 points" }).check();
if (drinks) await host.page.getByRole("radio", { name: "Drinking game" }).check();
await desk.page.getByText("starts the game when everybody is here").waitFor();
await shot("lobby-phone", host.page);
await shot("lobby-desk", desk.page);
if (await desk.page.getByRole("button", { name: "Start the game" }).count()) problems.push("a guest can start the game");
await host.page.getByRole("button", { name: "Start the game" }).click();

for (; round < 40; round++) {
  await all(({ page }) => until(page, ["clue"]));
  const tellers = await all(({ page }) => page.getByRole("heading", { name: "Your turn to tell" }).count());
  if (tellers.reduce((a, b) => a + b) !== 1) problems.push(`round ${round}: ${tellers} storytellers`);
  const t = seats[tellers.indexOf(1)];
  await shot("clue-waiting", seats.find((s) => s !== t).page);
  await t.page.locator(".cards .card").nth(round % 6).click();
  await t.page.getByLabel("Your clue for this card").fill(CLUES[round % CLUES.length]);
  if (t !== desk) await shot("clue-viewer-phone", t.page);
  if (t === desk) await shot("clue-viewer-desk", t.page);
  await t.page.getByRole("button", { name: "Tell it" }).click();
  if (round === 1) {
    // Back by accident, in the middle of a game: the start page brings you straight back.
    await host.page.goto(url);
    await host.page.getByText(`You are still in game ${id}`).waitFor();
    await host.page.waitForTimeout(600);
    await shot("resume-phone", host.page);
    await host.page.getByRole("link", { name: "Back to the game" }).click();
    await desk.page.locator(".wordmark").click();
    await shot("resume-desk", desk.page);
    await desk.page.getByRole("link", { name: "Back to the game" }).click();
    await until(host.page, ["play"]);
    await until(desk.page, ["play"]);
  }
  const others = seats.filter((s) => s !== t);
  await Promise.all(others.map(async ({ page }, i) => {
    await until(page, ["play"]);
    if (i === 0) await shot("play", page);
    if (NAMES.length === 3) {
      for (const n of [0, 1]) {
        await page.locator(".cards .card").nth(n).click();
        await page.getByRole("button", { name: "Pick this card" }).click();
      }
      await shot("play-two", page);
      await page.getByRole("button", { name: "Play these cards" }).click();
    } else {
      await page.locator(".cards .card").nth(i % 6).click();
      await page.getByRole("button", { name: "Play this card" }).click();
    }
  }));
  await Promise.all(others.map(async ({ page }, i) => {
    await until(page, ["vote"]);
    if (page === desk.page) await shot("vote-desk", page);
    else await shot("vote-phone", page);
    const free = page.locator(".cards .card:not(.own)");
    await free.nth((round * 7 + i * 3) % (await free.count())).click();
    await page.getByRole("button", { name: "Vote for this card" }).click();
  }));
  await all(({ page }) => until(page, ["reveal"]));
  await shot("reveal-phone", host.page);
  await shot("reveal-desk", desk.page);
  if (drinks) {
    // Everybody who fooled somebody hands out their sips.
    const poured = await all(async ({ page }, i) => {
      await page.getByRole("heading", { name: "Who drinks" }).waitFor();
      let n = 0;
      for (; n < 3 && (await page.locator(".give button").count()); n++) {
        if (!n) await shot(i === 1 ? "give-desk" : "give-phone", page);
        const text = await page.locator(".give p").innerText();
        await page.locator(".give button").nth((round + n) % (NAMES.length - 1)).click();
        await page.waitForFunction((t) => document.querySelector(".give p")?.innerText !== t, text);
      }
      return n;
    });
    if (poured.reduce((a, b) => a + b)) await shot("poured", host.page);
    if (round === 4) await shot("water-round", desk.page);
  } else if (await host.page.getByRole("heading", { name: "Who drinks" }).count()) problems.push("sips in a normal game");
  const next = host.page.getByRole("button", { name: /Next round|See who won/ });
  const last = (await next.textContent()) === "See who won";
  if (last) await shot("river-late", desk.page);
  await next.click();
  if (last) break;
}
await all(({ page }) => until(page, ["over"]));
await shot("over-phone", host.page);
await shot("over-desk", desk.page);
const scores = await all(({ page }) => page.locator(".standings").innerText());
if (new Set(scores).size !== 1) problems.push("players see different scores");
await host.page.getByRole("button", { name: "Play again" }).click();
await all(({ page }) => page.getByText("At the table").waitFor({ timeout: 20000 }));
await host.page.reload();
await host.page.getByRole("button", { name: "Start the game" }).waitFor();
await host.page.getByRole("button", { name: "Menu" }).click();
await shot("menu", host.page);
await host.page.getByRole("button", { name: "Leave the game" }).click();
await host.page.getByRole("button", { name: "Sure?" }).click();
await host.page.waitForURL(`${url}/`);
await host.page.getByRole("button", { name: "Start a new game" }).waitFor();
await host.page.waitForTimeout(800);
if (await host.page.getByText("You are still in game").count()) problems.push("the start page offers a game you left");
await Promise.any(seats.slice(1).map(({ page }) => page.getByRole("button", { name: "Start the game" }).waitFor({ timeout: 8000 })));
console.log(`${round + 1} rounds\n${scores[0]}`);
console.log(problems.length ? `PROBLEMS\n${problems.join("\n")}` : "no problems");
await browser.close();
process.exit(problems.length ? 1 : 0);
