// Browser smoke of insurance claims (DN-15): two whole claims in real Chromium, against the real front and back in mock. The firm's
// owner reports with a real file, ARCA's handler works the case and its lead decides, and the firm reads each answer. Every page it
// stops at is measured and photographed at 1440 and at 390 px. Any request to a host off this machine fails the run.
// Usage: node scripts/claims-smoke.mjs, with `npm run stack -- mock` running (from Arca-back).
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '../../Arca-back/node_modules/playwright/index.mjs';

const frontendUrl = (process.env.ARCA_FRONTEND_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
const apiUrl = (process.env.ARCA_API_URL ?? 'http://localhost:8080').replace(/\/+$/, '');
const artifactDir = process.env.ARCA_ARTIFACT_DIR ?? path.resolve('artifacts/claims');
const STEP_MS = Number(process.env.ARCA_STEP_MS ?? 30_000);
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const SIZES = [{ width: 1440, height: 1000 }, { width: 390, height: 844 }];

mkdirSync(artifactDir, { recursive: true });

const pdf = text => ({
  name: 'demand letter.pdf', mimeType: 'application/pdf',
  buffer: Buffer.from(`%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n% ${text}\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n`),
});
/** A day in New York, some days from today, as a date input takes it. */
const day = offset => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(Date.now() + offset * 86_400_000));

const problems = [];
const claims = { active: '', circumstance: '' };

async function actor(browser, name) {
  const context = await browser.newContext({ viewport: SIZES[0] });
  await context.route('**/*', route => {
    const { hostname } = new URL(route.request().url());
    if (LOCAL_HOSTS.has(hostname)) return route.continue();
    problems.push(`${name} asked ${hostname}`);
    return route.abort('blockedbyclient');
  });
  const page = await context.newPage();
  page.setDefaultTimeout(STEP_MS);
  page.on('pageerror', error => problems.push(`${name}: ${error.message}`));
  page.on('response', response => {
    if (response.url().startsWith(apiUrl) && response.status() >= 500) problems.push(`${name}: ${response.status()} ${new URL(response.url()).pathname}`);
  });
  return page;
}

let shots = 0;
/** The page as it is, at both widths. A page wider than its window scrolls sideways, which none of these may do. */
async function look(page, name) {
  shots += 1;
  for (const size of SIZES) {
    await page.setViewportSize(size);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (over > 0) problems.push(`${name} scrolls ${over}px sideways at ${size.width}px`);
    await page.screenshot({ path: path.join(artifactDir, `${String(shots).padStart(2, '0')}-${name}-${size.width}.png`), fullPage: true, animations: 'disabled' });
  }
  await page.setViewportSize(SIZES[0]);
}

const panel = page => page.getByRole('region', { name: 'Debug state' });
async function openPanel(page, at = '/app/login') {
  await page.goto(`${frontendUrl}${at}`);
  await page.getByRole('button', { name: 'State', exact: true }).click();
  await panel(page).waitFor();
}
async function signInAs(page, who, home) {
  await openPanel(page);
  await panel(page).getByRole('button', { name: `Sign in as ${who}`, exact: true }).click();
  await page.waitForURL(url => url.pathname === home);
}

const button = (page, name) => page.getByRole('button', { name, exact: true });
const tab = (page, name) => page.getByRole('tab', { name, exact: true }).click();
// A label that wraps its select has the options in its text, so those are found by their role.
const box = (page, name) =>
  page.getByLabel(name, { exact: true }).or(page.getByRole('combobox', { name, exact: true })).and(page.locator('input, textarea, select')).first();
const answer = (page, group, option) =>
  page.getByRole('group', { name: group }).or(page.getByRole('radiogroup', { name: group })).getByText(option, { exact: true }).click();
