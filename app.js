const STORAGE_KEY = "northstar-ict-register-v1";

const initialState = {
  currentUserId: "u1",
  users: [
    { id: "u1", name: "Jordan Davis", email: "admin@example.com", department: "ICT", region: "Tema", district: "Tema", staffId: "NS-1001", role: "Administrator", status: "Active" },
    { id: "u2", name: "Maya Chen", email: "maya.chen@northstar.org", department: "ICT", region: "Eastern", district: "Koforidua", staffId: "NS-1002", role: "ICT Support", status: "Active" },
    { id: "u3", name: "Alex Morgan", email: "alex.morgan@northstar.org", department: "Finance", region: "Tema", district: "Tema", staffId: "NS-1003", role: "Viewer", status: "Active" },
    { id: "u4", name: "Sam Patel", email: "sam.patel@northstar.org", department: "People", region: "Volta", district: "Volta", staffId: "NS-1004", role: "Viewer", status: "Active" },
    { id: "u5", name: "Avery Mensah", email: "avery.mensah@northstar.org", department: "ICT", region: "Eastern", district: "Koforidua", staffId: "NS-1005", role: "Regional ICT Support", status: "Active" }
  ],
  assets: [
    { id: "AST-1048", name: "MacBook Pro 14-inch", category: "Laptop", serial: "C02XK0ABJGH5", assignee: "Maya Chen", department: "ICT", region: "Eastern", district: "Koforidua", location: "Koforidua ICT Office", status: "Assigned", purchaseDate: "2025-03-12", value: 2199 },
    { id: "AST-1047", name: "Dell Latitude 7440", category: "Laptop", serial: "DL-7440-8821", assignee: "Jordan Davis", department: "ICT", region: "Tema", district: "Tema", location: "Tema ICT Office", status: "Assigned", purchaseDate: "2025-01-21", value: 1640 },
    { id: "AST-1046", name: "iPhone 15", category: "Mobile", serial: "F2LQ902KPL", assignee: "Alex Morgan", department: "Finance", region: "Tema", district: "Tema", location: "Tema ICT Office", status: "Assigned", purchaseDate: "2024-12-05", value: 899 },
    { id: "AST-1045", name: "ThinkPad T14 Gen 4", category: "Laptop", serial: "PF4M2Q7X", assignee: "Sam Patel", department: "People", region: "Volta", district: "Volta", location: "Volta ICT Office", status: "Assigned", purchaseDate: "2024-10-19", value: 1450 },
    { id: "AST-1044", name: "LG UltraFine 27-inch", category: "Monitor", serial: "LG27U-004293", assignee: "Unassigned", department: "ICT", region: "Eastern", district: "Tafo", location: "Tafo ICT Office", status: "Available", purchaseDate: "2024-08-03", value: 520 },
    { id: "AST-1043", name: "HP EliteBook 840", category: "Laptop", serial: "5CD40193MW", assignee: "Unassigned", department: "ICT", region: "Eastern", district: "Kade", location: "Kade ICT Office", status: "Repair", purchaseDate: "2023-06-22", value: 1280 },
    { id: "AST-1042", name: "iPad Air", category: "Tablet", serial: "DMPY62K4N8", assignee: "Maya Chen", department: "ICT", region: "Eastern", district: "Koforidua", location: "Koforidua ICT Office", status: "Assigned", purchaseDate: "2024-05-14", value: 749 },
    { id: "AST-1041", name: "Cisco Desk Phone 8841", category: "Other", serial: "CP-8841-7810", assignee: "Unassigned", department: "ICT", region: "Volta", district: "Volta", location: "Volta ICT Office", status: "Available", purchaseDate: "2023-09-11", value: 290 },
    { id: "AST-1040", name: "Surface Laptop 5", category: "Laptop", serial: "038029304853", assignee: "Retired", department: "ICT", region: "Tema", district: "Tema", location: "Tema ICT Office", status: "Retired", purchaseDate: "2022-04-06", value: 1199 }
  ],
  auditLog: []
};
const regions = ["Eastern", "Volta", "Tema"];
const defaultDistrictsByRegion = {
  Eastern: [
    "Koforidua", "Regional Office", "Asesewa", "Tafo", "Begoro", "Nkawkwa",
    "Mpraeso", "Donkokrom", "New Abirem", "Kade", "Akwatia", "Asamankese",
    "Suhum", "Oda", "regional Warehouse"
  ],
  Volta: ["Volta"],
  Tema: ["Tema"]
};
let districtsByRegion = structuredClone(defaultDistrictsByRegion);
const defaultDepartments = ["ICT", "Finance", "People"];
const defaultCategories = ["Laptop", "Mobile", "Monitor", "Tablet", "Child and Children Asset", "Other"];
const defaultCategoryTypes = { prepaidVendor: "Prepaid-Vendors", networkInfrastructure: "Network infrastructure" };
const networkDeviceTypes = ["Switch", "Hex", "Poe-Switch"];
const maxNetworkPictureSourceBytes = 5 * 1024 * 1024;
const maxNetworkPictureDataUrlLength = 250000;
const maxTotalNetworkPictureChars = 1500000;
const defaultOffices = [
  { name: "Koforidua ICT Office", region: "Eastern", district: "Koforidua" },
  { name: "Tafo ICT Office", region: "Eastern", district: "Tafo" },
  { name: "Kade ICT Office", region: "Eastern", district: "Kade" },
  { name: "Tema ICT Office", region: "Tema", district: "Tema" },
  { name: "Volta ICT Office", region: "Volta", district: "Volta" }
];

const roleCapabilities = {
  Administrator: ["View all regions and reports", "Create and edit all assets", "Manage users and roles"],
  "ICT Support": ["View and update assets in up to two assigned districts", "View district reports"],
  "Regional ICT Support": ["View and update assets across assigned region", "View regional reports"],
  Viewer: ["View asset register", "Search and filter assets"]
};

let state = loadState();
let activePage = "login";
let demoAuthenticated = false;
let assetSearch = "";
let assetStatusFilter = "All statuses";
let assetCategoryFilter = "All categories";
let userSearch = "";
let toastTimer;
let signupSubmitted = false;

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.users) && Array.isArray(saved.assets)) {
      const catalogs = buildCatalogs(saved.catalogs, saved.assets, saved.users);
      districtsByRegion = catalogs.districts;
      return {
        ...saved,
        catalogs,
        auditLog: normalizeAuditLog(saved.auditLog),
        users: saved.users.map((user) => {
          const defaults = initialState.users.find((item) => item.id === user.id) || {};
          const region = user.region || defaults.region || "";
          const savedDistricts = Array.isArray(user.districts)
            ? user.districts
            : [user.district || defaults.district].filter(Boolean);
          const districts = [...new Set(savedDistricts.filter((district) => districtsByRegion[region]?.includes(district)))].slice(0, 2);
          const district = districts[0] || "";
          return {
            ...defaults,
            ...user,
            email: user.id === "u1" && user.email === "jordan.davis@northstar.org" ? defaults.email : user.email,
            region,
            district,
            districts
          };
        }),
        assets: saved.assets.map((asset) => {
          const defaults = initialState.assets.find((item) => item.id === asset.id) || {};
          const region = asset.region || defaults.region || "";
          const district = districtsByRegion[region]?.includes(asset.district)
            ? asset.district
            : defaults.district || asset.district || "";
          return {
            ...defaults,
            ...asset,
            region,
            district
          };
        })
      };
    }
  } catch (error) {
    console.warn("Could not read the saved ICT register; using the starter data.", error);
  }
  const starterState = structuredClone(initialState);
  const catalogs = buildCatalogs(null, starterState.assets, starterState.users);
  districtsByRegion = catalogs.districts;
  return { ...starterState, catalogs };
}

function buildCatalogs(savedCatalogs, assets = [], users = []) {
  const districts = Object.fromEntries(regions.map((region) => [
    region,
    uniqueCatalogValues([
      ...(defaultDistrictsByRegion[region] || []),
      ...(Array.isArray(savedCatalogs?.districts?.[region]) ? savedCatalogs.districts[region] : [])
    ])
  ]));
  const departments = uniqueCatalogValues([
    ...defaultDepartments,
    ...(Array.isArray(savedCatalogs?.departments) ? savedCatalogs.departments : []),
    ...assets.map((asset) => asset.department),
    ...users.map((user) => user.department)
  ]).filter((department) => department.toLowerCase() !== "unassigned");
  const categoryTypes = {
    prepaidVendor: typeof savedCatalogs?.categoryTypes?.prepaidVendor === "string" && savedCatalogs.categoryTypes.prepaidVendor.trim()
      ? savedCatalogs.categoryTypes.prepaidVendor.trim()
      : defaultCategoryTypes.prepaidVendor,
    networkInfrastructure: typeof savedCatalogs?.categoryTypes?.networkInfrastructure === "string" && savedCatalogs.categoryTypes.networkInfrastructure.trim()
      ? savedCatalogs.categoryTypes.networkInfrastructure.trim()
      : defaultCategoryTypes.networkInfrastructure
  };
  const categories = uniqueCatalogValues([
    ...defaultCategories,
    categoryTypes.prepaidVendor,
    categoryTypes.networkInfrastructure,
    ...(Array.isArray(savedCatalogs?.categories) ? savedCatalogs.categories : []),
    ...assets.map((asset) => asset.category)
  ]);
  const hiddenCategories = uniqueCatalogValues(Array.isArray(savedCatalogs?.hiddenCategories) ? savedCatalogs.hiddenCategories : [])
    .filter((hidden) => categories.some((category) => category.toLowerCase() === hidden.toLowerCase()));
  const officeCandidates = [
    ...defaultOffices,
    ...(Array.isArray(savedCatalogs?.offices) ? savedCatalogs.offices : []),
    ...assets.map((asset) => ({
      name: asset.location,
      region: asset.region,
      district: asset.district
    }))
  ];
  const offices = [];
  officeCandidates.forEach((office) => {
    if (typeof office?.name !== "string" || typeof office.region !== "string" || typeof office.district !== "string") return;
    const name = office.name.trim();
    const region = office.region.trim();
    const district = office.district.trim();
    if (!name || ["not specified", "unassigned"].includes(name.toLowerCase()) || !districts[region]?.includes(district)) return;
    if (!offices.some((item) => item.name.toLowerCase() === name.toLowerCase() && item.region === region && item.district === district)) {
      offices.push({ name, region, district });
    }
  });
  return { categories, hiddenCategories, categoryTypes, departments, districts, offices };
}

function uniqueCatalogValues(values) {
  const result = [];
  values.forEach((value) => {
    if (typeof value !== "string" || !value.trim()) return;
    const trimmed = value.trim();
    if (!result.some((item) => item.toLowerCase() === trimmed.toLowerCase())) result.push(trimmed);
  });
  return result;
}

function normalizeAuditLog(entries) {
  const validActions = ["Created", "Renamed", "Hidden", "Unhidden"];
  if (!Array.isArray(entries)) return [];
  return entries.filter((entry) => entry
    && entry.entityType === "Category"
    && validActions.includes(entry.action)
    && typeof entry.category === "string"
    && typeof entry.actor === "string"
    && typeof entry.role === "string"
    && typeof entry.timestamp === "string"
    && !Number.isNaN(Date.parse(entry.timestamp)))
    .map((entry) => ({
      id: typeof entry.id === "string" ? entry.id : "",
      entityType: "Category",
      action: entry.action,
      category: entry.category,
      actorId: typeof entry.actorId === "string" ? entry.actorId : "",
      previousValue: typeof entry.previousValue === "string" ? entry.previousValue : "",
      newValue: typeof entry.newValue === "string" ? entry.newValue : "",
      actor: entry.actor,
      role: entry.role,
      timestamp: entry.timestamp
    }));
}

function createCategoryAuditEntry(action, category, previousValue = "", newValue = "") {
  const actor = currentUser();
  return {
    id: `CAT-${Date.now()}-${state.auditLog.length + 1}`,
    entityType: "Category",
    action,
    category,
    actorId: actor?.id || "",
    previousValue,
    newValue,
    actor: actor?.name || "Unknown user",
    role: actor?.role || "Unknown",
    timestamp: new Date().toISOString()
  };
}

function formatAuditTimestamp(timestamp) {
  const date = new Date(timestamp);
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    console.error("Could not save the ICT register.", error);
    showToast("Changes could not be saved in this browser.", true);
    return false;
  }
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function currentUser() {
  return state.users.find((user) => user.id === state.currentUserId) || state.users[0];
}

