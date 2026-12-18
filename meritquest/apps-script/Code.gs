/**
 * MERIDIAN MERITQUEST 2027 – registrations + hall tickets.
 * Paste into the Google Sheet's Extensions → Apps Script. See SETUP.md.
 */

// Must be a verified Gmail "Send mail as" alias of the account that owns this script.
const SENDER_EMAIL = 'info@meridianschool.in';
const SENDER_NAME = 'Meridian MeritQuest 2027';
const LOGO_URL = 'https://meridianschool.in/Images/logo.png?v=2.0';
const TICKET_PREFIX = 'MQ27-';
const REG_PREFIX = 'MQR-';

const REG = 'Registrations';
const SET = 'Settings';

// [form field name, sheet header, required]
const FIELDS = [
  ['studentName', 'Student Name', true],
  ['parentName', 'Parent/Guardian Name', true],
  ['studentPhone', 'Student Phone', true],
  ['parentPhone', 'Parent Phone', true],
  ['parentEmail', 'Parent Email', true],
  ['school', 'Current School', true],
  ['board', 'Current Board', true],
  ['stream', 'Preferred Stream', true],
  ['centre', 'Exam Centre', true],
  ['subjects', 'Subject Combination', false],
  ['prevExam', 'Previous Scholarship Exam', false],
  ['area', 'Area of Residence', false],
  ['heardVia', 'Heard Via', false],
];
const HEADERS = ['Reg ID', 'Submitted At', ...FIELDS.map(f => f[1]),
  'Duplicate?', 'Verified', 'Hall Ticket No', 'Ticket Sent At', 'Notes'];
const COL = Object.fromEntries(HEADERS.map((h, i) => [h, i + 1]));

// Exam centres: each gets its own "Venue - <centre>" row in Settings.
// Must match the option values in meritquest.html.
const CENTRES = {
  'Banjara Hills': 'Meridian School, 8-2-541, Road No. 7, Zahara Nagar, Banjara Hills, Hyderabad, Telangana 500034',
  'Madhapur': 'Meridian School, #11/4 & 11/5, Opp. Hitech City, 100 Feet Road, Siddhi Vinayak Nagar, Madhapur, Hyderabad, Telangana 500081',
};
const venueKey_ = centre => 'Venue - ' + centre;

// Must match the option values in meritquest.html.
const CHOICES = {
  centre: Object.keys(CENTRES),
  board: ['CBSE', 'ICSE', 'State Board', 'Other'],
  stream: ['MPC', 'BiPC', 'MEC', 'CEC', 'Other'],
  prevExam: ['Yes', 'No'],
  heardVia: ['Social Media', 'Friends / Family', 'School Reference', 'Advertisement', 'Other'],
};

const SETTINGS = [
  ['Exam Date', 'Sunday, 27 December 2026'],
  ['Reporting Time', '9:30 AM'],
  ['Exam Time', '10:00 AM to 11:30 AM'],
  ...Object.entries(CENTRES).map(([c, addr]) => [venueKey_(c), addr]),
  ['Instructions', [
    'Bring a printed copy of this hall ticket. Entry will not be allowed without it.',
    'Report at the venue by the reporting time.',
    'Bring your own pens, pencils and eraser.',
    'Mobile phones and other electronic devices are not allowed in the exam hall.',
  ].join('\n')],
];
const REQUIRED_SETTINGS = ['Exam Date', 'Reporting Time', 'Exam Time']; // + venue of each row's centre

// ---------- Form submission (web app) ----------

function doPost(e) {
  try {
    const { row, error, spam } = validate_((e && e.parameter) || {});
    if (spam) return json_({ ok: true, regId: '' }); // don't tip off bots
    if (error) return json_({ ok: false, error });

    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      const sh = sheet_(REG);
      const last = lastDataRow_(sh);
      const phones = last > 1
        ? sh.getRange(2, COL['Student Phone'], last - 1).getValues().flat().map(String)
        : [];
      const regId = REG_PREFIX + next_('reg');
      const r = last + 1;
      if (r > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 500);
      sh.getRange(r, COL['Student Phone'], 1, 2).setNumberFormat('@');
      sh.getRange(r, COL['Verified'])
        .setDataValidation(SpreadsheetApp.newDataValidation().requireCheckbox().build());
      sh.getRange(r, 1, 1, HEADERS.length).setValues([[regId, new Date(),
        ...FIELDS.map(f => safe_(row[f[0]])),
        phones.includes(row.studentPhone) ? 'Yes' : '', false, '', '', '']]);
      return json_({ ok: true, regId });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: 'Something went wrong. Please try again.' });
  }
}

