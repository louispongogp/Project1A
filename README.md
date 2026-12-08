# EASTERN-TEMA-VOLTA ICT ASSET-HUB

A responsive ICT asset register with Supabase authentication and row-level access controls.

## Run it

Install dependencies with `npm install`, then run `npm run build`. The build produces a Vercel-ready site in `dist/` and refreshes the local browser bundle. Serve the site over HTTPS or localhost. Do not open `index.html` with `file://`; the PWA service worker requires a web origin.

Users sign in or request an account with Supabase Auth. New accounts have no resource access until an administrator activates the account and assigns a role. Pending and inactive users see only their access status. The browser app uses the configured Supabase publishable key; never put a `service_role` key in client code. Existing browser-local demo data is not uploaded automatically.

Overview metric cards, category rows, and activity links open the corresponding filtered asset register or user-management detail page.

On the Windows computer being registered, run `tools/collect-system-info.ps1` to write the computer name, BIOS serial number, and domain/computer name to `%TEMP%\ict-asset-system-info.json`. Selecting the **Laptop** or **Computer** category in the asset form opens the file picker. This also happens when either category is selected as the default for new assets. Select the helper's JSON file to fill in the Asset name, Serial number, and Domain / machine name fields. Browsers cannot read hardware or domain details directly, so run the helper first. Imported values remain editable, and the helper sends no data over the network. If your organisation restricts PowerShell, enter the details manually or ask your IT administrator for help.

The **Categories** management page is available to Administrators and Regional ICT Support users. They can create, rename, and delete categories. Deletion is permanent, requires confirmation, is blocked while assets use the category, and cannot remove the last category. For each category, administrators can configure which asset fields appear and are required, plus the default region and district when location fields are hidden. The Prepaid-Vendors category retains its dedicated vending-station fields. Category changes and defaults are stored in Supabase; the audit trail is administrator-only. Offices and catalog settings are shared through Supabase, with database policies enforcing access. Selecting **Prepaid-Vendors** switches to vending-station fields, including a multi-select metering-system checklist. Laptop and Printer assets capture the assigned user's full name and Staff ID separately; Printer forms omit Domain / machine name. Pictures are compressed before being stored in the asset's `additional_data` JSON field. Selecting **Network infrastructure** displays device type, manufacturer, serial number, and port count. Purchase Date and Purchase value have been removed from asset entry and CSV export; Purchase value is also removed from detail and report views. Previously stored values and database columns are preserved.

Designation is an optional asset-level field, shown by default and configurable per category. It appears after the assigned staff name in asset forms, listings, details, and CSV export. Each asset accepts one unique serial number without spaces or separators; multiple values and duplicate serials are rejected.

## Supabase database

The original migrations through `20261205009000_prepaid_vendor_assets.sql` were previously applied to the selected Supabase project. The three migrations dated `20261206` were applied to that project in timestamp order on 2026-12-06. Do not rerun them there. For a different Supabase project, review and apply them in timestamp order. They add Printer and assignee Staff ID support, grant Regional ICT Support global administrator-equivalent permissions, and add workspace persistence tables/columns and approval status. These migrations do not transfer any existing browser-local data.

The initial administrator for the selected project has been bootstrapped. For a different project, create the administrator account and apply the SQL below in the Supabase SQL Editor. Subsequent approvals and role changes are available in **User & access**. Assign regions and districts to existing assets before assigning scoped support roles; scoped support accounts cannot see assets without matching assignments.

Microsoft sign-in uses Supabase's Azure provider and requests the `email` scope. To enable it, register a web application in Microsoft Entra ID, set its redirect URI to `https://vbwhbvwsujprzvkvhotk.supabase.co/auth/v1/callback`, then enter its client ID and client secret in Supabase Authentication → Sign In / Providers → Azure. Keep the client secret in Supabase only; never commit it. The provider's supported account types determine which Microsoft accounts can sign in. First-time accounts still require administrator approval and role assignment.