function hasRole(...roles) {
  const user = currentUser();
  return user?.status === "Active" && roles.includes(user.role);
}

function assetInScope(asset, user = currentUser()) {
  if (!user || user.status !== "Active") return false;
  if (user.role === "Administrator" || user.role === "Viewer") return true;
  if (user.role === "ICT Support") return asset.region === user.region && userDistricts(user).includes(asset.district);
  if (user.role === "Regional ICT Support") return asset.region === user.region;
  return false;
}

function userDistricts(user) {
  if (Array.isArray(user?.districts)) return user.districts;
  return user?.district ? [user.district] : [];
}

function visibleAssets() {
  return state.assets.filter((asset) => assetInScope(asset));
}

function canManageAssets() {
  return hasRole("Administrator", "ICT Support", "Regional ICT Support");
}

function canViewReports() {
  return hasRole("Administrator", "ICT Support", "Regional ICT Support");
}

function assetScopeDescription() {
  const user = currentUser();
  if (user.role === "ICT Support") {
    const districts = userDistricts(user);
    return `${districts.join(" and ") || "No"} district${districts.length === 1 ? "" : "s"}, ${user.region} region`;
  }
  if (user.role === "Regional ICT Support") return `${user.region} region`;
  return "All regions";
}

function initials(name = "") {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("");
}

function statusClass(status) {
  return ({
    Active: "badge-active", Pending: "badge-pending", Available: "badge-available", Assigned: "badge-assigned",
    Repair: "badge-repair", Retired: "badge-retired", Administrator: "badge-admin",
    "ICT Support": "badge-support", "Regional ICT Support": "badge-support",
    Viewer: "badge-viewer", Inactive: "badge-retired"
  })[status] || "badge-retired";
}

function badge(status) {
  return `<span class="badge ${statusClass(status)}">${escapeHtml(status)}</span>`;
}

function assetIcon(category) {
  return ({ Laptop: "▣", Mobile: "▯", Tablet: "▯", Monitor: "▱", Other: "⌘", "Child and Children Asset": "◈", "Prepaid-Vendors": "⌂", "Network infrastructure": "◇" })[category] || "▣";
}

function isPrepaidVendorCategory(category) {
  if (typeof category !== "string") return false;
  const configuredName = state.catalogs.categoryTypes.prepaidVendor;
  return category.trim().toLowerCase() === configuredName.toLowerCase();
}

function isNetworkInfrastructureCategory(category) {
  if (typeof category !== "string") return false;
  const normalized = category.trim().toLowerCase().replace(/[\s_-]/g, "");
  const configuredName = state.catalogs.categoryTypes.networkInfrastructure.trim().toLowerCase().replace(/[\s_-]/g, "");
  const legacyNames = ["networkinfrastructure", "networkinfrustructure", "networkinfructures"];
  return normalized === configuredName || (legacyNames.includes(normalized)
    && state.catalogs.categories.some((name) => name.trim().toLowerCase().replace(/[\s_-]/g, "") === normalized));
}

function isCategoryHidden(category) {
  return state.catalogs.hiddenCategories.some((hidden) => hidden.toLowerCase() === category.toLowerCase());
}

function categoriesForAssetForm(asset = null) {
  return state.catalogs.categories.filter((category) => !isCategoryHidden(category)
    || category.toLowerCase() === asset?.category?.toLowerCase());
}

function assetSubtitle(asset) {
  const networkDetails = isNetworkInfrastructureCategory(asset.category)
    ? [asset.deviceType, asset.manufacturer, asset.numberOfPorts == null ? "" : `${asset.numberOfPorts} ports`].filter(Boolean).join(" · ")
    : "";
  return escapeHtml([asset.id, asset.category, networkDetails].filter(Boolean).join(" · "));
}

function formatDate(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(`${value}T12:00:00`));
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(Number(value) || 0);
}

function assetRow(asset, actions = true) {
  const canEdit = canManageAssets();
  return `<tr>
    <td><div class="asset-name-cell"><span class="asset-type-icon">${assetIcon(asset.category)}</span><div><div class="asset-title">${escapeHtml(asset.name)}</div><div class="asset-subtitle">${assetSubtitle(asset)}</div></div></div></td>
    <td>${escapeHtml(asset.serial || "—")}</td>
    <td>${escapeHtml(asset.domainName || "—")}</td>
    <td><div class="person-cell">${asset.assignee === "Unassigned" || asset.assignee === "Retired" ? "" : `<span class="mini-avatar">${initials(asset.assignee)}</span>`}<span>${escapeHtml(asset.assignee)}</span></div></td>
    <td>${escapeHtml(asset.department)}</td>
    <td>${escapeHtml(asset.region || "Unassigned")}</td>
    <td>${escapeHtml(asset.district || "Unassigned")}</td>
    <td>${badge(asset.status)}</td>
    <td>${escapeHtml(asset.location)}</td>
    ${actions ? `<td><div class="button-row">${canEdit ? `<button class="icon-button" data-action="edit-asset" data-id="${escapeHtml(asset.id)}" aria-label="Edit ${escapeHtml(asset.name)}" title="Edit asset">✎</button>` : ""}${hasRole("Administrator") ? `<button class="icon-button" data-action="delete-asset" data-id="${escapeHtml(asset.id)}" aria-label="Delete ${escapeHtml(asset.name)}" title="Delete asset">×</button>` : ""}</div></td>` : ""}
  </tr>`;
}

function overviewAssetRow(asset) {
  const canEdit = canManageAssets();
  return `<tr>
    <td><div class="asset-name-cell"><span class="asset-type-icon">${assetIcon(asset.category)}</span><div><div class="asset-title">${escapeHtml(asset.name)}</div><div class="asset-subtitle">${assetSubtitle(asset)}</div></div></div></td>
    <td>${escapeHtml(asset.serial || "—")}</td>
    <td>${escapeHtml(asset.domainName || "—")}</td>
    <td><div class="person-cell">${asset.assignee === "Unassigned" || asset.assignee === "Retired" ? "" : `<span class="mini-avatar">${initials(asset.assignee)}</span>`}<span>${escapeHtml(asset.assignee)}</span></div></td>
    <td>${badge(asset.status)}</td>
    <td><div class="button-row"><button class="text-button" data-action="view-asset" data-id="${escapeHtml(asset.id)}">View details</button>${canEdit ? `<button class="icon-button" data-action="edit-asset" data-id="${escapeHtml(asset.id)}" aria-label="Edit ${escapeHtml(asset.name)}" title="Edit asset">✎</button>` : ""}${hasRole("Administrator") ? `<button class="icon-button" data-action="delete-asset" data-id="${escapeHtml(asset.id)}" aria-label="Delete ${escapeHtml(asset.name)}" title="Delete asset">×</button>` : ""}</div></td>
  </tr>`;
}

function render() {
  const root = document.getElementById("page-content");
  document.body.classList.toggle("login-mode", !demoAuthenticated);
  if (!demoAuthenticated) {
    root.innerHTML = activePage === "signup" ? renderSignup() : renderLogin();
    const signupForm = document.getElementById("signup-form");
    const loginForm = document.getElementById("login-form");
    if (signupForm) {
      signupForm.addEventListener("submit", submitSignup);
      document.getElementById("signup-region").addEventListener("change", (event) => {
        renderDistrictCheckboxes(document.getElementById("signup-districts"), event.target.value);
      });
      renderDistrictCheckboxes(document.getElementById("signup-districts"), "");
    }
    if (loginForm) loginForm.addEventListener("submit", submitLogin);
    return;
  }
  updateUserSwitcher();
  if (activePage === "categories" && !hasRole("Administrator")) activePage = "overview";
  if (activePage === "users" && !hasRole("Administrator")) activePage = "overview";
  if (activePage === "reports" && !canViewReports()) activePage = "overview";
  document.querySelectorAll(".nav-link").forEach((link) => {
    link.classList.toggle("active", link.dataset.page === activePage);
    if (link.hasAttribute("data-admin-only")) link.hidden = !hasRole("Administrator");
    if (link.hasAttribute("data-reports-only")) link.hidden = !canViewReports();
  });
  document.getElementById("asset-nav-count").textContent = visibleAssets().length;
  document.getElementById("page-crumb").textContent = ({
    overview: "Overview",
    assets: "Asset register",
    categories: "Categories",
    offices: "Office",
    reports: "Regional reports",
    users: "User & access",
    signup: "Sign up"
  })[activePage] || "Overview";
  document.getElementById("profile-button").textContent = initials(currentUser()?.name || "User");
  root.innerHTML = activePage === "overview" ? renderOverview()
    : activePage === "assets" ? renderAssets()
      : activePage === "categories" ? renderCategories()
        : activePage === "offices" ? renderOffices()
          : activePage === "reports" ? renderReports()
            : activePage === "users" ? renderUsers()
              : renderSignup();
  const signupForm = document.getElementById("signup-form");
  if (signupForm) {
    signupForm.addEventListener("submit", submitSignup);
    document.getElementById("signup-region").addEventListener("change", (event) => {
      renderDistrictCheckboxes(document.getElementById("signup-districts"), event.target.value);
    });
    renderDistrictCheckboxes(document.getElementById("signup-districts"), "");
  }
}

function renderLogin() {
  return `<div class="login-page">
    <section class="panel login-card">
      <div class="login-brand">
        <img class="login-logo" src="assets/ecg-logo.png" alt="Electricity Company of Ghana logo">
        <div class="login-brand-copy"><strong>EASTERN-TAMA-VOLTA</strong><span>ICT ASSERT-HUB</span></div>
      </div>
      <div class="login-heading"><h1>Welcome back</h1><p>Sign in to continue to your workspace.</p></div>
      <form id="login-form" class="login-form">
        <div class="field"><label for="login-email">Email</label><input id="login-email" name="email" type="email" required autocomplete="username" placeholder="name@organisation.org"></div>
        <div class="field"><label for="login-password">Password</label><div class="password-input-wrap"><input id="login-password" name="password" type="password" required autocomplete="current-password" placeholder="Enter your password"><button class="password-toggle" type="button" data-action="toggle-password" aria-controls="login-password" aria-label="Show password" aria-pressed="false">Show</button></div></div>
        <button class="primary-button login-submit" type="submit">Sign in</button>
      </form>
      <button class="login-link forgot-link" data-action="forgot-password">Forgot password?</button>
      <div class="login-divider"><span>or</span></div>
      <button class="google-button" data-action="google-login"><span class="google-mark">G</span>Continue with Google</button>
      <p class="login-signup">Don't have an account? <button class="login-link" data-page="signup">Create one</button></p>
      ${signupSubmitted ? `<div class="signup-success"><strong>Request submitted</strong><span>Your sign-up request is waiting for administrator approval.</span></div>` : ""}
      <div class="demo-access"><span>Authentication requires Supabase Auth setup.</span><button class="secondary-button" data-action="demo-login">Preview demo workspace</button></div>
    </section>
  </div>`;
}

function submitLogin(event) {
  event.preventDefault();
  showToast("Supabase sign-in is not configured. Use demo preview to enter the workspace.", true);
}

function updateUserSwitcher() {
  const select = document.getElementById("user-switcher");
  const activeUsers = state.users.filter((user) => user.status === "Active");
  if (!activeUsers.some((user) => user.id === state.currentUserId)) state.currentUserId = activeUsers[0]?.id;
  select.innerHTML = activeUsers.map((user) => `<option value="${escapeHtml(user.id)}" ${user.id === state.currentUserId ? "selected" : ""}>${escapeHtml(user.name)} · ${escapeHtml(user.role)}</option>`).join("");
}

function renderDistrictOptions(select, region, selectedDistrict = "", allowedDistricts = null) {
  const regionOptions = districtsByRegion[region] || [];
  const options = allowedDistricts ? regionOptions.filter((district) => allowedDistricts.includes(district)) : regionOptions;
  const legacyOption = selectedDistrict && !options.includes(selectedDistrict)
    ? `<option value="${escapeHtml(selectedDistrict)}" selected>${escapeHtml(selectedDistrict)} (existing)</option>`
    : "";
  select.innerHTML = `<option value="" ${select.required ? "disabled" : ""} selected>Select a district</option>${legacyOption}${options.map((district) => `<option value="${escapeHtml(district)}" ${district === selectedDistrict ? "selected" : ""}>${escapeHtml(district)}</option>`).join("")}`;
  if (selectedDistrict && options.includes(selectedDistrict)) select.value = selectedDistrict;
}