function validate_(p) {
  if (p.website) return { spam: true }; // honeypot field, humans never see it
  const row = {};
  for (const [name, label, required] of FIELDS) {
    const v = String(p[name] || '').trim().slice(0, 200);
    if (required && !v) return { error: label + ' is required.' };
    row[name] = v;
  }
  for (const k of ['studentPhone', 'parentPhone']) {
    let d = row[k].replace(/\D/g, '');
    if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
    if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
    if (!/^[6-9]\d{9}$/.test(d)) return { error: 'Please enter a valid 10-digit mobile number.' };
    row[k] = d;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.parentEmail)) {
    return { error: 'Please enter a valid email address.' };
  }
  for (const [k, opts] of Object.entries(CHOICES)) {
    if (row[k] && !opts.includes(row[k])) return { error: 'Invalid option selected.' };
  }
  return { row };
}

// Stop text like "=IMPORTXML(...)" from being run as a formula in the Sheet.
function safe_(v) {
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}

// Last row with a Reg ID. getLastRow() can't be used: the Verified checkboxes
// count as filled all the way down the sheet.
function lastDataRow_(sh) {
  const ids = sh.getRange(1, 1, sh.getMaxRows()).getValues();
  let n = ids.length;
  while (n > 1 && ids[n - 1][0] === '') n--;
  return n;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// Counters live in script properties so deleting rows never reuses a number.
// Call only while holding the script lock.
function next_(key) {
  const props = PropertiesService.getScriptProperties();
  const n = Number(props.getProperty(key) || 0) + 1;
  props.setProperty(key, String(n));
  return String(n).padStart(4, '0');
}

// ---------- Sheet setup + menu ----------

function onOpen() {
  SpreadsheetApp.getUi().createMenu('MeritQuest')
    .addItem('Send hall ticket to selected rows', 'sendHallTickets')
    .addSeparator()
    .addItem('Set up sheets', 'setup')
    .addToUi();
}

function setup() {
  const ss = SpreadsheetApp.getActive();

  const reg = ss.getSheetByName(REG) || ss.insertSheet(REG, 0);
  if (lastDataRow_(reg) <= 1) { // no entries yet: safe to (re)write the header row
    reg.getRange(2, 1, reg.getMaxRows() - 1, reg.getMaxColumns()).clearDataValidations();
    reg.getRange(1, 1, 1, reg.getMaxColumns()).clear();
    reg.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  }
  reg.getRange(1, 1, 1, HEADERS.length)
    .setFontWeight('bold').setBackground('#0F172A').setFontColor('#FFFFFF');
  reg.setFrozenRows(1);
  reg.getRange(2, COL['Verified'], reg.getMaxRows() - 1)
    .setDataValidation(SpreadsheetApp.newDataValidation().requireCheckbox().build());
  reg.getRange(2, COL['Student Phone'], reg.getMaxRows() - 1, 2).setNumberFormat('@');

  const set = ss.getSheetByName(SET) || ss.insertSheet(SET);
  if (set.getLastRow() === 0) {
    set.getRange(2, 2, SETTINGS.length).setNumberFormat('@'); // keep dates/times as typed text
    set.getRange(1, 1, SETTINGS.length + 1, 2).setValues([['Setting', 'Value'], ...SETTINGS]);
    set.getRange(1, 1, 1, 2).setFontWeight('bold');
    set.setColumnWidth(1, 160).setColumnWidth(2, 520);
    set.getRange(2, 2, SETTINGS.length).setWrap(true);
  }
}

function sheet_(name) {
  const sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh) throw new Error(`Sheet "${name}" not found. Run MeritQuest → Set up sheets.`);
  return sh;
}

