# Laptop agreement signing (DocuSeal)

New starters sign the **laptop agreement** and the **acceptable use policy** on a dedicated
touchscreen/pen device (the "kiosk") when they collect their laptop. Signed copies are saved
in the inventory, uploaded to SharePoint and emailed to the member of staff.

```
Laptop page ──"Request signatures"──▶ DocuSeal submission (pre-filled)
                     │                         │
              "Send to kiosk"                  ▼
                     ▼                  Kiosk opens signing page ──▶ staff sign with pen
              Kiosk (/kiosk)                                                │
                                                                           ▼
 SharePoint ◀── inventory app ◀── webhook "submission.completed" ◀── DocuSeal
 Staff email ◀──────┘
```

## 1. Run DocuSeal

```bash
docker compose -f docker-compose.docuseal.yml up -d
```

Open `http://<server>:3001`, create the admin account, then go to **Settings > API** and copy the API key.

## 2. Build the template

1. In DocuSeal create a template and upload both Word documents (agreement + AUP) into it.
2. Add fields. In the .docx you can use text tags, for example:
   `{{Signature;type=signature}}`, `{{Date Signed;type=datenow}}`, and read-only text fields such as
   `{{Staff Name}}`, `{{Serial Number}}`. Or place the fields in the DocuSeal editor.
3. Name the signing role (default `First Party`).
4. Note the template ID (the number in the template's URL).

**Pre-filled fields.** If the template has fields with these exact names (case-insensitive), the
inventory fills them in and locks them. Any that the template does not have are simply skipped.

| Field name | Value |
|---|---|
| Staff Name | First and last name |
| Staff Email | Email address |
| Department | Department |
| Laptop Make / Laptop Model | From the inventory |
| Serial Number | Laptop serial number |
| Device Name | Laptop device name |
| Issue Date | Today's date |

The **Test DocuSeal connection** button on the Settings page lists the field names it finds in your template.

## 3. Configure the inventory app

Set `SETTINGS_ENCRYPTION_KEY` in the app's environment (see `.env.example`), restart, then sign in as an
admin and open **Settings** in the top menu.

- **DocuSeal URL (server to server)**: how the app reaches DocuSeal, e.g. `http://localhost:3001` or `http://docuseal:3000` in Docker.
- **DocuSeal URL (kiosk browser)**: how the kiosk reaches DocuSeal, e.g. `https://sign.school.local`.
- **API key**, **Template ID**, **Signer role**.
- **Webhook secret**: make up a long random string.

Every setting can alternatively come from an environment variable (listed in `.env.example`);
a value saved on the Settings page wins.

## 4. Add the webhook in DocuSeal

DocuSeal **Settings > Webhooks**:

- URL: `https://<inventory>/api/webhooks/docuseal` (shown on the Settings page)
- Event: `submission.completed`
- Secret header: name `X-Webhook-Secret`, value = the webhook secret from step 3

The app never trusts the webhook body: it only uses the submission ID and then re-reads the status and
documents from DocuSeal with the API key. Requests without the correct secret are rejected.

## 5. SharePoint and email (Microsoft 365)

Create one **Entra ID app registration** (single tenant) with a client secret, and add these **application** permissions with admin consent:

| Purpose | Permission | Notes |
|---|---|---|
| SharePoint upload | `Sites.Selected` | Then grant the app **write** on just your IT site (below) |
| Email | `Mail.Send` | Limit it to the sending mailbox (below) |

**Limit SharePoint access to one site.** Grant the app write access to the site with Graph
(`POST /sites/{site-id}/permissions` with `roles: ["write"]` and the app's client ID).

**Limit email to one mailbox.** `Mail.Send` as an application permission can send as any mailbox unless
restricted. Restrict it to a shared mailbox such as `itsupport@school.org` with an Exchange Online
application access policy or RBAC for Applications - see Microsoft's documentation.

Then on the Settings page enter the tenant ID, client ID and client secret, switch on **SharePoint** and/or **Email**, and use the test buttons.

Signed files are saved as `Surname, Firstname - YYYY-MM-DD - <document name>.pdf` in the folder you configure
(default `Laptop Agreements/{year}`). If SharePoint or email fails, the signed documents are still kept
by the inventory and the laptop page shows the error with a **Retry delivery** button.

## 6. Set up the kiosk device

1. Install the OS (e.g. Fedora with the linux-surface kernel) and create a standard user that auto-logs in.
2. On the Settings page click **Generate kiosk link**, copy it (shown once) and open it once on the kiosk.
   This stores an httpOnly cookie that authorises that browser to show agreements. Generating a new link revokes the old one.
3. Start the browser in kiosk mode at `https://<inventory>/kiosk`, for example:
   `firefox --kiosk https://<inventory>/kiosk`
4. The kiosk shows a waiting screen. When someone clicks **Request signatures (kiosk)** (or **Send to kiosk**)
   on a laptop page, the kiosk opens that person's signing page automatically, then shows a thank-you
   screen and returns to waiting.

## Day-to-day use

1. Assign the laptop to the member of staff as normal.
2. Open the laptop page > **Agreements** > **Request signatures (kiosk)**.
3. Hand over the device. When they finish, the signed PDFs appear on the laptop page and are delivered.

## Data protection notes

- Signed PDFs are stored under `uploads/agreements/<id>/` - include this folder in your backups.
- The kiosk only ever shows the one agreement that was just sent to it, not a list of names.
- Secrets are stored encrypted (AES-256-GCM) and are never sent back to the browser.
