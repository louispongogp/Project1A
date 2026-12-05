# EASTERN-TAMA-VOLTA ICT ASSERT-HUB

A responsive browser prototype for an ICT asset register and its administration panel.

## Run it

Open `index.html` in a modern browser. The starter inventory and member records are saved in that browser's local storage; use the browser's site-data controls to reset the demo.

The app opens on a sign-in screen styled to match the dashboard; the public sign-up page uses the same theme. Email/password sign-in, password recovery, and Google sign-in are placeholders until Supabase Auth is connected; choose **Preview demo workspace** to enter the local demo. **Sign out** returns to the sign-in screen. Sign-up requests remain local to the current browser.

On the Windows computer being registered, run `tools/collect-system-info.ps1` to write the computer name, BIOS serial number, and domain/computer name to `%TEMP%\ict-asset-system-info.json`. In the asset form, choose **Import from this computer** and select that file; the computer name fills Asset name and Domain / machine name, and the BIOS serial fills Serial number. These values remain editable, and the helper sends no data over the network. If your organisation restricts PowerShell, use manual entry or ask your IT administrator.

The **Categories** management page is available only to administrators. Administrators can create and rename categories, or hide and unhide them; categories are never deleted. Category creation, renaming, hiding, and unhiding are recorded in an admin-visible audit trail with the actor and timestamp. The demo keeps this history in browser local storage; it is not tamper-proof, does not include changes made before the audit feature was added, and is not shared across browsers. Production audit history should be written and protected server-side. Hidden categories are omitted from new asset entry, while existing assets keep their category. Active categories remain available to authorized asset-entry forms. All signed-in roles can view offices within their access scope. Administrators can add offices and create departments and districts under a region from **User & access**. These catalog options are saved in the current browser's local storage and are not shared across browsers until the app is connected to Supabase. Selecting **Prepaid-Vendors** in asset entry switches to vending-station fields, including a multi-select metering-system checklist. Selecting **Network infrastructure** shows device type (Switch, Hex, Poe-Switch, or a custom type), manufacturer, serial number, picture upload, and port count. Pictures are compressed and stored in this browser only (JPEG, PNG, or WebP; up to 5 MB per source image), with an overall image-data limit to protect local storage. Purchase Date has been removed from asset entry and CSV export; existing saved values and the database column are preserved.

## Supabase database

The 11 SQL files under `supabase/migrations/` were applied in timestamp order to the selected Supabase project on 2026-12-05. Do not rerun them against that project. They create the profiles and assets tables, sign-up fields, helper functions, region/district validation, row-level security policies, and Prepaid-Vendors and Network infrastructure fields. The prepaid-vendor migration allows assets without a serial number and stores metering systems, GPS, owner, telephone, and VPN details. The network-infrastructure migration adds device type, manufacturer, picture URL, and port count columns. New Supabase Auth profiles are inactive by default and cannot access assets until an administrator approves them. The approval migration deactivates existing profiles when applied; this project had no Auth users at migration time. ICT Support users can be assigned up to two districts; the database migration enforces that limit. Fill in region and district assignments for existing assets before assigning support roles; unassigned records are not visible to scoped support accounts.

Do not put a database password or a `service_role` key in this browser app. The current app still uses local storage and demo identities; applying the migration does not connect the interface to Supabase. These migrations also do not yet provide database-backed dynamic catalogs or category audit history, and the asset category remains an enum. A production connection and the requested browser-data import require additional integration and schema work.

After creating your administrator account through Supabase Auth, replace `admin@example.com` below with its email, then activate and promote that profile from the SQL Editor:

```sql
update public.profiles
set role = 'Administrator',
    is_active = true
where id = (
  select id from auth.users where email = 'admin@example.com'
);
```

## Web hosting

The static files can be deployed to Vercel by importing this project from a Git repository; Vercel will serve `index.html` from the project root and apply the headers in `vercel.json`. This only hosts the current demo: its users, assets, catalogs, and category audit history still live in each browser's local storage. Do not enter production records or treat the hosted demo as connected to Supabase until Supabase Auth and database persistence have been implemented and verified. Existing browser data must be explicitly imported after that integration; it will not follow the app to a new domain automatically.

The workspace is not currently a Git repository. To deploy, first create a private Git repository and push the project files, then import that repository in Vercel. Keep database passwords and Supabase `service_role` keys out of Git and out of browser code. Use only a Supabase publishable/anon key in a browser client, with row-level security enabled.

Subsequent requests should be reviewed by an administrator. Grant the appropriate role and activate only after verifying the staff ID:

```sql
update public.profiles
set role = 'Viewer',
    is_active = true
where id = (
  select id from auth.users where email = 'staff-email@example.com'
);
```

## Included

- Asset overview with status totals, category breakdown, recent inventory, role-scoped actions, and read-only asset detail views.
- Searchable and filterable asset register with imported or manually entered serial numbers and optional domain/machine names, network device details and picture previews, add, edit, remove, and CSV export, including the Child and Children Asset category.
- Regional and district asset reports, scoped by role and assigned location.
- Administrator panel for workspace members and role assignment.
- Staff sign-up request form for first name, last name, email, phone number, region, up to two districts, and staff ID, with administrator approval.
- Demo role switcher with Administrator, ICT Support, Regional ICT Support, and Viewer examples.

## Demo access roles

- **Administrator** — full inventory access and user/role administration.
- **ICT Support** — add and edit inventory records in up to two assigned districts.
- **Regional ICT Support** — add and edit inventory records across the assigned region.
- **Viewer** — read-only inventory access.

Administrators can view reports for all regions. ICT Support sees reports and assets only within its assigned districts, while Regional ICT Support is limited to its assigned region. The role switcher, sign-up requests, and approvals in the current interface are demonstrations stored in local storage, not real authentication or Supabase writes. Browser-side role checks can be bypassed or modified. Do not enter real staff information until the app has been connected to Supabase Auth and its server-enforced policies.