function settings_() {
  const sh = sheet_(SET);
  return Object.fromEntries(sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 2).getDisplayValues());
}

// ---------- Hall tickets ----------

function sendHallTickets() {
  const ui = SpreadsheetApp.getUi();
  const sh = SpreadsheetApp.getActiveSheet();
  if (sh.getName() !== REG) return ui.alert('Open the Registrations tab and select the student rows first.');

  const s = settings_();
  const missing = REQUIRED_SETTINGS.filter(k => !String(s[k] || '').trim());
  if (missing.length) return ui.alert('Fill these in the Settings tab first:\n' + missing.join(', '));

  if (!GmailApp.getAliases().includes(SENDER_EMAIL)) {
    return ui.alert(`${SENDER_EMAIL} is not a verified "Send mail as" alias of this Google account. See SETUP.md, step 4.`);
  }

  const last = lastDataRow_(sh);
  let rows = [...new Set(sh.getActiveRangeList().getRanges().flatMap(r =>
    Array.from({ length: r.getNumRows() }, (_, i) => r.getRow() + i)))]
    .filter(r => r > 1 && r <= last).sort((a, b) => a - b);
  if (!rows.length) return ui.alert('Select one or more student rows (click the row numbers).');

  const already = rows.filter(r => sh.getRange(r, COL['Ticket Sent At']).getValue());
  if (already.length) {
    const ans = ui.alert(`${already.length} selected row(s) were already sent a hall ticket. Send again to them too?`,
      ui.ButtonSet.YES_NO);
    if (ans !== ui.Button.YES) rows = rows.filter(r => !already.includes(r));
  }
  if (rows.length > MailApp.getRemainingDailyQuota()) {
    return ui.alert(`Only ${MailApp.getRemainingDailyQuota()} emails left in today's Google quota. Select fewer rows or try tomorrow.`);
  }

  const logo = logoDataUri_();
  const sent = [], skipped = [];
  for (const r of rows) {
    const range = sh.getRange(r, 1, 1, HEADERS.length);
    const values = range.getValues()[0];
    const disp = range.getDisplayValues()[0];
    const rec = Object.fromEntries(HEADERS.map((h, i) => [h, disp[i]]));
    const id = rec['Reg ID'] || `Row ${r}`;
    if (values[COL['Verified'] - 1] !== true) { skipped.push(`${id}: not ticked as Verified`); continue; }
    const venue = String(s[venueKey_(rec['Exam Centre'])] || '').trim();
    if (!venue) { skipped.push(`${id}: no "${venueKey_(rec['Exam Centre'])}" in Settings`); continue; }
    const info = { ...s, Venue: venue };

    try {
      if (!rec['Hall Ticket No']) {
        const lock = LockService.getScriptLock();
        lock.waitLock(20000);
        try {
          rec['Hall Ticket No'] = TICKET_PREFIX + next_('ticket');
          sh.getRange(r, COL['Hall Ticket No']).setValue(rec['Hall Ticket No']);
          SpreadsheetApp.flush();
        } finally { lock.releaseLock(); }
      }
      const ticket = rec['Hall Ticket No'];
      const pdf = Utilities.newBlob(ticketHtml_(rec, info, logo), 'text/html', 'ticket.html')
        .getAs('application/pdf').setName(`MeritQuest-Hall-Ticket-${ticket}.pdf`);
      GmailApp.sendEmail(rec['Parent Email'], `Hall Ticket – MERIDIAN MERITQUEST 2027 (${ticket})`,
        emailText_(rec, info), {
          from: SENDER_EMAIL, name: SENDER_NAME, replyTo: SENDER_EMAIL,
          htmlBody: emailHtml_(rec, info), attachments: [pdf],
        });
      sh.getRange(r, COL['Ticket Sent At']).setValue(new Date());
      sent.push(`${id} → ${ticket}`);
    } catch (err) {
      skipped.push(`${id}: ${err.message}`);
    }
  }

  ui.alert(`Sent: ${sent.length}\n${sent.join('\n')}` +
    (skipped.length ? `\n\nNot sent: ${skipped.length}\n${skipped.join('\n')}` : ''));
}