function departmentOptions(selectedDepartment = "", emptyLabel = "Select a department") {
  const legacyOption = selectedDepartment && !state.catalogs.departments.some((department) => department === selectedDepartment)
    ? `<option value="${escapeHtml(selectedDepartment)}" selected>${escapeHtml(selectedDepartment)} (existing)</option>`
    : "";
  return `<option value="" ${selectedDepartment ? "" : "selected"}>${escapeHtml(emptyLabel)}</option>${legacyOption}${state.catalogs.departments.map((department) => `<option value="${escapeHtml(department)}" ${department === selectedDepartment ? "selected" : ""}>${escapeHtml(department)}</option>`).join("")}`;
}

function officeOptions(region, district, selectedOffice = "") {
  const offices = state.catalogs.offices.filter((office) => office.region === region && (!district || office.district === district));
  const legacyOption = selectedOffice && selectedOffice !== "Not specified" && !offices.some((office) => office.name === selectedOffice)
    ? `<option value="${escapeHtml(selectedOffice)}" selected>${escapeHtml(selectedOffice)} (existing)</option>`
    : "";
  return `<option value="" ${selectedOffice ? "" : "selected"}>Select an office</option>${legacyOption}${offices.map((office) => `<option value="${escapeHtml(office.name)}" ${office.name === selectedOffice ? "selected" : ""}>${escapeHtml(office.name)}${district ? "" : ` · ${escapeHtml(office.district)}`}</option>`).join("")}`;
}

function renderOfficeOptions(select, region, district, selectedOffice = "") {
  select.innerHTML = officeOptions(region, district, selectedOffice);
  if (selectedOffice && [...select.options].some((option) => option.value === selectedOffice)) select.value = selectedOffice;
}

function renderDistrictCheckboxes(container, region, selectedDistricts = []) {
  const options = districtsByRegion[region] || [];
  const selected = new Set(selectedDistricts.filter((district) => options.includes(district)).slice(0, 2));
  if (!options.length) {
    container.innerHTML = `<div class="district-picker-empty">Select a region first.</div>`;
    return;
  }
  container.innerHTML = `<div class="district-picker">${options.map((district) => `<label class="district-option"><input type="checkbox" name="districts" value="${escapeHtml(district)}" ${selected.has(district) ? "checked" : ""}><span>${escapeHtml(district)}</span></label>`).join("")}</div><div class="district-picker-hint">Choose up to two districts.</div>`;
  container.querySelectorAll('input[name="districts"]').forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      const checked = container.querySelectorAll('input[name="districts"]:checked');
      if (checked.length > 2) {
        checkbox.checked = false;
        showToast("You can select no more than two districts.", true);
      }
    });
  });
}

function renderOverview() {
  const scopedAssets = visibleAssets();
  const activeAssets = scopedAssets.filter((asset) => asset.status !== "Retired");
  const assigned = scopedAssets.filter((asset) => asset.status === "Assigned").length;
  const available = scopedAssets.filter((asset) => asset.status === "Available").length;
  const repair = scopedAssets.filter((asset) => asset.status === "Repair").length;
  const categoryCounts = state.catalogs.categories.map((category) => ({
    category, count: scopedAssets.filter((asset) => asset.category?.toLowerCase() === category.toLowerCase() && asset.status !== "Retired").length
  }));
  const latest = [...scopedAssets].slice(0, 5);
  return `<div class="page-heading"><div><div class="eyebrow">ICT OPERATIONS</div><h1>Good ${greeting()}, ${escapeHtml(currentUser()?.name.split(" ")[0] || "there")}</h1><p>Showing assets for ${escapeHtml(assetScopeDescription())}.</p></div><div class="button-row">${canManageAssets() ? `<button class="primary-button" data-action="new-asset"><span>＋</span> Add an asset</button>` : ""}</div></div>
    <div class="stat-grid">
      <article class="stat-card"><div class="stat-top"><span>Tracked assets</span><span class="stat-icon">▣</span></div><div class="stat-value">${activeAssets.length}</div><div class="stat-note">Across ${new Set(activeAssets.map((asset) => asset.department)).size} departments</div></article>
      <article class="stat-card"><div class="stat-top"><span>Currently assigned</span><span class="stat-icon">♙</span></div><div class="stat-value">${assigned}</div><div class="stat-note"><span class="positive">${activeAssets.length ? Math.round(assigned / activeAssets.length * 100) : 0}%</span> of active assets</div></article>
      <article class="stat-card"><div class="stat-top"><span>Ready to deploy</span><span class="stat-icon">✓</span></div><div class="stat-value">${available}</div><div class="stat-note">Available for allocation</div></article>
      <article class="stat-card"><div class="stat-top"><span>Needs attention</span><span class="stat-icon">!</span></div><div class="stat-value">${repair}</div><div class="stat-note">${repair ? "Awaiting repair or assessment" : "No repairs outstanding"}</div></article>
    </div>
    <div class="dashboard-grid">
      <section class="panel"><div class="panel-header"><div><h2>Recently added assets</h2><div class="panel-subtitle">A quick look at your latest register entries</div></div><button class="text-button" data-action="navigate-assets">View register →</button></div>
        <div class="table-wrap"><table class="data-table"><thead><tr><th>Asset</th><th>Serial number</th><th>Domain / machine name</th><th>Assigned to</th><th>Status</th><th></th></tr></thead><tbody>${latest.map(overviewAssetRow).join("")}</tbody></table></div>
        ${latest.length ? "" : `<div class="empty-state"><strong>No assets yet</strong>Add your first asset to get started.</div>`}
      </section>
      <section class="panel"><div class="panel-header"><div><h2>Assets by category</h2><div class="panel-subtitle">Active equipment distribution</div></div></div><div class="panel-body"><div class="category-list">${categoryCounts.map(({ category, count }) => `<div class="category-row"><span>${category}</span><div class="category-track"><div class="category-fill" style="width:${activeAssets.length ? Math.max(count / activeAssets.length * 100, count ? 5 : 0) : 0}%"></div></div><strong>${count}</strong></div>`).join("")}</div></div></section>
      <section class="panel"><div class="panel-header"><div><h2>Register activity</h2><div class="panel-subtitle">Latest inventory updates</div></div><span class="eyebrow" style="margin:0">THIS SESSION</span></div><div class="panel-body"><div class="activity-list">
        <div class="activity-item"><span class="activity-symbol">▣</span><div class="activity-copy"><strong>${scopedAssets.length} assets</strong> visible in your scope<div class="activity-time">Inventory overview</div></div></div>
        <div class="activity-item"><span class="activity-symbol">♙</span><div class="activity-copy"><strong>${state.users.filter((user) => user.status === "Active").length} active users</strong> have workspace access<div class="activity-time">User &amp; access</div></div></div>
        <div class="activity-item"><span class="activity-symbol">✓</span><div class="activity-copy"><strong>${available} assets</strong> are available for assignment<div class="activity-time">Asset availability</div></div></div>
      </div></div></section>
    </div>`;
}

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
}

function renderAssets() {
  if (!hasRole("Administrator") && assetCategoryFilter !== "All categories" && isCategoryHidden(assetCategoryFilter)) {
    assetCategoryFilter = "All categories";
  }
  const categoryFilterOptions = state.catalogs.categories.filter((category) => hasRole("Administrator") || !isCategoryHidden(category));
  const filtered = visibleAssets().filter((asset) => {
    const haystack = [asset.id, asset.name, asset.serial, asset.domainName, asset.assignee, asset.department, asset.region, asset.district, asset.location, asset.meteringSystems?.join(" "), asset.gps, asset.ownerName, asset.telephoneNumber, asset.vpnName, asset.deviceType, asset.manufacturer, asset.numberOfPorts].join(" ").toLowerCase();
    return haystack.includes(assetSearch.toLowerCase())
      && (assetStatusFilter === "All statuses" || asset.status === assetStatusFilter)
      && (assetCategoryFilter === "All categories" || asset.category?.toLowerCase() === assetCategoryFilter.toLowerCase());
  });
  return `<div class="page-heading"><div><div class="eyebrow">INVENTORY</div><h1>Asset register</h1><p>Showing assets for ${escapeHtml(assetScopeDescription())}.</p></div>${canManageAssets() ? `<button class="primary-button" data-action="new-asset"><span>＋</span> Add asset</button>` : ""}</div>
    <section class="panel">
      <div class="toolbar"><div class="toolbar-left"><div class="search-box"><input id="asset-search" type="search" placeholder="Search assets, device types, serials…" value="${escapeHtml(assetSearch)}" aria-label="Search assets"></div><select id="asset-status-filter" class="filter-select" aria-label="Filter by status">${["All statuses", "Assigned", "Available", "Repair", "Retired"].map((option) => `<option ${assetStatusFilter === option ? "selected" : ""}>${option}</option>`).join("")}</select><select id="asset-category-filter" class="filter-select" aria-label="Filter by category">${["All categories", ...categoryFilterOptions].map((option) => `<option value="${escapeHtml(option)}" ${assetCategoryFilter === option ? "selected" : ""}>${escapeHtml(option)}</option>`).join("")}</select></div><div class="toolbar-right"><button class="secondary-button" data-action="export-assets">⇩ <span>Export CSV</span></button></div></div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Asset</th><th>Serial number</th><th>Domain / machine name</th><th>Assigned to</th><th>Department</th><th>Region</th><th>District</th><th>Status</th><th>Office</th><th></th></tr></thead><tbody>${filtered.map((asset) => assetRow(asset)).join("")}</tbody></table>${filtered.length ? "" : `<div class="empty-state"><strong>No matching assets</strong>Try changing your search or filters.</div>`}</div>
      <div class="table-footer"><span>Showing ${filtered.length ? 1 : 0}–${filtered.length} of ${filtered.length} assets</span><span>Inventory is stored in this browser</span></div>
    </section>`;
}