Set the project URL and publishable key in `supabase-config.js`. This is a browser-visible key and is safe to expose only when row-level security is enabled and correctly configured. Never put a database password or a `service_role` key in the browser app.

After creating your administrator account through Supabase Auth, replace `admin@example.com` below with its email, then activate and promote that profile from the SQL Editor:

```sql
update public.profiles
set role = 'Administrator',
    approval_status = 'active',
    is_active = true
where id = (
  select id from auth.users where email = 'admin@example.com'
);
```

## Web hosting

Push this project to GitHub, then import the repository in Vercel. The included `vercel.json` runs `npm ci` and `npm run build`, publishes `dist/`, and applies the security headers. The responsive interface adapts to mobile, tablet, and desktop screens. The app can be installed as a Progressive Web App (PWA) when served over HTTPS or localhost. The service worker caches only the application shell; workspace resources are loaded from Supabase according to the signed-in user's policies. Existing browser data must be explicitly imported if required; it will not follow the app to a new domain automatically.

The workspace is not currently a Git repository. To deploy, first create a private Git repository and push the project files, then import that repository in Vercel. Keep database passwords and Supabase `service_role` keys out of Git and out of browser code. Use only a Supabase publishable/anon key in a browser client, with row-level security enabled.

Subsequent requests should be reviewed by an administrator. Grant the appropriate role and activate only after verifying the staff ID:

```sql
update public.profiles
set role = 'Viewer',
    approval_status = 'active',
    is_active = true
where id = (
  select id from auth.users where email = 'staff-email@example.com'
);
```

## Included

- Asset overview with status totals, category breakdown, recent inventory, role-scoped actions, and read-only asset detail views.
- Searchable and filterable asset register with category-configured fields; imported or manually entered serial numbers; optional domain/machine names; model, installation, and network-device details; image previews; and options to add, edit, or remove assets and export CSV. Includes the Child and Children Asset category. Asset details also provide role-scoped add and edit actions, with deletion available to administrators.
- **Asset-Tree** sidebar page with category, assigned-user, and list views; search by asset, staff ID, username, region, or district; and linked asset assignments showing the staff member's full name and username/email in List view. Assigned-user tree summaries show the asset names assigned to each person. Selecting an assigned asset from List view opens the tree filtered to that user's assets. Asset counts follow the signed-in user's access. Administrators can rename a category directly from its tree node. The tree and dashboard can be filtered by region, district, and asset type; the dashboard also filters by assigned user.
- Role-scoped **Check in** and **Check out** pages, in that sidebar order. Check in lists only assets with a status of Repair or Retired. Repair entries require issue details and display the automatically recorded report time. Only available assets with a resolved repair appear in Check out, with region, district, category, resolution-date range, and search filters. Check-out records include the recipient's name and phone number, plus the automatically recorded date. Recent movements are stored in this browser with the asset, staff member, action, timestamp, and recording user.
- Regional and district asset reports, scoped by role and assigned location; responsive Summary and Asset list views share region, district, and category filters, with filtered CSV export and print support.
- User and access-management panel for Administrators and Regional ICT Support, covering workspace members and role assignments.
- Staff sign-up request form for first name, last name, email, phone number, region, up to two districts, and staff ID; administrator approval is required.
- Supabase email/password sign-in, password recovery, sign-up, pending-approval status, and administrator-controlled role assignment.

## Demo access roles

- **Administrator** — full inventory access and user/role administration.
- **ICT Support** — add and edit inventory records in up to two assigned districts.
- **Regional ICT Support** — global access to all district records and the same administrative capabilities as Administrators.
- **Viewer** — read-only access to assets in assigned districts.

Administrators and Regional ICT Support have global access and full administration privileges. ICT Support and Viewer accounts see assets and offices only in their assigned district or districts within their assigned region; ICT Support can manage assets in up to two assigned districts, while Viewers are read-only. Supabase row-level security is the authority for data access; browser-side role checks only control the interface and are not a security boundary. Do not apply unreviewed migrations or upload old browser data without explicit approval.
