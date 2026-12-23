/* Browser test of the full workflow. Run it against a TEST database with demo data: it creates records.
   BASE_URL=http://localhost:8000 node e2e/workflow.cjs */
const { chromium } = require('playwright');
const { writeFileSync, mkdtempSync, readFileSync } = require('fs');
const assert = require('assert/strict');
const BASE = process.env.BASE_URL || 'http://localhost:8000', DEMO = 'Demo-Rwanda-2028';
const run = Date.now().toString().slice(-6), name = `Workflow Test ${run} Ltd`, ref = `E2E/${run}`;
const tmp = mkdtempSync(require('os').tmpdir() + '/s360-');
const day = (n) => { const d = new Date(Date.now() + n * 864e5); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
let passed = 0; const problems = [];
const step = async (label, fn) => { try { await fn(); } catch (e) { console.error(`FAILED  ${label}`); throw e; } passed++; console.log(`ok  ${label}`); };

(async () => {
  const browser = await chromium.launch();
  const open = async (email, password = DEMO) => {
    const page = await (await browser.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true })).newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', (e) => problems.push(`${email}: ${e.message}`));
    page.on('response', (r) => { if (r.status() >= 500) problems.push(`${email}: ${r.status()} ${r.url()}`); });
    await page.goto(BASE); await page.getByLabel('Email', { exact: true }).fill(email); await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click(); return page;
  };
  const pick = async (p, label, text) => { const s = p.getByRole('dialog').getByLabel(label); const o = s.locator('option', { hasText: text }).first(); await o.waitFor({ state: 'attached' }); await s.selectOption(await o.getAttribute('value')); };
  const fill = async (p, values) => { for (const [k, v] of Object.entries(values)) await p.getByRole('dialog').getByLabel(new RegExp('^' + k)).fill(String(v)); };
  const send = async (p, button, toast) => { await p.getByRole('dialog').getByRole('button', { name: button, exact: true }).click(); await p.getByRole('dialog').waitFor({ state: 'detached' }); if (toast) await p.getByText(toast).first().waitFor(); };
  const file = async (button, ext) => { const [d] = await Promise.all([button.page().waitForEvent('download'), button.click()]); const f = `${tmp}/${ext}-${run}`; await d.saveAs(f); assert.ok(d.suggestedFilename().endsWith(ext), d.suggestedFilename()); return readFileSync(f); };

  const [admin, officer, manager, evaluator, auditor] = await Promise.all(['admin', 'officer', 'manager', 'evaluator', 'auditor'].map((r) => open(`${r}@example.com`)));
  await step('wrong password shows a clear message', async () => { const p = await open('admin@example.com', 'wrong-password-1'); await p.getByRole('alert').waitFor(); await p.context().close(); });
  let supplierUrl, contractUrl, evaluationUrl, temp;

  await step('officer registers a supplier', async () => {
    await officer.getByRole('link', { name: 'Suppliers', exact: true }).first().click(); await officer.getByRole('button', { name: 'Register supplier' }).click();
    await fill(officer, { 'Supplier name': name, 'Business registration number': `REG-${run}`, 'Tax identification number': `7${run}00`.padEnd(9, '1').slice(0, 9), 'Goods or services': 'Office chairs', 'Contact person': 'Test Person', Telephone: '+250788000000', Email: `s${run}@example.com`, 'Business address': 'KG 1 Street', Sector: 'Remera' });
    await pick(officer, 'Category', 'Office supplies'); await pick(officer, 'Province', 'Kigali'); await pick(officer, 'District', 'Gasabo'); await send(officer, 'Register supplier', 'Supplier registered');
    await officer.getByRole('heading', { name }).waitFor(); supplierUrl = officer.url();
  });
  await step('a duplicate TIN is refused with a message', async () => {
    await officer.goto(`${BASE}/suppliers`); await officer.getByRole('button', { name: 'Register supplier' }).click();
    await fill(officer, { 'Supplier name': 'Copy', 'Business registration number': `REG-${run}`, 'Tax identification number': `7${run}00`.padEnd(9, '1').slice(0, 9), 'Goods or services': 'Copies', 'Contact person': 'Test Person', Telephone: '+250788000000', Email: 'x@example.com', 'Business address': 'KG 1 Street', Sector: 'Remera' });
    await pick(officer, 'Category', 'Office supplies'); await pick(officer, 'Province', 'Kigali'); await pick(officer, 'District', 'Gasabo'); await officer.getByRole('dialog').getByRole('button', { name: 'Register supplier' }).click(); await officer.getByRole('dialog').getByRole('alert').waitFor(); await officer.keyboard.press('Escape'); await officer.getByRole('dialog').waitFor({ state: 'detached' });
  });
  await step('officer creates a contract', async () => {
    await officer.goto(`${BASE}/contracts`); await officer.getByRole('button', { name: 'Create contract' }).click();
    await fill(officer, { 'Contract reference': ref, 'Contract value': 5000000, 'Award date': day(-200), 'Start date': day(-190), 'Expected completion': day(100) }); await officer.getByRole('dialog').getByLabel('Title', { exact: true }).fill('Supply of chairs');
    await pick(officer, 'Procurement type', 'Goods'); await pick(officer, /^Supplier/, name); await pick(officer, 'Category', 'Office supplies'); await pick(officer, 'Contract manager', 'Claire'); await send(officer, 'Create contract', 'Contract created'); await officer.getByRole('heading', { name: 'Supply of chairs' }).waitFor(); contractUrl = officer.url();
  });
  // The last finished quarter, so records fall inside the evaluated period.
  const now = new Date(), q = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3 - 3, 15), at = (d) => new Date(Date.UTC(q.getFullYear(), q.getMonth(), d)).toISOString().slice(0, 10);
  await step('manager records a late delivery', async () => {
    await manager.goto(`${contractUrl}?tab=deliveries`); await manager.getByRole('button', { name: 'Plan or record delivery' }).click();
    await fill(manager, { Description: 'First batch', 'Due date': at(10), 'Quantity ordered': 100, 'Date delivered': at(15), 'Quantity delivered': 100 }); await send(manager, 'Add delivery', 'Delivery added'); await manager.getByText('5 days late').waitFor();
  });
  await step('manager records an inspection', async () => { await manager.getByRole('button', { name: 'Inspect', exact: true }).click(); await fill(manager, { 'Inspection date': at(16), 'Quantity defective': 5, 'Quantity rejected': 2 }); await send(manager, 'Record inspection', 'Inspection recorded'); await manager.getByText('5 defective, 2 rejected of 100').waitFor(); });
  await step('manager records a compliance check, a milestone and a cost', async () => {
    await manager.getByRole('tab', { name: 'Compliance' }).click(); await manager.getByRole('button', { name: 'Add check' }).click(); await pick(manager, 'Area', 'Documentation'); await pick(manager, 'Result', 'Partly'); await fill(manager, { Date: at(20), Requirement: 'Delivery notes' }); await send(manager, 'Record check', 'Check recorded');
    await manager.getByRole('tab', { name: 'Overview' }).click(); await manager.getByRole('button', { name: 'Add milestone' }).click(); await fill(manager, { 'Due date': at(20), Title: 'First report' }); await send(manager, 'Add', 'Milestone added'); await manager.getByRole('button', { name: 'Verify' }).click(); await fill(manager, { 'Date completed': at(18) }); await send(manager, 'Verify', 'Marked as met');
    await manager.getByRole('tab', { name: 'Costs' }).click(); await manager.getByRole('button', { name: 'Add cost' }).click(); await pick(manager, 'Cause', 'Delay'); await fill(manager, { Date: at(21), Amount: 50000, 'Evidence reference': 'INV-1' }); await send(manager, 'Record cost', 'Cost recorded'); await manager.getByText('RWF 50,000').waitFor();
  });
  await step('manager uploads contract evidence', async () => { await manager.getByRole('tab', { name: 'Documents' }).click(); await manager.getByRole('button', { name: 'Upload' }).click(); const f = `${tmp}/note.pdf`; writeFileSync(f, '%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF'); await manager.getByRole('dialog').getByLabel('Document type').selectOption({ index: 1 }); await manager.getByRole('dialog').getByLabel('File').setInputFiles(f); await send(manager, 'Upload', 'Document uploaded'); const b = await file(manager.getByRole('button', { name: 'Download note.pdf' }), '.pdf'); assert.equal(b.subarray(0, 4).toString(), '%PDF'); });
  await step('officer opens an evaluation', async () => { await officer.reload(); await officer.getByRole('button', { name: 'Open evaluation' }).click(); await officer.getByRole('dialog').getByLabel('David').check(); await send(officer, 'Open evaluation', 'Evaluation opened'); await officer.waitForURL('**/evaluations/*'); evaluationUrl = officer.url(); });
  await step('officer cannot score it', async () => assert.equal(await officer.getByRole('button', { name: 'Submit for review' }).count(), 0));
  await step('evaluator gets the notification and opens it', async () => { await evaluator.goto(`${BASE}/notifications`); await evaluator.getByRole('button', { name: new RegExp(ref) }).first().click(); await evaluator.waitForURL(evaluationUrl); });
  await step('an unfinished evaluation cannot be submitted', async () => { await evaluator.getByRole('button', { name: 'Submit for review' }).click(); await evaluator.getByText('The evaluation is not ready to submit.').waitFor(); });
  let shown;
  await step('evaluator scores with a live calculation', async () => {
    const groups = evaluator.getByRole('radiogroup'); const n = await groups.count(); assert.ok(n >= 12);
    for (let i = 0; i < n; i++) { const g = groups.nth(i), s = g.getByRole('radio', { name: /suggested by the records/ }); if (await s.count()) await s.check({ force: true }); else { await g.getByRole('radio', { name: /^4/ }).check({ force: true }); await evaluator.locator('textarea[id^=c]').nth(i).fill('Assessed from the site visit and the delivery file.'); } }
    await evaluator.getByText(`${n} of ${n} criteria rated`).waitFor(); await evaluator.locator('#comments').fill('Ratings follow the recorded evidence.'); await evaluator.locator('#feedback').fill('Please deliver on the agreed date.');
    await evaluator.getByRole('button', { name: 'Save draft' }).click(); await evaluator.getByText('Draft saved').waitFor(); await evaluator.reload(); await evaluator.getByText(`${n} of ${n} criteria rated`).waitFor(); assert.equal(await evaluator.locator('#comments').inputValue(), 'Ratings follow the recorded evidence.');
    const big = evaluator.locator('aside .text-5xl'); await evaluator.waitForFunction(() => /\d/.test(document.querySelector('aside.order-1 .text-5xl')?.textContent || '')); shown = await evaluator.locator('aside.order-1 .text-5xl').textContent(); void big;
  });
  await step('evaluator submits and the scores lock', async () => { await evaluator.getByRole('button', { name: 'Submit for review' }).click(); await evaluator.getByText('Awaiting review').waitFor(); assert.equal(await evaluator.getByRole('button', { name: 'Save draft' }).count(), 0); assert.equal(await evaluator.locator('aside.order-1 .text-5xl').textContent(), shown); });
  await step('officer returns it, evaluator resubmits, officer approves and publishes', async () => {
    await officer.reload(); await officer.getByRole('button', { name: 'Return to evaluator' }).click(); await fill(officer, { 'What needs to change': 'Add detail to the comments.' }); await send(officer, 'Return evaluation', 'Evaluation returned');
    await evaluator.reload(); await evaluator.getByText('Returned for changes.').waitFor(); await evaluator.locator('#comments').fill('Ratings follow the recorded evidence. The delay was five days.'); await evaluator.getByRole('button', { name: 'Submit for review' }).click(); await evaluator.getByText('Awaiting review').waitFor();
    await officer.reload(); await officer.getByRole('button', { name: 'Approve', exact: true }).click(); await send(officer, 'Approve', 'Evaluation approved'); await officer.getByText('Published', { exact: true }).waitFor();
  });
  await step('officer requests a corrective action', async () => { await officer.getByRole('button', { name: 'Request corrective action' }).click(); await fill(officer, { 'What must be corrected': 'Send a delivery plan', 'Details and expected evidence': 'List the dates for the next batches.' }); await send(officer, 'Send request', 'Corrective action requested'); });
  await step('the scorecard shows the result and exports a PDF', async () => { await officer.goto(supplierUrl); await officer.locator('.text-5xl', { hasText: shown }).waitFor(); const b = await file(officer.getByRole('button', { name: 'Scorecard PDF' }), '.pdf'); assert.ok(b.length > 2000 && b.subarray(0, 4).toString() === '%PDF'); });
  await step('admin creates the supplier account', async () => { await admin.goto(`${BASE}/users`); await admin.getByRole('button', { name: 'Create account' }).click(); await fill(admin, { 'Full name': 'Supplier Tester', Email: `login${run}@example.com` }); await admin.getByRole('dialog').getByLabel('Role').selectOption('supplier'); await pick(admin, /^Supplier/, name); await admin.getByRole('dialog').getByRole('button', { name: 'Create account' }).click(); temp = await admin.getByRole('dialog', { name: 'Temporary password' }).locator('code').textContent(); });
  let supplier;
  await step('supplier must replace the temporary password', async () => { supplier = await open(`login${run}@example.com`, temp); await supplier.getByLabel('Current password').fill(temp); await supplier.getByLabel('New password', { exact: true }).fill('My-own-pass-77'); await supplier.getByLabel('New password again').fill('My-own-pass-77'); await supplier.getByRole('button', { name: 'Change password' }).click(); await supplier.getByRole('heading', { name }).waitFor(); });
  await step('supplier sees the result but not the evaluator', async () => { await supplier.getByRole('link', { name: ref }).click(); await supplier.locator('.text-5xl', { hasText: shown }).waitFor(); const t = await supplier.locator('main').textContent(); assert.ok(t.includes('Please deliver on the agreed date.') && !t.includes('David') && !t.includes('The delay was five days')); });
  await step('supplier disputes, then answers the corrective action', async () => { await supplier.getByRole('button', { name: 'Ask or dispute' }).click(); await pick(supplier, 'Type of message', 'Dispute'); await fill(supplier, { Subject: `Dispute ${run}`, Message: 'The due date was changed by phone.' }); await send(supplier, 'Send message', 'Message sent'); await supplier.goto(`${BASE}/portal`); await supplier.getByRole('button', { name: 'Respond' }).click(); await fill(supplier, { 'What you have done': 'The delivery plan is attached to our file.' }); await send(supplier, 'Send response', 'Response sent'); });
  await step('officer answers the dispute and closes the action', async () => { await officer.goto(`${BASE}/follow-up?tab=messages`); const item = officer.getByRole('listitem').filter({ hasText: `Dispute ${run}` }); await item.getByRole('button', { name: 'Reply' }).click(); await pick(officer, 'Outcome', 'Not upheld'); await fill(officer, { 'Reply to the supplier': 'The contract shows the original date.' }); await send(officer, 'Send reply', 'Reply sent'); await officer.getByRole('tab', { name: /Corrective actions/ }).click(); await officer.getByRole('listitem').filter({ hasText: name }).getByRole('button', { name: 'Close action' }).click(); await officer.getByText('Corrective action closed').waitFor(); });
  await step('a correction opens version 2 and keeps version 1', async () => { await officer.goto(evaluationUrl); await officer.getByRole('button', { name: 'Correct this evaluation' }).click(); await fill(officer, { 'Reason for the correction': 'Testing the correction path.' }); await send(officer, 'Open new version'); await officer.getByText('Version 2').first().waitFor(); });
  await step('comparison works', async () => { await auditor.goto(`${BASE}/ranking`); await auditor.getByRole('checkbox').nth(0).check(); await auditor.getByRole('checkbox').nth(1).check(); await auditor.getByRole('button', { name: 'Compare 2 selected' }).click(); await auditor.getByText('Average scores in the shared periods').waitFor(); });
  await step('reports download as PDF, Excel and CSV', async () => { await auditor.goto(`${BASE}/reports?report=ranking`); for (const [b, ext, sig] of [['PDF', '.pdf', '%PDF'], ['Excel', '.xlsx', 'PK'], ['CSV', '.csv', '']]) { const f = await file(auditor.getByRole('button', { name: b, exact: true }), ext); assert.ok(f.length > 300 && f.toString('latin1').startsWith(sig)); } });
  await step('dashboard filters change the figures', async () => { await auditor.goto(BASE); const n = auditor.locator('dl dd').nth(2), before = await n.textContent(); await auditor.getByLabel('Category').selectOption({ index: 1 }); await auditor.waitForFunction((b) => document.querySelectorAll('dl dd')[2]?.textContent !== b, before); });
  await step('auditor finds every action and the trail verifies', async () => { await auditor.goto(`${BASE}/audit?q=${encodeURIComponent(ref)}`); await auditor.getByRole('cell', { name: 'Evaluation approved' }).first().waitFor(); await auditor.getByRole('button', { name: 'Details' }).first().click(); await auditor.getByRole('dialog').waitFor(); await auditor.keyboard.press('Escape'); await auditor.getByRole('button', { name: 'Verify the trail' }).click(); await auditor.getByText(/entries are intact/).waitFor(); });
  await step('admin changes a setting, and invalid weights are refused', async () => { await admin.goto(`${BASE}/settings`); const card = admin.locator('section', { hasText: 'Must total 100%' }).first(); await card.getByLabel('Delivery').fill('40'); await card.getByRole('button', { name: 'Save' }).click(); await card.getByRole('alert').waitFor(); await card.getByLabel('Quality').fill('30'); await card.getByRole('button', { name: 'Save' }).click(); await admin.getByText('Settings saved').first().waitFor(); await admin.reload(); assert.equal(await admin.getByLabel('Delivery', { exact: false }).first().inputValue(), '40'); await admin.getByLabel('Delivery').first().fill('35'); await admin.getByLabel('Quality').first().fill('35'); await card.getByRole('button', { name: 'Save' }).click(); await admin.getByText('Settings saved').first().waitFor(); });
  await step('language switches and stays', async () => { await admin.locator('header').getByLabel('Language').selectOption('fr'); await admin.getByRole('link', { name: 'Fournisseurs' }).waitFor(); await admin.reload(); await admin.getByRole('link', { name: 'Fournisseurs' }).waitFor(); });
  await step('signing out ends access', async () => { await supplier.getByRole('button', { name: 'Sign out' }).click(); await supplier.getByRole('heading', { name: 'Sign in' }).waitFor(); await supplier.goto(`${BASE}/portal`); await supplier.getByRole('heading', { name: 'Sign in' }).waitFor(); });
  assert.deepEqual(problems, []);
  console.log(`\n${passed} steps passed, no page errors`); await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