function renderCategoryAuditTrail() {
  const entries = state.auditLog.filter((entry) => entry.entityType === "Category");
  return `<section class="panel catalog-panel"><div class="panel-header"><div><h2>Category audit trail</h2><div class="panel-subtitle">Creation, renaming, hiding, and unhiding are recorded with the administrator and time.</div></div></div>
    ${entries.length
      ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Date and time</th><th>Action</th><th>Category</th><th>Previous value</th><th>New value</th><th>Changed by</th></tr></thead><tbody>${entries.map((entry) => `<tr><td>${escapeHtml(formatAuditTimestamp(entry.timestamp))}</td><td>${escapeHtml(entry.action)}</td><td>${escapeHtml(entry.category)}</td><td>${escapeHtml(entry.previousValue || "—")}</td><td>${escapeHtml(entry.newValue || "—")}</td><td>${escapeHtml(entry.actor)} · ${escapeHtml(entry.role)}</td></tr>`).join("")}</tbody></table></div>`
      : `<div class="empty-state"><strong>No category changes recorded yet</strong>Changes from now on will appear here.</div>`}
    <div class="table-footer"><span>${entries.length} audit entr${entries.length === 1 ? "y" : "ies"}</span><span>Stored in this browser</span></div>
  </section>`;
}

function renderCategories() {
  if (!hasRole("Administrator")) return "";
  const assets = visibleAssets();
  const isAdmin = hasRole("Administrator");
  const categories = state.catalogs.categories
    .filter((category) => isAdmin || !isCategoryHidden(category))
    .map((category) => {
    const categoryAssets = assets.filter((asset) => asset.category?.toLowerCase() === category.toLowerCase());
    return {
      name: category,
      hidden: isCategoryHidden(category),
      total: categoryAssets.length,
      active: categoryAssets.filter((asset) => asset.status !== "Retired").length,
      repair: categoryAssets.filter((asset) => asset.status === "Repair").length
    };
  });
  const activeCount = state.catalogs.categories.filter((category) => !isCategoryHidden(category)).length;
  return `<div class="page-heading"><div><div class="eyebrow">INVENTORY</div><h1>Categories</h1><p>Asset categories available across ${escapeHtml(assetScopeDescription())}.</p></div>${isAdmin ? `<button class="primary-button" data-action="new-category"><span>＋</span> Add category</button>` : ""}</div>
    <section class="panel"><div class="panel-header"><div><h2>Asset categories</h2><div class="panel-subtitle">${isAdmin ? `${activeCount} active · ${state.catalogs.hiddenCategories.length} hidden` : `${categories.length} categories available to the asset register`}</div></div></div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Category</th>${isAdmin ? "<th>Visibility</th>" : ""}<th>Assets in scope</th><th>Active</th><th>Under repair</th>${isAdmin ? "<th></th>" : ""}</tr></thead><tbody>${categories.map((category) => `<tr><td><div class="asset-name-cell"><span class="asset-type-icon">${assetIcon(category.name)}</span><span class="asset-title">${escapeHtml(category.name)}</span></div></td>${isAdmin ? `<td>${badge(category.hidden ? "Hidden" : "Active")}</td>` : ""}<td>${category.total}</td><td>${category.active}</td><td>${category.repair}</td>${isAdmin ? `<td><div class="button-row"><button class="icon-button" data-action="edit-category" data-category="${escapeHtml(category.name)}" aria-label="Rename ${escapeHtml(category.name)}" title="Rename category">✎</button><button class="text-button" data-action="toggle-category-hidden" data-category="${escapeHtml(category.name)}">${category.hidden ? "Unhide" : "Hide"}</button></div></td>` : ""}</tr>`).join("")}</tbody></table>${categories.length ? "" : `<div class="empty-state"><strong>No categories available</strong>${isAdmin ? "An administrator can add a category." : "An administrator may add or unhide categories."}</div>`}</div>
      <div class="table-footer"><span>${isAdmin ? `${categories.length} categories` : `${categories.length} active categories`}</span><span>Asset counts follow your role's access scope</span></div>
    </section>${renderCategoryAuditTrail()}`;
}

function renderOffices() {
  const assets = visibleAssets();
  const offices = state.catalogs.offices
    .filter((office) => assetInScope(office))
    .sort((a, b) => a.region.localeCompare(b.region) || a.district.localeCompare(b.district) || a.name.localeCompare(b.name));
  return `<div class="page-heading"><div><div class="eyebrow">LOCATIONS</div><h1>Offices</h1><p>Offices available within ${escapeHtml(assetScopeDescription())}.</p></div>${hasRole("Administrator") ? `<button class="primary-button" data-action="new-office"><span>＋</span> Add office</button>` : ""}</div>
    <section class="panel"><div class="panel-header"><div><h2>Office directory</h2><div class="panel-subtitle">${offices.length} offices in your access scope</div></div></div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Office</th><th>Region</th><th>District</th><th>Assets</th></tr></thead><tbody>${offices.map((office) => {
        const count = assets.filter((asset) => asset.region === office.region && asset.district === office.district && asset.location === office.name).length;
        return `<tr><td>${escapeHtml(office.name)}</td><td>${escapeHtml(office.region)}</td><td>${escapeHtml(office.district)}</td><td>${count}</td></tr>`;
      }).join("")}</tbody></table>${offices.length ? "" : `<div class="empty-state"><strong>No offices in this scope</strong>An administrator can create offices and assign them to districts.</div>`}</div>
      <div class="table-footer"><span>${offices.length} offices</span><span>Office visibility follows your role's access scope</span></div>
    </section>`;
}

function renderReports() {
  if (!canViewReports()) return "";
  const assets = visibleAssets();
  const grouped = new Map();
  assets.forEach((asset) => {
    const key = `${asset.region || "Unassigned"}\u0000${asset.district || "Unassigned"}`;
    if (!grouped.has(key)) {
      grouped.set(key, {
        region: asset.region || "Unassigned",
        district: asset.district || "Unassigned",
        total: 0,
        assigned: 0,
        available: 0,
        repair: 0,
        value: 0
      });
    }
    const row = grouped.get(key);
    row.total += 1;
    if (asset.status === "Assigned") row.assigned += 1;
    if (asset.status === "Available") row.available += 1;
    if (asset.status === "Repair") row.repair += 1;
    row.value += Number(asset.value) || 0;
  });
  const rows = [...grouped.values()].sort((a, b) => a.region.localeCompare(b.region) || a.district.localeCompare(b.district));
  const active = assets.filter((asset) => asset.status !== "Retired").length;
  const repairCount = assets.filter((asset) => asset.status === "Repair").length;
  return `<div class="page-heading"><div><div class="eyebrow">REPORTING</div><h1>Regional reports</h1><p>Asset summary for ${escapeHtml(assetScopeDescription())}.</p></div></div>
    <div class="stat-grid">
      <article class="stat-card"><div class="stat-top"><span>Assets in scope</span><span class="stat-icon">▣</span></div><div class="stat-value">${assets.length}</div><div class="stat-note">${rows.length} district group${rows.length === 1 ? "" : "s"}</div></article>
      <article class="stat-card"><div class="stat-top"><span>Active assets</span><span class="stat-icon">✓</span></div><div class="stat-value">${active}</div><div class="stat-note">Excludes retired assets</div></article>
      <article class="stat-card"><div class="stat-top"><span>Under repair</span><span class="stat-icon">!</span></div><div class="stat-value">${repairCount}</div><div class="stat-note">In your authorised scope</div></article>
      <article class="stat-card"><div class="stat-top"><span>Purchase value</span><span class="stat-icon">£</span></div><div class="stat-value">${formatCurrency(assets.reduce((sum, asset) => sum + (Number(asset.value) || 0), 0))}</div><div class="stat-note">Recorded asset value</div></article>
    </div>
    <section class="panel"><div class="panel-header"><div><h2>Assets by region and district</h2><div class="panel-subtitle">Report access: ${escapeHtml(assetScopeDescription())}</div></div></div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Region</th><th>District</th><th>Total</th><th>Assigned</th><th>Available</th><th>Repair</th><th>Purchase value</th></tr></thead><tbody>${rows.map((row) => `<tr><td>${escapeHtml(row.region)}</td><td>${escapeHtml(row.district)}</td><td>${row.total}</td><td>${row.assigned}</td><td>${row.available}</td><td>${row.repair}</td><td>${formatCurrency(row.value)}</td></tr>`).join("")}</tbody></table>${rows.length ? "" : `<div class="empty-state"><strong>No assets in this scope</strong>Assets must have a matching region and district assignment to appear here.</div>`}</div>
      <div class="table-footer"><span>${assets.length} assets included</span><span>Report scope is based on your assigned role and location</span></div>
    </section>`;
}

function renderCatalogManager() {
  const districtGroups = regions.map((region) => `<div class="catalog-group"><strong>${escapeHtml(region)}</strong>${(districtsByRegion[region] || []).map((district) => `<span>${escapeHtml(district)}</span>`).join("")}</div>`).join("");
  const offices = [...state.catalogs.offices].sort((a, b) => a.region.localeCompare(b.region) || a.district.localeCompare(b.district) || a.name.localeCompare(b.name));
  return `<section class="panel catalog-panel">
    <div class="panel-header"><div><h2>Departments, districts &amp; offices</h2><div class="panel-subtitle">Create options used by asset and member forms. Offices are linked to a district.</div></div></div>
    <div class="catalog-actions"><button class="secondary-button" data-action="new-department">＋ Department</button><button class="secondary-button" data-action="new-district">＋ District</button><button class="secondary-button" data-action="new-office">＋ Office</button></div>
    <div class="catalog-grid">
      <article class="catalog-card"><h3>Departments <span>${state.catalogs.departments.length}</span></h3><div class="catalog-list">${state.catalogs.departments.map((department) => `<div>${escapeHtml(department)}</div>`).join("") || `<div class="catalog-empty">No departments yet.</div>`}</div></article>
      <article class="catalog-card"><h3>Districts</h3><div class="catalog-list">${districtGroups}</div></article>
      <article class="catalog-card"><h3>Offices <span>${offices.length}</span></h3><div class="catalog-list">${offices.map((office) => `<div><strong>${escapeHtml(office.name)}</strong><small>${escapeHtml(office.region)} · ${escapeHtml(office.district)}</small></div>`).join("") || `<div class="catalog-empty">No offices yet.</div>`}</div></article>
    </div>
  </section>`;
}

function toggleCategoryHidden(categoryName) {
  if (!hasRole("Administrator")) return showToast("Only administrators can change category visibility.", true);
  const category = state.catalogs.categories.find((item) => item.toLowerCase() === categoryName?.toLowerCase());
  if (!category) return showToast("This category no longer exists.", true);
  const wasHidden = isCategoryHidden(category);
  if (!wasHidden && state.catalogs.categories.filter((item) => !isCategoryHidden(item)).length === 1) {
    return showToast("At least one category must remain visible.", true);
  }
  const previousCatalogs = state.catalogs;
  const previousAuditLog = state.auditLog;
  state.catalogs = {
    ...state.catalogs,
    hiddenCategories: wasHidden
      ? state.catalogs.hiddenCategories.filter((item) => item.toLowerCase() !== category.toLowerCase())
      : [...state.catalogs.hiddenCategories, category]
  };
  state.auditLog = [createCategoryAuditEntry(wasHidden ? "Unhidden" : "Hidden", category), ...state.auditLog];
  if (!saveState()) {
    state.catalogs = previousCatalogs;
    state.auditLog = previousAuditLog;
    return;
  }
  if (!wasHidden && assetCategoryFilter.toLowerCase() === category.toLowerCase()) assetCategoryFilter = "All categories";
  render();
  showToast(wasHidden ? "Category unhidden." : "Category hidden from new asset entry.");
}

function renderUsers() {
  if (!hasRole("Administrator")) return "";
  const filtered = state.users.filter((user) => [user.name, user.email, user.phone, user.department, user.region, userDistricts(user).join(" "), user.staffId, user.role, user.status].join(" ").toLowerCase().includes(userSearch.toLowerCase()));
  const pendingCount = state.users.filter((user) => user.status === "Pending").length;
  return `<div class="page-heading"><div><div class="eyebrow">ADMINISTRATION</div><h1>User &amp; access</h1><p>Review sign-up requests and manage workspace permissions.</p></div><button class="primary-button" data-action="new-user"><span>＋</span> Add user</button></div>
    <div class="role-description"><strong>${pendingCount} pending request${pendingCount === 1 ? "" : "s"}</strong> &nbsp;New sign-ups have no access until an administrator approves them and assigns a role. District and regional boundaries are enforced by the database policies after the Supabase migrations are applied.</div>
    <div class="role-cards">${Object.entries(roleCapabilities).map(([role, capabilities]) => `<article class="role-card"><div class="role-card-top"><span class="role-symbol">${role === "Administrator" ? "⚙" : role === "Viewer" ? "◉" : "⌘"}</span><h3>${role}</h3></div><p>${role === "Administrator" ? "Full access to all regions, reports, and settings." : role === "ICT Support" ? "Access limited to up to two assigned districts." : role === "Regional ICT Support" ? "Access limited to the assigned region." : "Can view the asset register."}</p><div class="role-permissions">${capabilities.map((capability) => `<span>${capability}</span>`).join("")}</div></article>`).join("")}</div>
    ${renderCatalogManager()}
    <section class="panel"><div class="panel-header"><div><h2>Workspace members</h2><div class="panel-subtitle">${state.users.filter((user) => user.status === "Active").length} active · ${pendingCount} pending</div></div></div>
      <div class="toolbar"><div class="toolbar-left"><div class="search-box"><input id="user-search" type="search" placeholder="Search people or departments…" value="${escapeHtml(userSearch)}" aria-label="Search users"></div></div></div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Member</th><th>Staff ID</th><th>Region / district</th><th>Role</th><th>Access</th><th></th></tr></thead><tbody>${filtered.map((user) => `<tr><td><div class="person-cell"><span class="mini-avatar">${initials(user.name)}</span><div><div class="asset-title">${escapeHtml(user.name)}</div><div class="asset-subtitle">${escapeHtml([user.email, user.phone].filter(Boolean).join(" · "))}</div></div></div></td><td>${escapeHtml(user.staffId || "—")}</td><td>${escapeHtml([user.region, userDistricts(user).join(", ")].filter(Boolean).join(" / ") || "—")}</td><td>${badge(user.role)}</td><td>${badge(user.status)}</td><td><div class="button-row">${user.status === "Pending" ? `<button class="text-button" data-action="grant-user" data-id="${escapeHtml(user.id)}">Grant access</button><button class="icon-button" data-action="decline-user" data-id="${escapeHtml(user.id)}" aria-label="Decline ${escapeHtml(user.name)}" title="Decline request">×</button>` : `<button class="icon-button" data-action="edit-user" data-id="${escapeHtml(user.id)}" aria-label="Edit ${escapeHtml(user.name)}" title="Edit user">✎</button>${user.id !== currentUser().id ? `<button class="icon-button" data-action="delete-user" data-id="${escapeHtml(user.id)}" aria-label="Remove ${escapeHtml(user.name)}" title="Remove user">×</button>` : ""}`}</div></td></tr>`).join("")}</tbody></table>${filtered.length ? "" : `<div class="empty-state"><strong>No matching users</strong>Try another search.</div>`}</div>
      <div class="table-footer"><span>Showing ${filtered.length} of ${state.users.length} requests and members</span><span>Access is granted by an administrator</span></div>
    </section>`;
}

function openCatalogForm(kind, categoryToEdit = null) {
  if (!hasRole("Administrator")) return showToast("Only administrators can manage organisation lists.", true);
  const isDepartment = kind === "department";
  const isCategory = kind === "category";
  const isEditingCategory = isCategory && typeof categoryToEdit === "string";
  const isDistrict = kind === "district";
  const isNameOnly = isDepartment || isCategory;
  const title = isDepartment ? "Add department" : isCategory ? isEditingCategory ? "Rename category" : "Add category" : isDistrict ? "Add district" : "Add office";
  const fields = isNameOnly
    ? `<div class="field"><label for="catalog-name">${isCategory ? "Category" : "Department"} name *</label><input id="catalog-name" name="name" required maxlength="60" placeholder="${isCategory ? "e.g. Printer" : "e.g. Operations"}" value="${isEditingCategory ? escapeHtml(categoryToEdit) : ""}"></div>`
    : `<div class="field"><label for="catalog-region">Region *</label><select id="catalog-region" name="region" required><option value="" selected disabled>Select a region</option>${regions.map((region) => `<option value="${escapeHtml(region)}">${escapeHtml(region)}</option>`).join("")}</select></div>
      ${isDistrict
        ? `<div class="field"><label for="catalog-name">District name *</label><input id="catalog-name" name="name" required maxlength="60" placeholder="Enter district name"></div>`
        : `<div class="field"><label for="catalog-district">District *</label><select id="catalog-district" name="district" required><option value="" selected disabled>Select a district</option></select></div><div class="field full"><label for="catalog-name">Office name *</label><input id="catalog-name" name="name" required maxlength="80" placeholder="e.g. District ICT Office"></div>`}`;
  const subtitle = isCategory
    ? isEditingCategory
      ? "Existing assets using this category will also be updated."
      : "Categories are available in asset entry and filtering."
    : isDepartment
      ? "Departments are shared across the workspace."
      : isDistrict
        ? "Choose the region for this district."
        : "Choose the region and district this office serves.";
  showModal(title, subtitle, `<form id="catalog-form" class="modal-form"><div class="form-grid">${fields}</div><div class="modal-actions"><button type="button" class="secondary-button" data-action="close-modal">Cancel</button><button type="submit" class="primary-button">${isEditingCategory ? "Save changes" : "Create"}</button></div></form>`);
  const regionSelect = document.getElementById("catalog-region");
  const districtSelect = document.getElementById("catalog-district");
  if (districtSelect) {
    renderDistrictOptions(districtSelect, "");
    regionSelect.addEventListener("change", () => renderDistrictOptions(districtSelect, regionSelect.value));
  }
  document.getElementById("catalog-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = form.get("name").trim();
    const region = form.get("region")?.trim() || "";
    if (!name) return showToast("Enter a name before creating the option.", true);
    if (isCategory && name.toLowerCase() === "all categories") return showToast("That category name is reserved.", true);
    if (isEditingCategory) {
      const currentCategory = state.catalogs.categories.find((category) => category.toLowerCase() === categoryToEdit.toLowerCase());
      if (!currentCategory) return showToast("This category no longer exists.", true);
      if (state.catalogs.categories.some((category) => category.toLowerCase() !== currentCategory.toLowerCase() && category.toLowerCase() === name.toLowerCase())) {
        return showToast("That category already exists.", true);
      }
      const previousCatalogs = state.catalogs;
      const previousAssets = state.assets;
      const previousAuditLog = state.auditLog;
      state.catalogs = {
        ...state.catalogs,
        categories: state.catalogs.categories.map((category) => category.toLowerCase() === currentCategory.toLowerCase() ? name : category).sort((a, b) => a.localeCompare(b)),
        hiddenCategories: state.catalogs.hiddenCategories.map((category) => category.toLowerCase() === currentCategory.toLowerCase() ? name : category),
        categoryTypes: Object.fromEntries(Object.entries(state.catalogs.categoryTypes).map(([type, category]) => [
          type,
          category.toLowerCase() === currentCategory.toLowerCase() ? name : category
        ]))
      };
      state.assets = state.assets.map((asset) => asset.category?.toLowerCase() === currentCategory.toLowerCase() ? { ...asset, category: name } : asset);
      state.auditLog = [createCategoryAuditEntry("Renamed", name, currentCategory, name), ...state.auditLog];
      if (!saveState()) {
        state.catalogs = previousCatalogs;
        state.assets = previousAssets;
        state.auditLog = previousAuditLog;
        return;
      }
      if (assetCategoryFilter.toLowerCase() === currentCategory.toLowerCase()) assetCategoryFilter = name;
      closeModal();
      render();
      showToast("Category renamed.");
      return;
    }
    if (isDepartment) {
      if (state.catalogs.departments.some((department) => department.toLowerCase() === name.toLowerCase())) {
        return showToast("That department already exists.", true);
      }
      state.catalogs.departments.push(name);
      state.catalogs.departments.sort((a, b) => a.localeCompare(b));
    } else if (isCategory) {
      if (state.catalogs.categories.some((category) => category.toLowerCase() === name.toLowerCase())) {
        return showToast("That category already exists.", true);
      }
      const previousCatalogs = state.catalogs;
      const previousAuditLog = state.auditLog;
      state.catalogs = {
        ...state.catalogs,
        categories: [...state.catalogs.categories, name].sort((a, b) => a.localeCompare(b))
      };
      state.auditLog = [createCategoryAuditEntry("Created", name, "", name), ...state.auditLog];
      if (!saveState()) {
        state.catalogs = previousCatalogs;
        state.auditLog = previousAuditLog;
        return;
      }
      closeModal();
      render();
      showToast("Category created.");
      return;
    } else if (isDistrict) {
      if (!regions.includes(region)) return showToast("Select a valid region.", true);
      if (districtsByRegion[region].some((district) => district.toLowerCase() === name.toLowerCase())) {
        return showToast("That district already exists in this region.", true);
      }
      districtsByRegion[region].push(name);
      state.catalogs.districts = districtsByRegion;
    } else {
      const district = form.get("district")?.trim() || "";
      if (!regions.includes(region) || !districtsByRegion[region]?.includes(district)) {
        return showToast("Select a valid region and district for this office.", true);
      }
      if (state.catalogs.offices.some((office) => office.region === region && office.district === district && office.name.toLowerCase() === name.toLowerCase())) {
        return showToast("That office already exists in this district.", true);
      }
      state.catalogs.offices.push({ name, region, district });
      state.catalogs.offices.sort((a, b) => a.region.localeCompare(b.region) || a.district.localeCompare(b.district) || a.name.localeCompare(b.name));
    }
    saveState();
    closeModal();
    render();
    showToast(`${isDepartment ? "Department" : isCategory ? "Category" : isDistrict ? "District" : "Office"} created.`);
  });
}

function renderSignup() {
  if (!demoAuthenticated) {
    return `<div class="auth-signup">
      <section class="panel signup-auth-card">
        <div class="login-brand">
          <img class="login-logo" src="assets/ecg-logo.png" alt="Electricity Company of Ghana logo">
          <div class="login-brand-copy"><strong>EASTERN-TAMA-VOLTA</strong><span>ICT ASSERT-HUB</span></div>
        </div>
        <div class="login-heading"><h1>Create your account</h1><p>Enter your staff details to request workspace access.</p></div>
        <form id="signup-form" class="signup-auth-form">
          <div class="field"><label for="signup-first-name">First name *</label><input id="signup-first-name" name="firstName" required maxlength="60" autocomplete="given-name" placeholder="Your first name"></div>
          <div class="field"><label for="signup-last-name">Last name *</label><input id="signup-last-name" name="lastName" required maxlength="60" autocomplete="family-name" placeholder="Your last name"></div>
          <div class="field"><label for="signup-email">Email address *</label><input id="signup-email" name="email" type="email" required maxlength="120" autocomplete="email" placeholder="name@organisation.org"></div>
          <div class="field"><label for="signup-phone">Phone number *</label><input id="signup-phone" name="phone" type="tel" required maxlength="30" autocomplete="tel" placeholder="Your phone number"></div>
          <div class="field"><label for="signup-region">Region *</label><select id="signup-region" name="region" required><option value="" selected disabled>Select your region</option>${regions.map((region) => `<option value="${region}">${region}</option>`).join("")}</select></div>
          <div class="field"><span class="field-label">Districts *</span><div id="signup-districts" class="district-picker-container" role="group" aria-label="Select up to two districts"></div></div>
          <div class="field"><label for="signup-staff-id">Staff ID *</label><input id="signup-staff-id" name="staffId" required maxlength="40" autocomplete="off" placeholder="Your organisation staff ID"></div>
          <div class="signup-auth-note">Your request will be reviewed by an administrator. This demo stores requests in this browser only.</div>
          <button type="submit" class="primary-button">Submit access request</button>
        </form>
        <p class="signup-auth-footer">Already have an account? <button class="login-link" data-action="back-to-login">Sign in</button></p>
      </section>
    </div>`;
  }
  return `<div class="${demoAuthenticated ? "" : "auth-signup"}">${demoAuthenticated ? "" : `<button class="login-link auth-back" data-action="back-to-login">← Back to sign in</button>`}
    <div class="page-heading"><div><div class="eyebrow">WORKSPACE ACCESS</div><h1>Request an account</h1><p>Submit your staff details. An administrator must approve your request before you can access ICT records.</p></div></div>
    <div class="signup-layout">
      <section class="panel signup-panel">
        <div class="panel-header"><div><h2>Staff registration</h2><div class="panel-subtitle">All fields are required</div></div><span class="role-symbol">♙</span></div>
        ${signupSubmitted ? `<div class="signup-success"><strong>Request submitted</strong><span>Your details are saved in this demo. Access remains unavailable until an administrator assigns a role.</span></div>` : ""}
        <form id="signup-form" class="modal-form">
          <div class="form-grid">
            <div class="field"><label for="signup-first-name">First name *</label><input id="signup-first-name" name="firstName" required maxlength="60" autocomplete="given-name" placeholder="Your first name"></div>
            <div class="field"><label for="signup-last-name">Last name *</label><input id="signup-last-name" name="lastName" required maxlength="60" autocomplete="family-name" placeholder="Your last name"></div>
            <div class="field"><label for="signup-email">Email address *</label><input id="signup-email" name="email" type="email" required maxlength="120" autocomplete="email" placeholder="name@organisation.org"></div>
            <div class="field"><label for="signup-phone">Phone number *</label><input id="signup-phone" name="phone" type="tel" required maxlength="30" autocomplete="tel" placeholder="Your phone number"></div>
            <div class="field"><label for="signup-region">Region *</label><select id="signup-region" name="region" required><option value="" selected disabled>Select your region</option>${regions.map((region) => `<option value="${region}">${region}</option>`).join("")}</select></div>
            <div class="field full"><span class="field-label">Districts *</span><div id="signup-districts" class="district-picker-container" role="group" aria-label="Select up to two districts"></div></div>
            <div class="field full"><label for="signup-staff-id">Staff ID *</label><input id="signup-staff-id" name="staffId" required maxlength="40" autocomplete="off" placeholder="Your organisation staff ID"></div>
          </div>
          <div class="signup-note">This demo stores requests in this browser only. Do not enter real staff information until Supabase authentication is connected.</div>
          <div class="modal-actions"><button type="submit" class="primary-button">Submit access request</button></div>
        </form>
      </section>
      <aside class="signup-info"><span class="stat-icon">✓</span><h2>Access is reviewed</h2><p>New accounts start with no permissions. Your ICT administrator reviews the staff ID and assigns the appropriate role before access is enabled.</p></aside>
    </div></div>`;
}

async function compressNetworkPicture(file) {
  if (!file || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Choose a JPEG, PNG, or WebP picture.");
  }
  if (file.size > maxNetworkPictureSourceBytes) {
    throw new Error("Choose a picture smaller than 5 MB.");
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error("The selected picture could not be opened."));
      image.src = objectUrl;
    });
    const scale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight));
    let width = Math.max(1, Math.round(image.naturalWidth * scale));
    let height = Math.max(1, Math.round(image.naturalHeight * scale));
    for (const quality of [0.78, 0.65, 0.52, 0.42]) {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Picture compression is not available in this browser.");
      context.fillStyle = "#fff";
      context.fillRect(0, 0, width, height);
      context.drawImage(image, 0, 0, width, height);
      const pictureUrl = canvas.toDataURL("image/jpeg", quality);
      if (pictureUrl.length <= maxNetworkPictureDataUrlLength) return pictureUrl;
      width = Math.max(1, Math.round(width * 0.75));
      height = Math.max(1, Math.round(height * 0.75));
    }
    throw new Error("This picture could not be compressed enough for local browser storage.");
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function showToast(message, isError = false) {
  const root = document.getElementById("toast-root");
  const toast = document.createElement("div");
  toast.className = "toast";
  if (isError) {
    toast.style.borderColor = "#f1d4d4";
    toast.style.color = "#a23b42";
    toast.style.background = "#fff6f6";
  }
  toast.textContent = message;
  root.appendChild(toast);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.remove(), 3000);
}

function showModal(title, subtitle, content) {
  document.getElementById("modal-root").innerHTML = `<div class="modal-backdrop" data-action="dismiss-modal"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><header class="modal-header"><div><h2 id="modal-title">${escapeHtml(title)}</h2><p>${escapeHtml(subtitle)}</p></div><button class="modal-close" data-action="close-modal" aria-label="Close dialog">×</button></header>${content}</section></div>`;
  document.querySelector(".modal-backdrop").addEventListener("click", (event) => {
    if (event.target.classList.contains("modal-backdrop")) closeModal();
  });
}

function closeModal() {
  document.getElementById("modal-root").innerHTML = "";
}

function openAssetDetails(asset) {
  if (!asset || !assetInScope(asset)) return showToast("This asset is outside your assigned scope.", true);
  const details = [
    ["Asset ID", asset.id],
    ["Category", asset.category],
    ["Serial number", asset.serial || "—"],
    ["Domain / machine name", asset.domainName || "—"],
    ["Assigned staff ID", asset.assignee || "Unassigned"],
    ["Department", asset.department || "—"],
    ["Region", asset.region || "Unassigned"],
    ["District", asset.district || "Unassigned"],
    ["Office", asset.location || "Not specified"],
    ["Status", asset.status || "—"],
    ["Value", formatCurrency(asset.value)]
  ];
  if (isPrepaidVendorCategory(asset.category)) {
    details.push(
      ["Metering systems", asset.meteringSystems?.join(", ") || "—"],
      ["GPS", asset.gps || "—"],
      ["Owner's name", asset.ownerName || "—"],
      ["Telephone number", asset.telephoneNumber || "—"],
      ["VPN name", asset.vpnName || "—"]
    );
  }
  if (isNetworkInfrastructureCategory(asset.category)) {
    details.push(
      ["Device type", asset.deviceType || "—"],
      ["Manufacturer", asset.manufacturer || "—"],
      ["Number of ports", asset.numberOfPorts ?? "—"]
    );
  }
  const detailMarkup = details.map(([label, value]) => `<div class="asset-detail-item"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join("");
  const pictureMarkup = isNetworkInfrastructureCategory(asset.category) && asset.pictureUrl
    ? `<div class="asset-detail-picture"><span>Picture</span><img src="${escapeHtml(asset.pictureUrl)}" alt="${escapeHtml(asset.name)}"></div>`
    : "";
  showModal("Asset details", asset.name, `<div class="asset-detail-content"><dl class="asset-detail-grid">${detailMarkup}</dl>${pictureMarkup}<div class="modal-actions"><button type="button" class="secondary-button" data-action="close-modal">Close</button></div></div>`);
}