function logoDataUri_() {
  try {
    const b = UrlFetchApp.fetch(LOGO_URL).getBlob();
    return `data:${b.getContentType()};base64,${Utilities.base64Encode(b.getBytes())}`;
  } catch (err) {
    console.warn('Logo fetch failed', err);
    return '';
  }
}

function esc_(v) {
  return String(v).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function ticketHtml_(rec, s, logo) {
  const row = (k, v) => `<tr><th>${k}</th><td>${esc_(v)}</td></tr>`;
  const steps = String(s['Instructions'] || '').split('\n').filter(Boolean)
    .map(l => `<li>${esc_(l)}</li>`).join('');
  return `<html><head><meta charset="utf-8"><style>
    body{font-family:Arial,Helvetica,sans-serif;color:#1F2937;margin:28px;font-size:12px}
    .top{border-bottom:3px solid #C42329;padding-bottom:10px;margin-bottom:14px}
    .top img{height:56px}
    h1{font-size:20px;margin:8px 0 0;color:#0F172A}
    .sub{color:#C42329;font-weight:bold;font-size:13px;letter-spacing:1px}
    .no{background:#0F172A;color:#fff;padding:8px 12px;font-size:15px;font-weight:bold;margin:12px 0}
    table{width:100%;border-collapse:collapse;margin-bottom:14px}
    th,td{border:1px solid #CBD5E1;padding:7px 9px;text-align:left;vertical-align:top}
    th{background:#F1F5F9;width:34%;font-weight:bold}
    h2{font-size:13px;color:#0F172A;margin:14px 0 6px;text-transform:uppercase}
    ol{margin:0;padding-left:18px}li{margin-bottom:4px}
    .sign{margin-top:56px;width:100%}.sign td{border:0;border-top:1px solid #1F2937;width:30%;text-align:center;padding-top:6px}
    .sign .gap{border:0;width:5%}
  </style></head><body>
    <div class="top">
      ${logo ? `<img src="${logo}" alt="Meridian">` : ''}
      <h1>MERIDIAN MERITQUEST 2027</h1>
      <div class="sub">SCHOLARSHIP EXAMINATION · GRADE 11 · HALL TICKET</div>
    </div>
    <div class="no">Hall Ticket No: ${esc_(rec['Hall Ticket No'])}</div>
    <h2>Candidate details</h2>
    <table>
      ${row('Student Name', rec['Student Name'])}
      ${row('Parent/Guardian Name', rec['Parent/Guardian Name'])}
      ${row('Registration ID', rec['Reg ID'])}
      ${row('Current School', rec['Current School'])}
      ${row('Current Board', rec['Current Board'])}
      ${row('Preferred Stream', rec['Preferred Stream'])}
    </table>
    <h2>Examination details</h2>
    <table>
      ${row('Exam Centre', rec['Exam Centre'])}
      ${row('Exam Date', s['Exam Date'])}
      ${row('Reporting Time', s['Reporting Time'])}
      ${row('Exam Time', s['Exam Time'])}
      ${row('Venue', s['Venue'])}
    </table>
    ${steps ? `<h2>Instructions</h2><ol>${steps}</ol>` : ''}
    <table class="sign"><tr>
      <td>Candidate's Signature</td><td class="gap"></td>
      <td>Parent's Signature</td><td class="gap"></td>
      <td>Invigilator's Signature</td>
    </tr></table>
  </body></html>`;
}

function emailText_(rec, s) {
  return `Dear ${rec['Parent/Guardian Name']},

Thank you for registering ${rec['Student Name']} for MERIDIAN MERITQUEST 2027.
The hall ticket is attached. Please print it and bring it to the examination.

Hall Ticket No: ${rec['Hall Ticket No']}
Exam Centre: ${rec['Exam Centre']}
Exam Date: ${s['Exam Date']}
Exam Time: ${s['Exam Time']}
Reporting Time: ${s['Reporting Time']}
Venue: ${s['Venue']}

We wish ${rec['Student Name']} all the very best!

Admissions Team, Meridian Schools`;
}

function emailHtml_(rec, s) {
  const e = k => esc_(rec[k]);
  return `<div style="font-family:Arial,sans-serif;color:#1F2937;font-size:14px;line-height:1.5;max-width:560px">
    <div style="border-top:4px solid #C42329;padding-top:12px">
      <p>Dear ${e('Parent/Guardian Name')},</p>
      <p>Thank you for registering <b>${e('Student Name')}</b> for <b>MERIDIAN MERITQUEST 2027</b>.
      The hall ticket is attached. <b>Please print it and bring it to the examination.</b></p>
      <table style="border-collapse:collapse;margin:12px 0">
        <tr><td style="padding:4px 16px 4px 0;color:#64748B">Hall Ticket No</td><td><b>${e('Hall Ticket No')}</b></td></tr>
        <tr><td style="padding:4px 16px 4px 0;color:#64748B">Exam Centre</td><td>${e('Exam Centre')}</td></tr>
        <tr><td style="padding:4px 16px 4px 0;color:#64748B">Exam Date</td><td>${esc_(s['Exam Date'])}</td></tr>
        <tr><td style="padding:4px 16px 4px 0;color:#64748B">Exam Time</td><td>${esc_(s['Exam Time'])}</td></tr>
        <tr><td style="padding:4px 16px 4px 0;color:#64748B">Reporting Time</td><td>${esc_(s['Reporting Time'])}</td></tr>
        <tr><td style="padding:4px 16px 4px 0;color:#64748B">Venue</td><td>${esc_(s['Venue'])}</td></tr>
      </table>
      <p>We wish ${e('Student Name')} all the very best!</p>
      <p style="color:#64748B">Admissions Team, Meridian Schools</p>
    </div></div>`;
}

// ---------- Self-check: run from the editor (or locally with node) ----------

function runTests() {
  const ok = {
    studentName: 'Asha Rao', parentName: 'Ravi Rao', studentPhone: '+91 98765 43210',
    parentPhone: '09876543211', parentEmail: 'ravi@example.com', school: 'ABC School',
    board: 'CBSE', stream: 'MPC', centre: 'Madhapur',
  };
  const assert = (c, m) => { if (!c) throw new Error('FAIL: ' + m); };
  const r = validate_(ok);
  assert(r.row && r.row.studentPhone === '9876543210', '+91 prefix stripped');
  assert(r.row.parentPhone === '9876543211', 'leading 0 stripped');
  assert(validate_({ ...ok, studentPhone: '12345' }).error, 'short phone rejected');
  assert(validate_({ ...ok, parentPhone: '5876543210' }).error, 'phone must start 6-9');
  assert(validate_({ ...ok, parentEmail: 'nope' }).error, 'bad email rejected');
  assert(validate_({ ...ok, stream: 'Arts' }).error, 'unknown stream rejected');
  assert(validate_({ ...ok, centre: '' }).error, 'centre required');
  assert(validate_({ ...ok, centre: 'Uppal' }).error, 'unknown centre rejected');
  assert(SETTINGS.some(r => r[0] === venueKey_('Banjara Hills') && r[1]), 'venue row per centre');
  assert(validate_({ ...ok, studentName: '  ' }).error, 'blank required rejected');
  assert(validate_({ ...ok, website: 'spam.com' }).spam, 'honeypot caught');
  assert(validate_({ ...ok, subjects: 'x'.repeat(500) }).row.subjects.length === 200, 'length capped');
  assert(safe_('=IMPORTXML("x")') === `'=IMPORTXML("x")`, 'formula neutralised');
  assert(safe_('Hyderabad') === 'Hyderabad', 'plain text untouched');
  assert(!/<script>/.test(esc_('<script>')), 'html escaped');
  const fakeSheet = col => ({ getMaxRows: () => col.length,
    getRange: () => ({ getValues: () => col.map(v => [v]) }) });
  assert(lastDataRow_(fakeSheet(['Reg ID', 'MQR-0001', 'MQR-0002', '', ''])) === 3, 'last data row');
  assert(lastDataRow_(fakeSheet(['Reg ID', '', ''])) === 1, 'header only');
  console.log('All tests passed');
}