/** Presses what sends a command and waits for the API to take it. */
async function command(page, press) {
  const answered = page.waitForResponse(response => /\/admin\/claims\/[^/]+\/commands$/.test(new URL(response.url()).pathname) && response.request().method() === 'POST');
  await press();
  const response = await answered;
  if (response.status() !== 200) throw new Error(`The API answered ${response.status()}: ${await response.text()}`);
  await page.waitForTimeout(50);
}
const idOf = page => new URL(page.url()).pathname.split('/').pop();

async function fillReport(page, { demand, category }) {
  await box(page, 'When did your firm first know about it?').fill(day(-3));
  await page.getByText(category, { exact: true }).click();
  await box(page, 'What happened?').fill('A brief drafted with an AI tool cited two decisions that do not exist. The court struck it.');
  await answer(page, /Has somebody made a demand/, demand ? 'Yes' : 'No');
  await box(page, 'Company').fill('OpenAI');
  await box(page, 'System').fill('ChatGPT');
  await box(page, 'Name').fill('Olivia Owner');
  await box(page, 'Email').fill('olivia@robust.arca.example');
  await box(page, 'Phone').fill('+1 305 555 0101');
}

async function seed({ owner }) {
  await openPanel(owner, '/quote');
  await panel(owner).getByRole('button', { name: 'Reset limits' }).click();
  await panel(owner).getByText('Rate limits and in-memory data cleared').waitFor();
  await openPanel(owner);
  await panel(owner).getByRole('button', { name: 'Seed demo organization' }).click();
  await panel(owner).getByText(/is ready, with: .*underwriter/).waitFor({ timeout: 90_000 });
}