function openAssetForm(asset = null) {
  if (!canManageAssets()) return showToast("You do not have permission to change assets.", true);
  if (asset && !assetInScope(asset)) return showToast("This asset is outside your assigned scope.", true);
  const user = currentUser();
  const isAdmin = hasRole("Administrator");
  if (!isAdmin && (!user.region || (user.role === "ICT Support" && !userDistricts(user).length))) {
    return showToast("Ask an administrator to assign your region and districts before managing assets.", true);
  }
  const editing = Boolean(asset);
  const value = (key) => escapeHtml(asset?.[key] ?? "");
  const assigneeValue = asset?.assignee && asset.assignee !== "Unassigned" ? value("assignee") : "";
  const currentStatus = asset?.status || "Available";
  const region = asset?.region || user.region || "";
  const district = asset?.district || (user.role === "ICT Support" ? userDistricts(user)[0] : "");
  const regionField = isAdmin
    ? `<select id="asset-region" name="region" required><option value="" ${region ? "" : "selected"} disabled>Select a region</option>${regions.map((item) => `<option value="${item}" ${region === item ? "selected" : ""}>${item}</option>`).join("")}</select>`
    : `<input id="asset-region" name="region" required value="${escapeHtml(user.region)}" readonly>`;
  const districtField = isAdmin || user.role === "Regional ICT Support" || user.role === "ICT Support"
    ? `<select id="asset-district" name="district" required><option value="" selected disabled>Select a district</option></select>`
    : `<input id="asset-district" name="district" required value="${escapeHtml(user.district)}" readonly>`;
  const selectedMeteringSystems = Array.isArray(asset?.meteringSystems) ? asset.meteringSystems : [];
  const savedDeviceType = asset?.deviceType || "";
  const knownDeviceType = networkDeviceTypes.find((type) => type.toLowerCase() === savedDeviceType.toLowerCase());
  const selectedDeviceType = knownDeviceType || (savedDeviceType ? "Other" : "Switch");
  const customDeviceType = knownDeviceType ? "" : savedDeviceType;
  showModal(editing ? "Edit asset" : "Add an asset", editing ? `Update details for ${asset.id}.` : "Add a device to the organisation’s ICT inventory.", `<form id="asset-form" class="modal-form"><div class="form-grid">
      <div class="field"><label for="asset-category">Category *</label><select id="asset-category" name="category" required>${categoriesForAssetForm(asset).map((item) => `<option value="${escapeHtml(item)}" ${asset?.category?.toLowerCase() === item.toLowerCase() ? "selected" : ""}>${escapeHtml(item)}</option>`).join("")}</select></div>
      <div class="field"><label id="asset-name-label" for="asset-name">Asset name *</label><input id="asset-name" name="name" required maxlength="80" placeholder="e.g. MacBook Pro 14-inch" value="${value("name")}"></div>
      <div class="field"><label for="asset-region">Region *</label>${regionField}</div>
      <div class="field"><label for="asset-district">District *</label>${districtField}</div>
      <div class="field"><label id="asset-location-label" for="asset-location">Office</label><select id="asset-location" name="location">${officeOptions(region, district, asset?.location || "")}</select></div>
      <div class="field" id="asset-network-device-type-field" hidden><label for="asset-network-device-type">Device type *</label><select id="asset-network-device-type" name="deviceType">${networkDeviceTypes.map((type) => `<option value="${escapeHtml(type)}" ${selectedDeviceType === type ? "selected" : ""}>${escapeHtml(type)}</option>`).join("")}<option value="Other" ${selectedDeviceType === "Other" ? "selected" : ""}>Other</option></select></div>
      <div class="field" id="asset-network-custom-device-type-field" hidden><label for="asset-network-custom-device-type">Other device type *</label><input id="asset-network-custom-device-type" name="customDeviceType" maxlength="80" placeholder="Enter device type" value="${escapeHtml(customDeviceType)}"></div>
      <div class="field" id="asset-network-manufacturer-field" hidden><label for="asset-network-manufacturer">Manufacturer</label><input id="asset-network-manufacturer" name="manufacturer" maxlength="80" placeholder="Manufacturer" value="${value("manufacturer")}"></div>
      <div class="field" id="asset-serial-field"><label for="asset-serial">Serial number *</label><input id="asset-serial" name="serial" required maxlength="60" placeholder="Manufacturer serial number" value="${value("serial")}"></div>
      <div class="field full" id="asset-network-picture-field" hidden><label for="asset-network-picture">Picture</label><input id="asset-network-picture" type="file" accept="image/jpeg,image/png,image/webp"><input id="asset-picture-url" name="pictureUrl" type="hidden" value="${value("pictureUrl")}"><div id="asset-network-picture-preview" class="network-picture-preview" ${asset?.pictureUrl ? "" : "hidden"}>${asset?.pictureUrl ? `<img id="asset-network-picture-image" src="${value("pictureUrl")}" alt="Network device picture">` : ""}</div><button id="remove-network-picture" class="text-button" type="button" ${asset?.pictureUrl ? "" : "hidden"}>Remove picture</button><span class="picture-help">JPEG, PNG, or WebP; up to 5 MB. The image is compressed for browser storage.</span></div>
      <div class="field" id="asset-network-ports-field" hidden><label for="asset-network-ports">Number of ports</label><input id="asset-network-ports" name="numberOfPorts" type="number" min="0" max="999" step="1" value="${value("numberOfPorts")}"></div>
      <div class="field full" id="asset-metering-systems-field" hidden><span class="field-label">Metering systems</span><div class="metering-system-list">${["Ecash 1 & 3", "MMS", "MBH", "INEST"].map((system) => `<label class="metering-system-option"><input type="checkbox" name="meteringSystems" value="${escapeHtml(system)}" ${selectedMeteringSystems.includes(system) ? "checked" : ""}><span>${escapeHtml(system)}</span></label>`).join("")}</div></div>
      <div class="field" id="asset-gps-field" hidden><label for="asset-gps">GPS</label><input id="asset-gps" name="gps" maxlength="100" placeholder="GPS coordinates" value="${value("gps")}"></div>
      <div class="field" id="asset-owner-name-field" hidden><label for="asset-owner-name">Owner's name</label><input id="asset-owner-name" name="ownerName" maxlength="80" placeholder="Owner name" value="${value("ownerName")}"></div>
      <div class="field" id="asset-telephone-number-field" hidden><label for="asset-telephone-number">Telephone number</label><input id="asset-telephone-number" name="telephoneNumber" type="tel" maxlength="40" placeholder="Telephone number" value="${value("telephoneNumber")}"></div>
      <div class="field" id="asset-vpn-name-field" hidden><label for="asset-vpn-name">VPN name</label><input id="asset-vpn-name" name="vpnName" maxlength="80" placeholder="VPN name" value="${value("vpnName")}"></div>
      <div class="field" id="asset-domain-name-field"><label for="asset-domain-name">Domain / machine name</label><input id="asset-domain-name" name="domainName" maxlength="100" placeholder="Enter domain or machine name" value="${value("domainName")}"></div>
      <div class="field full system-info-import" id="asset-system-info-field"><label>System information</label><div class="system-info-import-controls"><button id="load-system-info" class="secondary-button" type="button">Import from this computer</button><input id="asset-system-info-file" type="file" accept=".json,application/json" hidden><span>Run <code>tools\\collect-system-info.ps1</code> first, then select its JSON file.</span></div></div>
      <div class="field" id="asset-assignee-field"><label for="asset-assignee">Assigned to</label><input id="asset-assignee" name="assignee" maxlength="80" placeholder="Staff ID" value="${assigneeValue}"></div>
      <div class="field" id="asset-department-field"><label for="asset-department">Department</label><select id="asset-department" name="department">${departmentOptions(asset?.department || "ICT")}</select></div>
      <div class="field" id="asset-value-field"><label for="asset-value">Purchase value (£)</label><input id="asset-value" name="value" type="number" min="0" step="1" value="${value("value")}"></div>
      <div class="field" id="asset-status-field"><label for="asset-status">Status</label><select id="asset-status" name="status">${["Available", "Assigned", "Repair", "Retired"].map((item) => `<option ${currentStatus === item ? "selected" : ""}>${item}</option>`).join("")}</select></div>
    </div><div class="modal-actions"><button type="button" class="secondary-button" data-action="close-modal">Cancel</button><button type="submit" class="primary-button">${editing ? "Save changes" : "Add asset"}</button></div></form>`);
  const assetRegionSelect = isAdmin ? document.getElementById("asset-region") : null;
  const assetDistrictSelect = document.getElementById("asset-district");
  const assetOfficeSelect = document.getElementById("asset-location");
  const assetCategorySelect = document.getElementById("asset-category");
  const networkDeviceTypeSelect = document.getElementById("asset-network-device-type");
  const customNetworkDeviceType = document.getElementById("asset-network-custom-device-type");
  const allowedDistricts = user.role === "ICT Support" ? userDistricts(user) : null;
  const systemInfoPicker = document.getElementById("asset-system-info-file");
  const updateCustomNetworkDeviceType = () => {
    const showCustomType = isNetworkInfrastructureCategory(assetCategorySelect.value) && networkDeviceTypeSelect.value === "Other";
    const field = document.getElementById("asset-network-custom-device-type-field");
    field.hidden = !showCustomType;
    customNetworkDeviceType.disabled = !showCustomType;
    customNetworkDeviceType.required = showCustomType;
  };
  const updateCategoryFields = () => {
    const category = assetCategorySelect.value;
    const isPrepaidVendor = isPrepaidVendorCategory(category);
    const isNetworkInfrastructure = isNetworkInfrastructureCategory(category);
    ["asset-serial-field", "asset-domain-name-field", "asset-system-info-field", "asset-assignee-field", "asset-department-field", "asset-value-field"].forEach((id) => {
      const field = document.getElementById(id);
      field.hidden = isPrepaidVendor;
      field.querySelectorAll("input, select, button").forEach((control) => { control.disabled = isPrepaidVendor; });
    });
    ["asset-metering-systems-field", "asset-gps-field", "asset-owner-name-field", "asset-telephone-number-field", "asset-vpn-name-field"].forEach((id) => {
      const field = document.getElementById(id);
      field.hidden = !isPrepaidVendor;
      field.querySelectorAll("input, select, button").forEach((control) => { control.disabled = !isPrepaidVendor; });
    });
    ["asset-network-device-type-field", "asset-network-custom-device-type-field", "asset-network-manufacturer-field", "asset-network-picture-field", "asset-network-ports-field"].forEach((id) => {
      const field = document.getElementById(id);
      field.hidden = !isNetworkInfrastructure;
      field.querySelectorAll("input, select, button").forEach((control) => { control.disabled = !isNetworkInfrastructure; });
    });
    document.getElementById("asset-name-label").textContent = isPrepaidVendor ? "Vending station name *" : "Asset name *";
    document.getElementById("asset-name").placeholder = isPrepaidVendor ? "Enter the vending station name" : "e.g. MacBook Pro 14-inch";
    document.getElementById("asset-location-label").textContent = isPrepaidVendor ? "Location" : "Office";
    document.getElementById("asset-serial").required = !isPrepaidVendor;
    networkDeviceTypeSelect.required = isNetworkInfrastructure;
    updateCustomNetworkDeviceType();
  };
  assetCategorySelect.addEventListener("change", updateCategoryFields);
  networkDeviceTypeSelect.addEventListener("change", updateCustomNetworkDeviceType);
  updateCategoryFields();
  const pictureInput = document.getElementById("asset-network-picture");
  const pictureUrlInput = document.getElementById("asset-picture-url");
  const picturePreview = document.getElementById("asset-network-picture-preview");
  const removePictureButton = document.getElementById("remove-network-picture");
  const updatePicturePreview = (pictureUrl) => {
    picturePreview.replaceChildren();
    if (!pictureUrl) {
      picturePreview.hidden = true;
      removePictureButton.hidden = true;
      return;
    }
    const image = document.createElement("img");
    image.src = pictureUrl;
    image.alt = "Network device picture";
    picturePreview.append(image);
    picturePreview.hidden = false;
    removePictureButton.hidden = false;
  };
  pictureInput.addEventListener("change", async (event) => {
    const file = event.currentTarget.files[0];
    if (!file) return;
    try {
      const pictureUrl = await compressNetworkPicture(file);
      const existingPictureChars = state.assets.reduce((total, item) => total + (item.id === asset?.id ? 0 : item.pictureUrl?.length || 0), 0);
      if (existingPictureChars + pictureUrl.length > maxTotalNetworkPictureChars) {
        throw new Error("Local picture storage is full. Remove or replace an existing network-device picture first.");
      }
      pictureUrlInput.value = pictureUrl;
      updatePicturePreview(pictureUrl);
      showToast("Network device picture added.");
    } catch (error) {
      console.error("Could not load the network-device picture.", error);
      showToast(error instanceof Error ? error.message : "Could not load the selected picture.", true);
    } finally {
      pictureInput.value = "";
    }
  });
  removePictureButton.addEventListener("click", () => {
    pictureUrlInput.value = "";
    updatePicturePreview("");
  });
  document.getElementById("load-system-info").addEventListener("click", () => systemInfoPicker.click());
  systemInfoPicker.addEventListener("change", async (event) => {
    const file = event.currentTarget.files[0];
    if (!file) return;
    try {
      const systemInfo = JSON.parse(await file.text());
      const machineName = typeof systemInfo?.machineName === "string" ? systemInfo.machineName.trim() : "";
      const assetName = typeof systemInfo?.assetName === "string" ? systemInfo.assetName.trim() : machineName;
      const serial = typeof systemInfo?.serialNumber === "string" ? systemInfo.serialNumber.trim() : "";
      const domainName = typeof systemInfo?.domainName === "string"
        ? systemInfo.domainName.trim()
        : machineName;
      if (!assetName && !serial && !domainName) throw new Error("The selected file has no asset name, serial number, or machine name.");
      if (assetName) document.getElementById("asset-name").value = assetName;
      if (serial) document.getElementById("asset-serial").value = serial;
      if (domainName) document.getElementById("asset-domain-name").value = domainName;
      showToast(assetName && serial && domainName
        ? "Asset and system details imported. Review or edit them before saving."
        : "Some system details were unavailable; review the imported values and enter any missing details.");
    } catch (error) {
      console.error("Could not import system information.", error);
      showToast("Could not read device details. Run the Windows helper and select its JSON output.", true);
    } finally {
      systemInfoPicker.value = "";
    }
  });
  if (assetDistrictSelect?.tagName === "SELECT") {
    renderDistrictOptions(assetDistrictSelect, region, district, allowedDistricts);
    renderOfficeOptions(assetOfficeSelect, region, assetDistrictSelect.value, asset?.location || "");
    if (assetRegionSelect) assetRegionSelect.addEventListener("change", () => {
      renderDistrictOptions(assetDistrictSelect, assetRegionSelect.value, "", allowedDistricts);
      renderOfficeOptions(assetOfficeSelect, assetRegionSelect.value, assetDistrictSelect.value);
    });
    assetDistrictSelect.addEventListener("change", () => {
      renderOfficeOptions(assetOfficeSelect, assetRegionSelect?.value || region, assetDistrictSelect.value);
    });
  }
  document.getElementById("asset-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const category = form.get("category");
    const isPrepaidVendor = isPrepaidVendorCategory(category);
    const isNetworkInfrastructure = isNetworkInfrastructureCategory(category);
    const formValue = (key) => String(form.get(key) || "").trim();
    const serial = formValue("serial");
    const selectedDeviceType = formValue("deviceType");
    const customDeviceType = formValue("customDeviceType");
    const portCount = formValue("numberOfPorts");
    const numberOfPorts = portCount ? Number(portCount) : null;
    if (!isPrepaidVendor && !serial) {
      showToast("Enter a serial number for this asset.", true);
      return;
    }
    if (isNetworkInfrastructure && !networkDeviceTypes.includes(selectedDeviceType) && selectedDeviceType !== "Other") {
      showToast("Choose a valid network device type.", true);
      return;
    }
    if (isNetworkInfrastructure && selectedDeviceType === "Other" && !customDeviceType) {
      showToast("Enter the custom device type.", true);
      return;
    }
    if (isNetworkInfrastructure && portCount && (!Number.isSafeInteger(numberOfPorts) || numberOfPorts < 0 || numberOfPorts > 999)) {
      showToast("Enter a whole number of ports between 0 and 999.", true);
      return;
    }
    if (serial && state.assets.some((item) => String(item.serial || "").toLowerCase() === serial.toLowerCase() && item.id !== asset?.id)) {
      showToast("That serial number is already in the register.", true);
      return;
    }
    const assetRegion = formValue("region");
    const assetDistrict = formValue("district");
    if (!districtsByRegion[assetRegion]?.includes(assetDistrict)) {
      showToast("Select a valid district for the chosen region.", true);
      return;
    }
    if (!assetInScope({ region: assetRegion, district: assetDistrict })) {
      showToast("You can only manage assets in your assigned scope.", true);
      return;
    }
    const location = formValue("location");
    if (location && location !== "Not specified" && !state.catalogs.offices.some((office) => office.name === location && office.region === assetRegion && office.district === assetDistrict)) {
      showToast("Select an office configured for the chosen district.", true);
      return;
    }
    const newAsset = {
      id: asset?.id || nextAssetId(), name: formValue("name"), category,
      serial: isPrepaidVendor ? asset?.serial || null : serial,
      domainName: isPrepaidVendor ? asset?.domainName || "" : formValue("domainName"),
      status: form.get("status"),
      assignee: isPrepaidVendor ? asset?.assignee || "Unassigned" : formValue("assignee") || "Unassigned",
      department: isPrepaidVendor ? asset?.department || "ICT" : formValue("department") || "ICT",
      location: location || "Not specified",
      purchaseDate: asset?.purchaseDate || "",
      value: isPrepaidVendor ? Number(asset?.value) || 0 : Number(form.get("value")) || 0,
      meteringSystems: isPrepaidVendor ? form.getAll("meteringSystems") : asset?.meteringSystems || [],
      gps: isPrepaidVendor ? formValue("gps") : asset?.gps || "",
      ownerName: isPrepaidVendor ? formValue("ownerName") : asset?.ownerName || "",
      telephoneNumber: isPrepaidVendor ? formValue("telephoneNumber") : asset?.telephoneNumber || "",
      vpnName: isPrepaidVendor ? formValue("vpnName") : asset?.vpnName || "",
      deviceType: isNetworkInfrastructure ? selectedDeviceType === "Other" ? customDeviceType : selectedDeviceType : asset?.deviceType || "",
      manufacturer: isNetworkInfrastructure ? formValue("manufacturer") : asset?.manufacturer || "",
      pictureUrl: isNetworkInfrastructure ? formValue("pictureUrl") : asset?.pictureUrl || "",
      numberOfPorts: isNetworkInfrastructure ? numberOfPorts : asset?.numberOfPorts ?? null
    };
    const previousAssets = state.assets;
    state.assets = asset
      ? state.assets.map((item) => item.id === asset.id ? newAsset : item)
      : [newAsset, ...state.assets];
    if (!saveState()) {
      state.assets = previousAssets;
      return;
    }
    closeModal();
    render();
    showToast(asset ? "Asset details updated." : "Asset added to the register.");
  });
}

