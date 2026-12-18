# MERIDIAN MERITQUEST 2027 – Setup & Admin Guide

```
form/meritquest.html  ──POST──►  Apps Script web app  ──►  Google Sheet "Registrations"
                                                          admin ticks Verified
                                                          MeritQuest ▸ Send hall ticket
                                                          ──► PDF emailed from the Meridian address
```

| File | What it is |
|---|---|
| `form/meritquest.html` | Self-contained registration page for the MSG site |
| `apps-script/Code.gs` | Everything server-side: saving entries, admin menu, hall ticket PDF + email |

## One-time setup (about 20 minutes)

Do steps 1–5 signed in to the **Google account that will own the script** (ours).

### 1. Create the Sheet
Create a Google Sheet named **MeritQuest 2027 Registrations**.

### 2. Add the script
1. In the Sheet: **Extensions → Apps Script**.
2. Delete the sample code, paste all of `apps-script/Code.gs`.
3. At the top, set `SENDER_EMAIL` to the Meridian address hall tickets should come from.
4. Save (Ctrl+S).

### 3. Create the tabs
In the editor, choose `setup` in the function dropdown and click **Run**. Approve the permissions
(Google shows "unverified app" for your own scripts: **Advanced → Go to project**).
This creates the **Registrations** and **Settings** tabs. Reload the Sheet and a **MeritQuest** menu appears.

Optional: choose `runTests` and click Run. The log should say `All tests passed`.

### 4. Add the Meridian address as a "Send mail as" alias
Hall tickets are sent from the Meridian address through our Gmail account.

1. Open Gmail (same account) → ⚙ **See all settings → Accounts and Import → Send mail as → Add another email address**.
2. Name: `Meridian MeritQuest 2027`, Email: the Meridian address. Keep **Treat as an alias** ticked.
3. Gmail asks for an SMTP server. If Meridian uses Google Workspace:
   - SMTP server `smtp.gmail.com`, port `587`, TLS
   - Username: the Meridian address
   - Password: an **App Password** for the Meridian account. Meridian IT creates it at
     myaccount.google.com → Security → App passwords (needs 2-Step Verification on that account).
4. Gmail emails a confirmation code to the Meridian inbox. Someone at Meridian reads it out or clicks the link.
5. The Meridian address now appears under "Send mail as". The script checks this before sending.

### 5. Publish the web app
1. In the Apps Script editor: **Deploy → New deployment → ⚙ → Web app**.
2. Execute as: **Me**. Who has access: **Anyone**.
3. Deploy and copy the **Web app URL** (ends in `/exec`).
4. Paste it into `form/meritquest.html` in place of `PASTE_WEB_APP_URL_HERE`.

After any later code change: **Deploy → Manage deployments → ✎ → Version: New version → Deploy**. The URL stays the same.

### 6. Put the form on meridianschool.in
Upload `form/meritquest.html` to the site's web root as **`meritquest/index.html`**.
It will then be at **https://meridianschool.in/meritquest/**.
It's the only file: the CSS and JS are inside it, the font comes from Google Fonts, and the logo
loads from `meridianschool.in/Images/logo.png`.

### 7. Share the Sheet with admissions staff
**Share → add their emails as Editor.** They don't need access to the script.

### 8. Test end to end
Submit the form once using your own email as the parent email, then follow the admin steps below.
Delete the test row afterwards. Registration and ticket numbers keep counting up, which is fine.

## Admin guide (for Meridian staff)

**New entries** arrive in the **Registrations** tab. If `Duplicate?` says **Yes**, that student's
phone number has registered before. Check it, and delete one of the rows if needed.

**Before sending any hall tickets** (once), fill in the **Settings** tab: Exam Date, Reporting Time,
Exam Time, Venue. Instructions can be edited too, one per line. Hall tickets can't be sent until these are filled in.

**To send hall tickets**
1. Check the student's details. Fix any typo directly in the cell.
2. Tick **Verified**.
3. Select the row, or several rows (Ctrl+click the row numbers).
4. **MeritQuest ▸ Send hall ticket to selected rows.**
5. A summary shows what was sent. `Hall Ticket No` and `Ticket Sent At` fill in automatically.

**To resend** (lost email, or the email address was corrected): select the row and send again. You will be
asked to confirm. The hall ticket number stays the same.

Rows that aren't ticked **Verified** are skipped.

## Limits worth knowing
- **Daily email limit:** about 100 per day on a free @gmail.com owner account, about 1,500 on Google Workspace.
  The menu refuses to send if the selection is over today's remaining limit. Send in batches if needed.
- The web app takes 1–3 seconds per submission. That's normal for Apps Script.
- Exam details are the same for everyone. Per-campus venues would need a Venue column per row.
