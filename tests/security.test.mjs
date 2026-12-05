import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomInt } from 'node:crypto';
import { after, before, describe, it } from 'node:test';

const PORT = 4179;
const BASE = `http://localhost:${PORT}`;

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);

const RUN_SUBNET = `198.51.${randomInt(1, 250)}`;
const testIp = (host) => `${RUN_SUBNET}.${host}`;

let previewProc;

async function waitForServer(url, timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { headers: { 'CF-Connecting-IP': testIp(1) } });
      if (res.status < 500) return;
    } catch {
      /* server still starting */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function loginAs(email, ip) {
  const res = await fetch(`${BASE}/api/admin/login`, {
    method: 'POST',
    headers: { Origin: BASE, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
    body: JSON.stringify({ email, password: 'JalMitra@2026' }),
  });
  assert.equal(res.status, 200, `Login as ${email} should succeed`);
  const cookie = (res.headers.get('set-cookie') ?? '').split(';')[0];
  const body = await res.json();
  return { cookie, officer: body.officer };
}

describe('Jal Mitra (Vijayapura District) — End-to-End & Security Verification', () => {
  before(async () => {
    previewProc = spawn(
      process.execPath,
      ['./node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'],
      {
        cwd: process.cwd(),
        env: {
          ...process.env,
          WRANGLER_LOG_PATH: '.wrangler/logs',
          WRANGLER_SEND_METRICS: 'false',
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );

    let bootLogs = '';
    previewProc.stdout.on('data', (chunk) => {
      bootLogs += chunk.toString();
    });
    previewProc.stderr.on('data', (chunk) => {
      bootLogs += chunk.toString();
    });
    try {
      await waitForServer(`${BASE}/api/meta`);
    } catch (err) {
      throw new Error(`${err.message}\nPreview output:\n${bootLogs}`);
    }
  });

  after(() => {
    if (previewProc && !previewProc.killed) {
      previewProc.kill('SIGTERM');
    }
  });

  it('1. serves SPA routes with strict CSP and prevents /api/* HTML fallback', async () => {
    const ip = testIp(10);
    for (const route of [
      '/',
      '/report',
      '/track',
      '/status',
      '/help',
      '/portal',
      '/resident/report',
      '/resident/track',
      '/department',
      '/department/queue',
      '/department/field-workers',
      '/department/map',
      '/department/staff',
    ]) {
      const spaRes = await fetch(`${BASE}${route}`, {
        headers: { Accept: 'text/html', 'Sec-Fetch-Mode': 'navigate', 'CF-Connecting-IP': ip },
      });
      assert.equal(spaRes.status, 200, `${route} should serve SPA shell`);
      assert.match(spaRes.headers.get('content-type') ?? '', /text\/html/);
      assert.match(spaRes.headers.get('content-security-policy') ?? '', /script-src 'self'/);
      assert.equal(spaRes.headers.get('x-frame-options'), 'DENY');
    }

    const api404 = await fetch(`${BASE}/api/nonexistent`, {
      headers: { Accept: 'text/html', 'Sec-Fetch-Mode': 'navigate', 'CF-Connecting-IP': ip },
    });
    assert.equal(api404.status, 404);
    assert.match(api404.headers.get('content-type') ?? '', /application\/json/);
  });

  it('2. returns Vijayapura metadata, 13 taluk summaries, Ward 12 hotspot, and active official advisories', async () => {
    const ip = testIp(20);
    const metaRes = await fetch(`${BASE}/api/meta`, { headers: { 'CF-Connecting-IP': ip } });
    assert.equal(metaRes.status, 200);
    assert.equal(metaRes.headers.get('x-content-type-options'), 'nosniff');
    const meta = await metaRes.json();
    assert.match(meta.district.en, /Vijayapura/);

    const statusRes = await fetch(`${BASE}/api/status`, { headers: { 'CF-Connecting-IP': ip } });
    assert.equal(statusRes.status, 200);
    const status = await statusRes.json();
    assert.equal(status.taluks.length, 13, 'All 13 taluks of Vijayapura are present');
    assert.ok(
      status.alerts.some((a) => a.location_key === 'urban:vijayapura:vijayapura-cc:ward-12'),
      'Vijayapura CC Ward 12 triggers >=3 open contamination reports in 7d hotspot rule',
    );
    assert.ok(Array.isArray(status.advisories), 'Advisories array returned cleanly');
  });

  it('3. blocks CSRF, invalid ULB wards, and cross-taluk mismatches while allowing unlisted custom tandas', async () => {
    const ip = testIp(30);
    const form = new FormData();
    form.set('taluk_id', 'vijayapura');
    form.set('area_type', 'urban');
    form.set('ulb_id', 'vijayapura-cc');
    form.set('ward_no', '10');
    form.set('category', 'muddy_water');
    form.set('phone', '9845011111');

    const evilReport = await fetch(`${BASE}/api/reports`, {
      method: 'POST',
      headers: { Origin: 'https://evil-attacker.example', 'CF-Connecting-IP': ip },
      body: form,
    });
    assert.equal(evilReport.status, 403);

    // Managuli TP in Basavana Bagewadi has 16 wards — Ward 17 must be rejected!
    const badWardForm = new FormData();
    badWardForm.set('taluk_id', 'basavana-bagewadi');
    badWardForm.set('area_type', 'urban');
    badWardForm.set('ulb_id', 'managuli-tp');
    badWardForm.set('ward_no', '17');
    badWardForm.set('category', 'muddy_water');
    badWardForm.set('phone', '9845011111');
    assert.equal(
      (
        await fetch(`${BASE}/api/reports`, {
          method: 'POST',
          headers: { Origin: BASE, 'CF-Connecting-IP': ip },
          body: badWardForm,
        })
      ).status,
      400,
    );

    // Village belonging exclusively to Indi Taluk submitted under Nidagundi must fail even with custom_village=true!
    const mismatchVillage = new FormData();
    mismatchVillage.set('taluk_id', 'nidagundi');
    mismatchVillage.set('area_type', 'rural');
    mismatchVillage.set('village_name', 'Horti');
    mismatchVillage.set('custom_village', 'true');
    mismatchVillage.set('category', 'muddy_water');
    mismatchVillage.set('phone', '9845011111');
    assert.equal(
      (
        await fetch(`${BASE}/api/reports`, {
          method: 'POST',
          headers: { Origin: BASE, 'CF-Connecting-IP': ip },
          body: mismatchVillage,
        })
      ).status,
      400,
    );

    // Unlisted hamlet / tanda with custom_village=true MUST succeed!
    const tandaPhone = `9${String(randomInt(100_000_000, 999_999_999))}`;
    const customTanda = new FormData();
    customTanda.set('taluk_id', 'indi');
    customTanda.set('area_type', 'rural');
    customTanda.set('village_name', 'Banjara Tanda No. 4');
    customTanda.set('custom_village', 'true');
    customTanda.set('category', 'no_supply');
    customTanda.set('phone', tandaPhone);
    const customRes = await fetch(`${BASE}/api/reports`, {
      method: 'POST',
      headers: { Origin: BASE, 'CF-Connecting-IP': ip },
      body: customTanda,
    });
    assert.equal(customRes.status, 201);
    const { ticket_id: customTicket } = await customRes.json();
    const trackedCustom = await (
      await fetch(`${BASE}/api/track/${customTicket}`, { headers: { 'CF-Connecting-IP': ip } })
    ).json();
    assert.equal(trackedCustom.village_name, 'Banjara Tanda No. 4');
    assert.equal(trackedCustom.location_key, 'rural:indi:banjara-tanda-no-4');
  });

  it('4. rejects disguised XSS file uploads (magic-byte sniffing) and silently traps honeypot bots', async () => {
    const ip = testIp(40);
    const badForm = new FormData();
    badForm.set('taluk_id', 'muddebihal');
    badForm.set('area_type', 'urban');
    badForm.set('ulb_id', 'nalatawad-tp');
    badForm.set('ward_no', '17');
    badForm.set('category', 'muddy_water');
    badForm.set('phone', '9845022222');
    badForm.set('photo', new File(['<svg onload="alert(1)"></svg>'], 'exploit.jpg', { type: 'image/jpeg' }));

    const badRes = await fetch(`${BASE}/api/reports`, {
      method: 'POST',
      headers: { Origin: BASE, 'CF-Connecting-IP': ip },
      body: badForm,
    });
    assert.equal(badRes.status, 400);
    assert.equal((await badRes.json()).error.code, 'INVALID_PHOTO');

    const botForm = new FormData();
    botForm.set('taluk_id', 'nidagundi');
    botForm.set('area_type', 'rural');
    botForm.set('village_name', 'Alamatti');
    botForm.set('category', 'muddy_water');
    botForm.set('phone', '9845022222');
    botForm.set('website', 'https://spam.invalid');

    const botRes = await fetch(`${BASE}/api/reports`, {
      method: 'POST',
      headers: { Origin: BASE, 'CF-Connecting-IP': ip },
      body: botForm,
    });
    assert.equal(botRes.status, 201);
    const { ticket_id: fakeTicket } = await botRes.json();
    const checkFake = await fetch(`${BASE}/api/track/${fakeTicket}`, { headers: { 'CF-Connecting-IP': ip } });
    assert.equal(checkFake.status, 404);
  });

  it('5. runs full lifecycle: report (fallback GPS) -> phone recovery -> start -> progress -> resolve w/ After photo + FTK -> CSV export -> resident confirm', async () => {
    const ip = testIp(50);
    const phone = `9${String(randomInt(100_000_000, 999_999_999))}`;
    const form = new FormData();
    form.set('taluk_id', 'nidagundi');
    form.set('area_type', 'rural');
    form.set('village_name', 'Alamatti');
    form.set('category', 'sewage_mixing');
    form.set('phone', phone);
    // Include leading '=' to test CSV formula-injection neutralization!
    form.set('landmark', '=HYPERLINK("http://evil") Alamatti Colony\u0000');
    form.set('description', 'Sewage seepage noticed in morning supply.');
    form.set('photo', new File([TINY_PNG], 'proof.png', { type: 'image/png' }));

    const createRes = await fetch(`${BASE}/api/reports`, {
      method: 'POST',
      headers: { Origin: BASE, 'CF-Connecting-IP': ip },
      body: form,
    });
    assert.equal(createRes.status, 201);
    const { ticket_id: ticket } = await createRes.json();

    // Citizen mobile-number ticket recovery WITHOUT requiring taluk_id (district-wide search)
    const recoverAllRes = await fetch(`${BASE}/api/track/by-phone`, {
      method: 'POST',
      headers: { Origin: BASE, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
      body: JSON.stringify({ phone }),
    });
    assert.equal(recoverAllRes.status, 200);
    const recoveredAll = await recoverAllRes.json();
    assert.ok(recoveredAll.tickets.some((x) => x.ticket_id === ticket));
    assert.equal('phone_hash' in recoveredAll.tickets[0], false);

    // Citizen mobile-number ticket recovery WITH optional taluk_id filter
    const recoverRes = await fetch(`${BASE}/api/track/by-phone`, {
      method: 'POST',
      headers: { Origin: BASE, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
      body: JSON.stringify({ phone, taluk_id: 'nidagundi' }),
    });
    assert.equal(recoverRes.status, 200);
    const recovered = await recoverRes.json();
    assert.ok(recovered.tickets.some((x) => x.ticket_id === ticket));

    // District Executive Engineer logs in
    const { cookie } = await loginAs('pdo@jalmitra.local', ip);

    // Command Overview analytics
    const overviewRes = await fetch(`${BASE}/api/admin/overview`, {
      headers: { Cookie: cookie, 'CF-Connecting-IP': ip },
    });
    assert.equal(overviewRes.status, 200);
    const overview = await overviewRes.json();
    assert.equal(overview.by_taluk.length, 13);
    assert.ok(overview.open_total >= 1);

    // Queue search + fallback centroid pin check
    const filteredRes = await fetch(`${BASE}/api/admin/reports?q=${encodeURIComponent(ticket)}&status=open`, {
      headers: { Cookie: cookie, 'CF-Connecting-IP': ip },
    });
    assert.equal(filteredRes.status, 200);
    const filteredList = await filteredRes.json();
    const row = filteredList.items.find((r) => r.ticket_id === ticket);
    assert.ok(row, 'Ticket appears in search results');
    assert.equal(row.priority, 'critical');
    assert.equal(row.gps_exact, false, 'Report without resident GPS gets approximate taluk pin');
    assert.equal(typeof row.lat, 'number');

    // CSV export must neutralize leading '=' formula injection
    const csvRes = await fetch(`${BASE}/api/admin/reports/export.csv?q=${encodeURIComponent(ticket)}&status=open`, {
      headers: { Cookie: cookie, 'CF-Connecting-IP': ip },
    });
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.ok(csvText.includes("'=HYPERLINK"), 'Formula injection prefix must be escaped with leading apostrophe');

    const linemen = await (
      await fetch(`${BASE}/api/admin/linemen`, { headers: { Cookie: cookie, 'CF-Connecting-IP': ip } })
    ).json();
    assert.ok(linemen.length >= 13, 'Linemen seeded across all 13 taluks');
    const nidagundiLineman = linemen.find((l) => l.taluk_id === 'nidagundi') ?? linemen[0];

    // Step A: Assign & Start Work
    assert.equal(
      (
        await fetch(`${BASE}/api/admin/reports/${ticket}`, {
          method: 'PATCH',
          headers: { Origin: BASE, Cookie: cookie, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
          body: JSON.stringify({
            action: 'start',
            assignee_id: nidagundiLineman.id,
            remark: 'Dispatched Nidagundi lineman to Alamatti colony valve chamber.',
          }),
        })
      ).status,
      200,
    );

    // Step B: Mid-work progress note
    assert.equal(
      (
        await fetch(`${BASE}/api/admin/reports/${ticket}`, {
          method: 'PATCH',
          headers: { Origin: BASE, Cookie: cookie, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
          body: JSON.stringify({
            action: 'progress',
            remark: 'Excavated leaking collar joint; replacing rubber gasket now.',
          }),
        })
      ).status,
      200,
    );

    // Step C: Resolve via multipart with After resolution photo + FTK readings
    const resolveForm = new FormData();
    resolveForm.set('action', 'resolve');
    resolveForm.set('remark', 'Replaced gasket, flushed pipeline, and tested residual chlorine.');
    resolveForm.set('ftk_ph', '7.2');
    resolveForm.set('ftk_chlorine_ppm', '0.35');
    resolveForm.set('ftk_turbidity', 'clear');
    resolveForm.set('ftk_lab_sample_id', 'VJP-LAB-2026-099');
    resolveForm.set('resolution_photo', new File([TINY_PNG], 'after-fix.png', { type: 'image/png' }));

    assert.equal(
      (
        await fetch(`${BASE}/api/admin/reports/${ticket}`, {
          method: 'PATCH',
          headers: { Origin: BASE, Cookie: cookie, 'CF-Connecting-IP': ip },
          body: resolveForm,
        })
      ).status,
      200,
    );

    // Resident tracks ticket -> sees After photo URL, FTK card, and lineman contact
    const tracked = await (
      await fetch(`${BASE}/api/track/${ticket}`, { headers: { 'CF-Connecting-IP': ip } })
    ).json();
    assert.equal(tracked.status, 'resolved');
    assert.equal(tracked.ftk?.ph, 7.2);
    assert.equal(tracked.ftk?.chlorine_ppm, 0.35);
    assert.equal(tracked.ftk?.turbidity, 'clear');
    assert.equal(tracked.assigned_lineman_name, nidagundiLineman.name);
    assert.ok(tracked.resolution_photo_url);

    // Resident fetches After resolution proof photo (sandboxed CSP)
    const afterPhotoRes = await fetch(`${BASE}${tracked.resolution_photo_url}`, {
      headers: { 'CF-Connecting-IP': ip },
    });
    assert.equal(afterPhotoRes.status, 200);
    assert.equal(afterPhotoRes.headers.get('content-security-policy'), "default-src 'none'; sandbox");

    // Resident confirms the fix
    const confirmRes = await fetch(`${BASE}/api/track/${ticket}/respond`, {
      method: 'POST',
      headers: { Origin: BASE, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
      body: JSON.stringify({ phone, action: 'confirm', note: 'Clean supply restored in Alamatti.' }),
    });
    assert.equal(confirmRes.status, 200);
    assert.equal((await confirmRes.json()).status, 'confirmed');
  });

  it('6. enforces officer jurisdiction scoping (403 FORBIDDEN_JURISDICTION) + dynamic taluk filtering + worker add/remove CRUD', async () => {
    const ip = testIp(60);
    // Verify bagewadi@jalmitra.local now has dynamic district-wide access across all 13 taluks
    const { cookie: deptCookie } = await loginAs('bagewadi@jalmitra.local', ip);
    const dynQueue = await (
      await fetch(`${BASE}/api/admin/reports?taluk=vijayapura&status=all`, {
        headers: { Cookie: deptCookie, 'CF-Connecting-IP': ip },
      })
    ).json();
    assert.ok(
      dynQueue.items.length >= 1 && dynQueue.items.every((r) => r.taluk_id === 'vijayapura'),
      'Department officer can dynamically filter any taluk',
    );

    // Scoped RBAC enforcement verified via scoped-taluk@jalmitra.local
    const { cookie: bagewadiCookie, officer: bagewadiOfficer } = await loginAs('scoped-taluk@jalmitra.local', ip);
    assert.equal(bagewadiOfficer.role, 'taluk_officer');
    assert.equal(bagewadiOfficer.taluk_id, 'basavana-bagewadi');

    // Trying to query vijayapura reports returns ONLY basavana-bagewadi reports
    const scopedQueue = await (
      await fetch(`${BASE}/api/admin/reports?taluk=vijayapura&status=all`, {
        headers: { Cookie: bagewadiCookie, 'CF-Connecting-IP': ip },
      })
    ).json();
    assert.ok(
      scopedQueue.items.every((r) => r.taluk_id === 'basavana-bagewadi'),
      'Taluk officer cannot view reports from another taluk',
    );

    // Trying to read or update a Vijayapura ticket returns 403 FORBIDDEN_JURISDICTION
    const vjpTicket = 'JM-7K4Q2X';
    const crossRead = await fetch(`${BASE}/api/admin/reports/${vjpTicket}`, {
      headers: { Cookie: bagewadiCookie, 'CF-Connecting-IP': ip },
    });
    assert.equal(crossRead.status, 403);
    assert.equal((await crossRead.json()).error.code, 'FORBIDDEN_JURISDICTION');

    // Trying to publish an advisory in Vijayapura returns 403
    const crossAdv = await fetch(`${BASE}/api/admin/advisories`, {
      method: 'POST',
      headers: { Origin: BASE, Cookie: bagewadiCookie, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
      body: JSON.stringify({
        taluk_id: 'vijayapura',
        severity: 'advisory',
        title_en: 'Unauthorized cross-taluk notice',
        body_en: 'Should be blocked by server jurisdiction enforcement.',
      }),
    });
    assert.equal(crossAdv.status, 403);

    // Publishing and clearing an advisory inside Basavana Bagewadi SUCCEEDS
    const createAdv = await fetch(`${BASE}/api/admin/advisories`, {
      method: 'POST',
      headers: { Origin: BASE, Cookie: bagewadiCookie, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
      body: JSON.stringify({
        taluk_id: 'basavana-bagewadi',
        severity: 'tanker_supply',
        title_en: 'Tanker supply active for Managuli Ward 4',
        body_en: 'Two water tankers deployed from 7 AM to 6 PM during valve replacement.',
      }),
    });
    assert.equal(createAdv.status, 201);
    const createdAdv = await createAdv.json();

    const clearAdv = await fetch(`${BASE}/api/admin/advisories/${createdAdv.id}/clear`, {
      method: 'PATCH',
      headers: { Origin: BASE, Cookie: bagewadiCookie, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
      body: JSON.stringify({ clearance_note: 'Valve replacement completed and regular piped supply resumed.' }),
    });
    assert.equal(clearAdv.status, 200);
    assert.equal((await clearAdv.json()).active, false);

    // Lineman CRUD inside Basavana Bagewadi + cross-taluk blocked
    const crossLineman = await fetch(`${BASE}/api/admin/linemen`, {
      method: 'POST',
      headers: { Origin: BASE, Cookie: bagewadiCookie, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
      body: JSON.stringify({ name: 'Cross Taluk Test', phone: '9845099999', taluk_id: 'vijayapura' }),
    });
    assert.equal(crossLineman.status, 403);

    const newLinemanRes = await fetch(`${BASE}/api/admin/linemen`, {
      method: 'POST',
      headers: { Origin: BASE, Cookie: bagewadiCookie, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
      body: JSON.stringify({
        name: 'Sharanappa K',
        phone: '9845088877',
        taluk_id: 'basavana-bagewadi',
        ulb_id: 'managuli-tp',
      }),
    });
    assert.equal(newLinemanRes.status, 201);
    const newLineman = await newLinemanRes.json();

    const toggleLineman = await fetch(`${BASE}/api/admin/linemen/${newLineman.id}`, {
      method: 'PATCH',
      headers: { Origin: BASE, Cookie: bagewadiCookie, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
      body: JSON.stringify({ active: false }),
    });
    assert.equal(toggleLineman.status, 200);
    assert.equal((await toggleLineman.json()).active, false);

    // Delete / remove field worker cleanly
    const deleteLinemanRes = await fetch(`${BASE}/api/admin/linemen/${newLineman.id}`, {
      method: 'DELETE',
      headers: { Origin: BASE, Cookie: bagewadiCookie, 'CF-Connecting-IP': ip },
    });
    assert.equal(deleteLinemanRes.status, 200);

    // Submit a duplicate/invalid complaint in Basavana Bagewadi and reject it
    const spamForm = new FormData();
    spamForm.set('taluk_id', 'basavana-bagewadi');
    spamForm.set('area_type', 'urban');
    spamForm.set('ulb_id', 'managuli-tp');
    spamForm.set('ward_no', '2');
    spamForm.set('category', 'pipe_leak');
    spamForm.set('phone', `9${String(randomInt(100_000_000, 999_999_999))}`);
    const spamRes = await fetch(`${BASE}/api/reports`, {
      method: 'POST',
      headers: { Origin: BASE, 'CF-Connecting-IP': ip },
      body: spamForm,
    });
    assert.equal(spamRes.status, 201);
    const { ticket_id: spamTicket } = await spamRes.json();

    const rejectRes = await fetch(`${BASE}/api/admin/reports/${spamTicket}`, {
      method: 'PATCH',
      headers: { Origin: BASE, Cookie: bagewadiCookie, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
      body: JSON.stringify({ action: 'reject', remark: 'Duplicate of existing valve repair ticket in Ward 2.' }),
    });
    assert.equal(rejectRes.status, 200);
    const rejectedTracked = await (
      await fetch(`${BASE}/api/track/${spamTicket}`, { headers: { 'CF-Connecting-IP': ip } })
    ).json();
    assert.equal(rejectedTracked.status, 'rejected');
  });

  it('7. raises and auto-clears a hotspot alert as open contamination reports cross threshold', async () => {
    const { cookie } = await loginAs('pdo@jalmitra.local', testIp(70));
    const targetKey = 'urban:tikota:tikota-tp:ward-17';

    // Submit 3 distinct open contamination reports in Tikota TP Ward 17 (each from a distinct IP to avoid burst cap)
    const createdTickets = [];
    for (let i = 0; i < 3; i++) {
      const form = new FormData();
      form.set('taluk_id', 'tikota');
      form.set('area_type', 'urban');
      form.set('ulb_id', 'tikota-tp');
      form.set('ward_no', '17');
      form.set('category', 'muddy_water');
      form.set('phone', `9${String(randomInt(100_000_000, 999_999_999))}`);
      const res = await fetch(`${BASE}/api/reports`, {
        method: 'POST',
        headers: { Origin: BASE, 'CF-Connecting-IP': testIp(71 + i) },
        body: form,
      });
      assert.equal(res.status, 201);
      createdTickets.push((await res.json()).ticket_id);
    }

    const statusTriggered = await (
      await fetch(`${BASE}/api/status`, { headers: { 'CF-Connecting-IP': testIp(75) } })
    ).json();
    assert.ok(
      statusTriggered.alerts.some((a) => a.location_key === targetKey),
      'Tikota TP Ward 17 must trigger hotspot alert at 3 open contamination reports',
    );

    const linemen = await (
      await fetch(`${BASE}/api/admin/linemen`, { headers: { Cookie: cookie, 'CF-Connecting-IP': testIp(75) } })
    ).json();
    const tikotaLineman = linemen.find((l) => l.taluk_id === 'tikota') ?? linemen[0];

    // Resolve all 3 tickets -> hotspot must clear automatically after the first resolution (leaving 2 open)
    for (let idx = 0; idx < createdTickets.length; idx++) {
      const tId = createdTickets[idx];
      assert.equal(
        (
          await fetch(`${BASE}/api/admin/reports/${tId}`, {
            method: 'PATCH',
            headers: { Origin: BASE, Cookie: cookie, 'Content-Type': 'application/json', 'CF-Connecting-IP': testIp(76) },
            body: JSON.stringify({
              action: 'start',
              assignee_id: tikotaLineman.id,
              remark: 'Dispatched Tikota lineman to inspect Ward 17 supply line.',
            }),
          })
        ).status,
        200,
      );
      assert.equal(
        (
          await fetch(`${BASE}/api/admin/reports/${tId}`, {
            method: 'PATCH',
            headers: { Origin: BASE, Cookie: cookie, 'Content-Type': 'application/json', 'CF-Connecting-IP': testIp(76) },
            body: JSON.stringify({
              action: 'resolve',
              remark: 'Flushed Tikota Ward 17 distribution pipe and chlorinated OHT.',
            }),
          })
        ).status,
        200,
      );

      if (idx === 0) {
        const statusAfterOne = await (
          await fetch(`${BASE}/api/status`, { headers: { 'CF-Connecting-IP': testIp(77) } })
        ).json();
        assert.equal(
          statusAfterOne.alerts.some((a) => a.location_key === targetKey),
          false,
          'Hotspot alert must auto-clear as soon as open contamination count drops below 3',
        );
      }
    }
  });

  it('8. enforces Cloudflare Workers per-IP rate limiting on write bursts (429 RATE_LIMITED)', async () => {
    const burstIp = testIp(99);
    const statuses = [];
    for (let i = 0; i < 7; i++) {
      const form = new FormData();
      form.set('taluk_id', 'vijayapura');
      form.set('area_type', 'urban');
      form.set('ulb_id', 'vijayapura-cc');
      form.set('ward_no', '1');
      form.set('category', 'muddy_water');
      form.set('phone', '123');
      const res = await fetch(`${BASE}/api/reports`, {
        method: 'POST',
        headers: { Origin: BASE, 'CF-Connecting-IP': burstIp },
        body: form,
      });
      statuses.push(res.status);
    }
    assert.equal(statuses[6], 429);
  });

  it('9. enforces multi-department routing, cross-department RBAC, handoffs, escalations, and citizen tracking details', async () => {
    const ip = testIp(110);
    const phone = `9${String(randomInt(100_000_000, 999_999_999))}`;

    // A) Submit an urban sewage_mixing complaint with name, description, and photo
    const sewageForm = new FormData();
    sewageForm.set('taluk_id', 'vijayapura');
    sewageForm.set('area_type', 'urban');
    sewageForm.set('ulb_id', 'vijayapura-cc');
    sewageForm.set('ward_no', '7');
    sewageForm.set('category', 'sewage_mixing');
    sewageForm.set('reporter_name', 'Akash Chavan');
    sewageForm.set('phone', phone);
    sewageForm.set('description', 'Drainage water mixing with morning tap supply.');
    sewageForm.set('photo', new File([TINY_PNG], 'sewage.png', { type: 'image/png' }));

    const createRes = await fetch(`${BASE}/api/reports`, {
      method: 'POST',
      headers: { Origin: BASE, 'CF-Connecting-IP': ip },
      body: sewageForm,
    });
    assert.equal(createRes.status, 201);
    const createdBody = await createRes.json();
    const ticket = createdBody.ticket_id;
    assert.equal(createdBody.routing.current_dept, 'ugd_sanitation');
    assert.equal(createdBody.routing.next_dept, 'ulb_water');
    assert.deepEqual(createdBody.routing.dept_pipeline, ['ugd_sanitation', 'ulb_water', 'water_lab']);
    assert.equal(createdBody.routing.authority_tier, 2);

    // Citizen tracking returns reporter_name, masked phone (last 5 masked), photo_urls, and dept pipeline
    const tracked1 = await (
      await fetch(`${BASE}/api/track/${ticket}`, { headers: { 'CF-Connecting-IP': ip } })
    ).json();
    assert.equal(tracked1.reporter_name, 'Akash Chavan');
    assert.equal(tracked1.phone_masked, `${phone.slice(0, 5)}•••••`);
    assert.equal(tracked1.description, 'Drainage water mixing with morning tap supply.');
    assert.equal(tracked1.photo_urls.length, 1);
    assert.equal(tracked1.current_dept, 'ugd_sanitation');
    assert.equal(tracked1.next_dept, 'ulb_water');

    // Citizen photo preview endpoint serves image with sandboxed CSP
    const photoPreviewRes = await fetch(`${BASE}${tracked1.photo_urls[0]}`, {
      headers: { 'CF-Connecting-IP': ip },
    });
    assert.equal(photoPreviewRes.status, 200);
    assert.equal(photoPreviewRes.headers.get('content-security-policy'), "default-src 'none'; sandbox");

    // B) Submit a rural pipe_leak complaint -> routed exclusively to rdwsd_gp
    const ruralForm = new FormData();
    ruralForm.set('taluk_id', 'vijayapura');
    ruralForm.set('area_type', 'rural');
    ruralForm.set('village_name', 'Ainapur');
    ruralForm.set('category', 'pipe_leak');
    ruralForm.set('phone', `9${String(randomInt(100_000_000, 999_999_999))}`);
    const ruralRes = await fetch(`${BASE}/api/reports`, {
      method: 'POST',
      headers: { Origin: BASE, 'CF-Connecting-IP': testIp(111) },
      body: ruralForm,
    });
    assert.equal(ruralRes.status, 201);
    const { ticket_id: ruralTicket, routing: ruralRouting } = await ruralRes.json();
    assert.equal(ruralRouting.current_dept, 'rdwsd_gp');
    assert.equal(ruralRouting.next_dept, null);

    // C) Water Lab officer CANNOT inspect rural pipe_leak (403 FORBIDDEN_JURISDICTION),
    //    but CAN inspect the sewage_mixing complaint in their pipeline
    const { cookie: labCookie, officer: labOfficer } = await loginAs('lab@jalmitra.local', ip);
    assert.equal(labOfficer.department, 'water_lab');

    const crossDeptRead = await fetch(`${BASE}/api/admin/reports/${ruralTicket}`, {
      headers: { Cookie: labCookie, 'CF-Connecting-IP': ip },
    });
    assert.equal(crossDeptRead.status, 403);
    assert.equal((await crossDeptRead.json()).error.code, 'FORBIDDEN_JURISDICTION');

    // D) UGD officer hands off sewage_mixing -> Municipal Water -> Water Lab + escalates to Tier 3
    const { cookie: ugdCookie } = await loginAs('ugd@jalmitra.local', ip);
    const handoff1 = await fetch(`${BASE}/api/admin/reports/${ticket}`, {
      method: 'PATCH',
      headers: { Origin: BASE, Cookie: ugdCookie, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
      body: JSON.stringify({
        action: 'handoff',
        target_dept: 'ulb_water',
        remark: 'Sealed leaking sewer manhole joint; handing over to Municipal Water for pipe flushing.',
      }),
    });
    assert.equal(handoff1.status, 200);

    const { cookie: kuwsdbCookie } = await loginAs('kuwsdb@jalmitra.local', ip);
    const handoff2 = await fetch(`${BASE}/api/admin/reports/${ticket}`, {
      method: 'PATCH',
      headers: { Origin: BASE, Cookie: kuwsdbCookie, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
      body: JSON.stringify({
        action: 'handoff',
        target_dept: 'water_lab',
        remark: 'Replaced damaged potable coupler and flushed Ward 7 branch; requesting Water Lab clearance.',
      }),
    });
    assert.equal(handoff2.status, 200);

    const escalateRes = await fetch(`${BASE}/api/admin/reports/${ticket}`, {
      method: 'PATCH',
      headers: { Origin: BASE, Cookie: labCookie, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
      body: JSON.stringify({
        action: 'escalate',
        target_tier: 3,
        remark: 'Escalated to DHO & District Lab for formal bacteriological verification.',
      }),
    });
    assert.equal(escalateRes.status, 200);

    const trackedAfterHandoffs = await (
      await fetch(`${BASE}/api/track/${ticket}`, { headers: { 'CF-Connecting-IP': ip } })
    ).json();
    assert.equal(trackedAfterHandoffs.current_dept, 'water_lab');
    assert.equal(trackedAfterHandoffs.next_dept, null);
    assert.equal(trackedAfterHandoffs.authority_tier, 3);
    assert.ok(trackedAfterHandoffs.timeline.some((e) => e.event === 'handoff' && e.to_department === 'ulb_water'));
    assert.ok(trackedAfterHandoffs.timeline.some((e) => e.event === 'escalated' && e.tier === 3));

    // Overview returns by_department breakdown across all 4 Vijayapura wings
    const { cookie: districtCookie } = await loginAs('pdo@jalmitra.local', ip);
    const overview = await (
      await fetch(`${BASE}/api/admin/overview`, { headers: { Cookie: districtCookie, 'CF-Connecting-IP': ip } })
    ).json();
    assert.equal(overview.by_department.length, 4);
  });
});