function nextAssetId() {
  const max = state.assets.reduce((highest, asset) => Math.max(highest, Number(asset.id.replace(/\D/g, "")) || 0), 1040);
  return `AST-${max + 1}`;
}

function openUserForm(user = null) {
  if (!hasRole("Administrator")) return showToast("Only administrators can manage users.", true);
  const editing = Boolean(user);
  const value = (key) => escapeHtml(user?.[key] || "");
  showModal(editing ? "Edit workspace member" : "Add a workspace member", editing ? `Update ${user.name}’s profile and access.` : "Create a member profile and choose their access role.", `<form id="user-form" class="modal-form"><div class="form-grid">
      <div class="field"><label for="user-name">Full name *</label><input id="user-name" name="name" required maxlength="80" placeholder="e.g. Taylor Green" value="${value("name")}"></div>
      <div class="field"><label for="user-email">Email address *</label><input id="user-email" name="email" type="email" required maxlength="120" placeholder="name@organisation.org" value="${value("email")}"></div>
      <div class="field"><label for="user-phone">Phone number</label><input id="user-phone" name="phone" type="tel" maxlength="30" autocomplete="tel" value="${value("phone")}"></div>
      <div class="field"><label for="user-department">Department</label><select id="user-department" name="department">${departmentOptions(user?.department || "")}</select></div>
      <div class="field"><label for="user-region">Region</label><select id="user-region" name="region"><option value="">Select a region</option>${user?.region && !regions.includes(user.region) ? `<option value="${value("region")}" selected>${value("region")} (existing)</option>` : ""}${regions.map((region) => `<option value="${region}" ${user?.region === region ? "selected" : ""}>${region}</option>`).join("")}</select></div>
      <div class="field full" id="user-district-field"><span class="field-label">Assigned districts</span><div id="user-districts" class="district-picker-container" role="group" aria-label="Select up to two assigned districts"></div></div>
      <div class="field"><label for="user-staff-id">Staff ID</label><input id="user-staff-id" name="staffId" maxlength="40" value="${value("staffId")}"></div>
      <div class="field"><label for="user-role">Access role</label><select id="user-role" name="role">${["Viewer", "ICT Support", "Regional ICT Support", "Administrator"].map((role) => `<option ${user?.role === role || (!user && role === "Viewer") ? "selected" : ""}>${role}</option>`).join("")}</select></div>
      <div class="field"><label for="user-status">Account status</label><select id="user-status" name="status">${["Active", "Inactive"].map((status) => `<option ${(user?.status || "Active") === status ? "selected" : ""}>${status}</option>`).join("")}</select></div>
    </div><div class="modal-actions"><button type="button" class="secondary-button" data-action="close-modal">Cancel</button><button type="submit" class="primary-button">${editing ? "Save changes" : "Add member"}</button></div></form>`);
  const userRegion = document.getElementById("user-region");
  const userDistrictsField = document.getElementById("user-district-field");
  const userDistrictsPicker = document.getElementById("user-districts");
  const userRole = document.getElementById("user-role");
  renderDistrictCheckboxes(userDistrictsPicker, userRegion.value, userDistricts(user || {}));
  userRegion.addEventListener("change", () => renderDistrictCheckboxes(userDistrictsPicker, userRegion.value));
  const updateScopeRequirements = () => {
    userRegion.required = ["ICT Support", "Regional ICT Support"].includes(userRole.value);
    userDistrictsField.hidden = userRole.value !== "ICT Support";
  };
  userRole.addEventListener("change", updateScopeRequirements);
  updateScopeRequirements();
  document.getElementById("user-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = form.get("email").trim().toLowerCase();
    const staffId = form.get("staffId").trim();
    const districts = [...new Set(form.getAll("districts").map((district) => district.trim()))];
    const region = form.get("region").trim();
    if (form.get("role") === "ICT Support" && (!districts.length || districts.length > 2)) {
      showToast("Assign one or two districts to ICT Support users.", true);
      return;
    }
    if (form.get("role") === "ICT Support" && districts.some((district) => !districtsByRegion[region]?.includes(district))) {
      showToast("Select valid assigned districts for the chosen region.", true);
      return;
    }
    if (state.users.some((item) => item.email.toLowerCase() === email && item.id !== user?.id)) {
      showToast("A member with that email address already exists.", true);
      return;
    }
    if (staffId && state.users.some((item) => item.staffId?.toLowerCase() === staffId.toLowerCase() && item.id !== user?.id)) {
      showToast("A member with that staff ID already exists.", true);
      return;
    }
    const newUser = {
      id: user?.id || `u${Date.now()}`, name: form.get("name").trim(),
      firstName: user?.firstName || "", lastName: user?.lastName || "", phone: form.get("phone").trim(),
      email, department: form.get("department").trim() || "Unassigned",
      region, district: districts[0] || "", districts, staffId,
      role: form.get("role"), status: form.get("status")
    };
    if (user) state.users = state.users.map((item) => item.id === user.id ? newUser : item);
    else state.users.push(newUser);
    saveState();
    closeModal();
    render();
    showToast(user ? "Member details updated." : "Workspace member added.");
  });
}