async function ownerReports({ owner: page }) {
  await signInAs(page, 'owner', '/app');
  await page.goto(`${frontendUrl}/app/coverage`);
  await page.getByRole('link', { name: 'Report an incident' }).first().waitFor();
  await look(page, 'coverage');
  await page.goto(`${frontendUrl}/app/claims`);
  await page.getByRole('link', { name: 'Report an incident' }).first().click();
  await button(page, 'Submit report').click();
  await page.getByText(/can't be submitted yet/).waitFor();
  await look(page, 'report-problems');

  await fillReport(page, { demand: true, category: 'A client says our AI-assisted work caused them harm' });
  await box(page, 'What did you receive?').selectOption({ index: 1 });
  await box(page, 'When did you receive it?').fill(day(-2));
  await button(page, 'Add a deadline').click();
  await box(page, 'Set by').selectOption({ index: 1 });
  await box(page, 'Date').fill(day(12));
  await page.locator('input[type=file]').first().setInputFiles(pdf('the demand'));
  await page.getByText('demand letter.pdf').waitFor();
  await page.waitForURL(/\/app\/claims\/[0-9a-f-]{36}$/);
  await button(page, 'Save draft').click();
  await page.getByText(/Your draft is saved/).waitFor();
  await look(page, 'report-filled');

  // The draft is all in the API: a page opened again has it whole.
  await page.reload();
  await page.getByText('demand letter.pdf').waitFor();
  if (await box(page, 'Company').inputValue() !== 'OpenAI') throw new Error('The draft lost its AI system');
  await button(page, 'Submit report').click();
  await page.getByRole('heading', { level: 1, name: /ARCA-/ }).waitFor();
  claims.active = idOf(page);
  await look(page, 'claim-submitted');

  // The link is asked for on each click and opens the file itself.
  const link = page.waitForResponse(response => /\/documents\/[^/]+(\/link)?$/.test(new URL(response.url()).pathname) && response.request().method() !== 'OPTIONS');
  await page.getByRole('button', { name: /demand letter\.pdf/ }).first().click();
  const opened = await (await link).json();
  const file = await page.request.get(opened.url);
  if (file.status() !== 200 || !(await file.body()).toString().startsWith('%PDF')) throw new Error(`The document answered ${file.status()}`);
}

async function handlerAsks({ handler: page }) {
  await signInAs(page, 'claims handler', '/app/admin/claims');
  await button(page, 'Unassigned').or(page.getByRole('radio', { name: 'Unassigned' })).first().click();
  await page.getByRole('button', { name: /^Take / }).first().waitFor();
  await look(page, 'queue');
  await page.getByRole('button', { name: /^Take / }).first().click();
  await page.waitForURL(url => url.pathname === `/app/admin/claims/${claims.active}`);
  await page.getByText('What the firm reported').waitFor();
  await look(page, 'case');

  await command(page, () => button(page, 'Confirm category').click());
  await tab(page, 'Information');
  await button(page, 'Ask the firm for information').click();
  await box(page, 'Item 1: what you ask').fill('When did the client first complain?');
  await button(page, 'Ask for something else').click();
  await box(page, 'Item 2: kind').selectOption('document');
  await box(page, 'Item 2: what you ask').fill('The order that struck the brief');
  await look(page, 'case-request');
  await command(page, () => button(page, 'Send the request').click());
}

async function memberAndOwnerAnswer({ member, owner }) {
  await signInAs(member, 'member', '/app');
  await member.goto(`${frontendUrl}/app/claims/${claims.active}`);
  await member.getByText('The order that struck the brief').waitFor();
  if (await member.getByText('two decisions that do not exist').count()) throw new Error('A member reads the report');
  await look(member, 'claim-member');

  await owner.goto(`${frontendUrl}/app/claims/${claims.active}`);
  await owner.getByRole('button', { name: /^Notifications, \d+ unread/ }).click();
  await look(owner, 'bell');
  await owner.keyboard.press('Escape');
  await owner.getByLabel('When did the client first complain?').fill('On the day after the hearing.');
  await owner.locator('input[type=file]').first().setInputFiles({ ...pdf('the order'), name: 'order.pdf' });
  await owner.getByText('order.pdf').first().waitFor();
  await look(owner, 'claim-answer');
  await button(owner, 'Send to ARCA').click();
  await owner.getByText('Send to ARCA').waitFor({ state: 'detached' });
}

/** From the coverage review to a proposal, as the handler does it. */
async function workToProposal(page, id, decision) {
  await page.goto(`${frontendUrl}/app/admin/claims/${id}`);
  await tab(page, 'Coverage & decision');
  await command(page, () => button(page, 'Start the coverage review').click());
  await answer(page, 'Was the policy in force?', 'Yes');
  await answer(page, 'Is it within the policy period?', 'Yes');
  await box(page, 'Retroactive date').selectOption({ index: 1 });
  await page.getByRole('checkbox', { name: 'AI Work Product Errors' }).check();
  await command(page, () => button(page, 'Save checks').click());
  await box(page, 'Reserve in dollars').fill('25000');
  await command(page, () => button(page, 'Set reserve').click());
  await look(page, `coverage-${decision.toLowerCase()}`);
  await command(page, () => button(page, 'Start an investigation').click());
  for (const area of await page.getByRole('form', { name: 'Investigation' }).getByRole('textbox').all()) await area.fill('Checked against the vendor log.');
  await command(page, () => button(page, 'Save investigation').click());
  await look(page, `investigation-${decision.toLowerCase()}`);
  await command(page, () => button(page, 'Send to decision').click());
  await answer(page, 'Proposed decision', decision);
  await box(page, 'Reason').fill('Internal: the filing falls in the insured work.');
  await box(page, 'Message to the firm').fill('We reviewed your claim against the policy. This is our decision and why.');
  await command(page, () => button(page, 'Propose decision').click());
}

async function leadApproves(page, id, name) {
  await page.goto(`${frontendUrl}/app/admin/claims/${id}`);
  await tab(page, 'Coverage & decision');
  await page.getByRole('button', { name: /^Approve/ }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  await look(page, `approve-${name}`);
  await command(page, () => dialog.getByRole('button', { name: /^Approve/ }).click());
}

async function acceptedAndPaid({ handler, lead, owner }) {
  await workToProposal(handler, claims.active, 'Accept');
  await signInAs(lead, 'claims lead', '/app/admin/claims');
  await leadApproves(lead, claims.active, 'accepted');

  await handler.reload();
  await tab(handler, 'Coverage & decision');
  await command(handler, () => button(handler, 'Start the response').click());
  await answer(handler, 'Does ARCA control the defense?', 'Yes');
  await box(handler, 'Counsel assigned').fill('Dana Counsel');
  await button(handler, 'Add a cost').click();
  await box(handler, 'Cost 1').fill('Defense counsel');
  await box(handler, 'Amount of cost 1 in dollars').fill('4000');
  await command(handler, () => button(handler, 'Save response').click());
  const settlement = handler.getByRole('form', { name: 'Settlement', exact: true });
  const amounts = await settlement.getByRole('textbox').all();
  for (const [index, amount] of ['10000', '4000', '0'].entries()) await amounts[index].fill(amount);
  await look(handler, 'settlement');
  await command(handler, () => button(handler, 'Agree settlement').click());
  await box(handler, 'Payee').fill('The Client LLC');
  await box(handler, 'Retention in dollars').fill('0');
  await box(handler, 'Note on the retention').fill('The policy has no retention.');
  await command(handler, () => button(handler, 'Compute payable').click());
  await box(handler, 'Outcome').fill('Settled with the client.');
  await command(handler, () => button(handler, 'Mark as resolved').click());
  await look(handler, 'case-resolved');
  await tab(handler, 'Record');
  await handler.getByRole('list', { name: 'Moves' }).waitFor();
  await look(handler, 'case-record');

  await owner.goto(`${frontendUrl}/app/claims/${claims.active}`);
  await owner.getByText('We reviewed your claim against the policy.', { exact: false }).first().waitFor();
  const shown = await owner.locator('body').innerText();
  for (const secret of ['Internal: the filing', '25,000', 'Checked against the vendor log', '@demo.arca.example handled']) {
    if (shown.includes(secret)) throw new Error(`The firm reads "${secret}"`);
  }
  await look(owner, 'claim-resolved');
}

async function circumstanceDeniedAndReviewed({ handler, lead, owner }) {
  await owner.goto(`${frontendUrl}/app/claims/new`);
  await fillReport(owner, { demand: false, category: 'Someone claims our AI treated people unfairly or with bias' });
  await owner.getByText(/logged as a potential claim/).waitFor();
  await button(owner, 'Submit report').click();
  await owner.getByRole('heading', { level: 1, name: /ARCA-/ }).waitFor();
  await owner.waitForURL(/\/app\/claims\/[0-9a-f-]{36}$/);
  claims.circumstance = idOf(owner);
  await look(owner, 'circumstance');

  await button(owner, 'Add the demand').click();
  const dialog = owner.getByRole('dialog');
  await dialog.waitFor();
  await dialog.getByRole('combobox').first().selectOption({ index: 1 });
  await dialog.locator('input[type=date]').first().fill(day(0));
  await dialog.locator('input[type=file]').setInputFiles(pdf('a later demand'));
  await dialog.getByText('demand letter.pdf').waitFor();
  await look(owner, 'convert');
  await dialog.locator('button[type=submit]').click();
  await dialog.waitFor({ state: 'detached' });

  await handler.goto(`${frontendUrl}/app/admin/claims`);
  await button(handler, 'Unassigned').or(handler.getByRole('radio', { name: 'Unassigned' })).first().click();
  await handler.getByRole('button', { name: /^Take / }).first().click();
  await handler.waitForURL(url => url.pathname === `/app/admin/claims/${claims.circumstance}`);
  await command(handler, () => button(handler, 'Confirm category').click());
  await workToProposal(handler, claims.circumstance, 'Deny');
  await leadApproves(lead, claims.circumstance, 'denied');

  await owner.goto(`${frontendUrl}/app/claims/${claims.circumstance}`);
  await look(owner, 'claim-denied');
  await owner.getByRole('button', { name: /review/i }).first().click();
  await owner.getByRole('dialog').getByRole('textbox').fill('The client complained in writing; the letter is attached to the claim.');
  await look(owner, 'ask-review');
  await owner.getByRole('dialog').locator('button[type=submit]').click();
  await owner.getByRole('dialog').waitFor({ state: 'detached' });
  await handler.goto(`${frontendUrl}/app/admin/claims/${claims.circumstance}`);
  await handler.getByText('The firm asked for a review').first().waitFor();
  await look(handler, 'case-review');
}

async function othersSeeTheirPart({ viewer, underwriter, owner, handler }) {
  await signInAs(viewer, 'viewer', '/app');
  await viewer.goto(`${frontendUrl}/app/claims`);
  await viewer.getByRole('link', { name: /ARCA-/ }).first().waitFor();
  await look(viewer, 'list-viewer');
  await viewer.goto(`${frontendUrl}/app/claims/${claims.active}`);
  await viewer.getByRole('heading', { level: 1, name: /ARCA-/ }).waitFor();
  if (await viewer.getByText('We reviewed your claim').count()) throw new Error('A viewer reads the decision');
  await look(viewer, 'claim-viewer');
  await signInAs(underwriter, 'underwriter', '/app/admin/claims');
  await underwriter.getByText(/14,000/).first().waitFor();
  await look(underwriter, 'exposure');
  await owner.goto(`${frontendUrl}/app/claims`);
  await owner.getByRole('link', { name: /ARCA-/ }).first().waitFor();
  await look(owner, 'list');
  await owner.goto(`${frontendUrl}/app/settings`);
  await owner.getByText(/claim/i).first().waitFor();
  await look(owner, 'settings');
  await handler.goto(`${frontendUrl}/app/admin/claims/00000000-0000-4000-8000-000000000000`);
  await handler.getByText('This claim is not yours to open').waitFor();
  await look(handler, 'not-yours');
}

const POINTS = [
  ['1 the demo organization and the claims team are seeded', seed],
  ['2 the owner reports an incident with a file, through a draft', ownerReports],
  ['3 the handler takes it and asks for information', handlerAsks],
  ['4 a member sees only what is asked, and the owner answers', memberAndOwnerAnswer],
  ['5 it is accepted, settled, computed and resolved, and the firm reads its part', acceptedAndPaid],
  ['6 a circumstance is converted, denied and sent to review', circumstanceDeniedAndReviewed],
  ['7 the viewer, the underwriter and a stranger to the case see only their part', othersSeeTheirPart],
];

const mode = await fetch(`${apiUrl}/__debug/mode`).then(response => response.json()).catch(() => null);
if (mode?.mode !== 'mock') {
  console.error(`The back at ${apiUrl} is not in mock: start \`npm run stack -- mock\` from Arca-back`);
  process.exit(1);
}
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined, headless: true });
let passed = 0;
try {
  const actors = {};
  for (const name of ['owner', 'member', 'viewer', 'handler', 'lead', 'underwriter']) actors[name] = await actor(browser, name);
  for (const [name, point] of POINTS) {
    let failure = null;
    try {
      await point(actors);
    } catch (error) {
      failure = error.message;
      for (const [who, page] of Object.entries(actors)) {
        await page.screenshot({ path: path.join(artifactDir, `failed-${name.split(' ')[0]}-${who}.png`), fullPage: true }).catch(() => {});
      }
    }
    const found = problems.splice(0);
    console.log(failure || found.length ? `FAIL ${name}: ${[failure, ...found].filter(Boolean).join(' | ')}` : `PASS ${name}`);
    if (failure) break;
    if (!found.length) passed += 1;
  }
} finally {
  await browser.close();
}
console.log(`${passed}/${POINTS.length} point(s) passed; screenshots in ${artifactDir}`);
process.exit(passed === POINTS.length ? 0 : 1);