function submitSignup(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const firstName = form.get("firstName").trim();
  const lastName = form.get("lastName").trim();
  const phone = form.get("phone").trim();
  const email = form.get("email").trim().toLowerCase();
  const region = form.get("region").trim();
  const districts = [...new Set(form.getAll("districts").map((district) => district.trim()))];
  const staffId = form.get("staffId").trim();
  if (!firstName || !lastName || !phone || !staffId || !districts.length || districts.length > 2) {
    showToast("Complete all required fields and select no more than two districts.", true);
    return;
  }
  if (districts.some((district) => !districtsByRegion[region]?.includes(district))) {
    showToast("Select valid districts for the chosen region.", true);
    return;
  }
  const duplicate = state.users.some((user) =>
    user.email.toLowerCase() === email
    || user.staffId?.toLowerCase() === staffId.toLowerCase()
  );
  if (duplicate) {
    showToast("That email address or staff ID is already registered.", true);
    return;
  }
  state.users.push({
    id: `u${Date.now()}`, name: `${firstName} ${lastName}`, firstName, lastName, phone, email,
    department: "Unassigned", region, district: districts[0], districts, staffId,
    role: "Viewer", status: "Pending"
  });
  signupSubmitted = true;
  saveState();
  if (!demoAuthenticated) {
    activePage = "login";
    render();
    showToast("Sign-up request sent for administrator approval.");
    return;
  }
  render();
  showToast("Sign-up request sent for administrator approval.");
}

function grantUserAccess(id) {
  if (!hasRole("Administrator")) return showToast("Only administrators can grant access.", true);
  const user = state.users.find((item) => item.id === id && item.status === "Pending");
  if (!user) return;
  showModal("Grant workspace access", `Choose the role for ${user.name}.`, `<form id="grant-form" class="modal-form">
    <div class="role-description">Confirm the staff details before granting access: <strong>${escapeHtml(user.email)}</strong> · ${escapeHtml(user.phone || "No phone number")} · ${escapeHtml(user.staffId || "No staff ID")} · ${escapeHtml([user.region, userDistricts(user).join(", ")].filter(Boolean).join(" / "))}</div>
    <div class="field" style="margin-top:15px"><label for="grant-role">Assign role</label><select id="grant-role" name="role"><option selected>Viewer</option><option>ICT Support</option><option>Regional ICT Support</option><option>Administrator</option></select></div>
    <div class="modal-actions"><button type="button" class="secondary-button" data-action="close-modal">Cancel</button><button type="submit" class="primary-button">Grant access</button></div>
  </form>`);
  document.getElementById("grant-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const role = new FormData(event.currentTarget).get("role");
    const districts = userDistricts(user);
    if (role === "ICT Support" && (!user.region || !districts.length || districts.length > 2 || districts.some((district) => !districtsByRegion[user.region]?.includes(district)))) {
      showToast("This ICT Support user needs one or two valid assigned districts.", true);
      return;
    }
    state.users = state.users.map((item) => item.id === id ? { ...item, role, status: "Active" } : item);
    saveState();
    closeModal();
    render();
    showToast(`Access granted to ${user.name} as ${role}.`);
  });
}

function declineUser(id) {
  if (!hasRole("Administrator")) return showToast("Only administrators can review sign-up requests.", true);
  const user = state.users.find((item) => item.id === id && item.status === "Pending");
  if (!user || !window.confirm(`Decline and remove ${user.name}’s access request?`)) return;
  state.users = state.users.filter((item) => item.id !== id);
  saveState();
  render();
  showToast("Sign-up request declined.");
}

function deleteAsset(id) {
  if (!hasRole("Administrator")) return showToast("Only administrators can remove assets.", true);
  const asset = state.assets.find((item) => item.id === id);
  if (!asset || !window.confirm(`Remove ${asset.name} (${asset.id}) from the register?`)) return;
  state.assets = state.assets.filter((item) => item.id !== id);
  saveState();
  render();
  showToast("Asset removed from the register.");
}

function deleteUser(id) {
  if (!hasRole("Administrator")) return showToast("Only administrators can manage users.", true);
  const user = state.users.find((item) => item.id === id);
  if (!user || user.id === currentUser().id || !window.confirm(`Remove ${user.name} from this workspace?`)) return;
  state.users = state.users.filter((item) => item.id !== id);
  saveState();
  render();
  showToast("Workspace member removed.");
}

function exportAssets() {
  const rows = visibleAssets().filter((asset) => {
    const haystack = [asset.id, asset.name, asset.serial, asset.domainName, asset.assignee, asset.department, asset.region, asset.district, asset.location, asset.meteringSystems?.join(" "), asset.gps, asset.ownerName, asset.telephoneNumber, asset.vpnName, asset.deviceType, asset.manufacturer, asset.numberOfPorts].join(" ").toLowerCase();
    return haystack.includes(assetSearch.toLowerCase())
      && (assetStatusFilter === "All statuses" || asset.status === assetStatusFilter)
      && (assetCategoryFilter === "All categories" || asset.category?.toLowerCase() === assetCategoryFilter.toLowerCase());
  });
  const columns = ["Asset ID", "Asset", "Category", "Device type", "Manufacturer", "Serial number", "Number of ports", "Picture available", "Domain / machine name", "Assigned to", "Department", "Region", "District", "Status", "Office", "Value GBP", "Metering systems", "GPS", "Owner name", "Telephone number", "VPN name"];
  const csvCell = (field) => {
    const text = String(field ?? "");
    const safeText = typeof field === "string" && /^[\s\u0000-\u001f\uFEFF]*[=+\-@]/.test(field) ? `'${text}` : text;
    return `"${safeText.replace(/"/g, '""')}"`;
  };
  const csv = [columns, ...rows.map((asset) => [asset.id, asset.name, asset.category, asset.deviceType, asset.manufacturer, asset.serial, asset.numberOfPorts, asset.pictureUrl ? "Yes" : "No", asset.domainName, asset.assignee, asset.department, asset.region, asset.district, asset.status, asset.location, asset.value, asset.meteringSystems?.join("; "), asset.gps, asset.ownerName, asset.telephoneNumber, asset.vpnName])]
    .map((row) => row.map(csvCell).join(",")).join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  link.download = "ict-asset-register.csv";
  link.click();
  URL.revokeObjectURL(link.href);
  showToast(`${rows.length} assets exported to CSV.`);
}

document.addEventListener("click", (event) => {
  const nav = event.target.closest("[data-page]");
  if (nav) {
    activePage = nav.dataset.page;
    render();
    return;
  }
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const { action, id } = button.dataset;
  if (action === "demo-login") {
    demoAuthenticated = true;
    state.currentUserId = state.users.find((user) => user.role === "Administrator" && user.status === "Active")?.id || state.currentUserId;
    activePage = "overview";
    render();
    return;
  }
  if (action === "logout") {
    demoAuthenticated = false;
    activePage = "login";
    render();
    return;
  }
  if (action === "forgot-password") return showToast("Password recovery is not available until Supabase Auth is configured.", true);
  if (action === "google-login") return showToast("Google sign-in is not configured in this demo.", true);
  if (action === "toggle-password") {
    const password = document.getElementById("login-password");
    const isHidden = password.type === "password";
    password.type = isHidden ? "text" : "password";
    button.textContent = isHidden ? "Hide" : "Show";
    button.setAttribute("aria-label", `${isHidden ? "Hide" : "Show"} password`);
    button.setAttribute("aria-pressed", String(isHidden));
    return;
  }
  if (action === "back-to-login") {
    activePage = "login";
    render();
    return;
  }
  if (action === "new-asset") openAssetForm();
  if (action === "edit-asset") openAssetForm(state.assets.find((asset) => asset.id === id));
  if (action === "view-asset") openAssetDetails(state.assets.find((asset) => asset.id === id));
  if (action === "delete-asset") deleteAsset(id);
  if (action === "new-user") openUserForm();
  if (action === "edit-user") openUserForm(state.users.find((user) => user.id === id));
  if (action === "delete-user") deleteUser(id);
  if (action === "new-department") openCatalogForm("department");
  if (action === "new-category") openCatalogForm("category");
  if (action === "edit-category") openCatalogForm("category", button.dataset.category);
  if (action === "toggle-category-hidden") toggleCategoryHidden(button.dataset.category);
  if (action === "new-district") openCatalogForm("district");
  if (action === "new-office") openCatalogForm("office");
  if (action === "grant-user") grantUserAccess(id);
  if (action === "decline-user") declineUser(id);
  if (action === "export-assets") exportAssets();
  if (action === "navigate-assets") { activePage = "assets"; render(); }
  if (action === "close-modal") closeModal();
});

document.addEventListener("input", (event) => {
  if (event.target.id === "asset-search") { assetSearch = event.target.value; render(); document.getElementById("asset-search")?.focus(); }
  if (event.target.id === "user-search") { userSearch = event.target.value; render(); document.getElementById("user-search")?.focus(); }
});

document.addEventListener("change", (event) => {
  if (event.target.id === "asset-status-filter") { assetStatusFilter = event.target.value; render(); }
  if (event.target.id === "asset-category-filter") { assetCategoryFilter = event.target.value; render(); }
  if (event.target.id === "user-switcher") {
    state.currentUserId = event.target.value;
    saveState();
    if (activePage === "users" && !hasRole("Administrator")) activePage = "overview";
    render();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeModal();
});

render();
