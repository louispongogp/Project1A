import { createClient } from "@supabase/supabase-js";

const supabaseConfig = window.SUPABASE_CONFIG;
if (!supabaseConfig?.url || !supabaseConfig?.publishableKey) {
  throw new Error("Supabase URL and publishable key must be configured before starting the app.");
}
const supabase = createClient(supabaseConfig.url, supabaseConfig.publishableKey);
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
const defaultCategories = ["Laptop", "Printer", "Mobile", "Monitor", "Tablet", "Child and Children Asset", "Other"];
const defaultCategoryTypes = { prepaidVendor: "Prepaid-Vendors", networkInfrastructure: "Network infrastructure" };
const assetCategoryFieldDefinitions = [
  { key: "name", label: "Asset name", visible: true, required: true, fixedRequired: true, fixedVisible: true },
  { key: "picture", label: "Image / take picture", visible: true, required: false },
  { key: "modelNumber", label: "Model Number", visible: true, required: false },
  { key: "serial", label: "Serial number", visible: true, required: true },
  { key: "domainName", label: "Domain / machine name", visible: true, required: false },
  { key: "numberOfPorts", label: "Number of ports", visible: false, required: false },
  { key: "assignee", label: "Assigned staff full name", visible: true, required: false },
  { key: "designation", label: "Designation", visible: true, required: false },
  { key: "assigneeStaffId", label: "Assigned staff ID", visible: false, required: false },
  { key: "region", label: "Region", visible: true, required: true, fixedRequired: true },
  { key: "district", label: "District", visible: true, required: true, fixedRequired: true },
  { key: "installationDate", label: "Date of installation", visible: true, required: false },
  { key: "office", label: "Office", visible: true, required: false },
  { key: "status", label: "Status", visible: true, required: false },
  { key: "department", label: "Department", visible: true, required: false }
];
const networkDeviceTypes = ["Switch", "Hex", "Poe-Switch"];
const maxAssetPictureSourceBytes = 5 * 1024 * 1024;
const maxAssetPictureDataUrlLength = 250000;
const maxTotalAssetPictureChars = 1500000;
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
  "Regional ICT Support": ["Global access to all districts and reports", "Full asset, user, and workspace administration"],
  Viewer: ["View assets in assigned districts", "Search and filter assets"]
};

let state = { currentUserId: "", users: [], assets: [], auditLog: [], assetTransactions: [], catalogs: null };
let activePage = "login";
let authenticated = false;
let approvalPending = false;
let authInitializationError = "";
let remoteBaseline = null;
let remoteDistrictKeys = [];
let assetSearch = "";
let assetStatusFilter = "All statuses";
let assetCategoryFilter = "All categories";
let dashboardAssigneeFilter = "All users";
let assetRegionFilter = "All regions";
let assetDistrictFilter = "All districts";
let assetTypeFilter = "All asset types";
let assetTreeGrouping = "category";
let assetTreeSearch = "";
let checkOutFilters = {
  region: "All regions",
  district: "All districts",
  category: "All categories",
  resolvedFrom: "",
  resolvedTo: "",
  search: ""
};
let regionalReportFilters = {
  region: "All regions",
  district: "All districts",
  category: "All categories"
};
let regionalReportView = "summary";
let userSearch = "";
let toastTimer;
let signupSubmitted = false;
let passwordRecoveryActive = new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery";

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
      ? normalizeCategoryName(savedCatalogs.categoryTypes.networkInfrastructure)
      : defaultCategoryTypes.networkInfrastructure
  };
  const assetCategories = uniqueCatalogValues(assets.map((asset) => normalizeCategoryName(asset.category)));
  const deletedCategories = uniqueCatalogValues((Array.isArray(savedCatalogs?.deletedCategories) ? savedCatalogs.deletedCategories : []).map(normalizeCategoryName))
    .filter((deleted) => !assetCategories.some((category) => category.toLowerCase() === deleted.toLowerCase()));
  const categories = uniqueCatalogValues([
    ...defaultCategories,
    categoryTypes.prepaidVendor,
    categoryTypes.networkInfrastructure,
    ...(Array.isArray(savedCatalogs?.categories) ? savedCatalogs.categories.map(normalizeCategoryName) : []),
    ...assetCategories
  ]).filter((category) => !deletedCategories.some((deleted) => deleted.toLowerCase() === category.toLowerCase()));
  const activeCategories = categories;
  const requestedDefaultCategory = typeof savedCatalogs?.defaultCategory === "string" ? normalizeCategoryName(savedCatalogs.defaultCategory) : "";
  const defaultCategory = activeCategories.find((category) => category.toLowerCase() === requestedDefaultCategory.toLowerCase())
    || activeCategories[0]
    || "";
  const savedCategoryFieldSettings = savedCatalogs?.categoryFieldSettings
    && typeof savedCatalogs.categoryFieldSettings === "object"
    && !Array.isArray(savedCatalogs.categoryFieldSettings)
    ? savedCatalogs.categoryFieldSettings
    : {};
  const categoryFieldSettings = Object.fromEntries(categories.map((category) => {
    const savedEntry = Object.entries(savedCategoryFieldSettings).find(([name]) => normalizeCategoryName(name).toLowerCase() === category.toLowerCase())?.[1];
    const defaults = defaultAssetCategoryFieldSettings(category, categoryTypes.networkInfrastructure);
    const settings = Object.fromEntries(assetCategoryFieldDefinitions.map(({ key, fixedRequired, fixedVisible }) => {
      const savedField = savedEntry?.[key];
      const savedRequired = typeof savedField?.required === "boolean" ? savedField.required : defaults[key].required;
      const visible = fixedVisible || savedRequired || (typeof savedField?.visible === "boolean" ? savedField.visible : defaults[key].visible);
      const required = fixedRequired
        ? visible
        : savedRequired;
      return [key, { visible, required }];
    }));
    const defaultRegion = regions.includes(savedEntry?.defaultRegion) ? savedEntry.defaultRegion : "";
    const defaultDistrict = districts[defaultRegion]?.includes(savedEntry?.defaultDistrict) ? savedEntry.defaultDistrict : "";
    settings.defaultRegion = defaultRegion;
    settings.defaultDistrict = defaultDistrict;
    return [category.toLowerCase(), settings];
  }));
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
  return { categories, deletedCategories, defaultCategory, categoryFieldSettings, categoryTypes, departments, districts, offices };
}

function defaultAssetCategoryFieldSettings(category, networkInfrastructureName = defaultCategoryTypes.networkInfrastructure) {
  const normalized = typeof category === "string" ? category.trim().toLowerCase() : "";
  const settings = Object.fromEntries(assetCategoryFieldDefinitions.map(({ key, visible, required }) => [key, { visible, required }]));
  if (normalized === "printer") {
    settings.domainName.visible = false;
    settings.assigneeStaffId.visible = true;
  }
  if (normalized === "laptop") settings.assigneeStaffId.visible = true;
  if (isNetworkInfrastructureCategoryName(normalized, networkInfrastructureName)) settings.numberOfPorts.visible = true;
  return settings;
}

function getAssetCategoryFieldSettings(category) {
  const defaults = defaultAssetCategoryFieldSettings(category, state.catalogs.categoryTypes.networkInfrastructure);
  const categoryKey = typeof category === "string" ? category.trim().toLowerCase() : "";
  const saved = state.catalogs.categoryFieldSettings[categoryKey] || {};
  return Object.fromEntries(assetCategoryFieldDefinitions.map(({ key, fixedRequired, fixedVisible }) => {
    const required = fixedRequired
      ? typeof saved[key]?.visible === "boolean" ? saved[key].visible : defaults[key].visible
      : typeof saved[key]?.required === "boolean" ? saved[key].required : defaults[key].required;
    const visible = fixedVisible || (typeof saved[key]?.required === "boolean" && saved[key].required)
      || (typeof saved[key]?.visible === "boolean" ? saved[key].visible : defaults[key].visible);
    return [key, { visible, required: fixedRequired ? visible : required }];
  }));
}

function getAssetCategoryLocationDefaults(category) {
  const categoryKey = typeof category === "string" ? category.trim().toLowerCase() : "";
  const saved = state.catalogs.categoryFieldSettings[categoryKey] || {};
  return { region: saved.defaultRegion || "", district: saved.defaultDistrict || "" };
}

function isNetworkInfrastructureCategoryName(normalizedCategory, configuredName) {
  const normalizedConfiguredName = configuredName.trim().toLowerCase().replace(/[\s_-]/g, "");
  const legacyNames = ["networkinfrastructure", "networkinfrustructure", "networkinfructures"];
  return normalizedCategory.replace(/[\s_-]/g, "") === normalizedConfiguredName
    || legacyNames.includes(normalizedCategory.replace(/[\s_-]/g, ""));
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

function normalizeCategoryName(category) {
  if (typeof category !== "string") return category;
  const trimmed = category.trim();
  const normalized = trimmed.toLowerCase().replace(/[\s_-]/g, "");
  return ["networkinfrastructure", "networkinfrastrature"].includes(normalized)
    ? defaultCategoryTypes.networkInfrastructure
    : trimmed;
}

function normalizeAuditLog(entries) {
  const validActions = ["Created", "Renamed", "Hidden", "Unhidden", "Deleted"];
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

function describeCategoryFieldSettings(settings) {
  const visibleFields = assetCategoryFieldDefinitions
    .filter(({ key }) => settings?.[key]?.visible)
    .map(({ key, label }) => `${label}${settings[key].required ? " (required)" : ""}`);
  if (settings?.region?.visible === false || settings?.district?.visible === false) {
    visibleFields.push(`Default location: ${settings.defaultRegion || "—"} / ${settings.defaultDistrict || "—"}`);
  }
  return visibleFields.join(", ") || "No configurable fields";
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

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function currentUser() {
  return state.users.find((user) => user.id === state.currentUserId);
}

function hasRole(...roles) {
  const user = currentUser();
  return user?.status === "Active"
    && (roles.includes(user.role) || (user.role === "Regional ICT Support" && roles.includes("Administrator")));
}

function hasGlobalAdminAccess(user = currentUser()) {
  return user?.status === "Active" && ["Administrator", "Regional ICT Support"].includes(user.role);
}

function assetInScope(asset, user = currentUser()) {
  if (!user || user.status !== "Active") return false;
  if (hasGlobalAdminAccess(user)) return true;
  return asset.region === user.region && userDistricts(user).includes(asset.district);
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
  if (hasGlobalAdminAccess(user)) return "All regions";
  const districts = userDistricts(user);
  if (!user?.region || !districts.length) return "No assigned districts";
  return `${districts.join(" and ")} district${districts.length === 1 ? "" : "s"}, ${user.region} region`;
}

function profileFromDatabase(profile) {
  const approvalStatus = profile.approval_status || (profile.is_active ? "active" : "pending");
  return {
    id: profile.id,
    name: profile.display_name || [profile.first_name, profile.last_name].filter(Boolean).join(" "),
    firstName: profile.first_name || "",
    lastName: profile.last_name || "",
    email: profile.email || "",
    phone: profile.phone_number || "",
    department: profile.department || "Unassigned",
    username: profile.username || "",
    region: profile.region || "",
    district: profile.district || "",
    districts: Array.isArray(profile.districts) ? profile.districts : [profile.district].filter(Boolean),
    staffId: profile.staff_id || "",
    role: profile.role || "Viewer",
    status: approvalStatus === "active" ? "Active" : approvalStatus === "inactive" ? "Inactive" : approvalStatus === "declined" ? "Declined" : "Pending",
    approvalStatus
  };
}

function profileToDatabase(user) {
  const approvalStatus = user.status === "Active" ? "active"
    : user.status === "Inactive" ? "inactive"
      : user.status === "Declined" ? "declined"
        : user.approvalStatus || "pending";
  return {
    display_name: user.name,
    first_name: user.firstName || "",
    last_name: user.lastName || "",
    phone_number: user.phone || "",
    department: user.department || "Unassigned",
    username: user.username || null,
    region: user.region || null,
    district: user.district || null,
    districts: userDistricts(user),
    staff_id: user.staffId || null,
    role: user.role,
    approval_status: approvalStatus,
    is_active: approvalStatus === "active"
  };
}

function assetFromDatabase(row) {
  const extra = row.additional_data && typeof row.additional_data === "object" && !Array.isArray(row.additional_data)
    ? row.additional_data
    : {};
  return {
    ...extra,
    id: row.id,
    name: row.name,
    category: normalizeCategoryName(row.category),
    serial: row.serial_number || "",
    assignee: row.assigned_to || "Unassigned",
    department: row.department || "ICT",
    region: row.region || "",
    district: row.district || "",
    location: row.location || "Not specified",
    status: row.status || "Available",
    domainName: extra.domainName || row.domain_name || "",
    modelNumber: extra.modelNumber || row.model_number || "",
    installationDate: extra.installationDate || row.installation_date || "",
    designation: extra.designation || row.designation || "",
    assigneeStaffId: extra.assigneeStaffId || row.assignee_staff_id || "",
    deviceType: extra.deviceType || row.device_type || "",
    manufacturer: extra.manufacturer || row.manufacturer || "",
    numberOfPorts: extra.numberOfPorts ?? row.number_of_ports ?? "",
    meteringSystems: extra.meteringSystems || row.metering_systems || [],
    gps: extra.gps || row.gps || "",
    ownerName: extra.ownerName || row.owner_name || "",
    telephoneNumber: extra.telephoneNumber || row.telephone_number || "",
    vpnName: extra.vpnName || row.vpn_name || "",
    pictureUrl: extra.pictureUrl || row.picture_url || ""
  };
}

function assetToDatabase(asset) {
  const additionalData = { ...asset };
  ["id", "name", "category", "serial", "assignee", "department", "region", "district", "location", "status"].forEach((key) => delete additionalData[key]);
  return {
    id: asset.id,
    name: asset.name,
    category: normalizeCategoryName(asset.category),
    serial_number: asset.serial || null,
    assigned_to: asset.assignee || "Unassigned",
    department: asset.department || "ICT",
    region: asset.region,
    district: asset.district,
    location: asset.location || "Not specified",
    status: asset.status || "Available",
    additional_data: additionalData
  };
}

function transactionFromDatabase(row) {
  return {
    ...(row.data || {}),
    id: row.id,
    assetId: row.asset_id,
    assetName: row.asset_name,
    action: row.action,
    status: row.status,
    region: row.region,
    district: row.district,
    timestamp: row.timestamp
  };
}

function transactionToDatabase(transaction) {
  const data = { ...transaction };
  ["id", "assetId", "assetName", "action", "status", "region", "district", "timestamp"].forEach((key) => delete data[key]);
  return {
    id: transaction.id,
    asset_id: transaction.assetId,
    asset_name: transaction.assetName,
    action: transaction.action,
    status: transaction.status,
    region: transaction.region,
    district: transaction.district,
    recorded_by: currentUser()?.id,
    data,
    timestamp: transaction.timestamp
  };
}

async function loadAuthenticatedWorkspace(profile) {
  const isAdministrator = ["Administrator", "Regional ICT Support"].includes(profile.role);
  const results = await Promise.all([
    supabase.from("assets").select("*").order("name"),
    supabase.from("asset_transactions").select("*").order("timestamp", { ascending: false }).limit(1000),
    supabase.from("workspace_settings").select("data").eq("id", "default").maybeSingle(),
    supabase.from("profiles").select("*").order("display_name"),
    isAdministrator
      ? supabase.from("category_audit_log").select("*").order("timestamp", { ascending: false })
      : Promise.resolve({ data: [], error: null })
  ]);
  const failed = results.find((result) => result.error);
  if (failed) throw failed.error;

  const assets = (results[0].data || []).map(assetFromDatabase);
  const transactions = (results[1].data || []).map(transactionFromDatabase);
  const profiles = (results[3].data || []).map(profileFromDatabase);
  const currentProfile = profileFromDatabase(profile);
  const users = isAdministrator ? profiles : [currentProfile];
  const catalogs = buildCatalogs(results[2].data?.data?.catalogs, assets, users);
  districtsByRegion = catalogs.districts;
  state = {
    currentUserId: currentProfile.id,
    users,
    assets,
    auditLog: (results[4].data || []).map((entry) => ({
      id: entry.id,
      entityType: entry.entity_type,
      action: entry.action,
      category: entry.category,
      actorId: entry.actor_id || "",
      previousValue: entry.previous_value || "",
      newValue: entry.new_value || "",
      actor: entry.actor,
      role: entry.role,
      timestamp: entry.timestamp
    })),
    assetTransactions: transactions,
    catalogs
  };
  remoteDistrictKeys = [...new Set(assets.map((asset) => `${asset.region}\u0000${asset.district}`))];
  remoteBaseline = structuredClone(state);
}

async function saveState() {
  if (!authenticated || !currentUser() || currentUser().status !== "Active") {
    showToast("Sign in with an approved account before changing workspace data.", true);
    return false;
  }
  try {
    const previous = remoteBaseline || { assets: [], users: [], auditLog: [], assetTransactions: [], catalogs: {} };
    const previousAssets = new Map(previous.assets.map((asset) => [asset.id, asset]));
    const changedAssets = state.assets.filter((asset) => JSON.stringify(asset) !== JSON.stringify(previousAssets.get(asset.id)));
    if (changedAssets.length) {
      const { error } = await supabase.from("assets").upsert(changedAssets.map(assetToDatabase), { onConflict: "id" });
      if (error) throw error;
    }

    const currentAssetIds = new Set(state.assets.map((asset) => asset.id));
    const removedAssetIds = previous.assets.filter((asset) => !currentAssetIds.has(asset.id)).map((asset) => asset.id);
    if (removedAssetIds.length) {
      const { error } = await supabase.from("assets").delete().in("id", removedAssetIds);
      if (error) throw error;
    }

    const previousTransactions = new Map(previous.assetTransactions.map((transaction) => [transaction.id, transaction]));
    const changedTransactions = state.assetTransactions.filter((transaction) =>
      transaction.id && JSON.stringify(transaction) !== JSON.stringify(previousTransactions.get(transaction.id)));
    if (changedTransactions.length) {
      const { error } = await supabase.from("asset_transactions")
        .upsert(changedTransactions.map(transactionToDatabase), { onConflict: "id" });
      if (error) throw error;
    }

    if (hasRole("Administrator")) {
      const previousUsers = new Map(previous.users.map((user) => [user.id, user]));
      for (const user of state.users) {
        const oldUser = previousUsers.get(user.id);
        if (!oldUser) throw new Error("User accounts must be created through sign-up before an administrator can grant access.");
        if (JSON.stringify(user) === JSON.stringify(oldUser)) continue;
        const { error } = await supabase.from("profiles").update(profileToDatabase(user)).eq("id", user.id);
        if (error) throw error;
      }
      const activeUserIds = new Set(state.users.map((user) => user.id));
      for (const user of previous.users.filter((item) => !activeUserIds.has(item.id))) {
        const { error } = await supabase.from("profiles").update({
          is_active: false,
          approval_status: "declined"
        }).eq("id", user.id);
        if (error) throw error;
      }

      if (JSON.stringify(state.catalogs) !== JSON.stringify(previous.catalogs)) {
        const { error } = await supabase.from("workspace_settings").upsert({
          id: "default",
          data: { catalogs: state.catalogs },
          updated_by: currentUser().id
        }, { onConflict: "id" });
        if (error) throw error;
      }

      const previousAuditIds = new Set(previous.auditLog.map((entry) => entry.id));
      const newAuditEntries = state.auditLog.filter((entry) => !previousAuditIds.has(entry.id));
      if (newAuditEntries.length) {
        const { error } = await supabase.from("category_audit_log").insert(newAuditEntries.map((entry) => ({
          id: entry.id,
          entity_type: entry.entityType,
          action: entry.action,
          category: entry.category,
          actor_id: entry.actorId || currentUser().id,
          previous_value: entry.previousValue || "",
          new_value: entry.newValue || "",
          actor: entry.actor,
          role: entry.role,
          timestamp: entry.timestamp
        })));
        if (error) throw error;
      }
    }
    remoteBaseline = structuredClone(state);
    remoteDistrictKeys = [...new Set(state.assets.map((asset) => `${asset.region}\u0000${asset.district}`))];
    return true;
  } catch (error) {
    console.error("Could not save workspace data to Supabase.", error);
    showToast(`Changes could not be saved to Supabase: ${error.message || "Please try again."}`, true);
    return false;
  }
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

function isSystemInfoCategory(category) {
  return typeof category === "string" && ["laptop", "computer"].includes(category.trim().toLowerCase());
}

function categoriesForAssetForm(asset = null) {
  return state.catalogs.categories.filter((category) => category.toLowerCase() === asset?.category?.toLowerCase()
    || !state.catalogs.deletedCategories.some((deleted) => deleted.toLowerCase() === category.toLowerCase()));
}

function assetSubtitle(asset) {
  const fieldSettings = getAssetCategoryFieldSettings(asset.category);
  const networkDetails = isNetworkInfrastructureCategory(asset.category)
    ? [asset.deviceType, asset.manufacturer, fieldSettings.numberOfPorts.visible && asset.numberOfPorts != null ? `${asset.numberOfPorts} ports` : ""].filter(Boolean).join(" · ")
    : "";
  const modelNumber = fieldSettings.modelNumber.visible && asset.modelNumber ? `Model ${asset.modelNumber}` : "";
  const installationDate = fieldSettings.installationDate.visible && asset.installationDate ? `Installed ${formatDate(asset.installationDate)}` : "";
  return escapeHtml([asset.id, asset.category, modelNumber, installationDate, networkDetails].filter(Boolean).join(" · "));
}

function formatDate(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(`${value}T12:00:00`));
}

function assignedUserForAsset(asset) {
  if (!getAssetCategoryFieldSettings(asset.category).assignee.visible) return null;
  const staffId = String(asset.assigneeStaffId || "").trim().toLowerCase();
  const assignee = String(asset.assignee || "").trim().toLowerCase();
  return state.users.find((user) => staffId && String(user.staffId || "").trim().toLowerCase() === staffId)
    || state.users.find((user) =>
      assignee && [user.name, user.email, user.username].some((value) => String(value || "").trim().toLowerCase() === assignee))
    || null;
}

function assetAssigneeMarkup(asset, fieldSettings, showAssignedAsset = false) {
  const assignedUser = assignedUserForAsset(asset);
  const nameMarkup = fieldSettings.assignee.visible ? escapeHtml(assignedUser?.name || asset.assignee || "Unassigned") : "";
  const staffId = asset.assigneeStaffId || assignedUser?.staffId || "";
  const staffIdMarkup = fieldSettings.assigneeStaffId.visible && staffId
    ? `<small class="person-staff-id">Staff ID: ${escapeHtml(staffId)}</small>`
    : "";
  const username = assignedUser?.username || assignedUser?.email || "";
  const identityMarkup = showAssignedAsset && fieldSettings.assignee.visible && asset.name
    ? `<small class="person-staff-id">Assigned asset: ${escapeHtml(asset.name)}</small>`
    : fieldSettings.assignee.visible && username
      ? `<small class="person-staff-id">Username: ${escapeHtml(username)}</small>`
      : "";
  if (!fieldSettings.assignee.visible && !fieldSettings.assigneeStaffId.visible) return "—";
  const avatarMarkup = fieldSettings.assignee.visible && nameMarkup && !["Unassigned", "Retired"].includes(nameMarkup)
    ? `<span class="mini-avatar">${initials(assignedUser?.name || asset.assignee)}</span>`
    : "";
  return `<div class="person-cell">${avatarMarkup}<span>${nameMarkup || staffIdMarkup ? `${nameMarkup}${staffIdMarkup}${identityMarkup}` : "—"}</span></div>`;
}

function assetAssigneeGroupName(asset) {
  if (!getAssetCategoryFieldSettings(asset.category).assignee.visible) return "Assignee hidden";
  const assignedUser = assignedUserForAsset(asset);
  if (assignedUser?.name) return assignedUser.name;
  const assignee = typeof asset.assignee === "string" ? asset.assignee.trim() : "";
  return !assignee || ["unassigned", "retired"].includes(assignee.toLowerCase()) ? "Unassigned" : assignee;
}

function renderAssetTreeItem(asset, showAssignee = true, includeCategory = false) {
  const fieldSettings = getAssetCategoryFieldSettings(asset.category);
  const displayedAsset = assetAssigneeGroupName(asset) === "Unassigned"
    ? { ...asset, assignee: "Unassigned" }
    : { ...asset, assignee: assetAssigneeGroupName(asset), assigneeStaffId: asset.assigneeStaffId || assignedUserForAsset(asset)?.staffId || "" };
  const assigneeMarkup = assetAssigneeMarkup(displayedAsset, fieldSettings, true);
  const assigneeLabel = fieldSettings.assignee.visible
    ? `, assigned to ${escapeHtml(assetAssigneeGroupName(asset))}`
    : "";
  const metadata = [
    asset.id,
    ...(includeCategory ? [asset.category] : []),
    asset.region || "Unassigned",
    asset.district || "Unassigned"
  ].filter(Boolean).join(" · ");
  return `<li>
    <button type="button" class="asset-tree-item" data-action="view-asset" data-id="${escapeHtml(asset.id)}" aria-label="View details for ${escapeHtml(asset.name)}${assigneeLabel}">
      <span class="asset-type-icon">${assetIcon(asset.category)}</span>
      <span class="asset-tree-copy"><strong>${escapeHtml(asset.name)}</strong><small>${escapeHtml(metadata)}</small>${showAssignee ? `<span class="asset-tree-assignee"><span class="asset-tree-assignee-label">Assigned to</span>${assigneeMarkup}</span>` : ""}${fieldSettings.designation.visible && asset.designation ? `<small>Designation: ${escapeHtml(asset.designation)}</small>` : ""}</span>
      ${badge(asset.status || "Unknown")}
    </button>
  </li>`;
}

function renderAssetTreeList(assets) {
  const rows = [...assets]
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
    .map((asset) => {
      const fieldSettings = getAssetCategoryFieldSettings(asset.category);
      const assignedUser = assignedUserForAsset(asset);
      const assignee = assetAssigneeGroupName(asset);
      const assigned = !["Unassigned", "Assignee hidden"].includes(assignee);
      const username = fieldSettings.assignee.visible
        ? assignedUser?.username || assignedUser?.email || asset.assigneeUsername || asset.assigneeEmail || "—"
        : "—";
      const staffId = fieldSettings.assigneeStaffId.visible
        ? asset.assigneeStaffId || assignedUser?.staffId || "—"
        : "—";
      const assetAction = assigned ? "show-assigned-user" : "view-asset";
      const assetActionAttributes = assigned
        ? `data-assignee="${escapeHtml(assignee)}" aria-label="Show all assets assigned to ${escapeHtml(assignee)}"`
        : `data-id="${escapeHtml(asset.id)}" aria-label="View details for ${escapeHtml(asset.name)}"`;
      const assigneeMarkup = !fieldSettings.assignee.visible
        ? "Assignee hidden"
        : assigned
          ? `<button type="button" class="text-button asset-tree-assignee-link" data-action="show-assigned-user" data-assignee="${escapeHtml(assignee)}" aria-label="Show assets assigned to ${escapeHtml(assignee)}">${escapeHtml(assignee)}</button>`
          : escapeHtml(assignee);
      return `<tr>
        <td><button type="button" class="asset-tree-list-asset" data-action="${assetAction}" ${assetActionAttributes}><span class="asset-type-icon">${assetIcon(asset.category)}</span><span><strong>${escapeHtml(asset.name)}</strong><small>${escapeHtml(asset.id)}</small></span></button></td>
        <td>${escapeHtml(asset.category || "—")}</td>
        <td>${assigneeMarkup}</td>
        <td>${fieldSettings.designation.visible ? escapeHtml(asset.designation || "—") : "—"}</td>
        <td>${escapeHtml(username)}</td>
        <td>${escapeHtml(staffId)}</td>
        <td>${escapeHtml(asset.region || "—")}</td>
        <td>${escapeHtml(asset.district || "—")}</td>
        <td>${badge(asset.status || "Unknown")}</td>
      </tr>`;
    }).join("");
  return `<div class="table-wrap"><table class="data-table asset-tree-list-table"><thead><tr><th>Asset</th><th>Category</th><th>Assigned user</th><th>Designation</th><th>Username / email</th><th>Staff ID</th><th>Region</th><th>District</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

function renderAssetLocationTypeFilters(assets) {
  const regionsInScope = uniqueCatalogValues(assets.map((asset) => asset.region));
  if (assetRegionFilter !== "All regions" && !regionsInScope.includes(assetRegionFilter)) assetRegionFilter = "All regions";
  const assetsInRegion = assetRegionFilter === "All regions"
    ? assets
    : assets.filter((asset) => asset.region === assetRegionFilter);
  const districtsInScope = uniqueCatalogValues(assetsInRegion.map((asset) => asset.district));
  if (assetDistrictFilter !== "All districts" && !districtsInScope.includes(assetDistrictFilter)) assetDistrictFilter = "All districts";
  const assetTypes = uniqueCatalogValues([...state.catalogs.categories, ...assets.map((asset) => asset.category)])
    .sort((a, b) => a.localeCompare(b));
  if (assetTypeFilter !== "All asset types" && !assetTypes.includes(assetTypeFilter)) assetTypeFilter = "All asset types";
  return `<div class="asset-location-filters" role="group" aria-label="Filter assets by region, district, and type">
    <label class="asset-filter-field"><span>Region</span><select id="asset-region-filter" class="filter-select" aria-label="Filter by region"><option ${assetRegionFilter === "All regions" ? "selected" : ""}>All regions</option>${regionsInScope.sort((a, b) => a.localeCompare(b)).map((region) => `<option value="${escapeHtml(region)}" ${assetRegionFilter === region ? "selected" : ""}>${escapeHtml(region)}</option>`).join("")}</select></label>
    <label class="asset-filter-field"><span>District</span><select id="asset-district-filter" class="filter-select" aria-label="Filter by district"><option ${assetDistrictFilter === "All districts" ? "selected" : ""}>All districts</option>${districtsInScope.sort((a, b) => a.localeCompare(b)).map((district) => `<option value="${escapeHtml(district)}" ${assetDistrictFilter === district ? "selected" : ""}>${escapeHtml(district)}</option>`).join("")}</select></label>
    <label class="asset-filter-field"><span>Asset type</span><select id="asset-type-filter" class="filter-select" aria-label="Filter by asset type"><option ${assetTypeFilter === "All asset types" ? "selected" : ""}>All asset types</option>${assetTypes.map((category) => `<option value="${escapeHtml(category)}" ${assetTypeFilter === category ? "selected" : ""}>${escapeHtml(category)}</option>`).join("")}</select></label>
  </div>`;
}

function filterAssetsByLocationAndType(assets) {
  return assets.filter((asset) =>
    (assetRegionFilter === "All regions" || asset.region === assetRegionFilter)
    && (assetDistrictFilter === "All districts" || asset.district === assetDistrictFilter)
    && (assetTypeFilter === "All asset types" || asset.category?.toLowerCase() === assetTypeFilter.toLowerCase()));
}

function renderDashboardAssigneeFilter(assets) {
  const assigneeOptions = uniqueCatalogValues(assets.map(assetAssigneeGroupName)).sort((a, b) => a.localeCompare(b));
  if (dashboardAssigneeFilter !== "All users" && !assigneeOptions.includes(dashboardAssigneeFilter)) {
    dashboardAssigneeFilter = "All users";
  }
  return `<label class="dashboard-filter"><span>Assigned user</span><select id="dashboard-assignee-filter" class="filter-select" aria-label="Filter dashboard by assigned user"><option value="All users" ${dashboardAssigneeFilter === "All users" ? "selected" : ""}>All users</option>${assigneeOptions.map((assignee) => `<option value="${escapeHtml(assignee)}" ${dashboardAssigneeFilter === assignee ? "selected" : ""}>${escapeHtml(assignee)}</option>`).join("")}</select></label>`;
}

function assetRow(asset, actions = true) {
  const canEdit = canManageAssets();
  const fieldSettings = getAssetCategoryFieldSettings(asset.category);
  const assigneeMarkup = assetAssigneeMarkup(asset, fieldSettings);
  return `<tr>
    <td><div class="asset-name-cell"><span class="asset-type-icon">${assetIcon(asset.category)}</span><div><div class="asset-title">${escapeHtml(asset.name)}</div><div class="asset-subtitle">${assetSubtitle(asset)}</div></div></div></td>
    <td>${fieldSettings.serial.visible ? escapeHtml(asset.serial || "—") : "—"}</td>
    <td>${fieldSettings.domainName.visible ? escapeHtml(asset.domainName || "—") : "—"}</td>
    <td>${assigneeMarkup}</td>
    <td>${fieldSettings.designation.visible ? escapeHtml(asset.designation || "—") : "—"}</td>
    <td>${fieldSettings.department.visible ? escapeHtml(asset.department || "ICT") : "—"}</td>
    <td>${fieldSettings.region.visible ? escapeHtml(asset.region || "Unassigned") : "—"}</td>
    <td>${fieldSettings.district.visible ? escapeHtml(asset.district || "Unassigned") : "—"}</td>
    <td>${fieldSettings.status.visible ? badge(asset.status) : "—"}</td>
    <td>${fieldSettings.office.visible ? escapeHtml(asset.location || "Not specified") : "—"}</td>
    ${actions ? `<td><div class="button-row">${canEdit ? `<button class="icon-button" data-action="edit-asset" data-id="${escapeHtml(asset.id)}" aria-label="Edit ${escapeHtml(asset.name)}" title="Edit asset">✎</button>` : ""}${hasRole("Administrator") ? `<button class="icon-button" data-action="delete-asset" data-id="${escapeHtml(asset.id)}" aria-label="Delete ${escapeHtml(asset.name)}" title="Delete asset">×</button>` : ""}</div></td>` : ""}
  </tr>`;
}

function overviewAssetRow(asset) {
  const canEdit = canManageAssets();
  const fieldSettings = getAssetCategoryFieldSettings(asset.category);
  const assigneeMarkup = assetAssigneeMarkup(asset, fieldSettings);
  return `<tr>
    <td><div class="asset-name-cell"><span class="asset-type-icon">${assetIcon(asset.category)}</span><div><div class="asset-title">${escapeHtml(asset.name)}</div><div class="asset-subtitle">${assetSubtitle(asset)}</div></div></div></td>
    <td>${fieldSettings.serial.visible ? escapeHtml(asset.serial || "—") : "—"}</td>
    <td>${fieldSettings.domainName.visible ? escapeHtml(asset.domainName || "—") : "—"}</td>
    <td>${assigneeMarkup}</td>
    <td>${fieldSettings.designation.visible ? escapeHtml(asset.designation || "—") : "—"}</td>
    <td>${badge(asset.status)}</td>
    <td><div class="button-row"><button class="text-button" data-action="view-asset" data-id="${escapeHtml(asset.id)}">View details</button>${canEdit ? `<button class="icon-button" data-action="edit-asset" data-id="${escapeHtml(asset.id)}" aria-label="Edit ${escapeHtml(asset.name)}" title="Edit asset">✎</button>` : ""}${hasRole("Administrator") ? `<button class="icon-button" data-action="delete-asset" data-id="${escapeHtml(asset.id)}" aria-label="Delete ${escapeHtml(asset.name)}" title="Delete asset">×</button>` : ""}</div></td>
  </tr>`;
}

function render() {
  const root = document.getElementById("page-content");
  document.body.classList.toggle("login-mode", !authenticated);
  if (!authenticated) {
    root.innerHTML = approvalPending ? renderPendingApproval()
      : activePage === "signup" ? renderSignup()
        : activePage === "reset-password" ? renderPasswordRecovery()
          : renderLogin();
    const signupForm = document.getElementById("signup-form");
    const loginForm = document.getElementById("login-form");
    const passwordRecoveryForm = document.getElementById("password-recovery-form");
    if (signupForm) {
      signupForm.addEventListener("submit", submitSignup);
      document.getElementById("signup-region").addEventListener("change", (event) => {
        renderDistrictCheckboxes(document.getElementById("signup-districts"), event.target.value);
      });
      renderDistrictCheckboxes(document.getElementById("signup-districts"), "");
    }
    if (loginForm) loginForm.addEventListener("submit", submitLogin);
    if (passwordRecoveryForm) passwordRecoveryForm.addEventListener("submit", submitPasswordRecovery);
    return;
  }
  if (activePage === "categories" && !hasRole("Administrator")) activePage = "overview";
  if (activePage === "users" && !hasRole("Administrator")) activePage = "overview";
  if (activePage === "reports" && !canViewReports()) activePage = "overview";
  if (activePage === "signup") activePage = "overview";
  if (["check-in", "check-out"].includes(activePage) && !canManageAssets()) activePage = "overview";
  document.querySelectorAll(".nav-link").forEach((link) => {
    link.classList.toggle("active", link.dataset.page === activePage);
    if (link.hasAttribute("data-admin-only")) link.hidden = !hasRole("Administrator");
    if (link.hasAttribute("data-reports-only")) link.hidden = !canViewReports();
    if (link.hasAttribute("data-asset-management-only")) link.hidden = !canManageAssets();
    if (link.dataset.page === "signup") link.hidden = true;
  });
  document.getElementById("asset-nav-count").textContent = visibleAssets().length;
  document.getElementById("current-user-role").textContent = `${currentUser()?.role || ""} · ${currentUser()?.name || ""}`;
  document.getElementById("page-crumb").textContent = ({
    overview: "Overview",
    assets: "Asset register",
    "all-assets-by-category": "Asset-Tree",
    "check-out": "Check out",
    "check-in": "Check in",
    categories: "Categories",
    offices: "Offices",
    reports: "Regional reports",
    users: "User & access",
    signup: "Sign up"
  })[activePage] || "Overview";
  document.getElementById("profile-button").textContent = initials(currentUser()?.name || "User");
  root.innerHTML = activePage === "overview" ? renderOverview()
    : activePage === "assets" ? renderAssets()
      : activePage === "all-assets-by-category" ? renderAllAssetsByCategory()
        : activePage === "check-out" ? renderCheckOut()
          : activePage === "check-in" ? renderCheckIn()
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
        <div class="login-brand-copy"><strong>EASTERN-TEMA-VOLTA</strong><span>ICT ASSET-HUB</span></div>
      </div>
      <div class="login-heading"><h1>Welcome back</h1><p>Sign in to continue to your workspace.</p></div>
      ${authInitializationError ? `<div class="signup-auth-note" role="alert">${escapeHtml(authInitializationError)}</div>` : ""}
      <form id="login-form" class="login-form">
        <div class="field"><label for="login-email">Email</label><input id="login-email" name="email" type="email" required autocomplete="username" placeholder="name@organisation.org"></div>
        <div class="field"><label for="login-password">Password</label><div class="password-input-wrap"><input id="login-password" name="password" type="password" required autocomplete="current-password" placeholder="Enter your password"><button class="password-toggle" type="button" data-action="toggle-password" aria-controls="login-password" aria-label="Show password" aria-pressed="false">Show</button></div></div>
        <button class="primary-button login-submit" type="submit">Sign in</button>
      </form>
      <button class="login-link forgot-link" data-action="forgot-password">Forgot password?</button>
      <div class="login-divider"><span>or</span></div>
      <button class="google-button" data-action="google-login"><span class="google-mark">G</span>Continue with Google</button>
      <button class="google-button" data-action="microsoft-login"><span class="microsoft-mark" aria-hidden="true"><span></span><span></span><span></span><span></span></span>Continue with Microsoft</button>
      <p class="login-signup">Don't have an account? <button class="login-link" data-page="signup">Create one</button></p>
      ${signupSubmitted ? `<div class="signup-success"><strong>Request submitted</strong><span>Check your email if confirmation is required. After confirmation, an administrator must approve your account and assign a role.</span></div>` : ""}
    </section>
  </div>`;
}

function renderPasswordRecovery() {
  return `<div class="login-page">
    <section class="panel login-card">
      <div class="login-brand">
        <img class="login-logo" src="assets/ecg-logo.png" alt="Electricity Company of Ghana logo">
        <div class="login-brand-copy"><strong>EASTERN-TEMA-VOLTA</strong><span>ICT ASSET-HUB</span></div>
      </div>
      <div class="login-heading"><h1>Set a new password</h1><p>Choose a new password for your account.</p></div>
      ${authInitializationError ? `<div class="signup-auth-note" role="alert">${escapeHtml(authInitializationError)}</div>` : ""}
      <form id="password-recovery-form" class="login-form">
        <div class="field"><label for="recovery-password">New password</label><input id="recovery-password" name="password" type="password" required minlength="8" autocomplete="new-password" placeholder="At least 8 characters"></div>
        <div class="field"><label for="recovery-password-confirm">Confirm new password</label><input id="recovery-password-confirm" name="confirmPassword" type="password" required minlength="8" autocomplete="new-password" placeholder="Re-enter your new password"></div>
        <button class="primary-button login-submit" type="submit">Update password</button>
      </form>
    </section>
  </div>`;
}

async function submitLogin(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: String(form.get("email") || "").trim().toLowerCase(),
      password: String(form.get("password") || "")
    });
    if (error) {
      authInitializationError = error.message;
      render();
      return;
    }
    authInitializationError = "";
    await handleAuthenticatedSession(data.user);
  } catch (error) {
    authInitializationError = `Sign-in failed: ${error.message || "Please try again."}`;
    render();
  }
}

async function submitPasswordRecovery(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const password = String(form.get("password") || "");
  const confirmPassword = String(form.get("confirmPassword") || "");
  if (password.length < 8) {
    authInitializationError = "Your password must be at least 8 characters.";
    render();
    return;
  }
  if (password !== confirmPassword) {
    authInitializationError = "The passwords do not match.";
    render();
    return;
  }
  try {
    const { data, error } = await supabase.auth.updateUser({ password });
    if (error) {
      authInitializationError = `Password could not be updated: ${error.message}`;
      render();
      return;
    }
    passwordRecoveryActive = false;
    authInitializationError = "";
    if (data.user) await handleAuthenticatedSession(data.user);
    else {
      activePage = "login";
      authInitializationError = "Your password was updated. Sign in with your new password.";
      render();
    }
  } catch (error) {
    authInitializationError = `Password could not be updated: ${error.message || "Please try again."}`;
    render();
  }
}

function renderPendingApproval() {
  const profile = state.users.find((user) => user.id === state.currentUserId);
  const isDeclined = profile?.status === "Declined";
  const isInactive = profile?.status === "Inactive";
  const heading = isDeclined ? "Access request declined" : isInactive ? "Account access is inactive" : "Approval pending";
  const message = isDeclined
    ? "Your request was declined. Contact your ICT administrator if you believe this is an error."
    : isInactive
      ? "Your account is currently inactive. Contact your ICT administrator to restore access."
      : "Your account is signed in, but no workspace resources are available until an administrator approves your request and assigns a role.";
  return `<div class="login-page"><section class="panel login-card">
    <div class="login-brand"><img class="login-logo" src="assets/ecg-logo.png" alt=""><div class="login-brand-copy"><strong>EASTERN-TEMA-VOLTA</strong><span>ICT ASSET-HUB</span></div></div>
    <div class="login-heading"><h1>${heading}</h1><p>${escapeHtml(message)}</p></div>
    ${profile?.email ? `<div class="signup-auth-note">Signed in as ${escapeHtml(profile.email)} · Requested role: ${escapeHtml(profile.role)}</div>` : ""}
    ${!isDeclined && !isInactive ? `<button type="button" class="secondary-button" data-action="refresh-approval">Check approval status</button>` : ""}
    <button type="button" class="secondary-button" data-action="logout">Sign out</button>
  </section></div>`;
}

function resetWorkspaceState() {
  state = { currentUserId: "", users: [], assets: [], auditLog: [], assetTransactions: [], catalogs: buildCatalogs(null, [], []) };
  districtsByRegion = state.catalogs.districts;
  remoteBaseline = null;
  remoteDistrictKeys = [];
  authenticated = false;
  approvalPending = false;
  activePage = "login";
}

async function handleAuthenticatedSession(authUser) {
  if (!authUser?.id) {
    resetWorkspaceState();
    render();
    return;
  }
  let profile;
  try {
    const result = await supabase.from("profiles").select("*").eq("id", authUser.id).maybeSingle();
    if (result.error) throw result.error;
    profile = result.data;
  } catch (error) {
    resetWorkspaceState();
    authInitializationError = `Could not verify workspace access: ${error.message}`;
    render();
    return;
  }
  if (!profile) {
    resetWorkspaceState();
    authInitializationError = "No workspace profile was found for this account. Contact an administrator.";
    render();
    return;
  }
  if (!("approval_status" in profile)) {
    resetWorkspaceState();
    authInitializationError = "Workspace database setup is incomplete. Ask an administrator to apply the pending Supabase migrations, then sign in again.";
    render();
    return;
  }
  const user = profileFromDatabase(profile);
  state.users = [user];
  state.currentUserId = user.id;
  if (!profile.is_active || profile.approval_status !== "active") {
    authenticated = false;
    approvalPending = true;
    remoteBaseline = null;
    remoteDistrictKeys = [];
    authInitializationError = "";
    render();
    return;
  }
  try {
    await loadAuthenticatedWorkspace(profile);
    authenticated = true;
    approvalPending = false;
    authInitializationError = "";
    activePage = "overview";
    render();
  } catch (loadError) {
    resetWorkspaceState();
    const message = loadError.message || "Please try again.";
    authInitializationError = /Could not find the table|does not exist/i.test(message)
      ? "Workspace database setup is incomplete. Ask an administrator to apply the pending Supabase migrations, then sign in again."
      : `Could not load workspace resources: ${message}`;
    render();
  }
}

async function initializeSupabaseAuth() {
  supabase.auth.onAuthStateChange((event) => {
    if (event === "PASSWORD_RECOVERY") {
      passwordRecoveryActive = true;
      activePage = "reset-password";
      authInitializationError = "";
      render();
      return;
    }
    if (event === "SIGNED_OUT") {
      resetWorkspaceState();
      authInitializationError = "";
      passwordRecoveryActive = false;
      activePage = "login";
      render();
    }
  });
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    authInitializationError = `Could not restore your sign-in session: ${error.message}`;
    render();
    return;
  }
  if (data.session) {
    if (passwordRecoveryActive) {
      activePage = "reset-password";
      render();
      return;
    }
    await handleAuthenticatedSession(data.session.user);
    return;
  }
  render();
}

async function signOutOfWorkspace() {
  try {
    const { error } = await supabase.auth.signOut();
    if (error) {
      showToast(`Could not sign out: ${error.message}`, true);
      return;
    }
    resetWorkspaceState();
    authInitializationError = "";
    signupSubmitted = false;
    render();
  } catch (error) {
    showToast(`Could not sign out: ${error.message || "Please try again."}`, true);
  }
}

async function refreshApprovalStatus() {
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) return showToast(`Could not check approval status: ${error.message}`, true);
    if (!data.user) return showToast("Sign in again to check your approval status.", true);
    await handleAuthenticatedSession(data.user);
  } catch (error) {
    showToast(`Could not check approval status: ${error.message || "Please try again."}`, true);
  }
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
  const allScopedAssets = visibleAssets();
  const locationFilterMarkup = renderAssetLocationTypeFilters(allScopedAssets);
  const locationFilteredAssets = filterAssetsByLocationAndType(allScopedAssets);
  const assigneeFilterMarkup = renderDashboardAssigneeFilter(locationFilteredAssets);
  const scopedAssets = dashboardAssigneeFilter === "All users"
    ? locationFilteredAssets
    : locationFilteredAssets.filter((asset) => assetAssigneeGroupName(asset) === dashboardAssigneeFilter);
  const activeAssets = scopedAssets.filter((asset) => asset.status !== "Retired");
  const assigned = scopedAssets.filter((asset) => asset.status === "Assigned").length;
  const available = scopedAssets.filter((asset) => asset.status === "Available").length;
  const repair = scopedAssets.filter((asset) => asset.status === "Repair").length;
  const departmentCount = new Set(activeAssets.map((asset) => asset.department)).size;
  const activeUserCount = state.users.filter((user) => user.status === "Active").length;
  const categoryCounts = state.catalogs.categories.map((category) => ({
    category, count: scopedAssets.filter((asset) => asset.category?.toLowerCase() === category.toLowerCase() && asset.status !== "Retired").length
  }));
  const latest = [...scopedAssets].slice(0, 5);
  return `<div class="page-heading"><div><div class="eyebrow">ICT OPERATIONS</div><h1>Good ${greeting()}, ${escapeHtml(currentUser()?.name.split(" ")[0] || "there")}</h1><p>Showing assets for ${escapeHtml(assetScopeDescription())}.</p></div><div class="button-row dashboard-actions">${canManageAssets() ? `<button class="primary-button" data-action="new-asset"><span>＋</span> Add an asset</button>` : ""}</div></div>
    <div class="asset-view-filter-bar">${locationFilterMarkup}${assigneeFilterMarkup}</div>
    <div class="stat-grid">
      <button type="button" class="stat-card dashboard-stat-card" data-action="dashboard-detail" data-detail="active-assets" aria-label="View tracked asset details"><span class="stat-top"><span>Tracked assets</span><span class="stat-icon">▣</span></span><span class="stat-value">${activeAssets.length}</span><span class="stat-note">Across ${departmentCount} department${departmentCount === 1 ? "" : "s"}</span></button>
      <button type="button" class="stat-card dashboard-stat-card" data-action="dashboard-detail" data-detail="assigned" aria-label="View assigned asset details"><span class="stat-top"><span>Currently assigned</span><span class="stat-icon">♙</span></span><span class="stat-value">${assigned}</span><span class="stat-note"><span class="positive">${activeAssets.length ? Math.round(assigned / activeAssets.length * 100) : 0}%</span> of active assets</span></button>
      <button type="button" class="stat-card dashboard-stat-card" data-action="dashboard-detail" data-detail="available" aria-label="View assets ready to deploy"><span class="stat-top"><span>Ready to deploy</span><span class="stat-icon">✓</span></span><span class="stat-value">${available}</span><span class="stat-note">Available for allocation</span></button>
      <button type="button" class="stat-card dashboard-stat-card" data-action="dashboard-detail" data-detail="repair" aria-label="View assets needing attention"><span class="stat-top"><span>Needs attention</span><span class="stat-icon">!</span></span><span class="stat-value">${repair}</span><span class="stat-note">${repair ? "Awaiting repair or assessment" : "No repairs outstanding"}</span></button>
    </div>
    <div class="dashboard-grid">
      <section class="panel"><div class="panel-header"><div><h2>Recently added assets</h2><div class="panel-subtitle">A quick look at your latest register entries</div></div><button class="text-button" data-action="navigate-assets">View register →</button></div>
        <div class="table-wrap"><table class="data-table"><thead><tr><th>Asset</th><th>Serial number</th><th>Domain / machine name</th><th>Assigned to</th><th>Designation</th><th>Status</th><th></th></tr></thead><tbody>${latest.map(overviewAssetRow).join("")}</tbody></table></div>
        ${latest.length ? "" : `<div class="empty-state"><strong>No assets yet</strong>Add your first asset to get started.</div>`}
      </section>
      <section class="panel"><div class="panel-header"><div><h2>Assets by category</h2><div class="panel-subtitle">Select a category to view its assets</div></div></div><div class="panel-body"><div class="category-list">${categoryCounts.map(({ category, count }) => `<button type="button" class="category-row dashboard-category-row" data-action="dashboard-detail" data-detail="category" data-category="${escapeHtml(category)}" aria-label="View ${escapeHtml(category)} asset details"><span>${escapeHtml(category)}</span><span class="category-track"><span class="category-fill" style="width:${activeAssets.length ? Math.max(count / activeAssets.length * 100, count ? 5 : 0) : 0}%"></span></span><strong>${count}</strong></button>`).join("")}</div></div></section>
      <section class="panel"><div class="panel-header"><div><h2>Register activity</h2><div class="panel-subtitle">Latest inventory updates</div></div><span class="eyebrow" style="margin:0">THIS SESSION</span></div><div class="panel-body"><div class="activity-list">
        <button type="button" class="activity-item dashboard-activity-link" data-action="dashboard-detail" data-detail="all-assets"><span class="activity-symbol">▣</span><span class="activity-copy"><strong>${allScopedAssets.length} asset${allScopedAssets.length === 1 ? "" : "s"}</strong> visible in your scope<span class="activity-time">Inventory overview</span></span></button>
        ${hasRole("Administrator")
          ? `<button type="button" class="activity-item dashboard-activity-link" data-action="dashboard-detail" data-detail="users"><span class="activity-symbol">♙</span><span class="activity-copy"><strong>${activeUserCount} active user${activeUserCount === 1 ? "" : "s"}</strong> ${activeUserCount === 1 ? "has" : "have"} workspace access<span class="activity-time">User &amp; access</span></span></button>`
          : `<div class="activity-item"><span class="activity-symbol">♙</span><div class="activity-copy"><strong>${activeUserCount} active user${activeUserCount === 1 ? "" : "s"}</strong> ${activeUserCount === 1 ? "has" : "have"} workspace access<div class="activity-time">User &amp; access</div></div></div>`}
        <button type="button" class="activity-item dashboard-activity-link" data-action="dashboard-detail" data-detail="available"><span class="activity-symbol">✓</span><span class="activity-copy"><strong>${available} asset${available === 1 ? "" : "s"}</strong> ${available === 1 ? "is" : "are"} available for assignment<span class="activity-time">Asset availability</span></span></button>
      </div></div></section>
    </div>`;
}

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
}

function renderAssets() {
  const categoryFilterOptions = state.catalogs.categories;
  const filtered = visibleAssets().filter((asset) => {
    const haystack = [asset.id, asset.name, asset.designation, asset.modelNumber, asset.installationDate, asset.serial, asset.domainName, asset.assignee, asset.assigneeStaffId, asset.department, asset.region, asset.district, asset.location, asset.meteringSystems?.join(" "), asset.gps, asset.ownerName, asset.telephoneNumber, asset.vpnName, asset.deviceType, asset.manufacturer, asset.numberOfPorts].join(" ").toLowerCase();
    return haystack.includes(assetSearch.toLowerCase())
      && (assetStatusFilter === "All statuses"
        || assetStatusFilter === "Active assets" && asset.status !== "Retired"
        || asset.status === assetStatusFilter)
      && (assetCategoryFilter === "All categories" || asset.category?.toLowerCase() === assetCategoryFilter.toLowerCase());
  });
  return `<div class="page-heading"><div><div class="eyebrow">INVENTORY</div><h1>Asset register</h1><p>Showing assets for ${escapeHtml(assetScopeDescription())}.</p></div>${canManageAssets() ? `<button class="primary-button" data-action="new-asset"><span>＋</span> Add asset</button>` : ""}</div>
    <section class="panel">
      <div class="toolbar"><div class="toolbar-left"><div class="search-box"><input id="asset-search" type="search" placeholder="Search assets, device types, serials…" value="${escapeHtml(assetSearch)}" aria-label="Search assets"></div><select id="asset-status-filter" class="filter-select" aria-label="Filter by status">${["All statuses", "Active assets", "Assigned", "Available", "Repair", "Retired"].map((option) => `<option ${assetStatusFilter === option ? "selected" : ""}>${option}</option>`).join("")}</select><select id="asset-category-filter" class="filter-select" aria-label="Filter by category">${["All categories", ...categoryFilterOptions].map((option) => `<option value="${escapeHtml(option)}" ${assetCategoryFilter === option ? "selected" : ""}>${escapeHtml(option)}</option>`).join("")}</select></div><div class="toolbar-right"><button class="secondary-button" data-action="export-assets">⇩ <span>Export CSV</span></button></div></div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Asset</th><th>Serial number</th><th>Domain / machine name</th><th>Assigned to</th><th>Designation</th><th>Department</th><th>Region</th><th>District</th><th>Status</th><th>Office</th><th></th></tr></thead><tbody>${filtered.map((asset) => assetRow(asset)).join("")}</table>${filtered.length ? "" : `<div class="empty-state"><strong>No matching assets</strong>Try changing your search or filters.</div>`}</div>
      <div class="table-footer"><span>Showing ${filtered.length ? 1 : 0}–${filtered.length} of ${filtered.length} asset${filtered.length === 1 ? "" : "s"}</span><span>Inventory is stored in this browser</span></div>
    </section>`;
}

function repairResolutionTimestamp(asset) {
  if (asset.repairResolvedAt) return asset.repairResolvedAt;
  const latestTransaction = state.assetTransactions.find((transaction) => transaction.assetId === asset.id);
  return latestTransaction?.action === "Repair resolved" && latestTransaction.status === "Available"
    ? latestTransaction.timestamp || ""
    : "";
}

function hasRepairResolutionForCheckOut(asset) {
  return asset.status === "Available" && Boolean(repairResolutionTimestamp(asset));
}

function filterResolvedAssetsForCheckOut(assets, filters) {
  const search = filters.search.trim().toLowerCase();
  return assets.filter((asset) => {
    const resolvedAt = repairResolutionTimestamp(asset);
    const parsedResolutionDate = resolvedAt ? new Date(resolvedAt) : null;
    const resolvedDate = parsedResolutionDate && !Number.isNaN(parsedResolutionDate.getTime())
      ? parsedResolutionDate.toISOString().slice(0, 10)
      : "";
    const searchText = [
      asset.id, asset.name, asset.designation, asset.category, asset.modelNumber, asset.serial,
      asset.region, asset.district, asset.location
    ].join(" ").toLowerCase();
    return (filters.region === "All regions" || asset.region === filters.region)
      && (filters.district === "All districts" || asset.district === filters.district)
      && (filters.category === "All categories" || asset.category?.toLowerCase() === filters.category.toLowerCase())
      && ((!filters.resolvedFrom && !filters.resolvedTo) || Boolean(resolvedDate)
        && (!filters.resolvedFrom || resolvedDate >= filters.resolvedFrom)
        && (!filters.resolvedTo || resolvedDate <= filters.resolvedTo))
      && (!search || searchText.includes(search));
  });
}

function renderCheckOut() {
  const resolvedAssets = visibleAssets()
    .filter(hasRepairResolutionForCheckOut)
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  const regionsInScope = uniqueCatalogValues(resolvedAssets.map((asset) => asset.region)).sort((a, b) => a.localeCompare(b));
  const districtsInScope = uniqueCatalogValues(resolvedAssets.map((asset) => asset.district)).sort((a, b) => a.localeCompare(b));
  const categoriesInScope = uniqueCatalogValues(resolvedAssets.map((asset) => asset.category)).sort((a, b) => a.localeCompare(b));
  if (checkOutFilters.region !== "All regions" && !regionsInScope.includes(checkOutFilters.region)) checkOutFilters.region = "All regions";
  if (checkOutFilters.district !== "All districts" && !districtsInScope.includes(checkOutFilters.district)) checkOutFilters.district = "All districts";
  if (checkOutFilters.category !== "All categories" && !categoriesInScope.includes(checkOutFilters.category)) checkOutFilters.category = "All categories";
  const availableAssets = filterResolvedAssetsForCheckOut(resolvedAssets, checkOutFilters);
  const filterMarkup = `<form id="checkout-search-form" class="asset-view-filter-bar checkout-filter-bar" role="search" aria-label="Filter resolved assets for check out">
      <div class="asset-location-filters">
        <label class="asset-filter-field"><span>Region</span><select id="checkout-region-filter" name="region" class="filter-select"><option value="All regions" ${checkOutFilters.region === "All regions" ? "selected" : ""}>All regions</option>${regionsInScope.map((region) => `<option value="${escapeHtml(region)}" ${checkOutFilters.region === region ? "selected" : ""}>${escapeHtml(region)}</option>`).join("")}</select></label>
        <label class="asset-filter-field"><span>District</span><select id="checkout-district-filter" name="district" class="filter-select"><option value="All districts" ${checkOutFilters.district === "All districts" ? "selected" : ""}>All districts</option>${districtsInScope.map((district) => `<option value="${escapeHtml(district)}" ${checkOutFilters.district === district ? "selected" : ""}>${escapeHtml(district)}</option>`).join("")}</select></label>
        <label class="asset-filter-field"><span>Asset category</span><select id="checkout-category-filter" name="category" class="filter-select"><option value="All categories" ${checkOutFilters.category === "All categories" ? "selected" : ""}>All categories</option>${categoriesInScope.map((category) => `<option value="${escapeHtml(category)}" ${checkOutFilters.category === category ? "selected" : ""}>${escapeHtml(category)}</option>`).join("")}</select></label>
        <label class="asset-filter-field"><span>Resolved from</span><input id="checkout-resolved-from" name="resolvedFrom" class="filter-select" type="date" value="${escapeHtml(checkOutFilters.resolvedFrom)}"></label>
        <label class="asset-filter-field"><span>Resolved to</span><input id="checkout-resolved-to" name="resolvedTo" class="filter-select" type="date" value="${escapeHtml(checkOutFilters.resolvedTo)}"></label>
        <label class="asset-filter-field checkout-search-field"><span>Search assets</span><input id="checkout-asset-search" name="search" class="filter-select" type="search" placeholder="Name, ID, serial…" value="${escapeHtml(checkOutFilters.search)}"></label>
        <button type="submit" class="primary-button">Search</button>
      </div>
    </form>`;
  const rows = availableAssets.map((asset) => `<tr>
    <td><div class="asset-name-cell"><span class="asset-type-icon">${assetIcon(asset.category)}</span><div><div class="asset-title">${escapeHtml(asset.name)}</div><div class="asset-subtitle">${escapeHtml(asset.id)}</div></div></div></td>
    <td>${escapeHtml(asset.category)}</td>
    <td>${escapeHtml(`${asset.region || "—"} · ${asset.district || "—"}`)}</td>
    <td><button class="secondary-button" data-action="checkout-asset" data-id="${escapeHtml(asset.id)}">Check out</button></td>
  </tr>`).join("");
  return `<div class="page-heading"><div><div class="eyebrow">INVENTORY</div><h1>Check out assets</h1><p>Only assets with a resolved repair are available for check-out within ${escapeHtml(assetScopeDescription())}.</p></div></div>
    <section class="panel">
      <div class="panel-header"><div><h2>Resolved assets ready for check out</h2><div class="panel-subtitle">${availableAssets.length} resolved asset${availableAssets.length === 1 ? "" : "s"} ready to issue</div></div></div>
      ${filterMarkup}
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Asset</th><th>Category</th><th>Region · District</th><th></th></tr></thead><tbody>${rows}</tbody></table>${availableAssets.length ? "" : `<div class="empty-state"><strong>${resolvedAssets.length ? "No resolved assets match these filters" : "No resolved assets ready for check out"}</strong>${resolvedAssets.length ? "Try changing the search or filters." : "Assets appear here after their repair is marked resolved."}</div>`}</div>
    </section>
    ${renderAssetMovementHistory()}`;
}

function repairDetailsForAsset(asset) {
  const repairTransactions = state.assetTransactions.filter((transaction) => transaction.assetId === asset.id && transaction.status === "Repair");
  const issueTransaction = repairTransactions.find((transaction) => transaction.notes);
  return {
    issue: asset.repairIssue || issueTransaction?.notes || "",
    reportedAt: asset.repairReportedAt || issueTransaction?.timestamp || repairTransactions[0]?.timestamp || ""
  };
}

function renderCheckIn() {
  const checkInAssets = visibleAssets()
    .filter((asset) => asset.status === "Repair" || asset.status === "Retired")
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  const rows = checkInAssets.map((asset) => {
    const isRepair = asset.status === "Repair";
    const repair = isRepair ? repairDetailsForAsset(asset) : { issue: "", reportedAt: "" };
    const detailsMissing = isRepair && (!repair.issue || !repair.reportedAt);
    const actions = !isRepair ? "" : detailsMissing
      ? `<button class="secondary-button" data-action="record-repair-issue" data-id="${escapeHtml(asset.id)}">Record issue</button>`
      : `<div class="button-row"><button class="secondary-button" data-action="record-repair-issue" data-id="${escapeHtml(asset.id)}">Edit issue</button><button class="primary-button" data-action="resolve-repair" data-id="${escapeHtml(asset.id)}">Mark resolved</button></div>`;
    const reported = !isRepair ? "—" : repair.reportedAt ? formatAuditTimestamp(repair.reportedAt) : "Not recorded";
    return `<tr>
      <td><div class="asset-name-cell"><span class="asset-type-icon">${assetIcon(asset.category)}</span><div><div class="asset-title">${escapeHtml(asset.name)}</div><div class="asset-subtitle">${escapeHtml(asset.id)}</div></div></div></td>
      <td>${escapeHtml(asset.status)}</td>
      <td>${escapeHtml(reported)}</td>
      <td>${escapeHtml(isRepair ? repair.issue || "Issue details not recorded" : "—")}</td>
      <td>${actions}</td>
    </tr>`;
  }).join("");
  return `<div class="page-heading"><div><div class="eyebrow">INVENTORY</div><h1>Check in assets</h1><p>Only assets with a status of Repair or Retired appear here.</p></div></div>
    <section class="panel">
      <div class="panel-header"><div><h2>Repair and retired assets</h2><div class="panel-subtitle">${checkInAssets.length} asset${checkInAssets.length === 1 ? "" : "s"} with a Repair or Retired status in your access scope</div></div></div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Asset</th><th>Status</th><th>Reported</th><th>Issue</th><th></th></tr></thead><tbody>${rows}</tbody></table>${checkInAssets.length ? "" : `<div class="empty-state"><strong>No repair or retired assets</strong>Assets marked Repair or Retired will appear here.</div>`}</div>
    </section>
    ${renderAssetMovementHistory()}`;
}

function renderAssetMovementHistory() {
  const transactions = state.assetTransactions
    .filter((transaction) => assetInScope(transaction))
    .slice(0, 20);
  const rows = transactions.map((transaction) => `<tr>
    <td>${escapeHtml(transaction.timestamp ? formatAuditTimestamp(transaction.timestamp) : "—")}</td>
    <td>${escapeHtml(transaction.action || "—")}</td>
    <td><strong>${escapeHtml(transaction.assetName || "Asset")}</strong><small>${escapeHtml(transaction.assetId || "")}</small></td>
    <td>${escapeHtml(transaction.staffName || "Unassigned")}${transaction.staffId ? `<small class="movement-staff-id">${escapeHtml(transaction.staffId)}</small>` : ""}</td>
    <td>${escapeHtml(transaction.staffPhone || "—")}</td>
    <td>${escapeHtml(transaction.status || "—")}</td>
    <td>${escapeHtml(transaction.actor || "Unknown")}</td>
    <td>${escapeHtml(transaction.notes || "—")}</td>
  </tr>`).join("");
  return `<section class="panel movement-history-panel">
    <div class="panel-header"><div><h2>Recent asset movements</h2><div class="panel-subtitle">Check-in and check-out records in your access scope</div></div></div>
    <div class="table-wrap"><table class="data-table"><thead><tr><th>Date</th><th>Movement</th><th>Asset</th><th>Received by</th><th>Phone</th><th>Status</th><th>Recorded by</th><th>Notes</th></tr></thead><tbody>${rows}</tbody></table>${transactions.length ? "" : `<div class="empty-state"><strong>No movement records yet</strong>Completed check-ins and check-outs will appear here.</div>`}</div>
  </section>`;
}

function renderAllAssetsByCategory() {
  const allScopedAssets = visibleAssets();
  const locationFilterMarkup = renderAssetLocationTypeFilters(allScopedAssets);
  const search = assetTreeSearch.toLowerCase();
  const assets = filterAssetsByLocationAndType(allScopedAssets).filter((asset) => {
    const assignedUser = assignedUserForAsset(asset);
    const searchText = [
      asset.id, asset.name, asset.designation, asset.category, asset.modelNumber, asset.serial, asset.domainName,
      asset.assignee, asset.assigneeStaffId, asset.department, asset.region, asset.district,
      asset.location, asset.deviceType, asset.assigneeUsername, asset.assigneeEmail,
      assignedUser?.name, assignedUser?.email,
      assignedUser?.username, assignedUser?.staffId
    ].join(" ").toLowerCase();
    return !search || searchText.includes(search);
  });
  const categories = uniqueCatalogValues([
    ...state.catalogs.categories,
    ...assets.map((asset) => asset.category)
  ]).sort((a, b) => a.localeCompare(b));
  const categoryTree = categories.map((category) => {
    const categoryAssets = assets
      .filter((asset) => asset.category?.toLowerCase() === category.toLowerCase())
      .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
    const assetItems = categoryAssets.map((asset) => renderAssetTreeItem(asset)).join("");
    return `<details class="asset-category-tree-node">
      <summary><span class="asset-category-tree-name"><span class="nav-icon">${assetIcon(category)}</span>${escapeHtml(category)}</span><span class="asset-category-tree-count">${categoryAssets.length}</span>${hasRole("Administrator") ? `<button type="button" class="icon-button tree-category-edit" data-action="edit-category" data-category="${escapeHtml(category)}" aria-label="Edit category ${escapeHtml(category)}" title="Edit category">✎</button>` : ""}</summary>
      <ul class="asset-category-tree-list">${assetItems || `<li class="asset-category-tree-empty">No assets in this category.</li>`}</ul>
    </details>`;
  }).join("");
  const assetsByUser = new Map();
  assets.forEach((asset) => {
    const assignee = assetAssigneeGroupName(asset);
    if (!assetsByUser.has(assignee)) assetsByUser.set(assignee, []);
    assetsByUser.get(assignee).push(asset);
  });
  const userTree = [...assetsByUser.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([assignee, userAssets]) => {
      userAssets.sort((a, b) => (a.category || "").localeCompare(b.category || "") || a.name.localeCompare(b.name));
      const assetItems = userAssets.map((asset) => renderAssetTreeItem(asset, false, true)).join("");
      const assignedAssetNames = userAssets.map((asset) => asset.name).filter(Boolean).join(", ");
      const icon = ["Unassigned", "Assignee hidden"].includes(assignee) ? "♙" : initials(assignee);
      return `<details class="asset-category-tree-node">
        <summary><span class="asset-category-tree-name"><span class="asset-user-tree-icon">${escapeHtml(icon)}</span><span class="asset-tree-user-summary"><strong>${escapeHtml(assignee)}</strong><small>Assets: ${escapeHtml(assignedAssetNames)}</small></span></span><span class="asset-category-tree-count">${userAssets.length}</span></summary>
        <ul class="asset-category-tree-list">${assetItems}</ul>
      </details>`;
    }).join("");
  const treeContent = assets.length
    ? assetTreeGrouping === "user" ? userTree : assetTreeGrouping === "list" ? renderAssetTreeList(assets) : categoryTree
    : `<div class="empty-state"><strong>No matching assets</strong>Try changing your search or filters.</div>`;
  const treeViewDescription = assetTreeGrouping === "user" ? "assigned-user" : assetTreeGrouping === "list" ? "list" : "category";
  const treeViewSummary = assetTreeGrouping === "user" ? "by assigned user" : assetTreeGrouping === "list" ? "as a list" : "by category";
  return `<div class="page-heading"><div><div class="eyebrow">INVENTORY</div><h1>Asset-Tree</h1><p>${assets.length} asset${assets.length === 1 ? "" : "s"} match your search and filters within your access scope, displayed ${treeViewSummary}.</p></div></div>
    <section class="panel asset-category-tree" aria-label="Assets in ${treeViewDescription} view">
      <div class="panel-header"><div><h2>All assets</h2><div class="panel-subtitle">${assetTreeGrouping === "list" ? "Select an assigned asset to see all assets assigned to that user." : "Expand a group to browse its assets, then select an asset to view details."}</div></div><div class="asset-category-tree-totals"><strong>${assets.length}</strong> total asset${assets.length === 1 ? "" : "s"}</div></div>
      <div class="asset-view-filter-bar asset-tree-filter-bar">${locationFilterMarkup}<form id="asset-tree-search-form" class="asset-tree-search" role="search" aria-label="Search Asset-Tree"><div class="search-box"><input id="asset-tree-search" name="search" type="search" placeholder="Search assets…" value="${escapeHtml(assetTreeSearch)}" aria-label="Search Asset-Tree"></div><button type="submit" class="secondary-button">Search</button></form></div>
      <div class="asset-tree-toolbar" role="group" aria-label="Group assets by">
        <button type="button" class="asset-tree-view-option" data-action="set-asset-tree-group" data-group="category" aria-pressed="${assetTreeGrouping === "category"}">By category</button>
        <button type="button" class="asset-tree-view-option" data-action="set-asset-tree-group" data-group="user" aria-pressed="${assetTreeGrouping === "user"}">By assigned user</button>
        <button type="button" class="asset-tree-view-option" data-action="set-asset-tree-group" data-group="list" aria-pressed="${assetTreeGrouping === "list"}">List view</button>
      </div>
      <div class="asset-category-tree-body">${treeContent || `<div class="empty-state"><strong>No assets in your access scope</strong>Assets will appear here when available.</div>`}</div>
      <div class="table-footer"><span>${assetTreeGrouping === "user" ? `${assetsByUser.size} assigned-user group${assetsByUser.size === 1 ? "" : "s"}` : assetTreeGrouping === "list" ? `${assets.length} asset${assets.length === 1 ? "" : "s"} listed` : `${categories.length} categor${categories.length === 1 ? "y" : "ies"}`}</span><span>Counts follow your access scope and selected filters</span></div>
    </section>`;
}

function renderCategoryAuditTrail() {
  const entries = state.auditLog.filter((entry) => entry.entityType === "Category");
  return `<section class="panel catalog-panel"><div class="panel-header"><div><h2>Category audit trail</h2><div class="panel-subtitle">Creation, renaming, field settings, deletion, and default-category changes are recorded with the administrator and time.</div></div></div>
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
  const categories = state.catalogs.categories.map((category) => {
    const categoryAssets = assets.filter((asset) => asset.category?.toLowerCase() === category.toLowerCase());
    return {
      name: category,
      total: categoryAssets.length,
      active: categoryAssets.filter((asset) => asset.status !== "Retired").length,
      repair: categoryAssets.filter((asset) => asset.status === "Repair").length
    };
  });
  const activeCategories = state.catalogs.categories;
  return `<div class="page-heading"><div><div class="eyebrow">INVENTORY</div><h1>Categories</h1><p>Asset categories available across ${escapeHtml(assetScopeDescription())}.</p></div>${isAdmin ? `<button class="primary-button" data-action="new-category"><span>＋</span> Add category</button>` : ""}</div>
    ${isAdmin ? `<section class="panel"><div class="panel-header"><div><h2>Default category for new assets</h2><div class="panel-subtitle">Changes save immediately and preselect this category in Add asset.</div></div></div><div class="field"><label for="default-asset-category">Default category</label><select id="default-asset-category" ${activeCategories.length ? "" : "disabled"}>${activeCategories.length ? activeCategories.map((category) => `<option value="${escapeHtml(category)}" ${category.toLowerCase() === state.catalogs.defaultCategory.toLowerCase() ? "selected" : ""}>${escapeHtml(category)}</option>`).join("") : `<option value="">No active categories</option>`}</select></div></section>` : ""}
    <section class="panel"><div class="panel-header"><div><h2>Asset categories</h2><div class="panel-subtitle">${categories.length} categor${categories.length === 1 ? "y" : "ies"} available to the asset register</div></div></div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Category</th><th>Assets in scope</th><th>Active</th><th>Under repair</th><th></th></tr></thead><tbody>${categories.map((category) => `<tr><td><div class="asset-name-cell"><span class="asset-type-icon">${assetIcon(category.name)}</span><span class="asset-title">${escapeHtml(category.name)}</span></div></td><td>${category.total}</td><td>${category.active}</td><td>${category.repair}</td><td><div class="button-row"><button class="icon-button" data-action="edit-category" data-category="${escapeHtml(category.name)}" aria-label="Rename ${escapeHtml(category.name)}" title="Rename category">✎</button><button class="text-button" data-action="delete-category" data-category="${escapeHtml(category.name)}" aria-label="Delete ${escapeHtml(category.name)}" title="Delete category">Delete</button></div></td></tr>`).join("")}</tbody></table>${categories.length ? "" : `<div class="empty-state"><strong>No categories available</strong>An administrator can add a category.</div>`}</div>
      <div class="table-footer"><span>${categories.length} categor${categories.length === 1 ? "y" : "ies"}</span><span>Asset counts follow your role's access scope</span></div>
    </section>${renderCategoryAuditTrail()}`;
}

function assetMatchesOffice(asset, office) {
  return asset.location === office.name && asset.region === office.region && asset.district === office.district;
}

function renderOffices() {
  const assets = visibleAssets();
  const offices = state.catalogs.offices
    .filter((office) => assetInScope(office))
    .sort((a, b) => a.region.localeCompare(b.region) || a.district.localeCompare(b.district) || a.name.localeCompare(b.name));
  return `<div class="page-heading"><div><div class="eyebrow">LOCATIONS</div><h1>Offices</h1><p>Offices available within ${escapeHtml(assetScopeDescription())}.</p></div>${hasRole("Administrator") ? `<button class="primary-button" data-action="new-office"><span>＋</span> Add office</button>` : ""}</div>
    <section class="panel"><div class="panel-header"><div><h2>Office directory</h2><div class="panel-subtitle">${offices.length} office${offices.length === 1 ? "" : "s"} in your access scope</div></div></div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Office</th><th>Region</th><th>District</th><th>Assets</th>${hasRole("Administrator") ? "<th>Actions</th>" : ""}</tr></thead><tbody>${offices.map((office) => {
        const count = assets.filter((asset) => assetMatchesOffice(asset, office)).length;
        const officeAttributes = `data-office-name="${escapeHtml(office.name)}" data-office-region="${escapeHtml(office.region)}" data-office-district="${escapeHtml(office.district)}"`;
        const actions = hasRole("Administrator")
          ? `<td><div class="button-row"><button class="icon-button" data-action="edit-office" ${officeAttributes} aria-label="Edit ${escapeHtml(office.name)}" title="Edit office">✎</button><button class="text-button" data-action="delete-office" ${officeAttributes} aria-label="Delete ${escapeHtml(office.name)}" title="Delete office">Delete</button></div></td>`
          : "";
        return `<tr><td>${escapeHtml(office.name)}</td><td>${escapeHtml(office.region)}</td><td>${escapeHtml(office.district)}</td><td>${count}</td>${actions}</tr>`;
      }).join("")}</tbody></table>${offices.length ? "" : `<div class="empty-state"><strong>No offices in this scope</strong>An administrator can create offices and assign them to districts.</div>`}</div>
      <div class="table-footer"><span>${offices.length} office${offices.length === 1 ? "" : "s"}</span><span>Office visibility follows your role's access scope</span></div>
    </section>`;
}

async function deleteOffice(officeToDelete) {
  if (!hasRole("Administrator")) return showToast("Only administrators can delete offices.", true);
  const office = state.catalogs.offices.find((item) =>
    item.name === officeToDelete.name && item.region === officeToDelete.region && item.district === officeToDelete.district);
  if (!office) return showToast("This office no longer exists.", true);
  if (state.assets.some((asset) => assetMatchesOffice(asset, office))) {
    return showToast("Move or reassign this office's assets before deleting it.", true);
  }
  if (!window.confirm(`Delete the ${office.name} office? This cannot be undone.`)) return;
  const previousCatalogs = state.catalogs;
  state.catalogs = {
    ...state.catalogs,
    offices: state.catalogs.offices.filter((item) => item !== office)
  };
  if (!await saveState()) {
    state.catalogs = previousCatalogs;
    return;
  }
  render();
  showToast("Office deleted.");
}

function getRegionalReportAssets() {
  const scopedAssets = visibleAssets();
  const regionsInScope = uniqueCatalogValues(scopedAssets.map((asset) => asset.region || "Unassigned")).sort((a, b) => a.localeCompare(b));
  if (regionalReportFilters.region !== "All regions" && !regionsInScope.includes(regionalReportFilters.region)) regionalReportFilters.region = "All regions";
  const regionAssets = scopedAssets.filter((asset) =>
    regionalReportFilters.region === "All regions" || (asset.region || "Unassigned") === regionalReportFilters.region);
  const districtsInScope = uniqueCatalogValues(regionAssets.map((asset) => asset.district || "Unassigned")).sort((a, b) => a.localeCompare(b));
  if (regionalReportFilters.district !== "All districts" && !districtsInScope.includes(regionalReportFilters.district)) regionalReportFilters.district = "All districts";
  const locationAssets = regionAssets.filter((asset) =>
    regionalReportFilters.district === "All districts" || (asset.district || "Unassigned") === regionalReportFilters.district);
  const categoriesInScope = uniqueCatalogValues(locationAssets.map((asset) => asset.category)).sort((a, b) => a.localeCompare(b));
  if (regionalReportFilters.category !== "All categories" && !categoriesInScope.includes(regionalReportFilters.category)) regionalReportFilters.category = "All categories";
  const assets = scopedAssets.filter((asset) =>
    (regionalReportFilters.region === "All regions" || (asset.region || "Unassigned") === regionalReportFilters.region)
    && (regionalReportFilters.district === "All districts" || (asset.district || "Unassigned") === regionalReportFilters.district)
    && (regionalReportFilters.category === "All categories" || asset.category?.toLowerCase() === regionalReportFilters.category.toLowerCase()));
  return { assets, regionsInScope, districtsInScope, categoriesInScope };
}

function summarizeRegionalAssets(assets) {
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
        retired: 0
      });
    }
    const row = grouped.get(key);
    row.total += 1;
    if (asset.status === "Assigned") row.assigned += 1;
    if (asset.status === "Available") row.available += 1;
    if (asset.status === "Repair") row.repair += 1;
    if (asset.status === "Retired") row.retired += 1;
  });
  return [...grouped.values()].sort((a, b) => a.region.localeCompare(b.region) || a.district.localeCompare(b.district));
}

function regionalReportAssetRow(asset) {
  const fieldSettings = getAssetCategoryFieldSettings(asset.category);
  return `<tr>
    <td><div class="asset-name-cell"><span class="asset-type-icon">${assetIcon(asset.category)}</span><div><div class="asset-title">${escapeHtml(asset.name)}</div><div class="asset-subtitle">${escapeHtml(asset.id)}</div></div></div></td>
    <td>${escapeHtml(asset.category || "—")}</td>
    <td>${fieldSettings.serial.visible ? escapeHtml(asset.serial || "—") : "—"}</td>
    <td>${assetAssigneeMarkup(asset, fieldSettings)}</td>
    <td>${fieldSettings.designation.visible ? escapeHtml(asset.designation || "—") : "—"}</td>
    <td>${fieldSettings.department.visible ? escapeHtml(asset.department || "ICT") : "—"}</td>
    <td>${fieldSettings.region.visible ? escapeHtml(asset.region || "Unassigned") : "—"}</td>
    <td>${fieldSettings.district.visible ? escapeHtml(asset.district || "Unassigned") : "—"}</td>
    <td>${fieldSettings.status.visible ? badge(asset.status || "Unknown") : "—"}</td>
    <td>${fieldSettings.office.visible ? escapeHtml(asset.location || "Not specified") : "—"}</td>
  </tr>`;
}

function setRegionalReportView(view) {
  if (view !== "summary" && view !== "assets") return;
  regionalReportView = view;
  render();
  document.querySelector(`[data-report-view="${view}"]`)?.focus();
}

function renderReports() {
  if (!canViewReports()) return "";
  const { assets, regionsInScope, districtsInScope, categoriesInScope } = getRegionalReportAssets();
  const rows = summarizeRegionalAssets(assets);
  const listedAssets = [...assets].sort((a, b) =>
    (a.region || "").localeCompare(b.region || "")
    || (a.district || "").localeCompare(b.district || "")
    || a.name.localeCompare(b.name));
  const active = assets.filter((asset) => asset.status !== "Retired").length;
  const repairCount = assets.filter((asset) => asset.status === "Repair").length;
  const filters = `<div class="asset-view-filter-bar regional-report-filters" role="group" aria-label="Filter regional reports">
      <label class="asset-filter-field"><span>Region</span><select id="report-region-filter" class="filter-select"><option value="All regions" ${regionalReportFilters.region === "All regions" ? "selected" : ""}>All regions</option>${regionsInScope.map((region) => `<option value="${escapeHtml(region)}" ${regionalReportFilters.region === region ? "selected" : ""}>${escapeHtml(region)}</option>`).join("")}</select></label>
      <label class="asset-filter-field"><span>District</span><select id="report-district-filter" class="filter-select"><option value="All districts" ${regionalReportFilters.district === "All districts" ? "selected" : ""}>All districts</option>${districtsInScope.map((district) => `<option value="${escapeHtml(district)}" ${regionalReportFilters.district === district ? "selected" : ""}>${escapeHtml(district)}</option>`).join("")}</select></label>
      <label class="asset-filter-field"><span>Asset category</span><select id="report-category-filter" class="filter-select"><option value="All categories" ${regionalReportFilters.category === "All categories" ? "selected" : ""}>All categories</option>${categoriesInScope.map((category) => `<option value="${escapeHtml(category)}" ${regionalReportFilters.category === category ? "selected" : ""}>${escapeHtml(category)}</option>`).join("")}</select></label>
    </div>`;
  const tabMarkup = `<div class="regional-report-tabs" role="tablist" aria-label="Regional report views">
    <button type="button" id="regional-report-summary-tab" class="regional-report-tab" role="tab" aria-controls="regional-report-panel" aria-selected="${regionalReportView === "summary"}" tabindex="${regionalReportView === "summary" ? "0" : "-1"}" data-report-view="summary" data-action="set-regional-report-view">Summary</button>
    <button type="button" id="regional-report-assets-tab" class="regional-report-tab" role="tab" aria-controls="regional-report-panel" aria-selected="${regionalReportView === "assets"}" tabindex="${regionalReportView === "assets" ? "0" : "-1"}" data-report-view="assets" data-action="set-regional-report-view">Asset list</button>
  </div>`;
  const reportPanel = regionalReportView === "assets"
    ? `<section class="panel regional-report-panel" id="regional-report-panel" role="tabpanel" tabindex="0" aria-labelledby="regional-report-assets-tab">
        <div class="panel-header"><div><h2>All assets in report</h2><div class="panel-subtitle">${assets.length} asset${assets.length === 1 ? "" : "s"} within your access scope and selected filters</div></div></div>
        <div class="table-wrap"><table class="data-table regional-report-asset-table"><thead><tr><th>Asset</th><th>Category</th><th>Serial number</th><th>Assigned to</th><th>Designation</th><th>Department</th><th>Region</th><th>District</th><th>Status</th><th>Office</th></tr></thead><tbody>${listedAssets.map(regionalReportAssetRow).join("")}</tbody></table>${assets.length ? "" : `<div class="empty-state"><strong>No assets match these filters</strong>Adjust the filters or choose All regions, All districts, and All categories.</div>`}</div>
        <div class="table-footer"><span>${assets.length} asset${assets.length === 1 ? "" : "s"} listed</span><span>Only assets in your authorised scope are shown</span></div>
      </section>`
    : `<section class="panel regional-report-panel" id="regional-report-panel" role="tabpanel" tabindex="0" aria-labelledby="regional-report-summary-tab">
        <div class="panel-header"><div><h2>Assets by region and district</h2><div class="panel-subtitle">Access scope: ${escapeHtml(assetScopeDescription())}</div></div></div>
        <div class="table-wrap"><table class="data-table"><thead><tr><th>Region</th><th>District</th><th>Total</th><th>Assigned</th><th>Available</th><th>Repair</th><th>Retired</th></tr></thead><tbody>${rows.map((row) => `<tr><td>${escapeHtml(row.region)}</td><td>${escapeHtml(row.district)}</td><td>${row.total}</td><td>${row.assigned}</td><td>${row.available}</td><td>${row.repair}</td><td>${row.retired}</td></tr>`).join("")}</tbody></table>${rows.length ? "" : `<div class="empty-state"><strong>No assets match these filters</strong>Adjust the filters or choose All regions, All districts, and All categories.</div>`}</div>
        <div class="table-footer"><span>${assets.length} asset${assets.length === 1 ? "" : "s"} included</span><span>Report scope is based on your assigned role and location</span></div>
      </section>`;
  const filterSummary = `Region: ${regionalReportFilters.region}; District: ${regionalReportFilters.district}; Category: ${regionalReportFilters.category}; Access scope: ${assetScopeDescription()}`;
  return `<div class="page-heading"><div><div class="eyebrow">REPORTING</div><h1>Regional reports</h1><p>Review assets by location within ${escapeHtml(assetScopeDescription())}; filters apply to the summary, asset list, and CSV export.</p></div><div class="regional-report-actions"><button type="button" class="secondary-button" data-action="export-regional-report">Export filtered CSV</button><button type="button" class="secondary-button" data-action="print-regional-report">Print report</button></div></div>
    ${filters}
    <p class="regional-report-print-context">${escapeHtml(filterSummary)} · Printed ${escapeHtml(new Date().toLocaleString())}</p>
    <div class="stat-grid">
      <article class="stat-card"><div class="stat-top"><span>Assets in report</span><span class="stat-icon">▣</span></div><div class="stat-value">${assets.length}</div><div class="stat-note">${rows.length} district group${rows.length === 1 ? "" : "s"}</div></article>
      <article class="stat-card"><div class="stat-top"><span>Active assets</span><span class="stat-icon">✓</span></div><div class="stat-value">${active}</div><div class="stat-note">Excludes retired assets</div></article>
      <article class="stat-card"><div class="stat-top"><span>Under repair</span><span class="stat-icon">!</span></div><div class="stat-value">${repairCount}</div><div class="stat-note">In your authorised scope</div></article>
    </div>
    ${tabMarkup}
    ${reportPanel}`;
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

async function deleteCategory(categoryName) {
  if (!hasRole("Administrator")) return showToast("Only administrators can delete categories.", true);
  const category = state.catalogs.categories.find((item) => item.toLowerCase() === categoryName?.toLowerCase());
  if (!category) return showToast("This category no longer exists.", true);
  if (state.assets.some((asset) => asset.category?.toLowerCase() === category.toLowerCase())) {
    return showToast("Move or reassign this category's assets before deleting it.", true);
  }
  if (state.catalogs.categories.length === 1) return showToast("At least one category must remain.", true);
  if (!window.confirm(`Delete the ${category} category? This cannot be undone.`)) return;
  const previousCatalogs = state.catalogs;
  const previousAuditLog = state.auditLog;
  const remainingCategories = state.catalogs.categories.filter((item) => item.toLowerCase() !== category.toLowerCase());
  const previousDefaultCategory = state.catalogs.defaultCategory;
  const defaultCategory = previousDefaultCategory.toLowerCase() === category.toLowerCase()
    ? remainingCategories[0]
    : previousDefaultCategory;
  const categoryFieldSettings = { ...state.catalogs.categoryFieldSettings };
  delete categoryFieldSettings[category.toLowerCase()];
  state.catalogs = {
    ...state.catalogs,
    categories: remainingCategories,
    deletedCategories: [...state.catalogs.deletedCategories, category],
    categoryFieldSettings,
    defaultCategory
  };
  state.auditLog = [
    ...(defaultCategory === previousDefaultCategory ? [] : [createCategoryAuditEntry("Default changed", defaultCategory, previousDefaultCategory, defaultCategory)]),
    createCategoryAuditEntry("Deleted", category),
    ...state.auditLog
  ];
  if (!await saveState()) {
    state.catalogs = previousCatalogs;
    state.auditLog = previousAuditLog;
    return;
  }
  if (assetCategoryFilter.toLowerCase() === category.toLowerCase()) assetCategoryFilter = "All categories";
  render();
  showToast("Category deleted.");
}

function renderUsers() {
  if (!hasRole("Administrator")) return "";
  const filtered = state.users.filter((user) => [user.name, user.email, user.phone, user.department, user.region, userDistricts(user).join(" "), user.staffId, user.role, user.status].join(" ").toLowerCase().includes(userSearch.toLowerCase()));
  const pendingCount = state.users.filter((user) => user.status === "Pending").length;
  return `<div class="page-heading"><div><div class="eyebrow">ADMINISTRATION</div><h1>User &amp; access</h1><p>Review sign-up requests and manage workspace permissions.</p></div></div>
    <div class="role-description"><strong>${pendingCount} pending request${pendingCount === 1 ? "" : "s"}</strong> &nbsp;New accounts cannot access workspace resources until an administrator approves them and assigns a role. All resource access is enforced by Supabase row-level security.</div>
    <div class="role-cards">${Object.entries(roleCapabilities).map(([role, capabilities]) => `<article class="role-card"><div class="role-card-top"><span class="role-symbol">${role === "Administrator" ? "⚙" : role === "Viewer" ? "◉" : "⌘"}</span><h3>${role}</h3></div><p>${role === "Administrator" ? "Full access to all regions, reports, and settings." : role === "ICT Support" ? "Access limited to up to two assigned districts." : role === "Regional ICT Support" ? "Full access across all districts, assets, reports, and administration." : "Read-only access in assigned districts."}</p><div class="role-permissions">${capabilities.map((capability) => `<span>${capability}</span>`).join("")}</div></article>`).join("")}</div>
    ${renderCatalogManager()}
    <section class="panel"><div class="panel-header"><div><h2>Workspace members</h2><div class="panel-subtitle">${state.users.filter((user) => user.status === "Active").length} active · ${pendingCount} pending</div></div></div>
      <div class="toolbar"><div class="toolbar-left"><div class="search-box"><input id="user-search" type="search" placeholder="Search people or departments…" value="${escapeHtml(userSearch)}" aria-label="Search users"></div></div></div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Member</th><th>Staff ID</th><th>Region / district</th><th>Role</th><th>Access</th><th></th></tr></thead><tbody>${filtered.map((user) => `<tr><td><div class="person-cell"><span class="mini-avatar">${initials(user.name)}</span><div><div class="asset-title">${escapeHtml(user.name)}</div><div class="asset-subtitle">${escapeHtml([user.email, user.phone].filter(Boolean).join(" · "))}</div></div></div></td><td>${escapeHtml(user.staffId || "—")}</td><td>${escapeHtml([user.region, userDistricts(user).join(", ")].filter(Boolean).join(" / ") || "—")}</td><td>${badge(user.role)}</td><td>${badge(user.status)}</td><td><div class="button-row">${user.status === "Pending" ? `<button class="text-button" data-action="grant-user" data-id="${escapeHtml(user.id)}">Grant access</button><button class="icon-button" data-action="decline-user" data-id="${escapeHtml(user.id)}" aria-label="Decline ${escapeHtml(user.name)}" title="Decline request">×</button>` : `<button class="icon-button" data-action="edit-user" data-id="${escapeHtml(user.id)}" aria-label="Edit ${escapeHtml(user.name)}" title="Edit user">✎</button>${user.id !== currentUser().id ? `<button class="icon-button" data-action="delete-user" data-id="${escapeHtml(user.id)}" aria-label="Remove ${escapeHtml(user.name)}" title="Remove user">×</button>` : ""}`}</div></td></tr>`).join("")}</tbody></table>${filtered.length ? "" : `<div class="empty-state"><strong>No matching users</strong>Try another search.</div>`}</div>
      <div class="table-footer"><span>Showing ${filtered.length} of ${state.users.length} member${state.users.length === 1 ? "" : "s"}</span><span>Access is granted by an administrator</span></div>
    </section>`;
}

function openCatalogForm(kind, itemToEdit = null) {
  if (!hasRole("Administrator")) return showToast("Only administrators can manage organisation lists.", true);
  const categoryToEdit = kind === "category" && typeof itemToEdit === "string" ? itemToEdit : null;
  const officeToEdit = kind === "office" && itemToEdit && typeof itemToEdit === "object" ? itemToEdit : null;
  const isDepartment = kind === "department";
  const isCategory = kind === "category";
  const isEditingCategory = isCategory && categoryToEdit !== null;
  const isEditingOffice = officeToEdit !== null;
  const isDistrict = kind === "district";
  const isNameOnly = isDepartment || isCategory;
  const title = isDepartment ? "Add department" : isCategory ? isEditingCategory ? "Edit category" : "Add category" : isDistrict ? "Add district" : isEditingOffice ? "Edit office" : "Add office";
  const initialFieldSettings = isCategory ? getAssetCategoryFieldSettings(isEditingCategory ? categoryToEdit : "") : null;
  const isEditingPrepaidCategory = isEditingCategory && isPrepaidVendorCategory(categoryToEdit);
  const categoryFieldDefinitionsForForm = isEditingPrepaidCategory
    ? assetCategoryFieldDefinitions.filter(({ key }) => !["serial", "domainName", "assignee", "assigneeStaffId", "department"].includes(key))
    : assetCategoryFieldDefinitions;
  const initialLocationDefaults = isCategory ? getAssetCategoryLocationDefaults(isEditingCategory ? categoryToEdit : "") : { region: "", district: "" };
  const categoryFieldControls = isCategory
    ? `<div class="field full"><span class="field-label">Asset fields for this category</span><div class="category-field-settings"><div class="category-field-setting category-field-heading"><span></span><strong>Show</strong><strong>Required</strong></div>${categoryFieldDefinitionsForForm.map(({ key, label }) => {
      const settings = initialFieldSettings[key];
      const { fixedRequired, fixedVisible } = assetCategoryFieldDefinitions.find((definition) => definition.key === key);
      return `<div class="category-field-setting"><span>${escapeHtml(label)}</span><label><input type="checkbox" name="visibleFields" value="${key}" ${settings.visible ? "checked" : ""} ${fixedVisible ? "disabled" : ""}></label><label><input type="checkbox" name="requiredFields" value="${key}" ${settings.required ? "checked" : ""} ${settings.visible && !fixedRequired ? "" : "disabled"}></label></div>`;
    }).join("")}</div><div class="category-location-defaults" id="category-location-defaults" hidden><div class="field"><label for="category-default-region">Default Region *</label><select id="category-default-region" name="defaultRegion"><option value="" disabled ${initialLocationDefaults.region ? "" : "selected"}>Choose a region</option>${regions.map((region) => `<option value="${escapeHtml(region)}" ${initialLocationDefaults.region === region ? "selected" : ""}>${escapeHtml(region)}</option>`).join("")}</select></div><div class="field"><label for="category-default-district">Default District *</label><select id="category-default-district" name="defaultDistrict"></select></div><span class="district-picker-hint">Required when Region and District are hidden. New assets in this category will use this location.</span></div><span class="district-picker-hint">${isEditingPrepaidCategory ? "Prepaid-Vendors uses dedicated vending-station fields; its standard serial, domain, staff, and department fields are managed separately." : "Asset name is always shown and required. Other required fields are automatically shown. Region and District are always required when shown; hide them together only when a default location is configured."}</span></div>`
    : "";
  const fields = isNameOnly
    ? `<div class="field"><label for="catalog-name">${isCategory ? "Category" : "Department"} name *</label><input id="catalog-name" name="name" required maxlength="60" placeholder="${isCategory ? "e.g. Printer" : "e.g. Operations"}" value="${isEditingCategory ? escapeHtml(categoryToEdit) : ""}"></div>${categoryFieldControls}`
    : `<div class="field"><label for="catalog-region">Region *</label><select id="catalog-region" name="region" required><option value="" ${isEditingOffice ? "" : "selected"} disabled>Select a region</option>${regions.map((region) => `<option value="${escapeHtml(region)}" ${officeToEdit?.region === region ? "selected" : ""}>${escapeHtml(region)}</option>`).join("")}</select></div>
      ${isDistrict
        ? `<div class="field"><label for="catalog-name">District name *</label><input id="catalog-name" name="name" required maxlength="60" placeholder="Enter district name"></div>`
        : `<div class="field"><label for="catalog-district">District *</label><select id="catalog-district" name="district" required><option value="" selected disabled>Select a district</option></select></div><div class="field full"><label for="catalog-name">Office name *</label><input id="catalog-name" name="name" required maxlength="80" placeholder="e.g. District ICT Office" value="${isEditingOffice ? escapeHtml(officeToEdit.name) : ""}"></div>`}`;
  const subtitle = isCategory
    ? isEditingCategory
      ? "Rename the category and configure its asset form fields."
      : "Choose which asset fields appear and which are required for this category."
    : isDepartment
      ? "Departments are shared across the workspace."
      : isDistrict
        ? "Choose the region for this district."
        : isEditingOffice
          ? "Update the office details. Assets assigned to this office will move with its new name and location."
          : "Choose the region and district this office serves.";
  showModal(title, subtitle, `<form id="catalog-form" class="modal-form"><div class="form-grid">${fields}</div><div class="modal-actions"><button type="button" class="secondary-button" data-action="close-modal">Cancel</button><button type="submit" class="primary-button">${isEditingCategory || isEditingOffice ? "Save changes" : "Create"}</button></div></form>`);
  const catalogForm = document.getElementById("catalog-form");
  if (isCategory) {
    const visibilityToggles = [...catalogForm.querySelectorAll('input[name="visibleFields"]')];
    const requiredToggles = [...catalogForm.querySelectorAll('input[name="requiredFields"]')];
    const defaultLocationFields = document.getElementById("category-location-defaults");
    const defaultRegionSelect = document.getElementById("category-default-region");
    const defaultDistrictSelect = document.getElementById("category-default-district");
    const visibleToggle = (fieldKey) => visibilityToggles.find((toggle) => toggle.value === fieldKey);
    const requiredToggle = (fieldKey) => requiredToggles.find((toggle) => toggle.value === fieldKey);
    const synchronizeFieldToggles = (fieldKey) => {
      const currentVisibilityToggle = visibleToggle(fieldKey);
      if (fieldKey === "region" || fieldKey === "district") {
        const pairedVisibility = currentVisibilityToggle.checked;
        visibleToggle("region").checked = pairedVisibility;
        visibleToggle("district").checked = pairedVisibility;
      }
      categoryFieldDefinitionsForForm.forEach(({ key, fixedRequired, fixedVisible }) => {
        const isVisible = visibleToggle(key).checked;
        const currentRequiredToggle = requiredToggle(key);
        if (fixedVisible) {
          visibleToggle(key).checked = true;
          visibleToggle(key).disabled = true;
        }
        if (fixedRequired) {
          currentRequiredToggle.checked = fixedVisible || isVisible;
          currentRequiredToggle.disabled = true;
        } else {
          if (!isVisible) currentRequiredToggle.checked = false;
          currentRequiredToggle.disabled = !isVisible;
        }
      });
      const locationIsHidden = !visibleToggle("region").checked;
      defaultLocationFields.hidden = !locationIsHidden;
      defaultRegionSelect.disabled = !locationIsHidden;
      defaultRegionSelect.required = locationIsHidden;
      defaultDistrictSelect.disabled = !locationIsHidden;
      defaultDistrictSelect.required = locationIsHidden;
    };
    const regionToggle = visibleToggle("region");
    const districtToggle = visibleToggle("district");
    if (regionToggle.checked !== districtToggle.checked) {
      const validDefaults = regions.includes(initialLocationDefaults.region)
        && districtsByRegion[initialLocationDefaults.region]?.includes(initialLocationDefaults.district);
      regionToggle.checked = validDefaults ? false : true;
      districtToggle.checked = regionToggle.checked;
    }
    if (defaultRegionSelect) {
      renderDistrictOptions(defaultDistrictSelect, initialLocationDefaults.region, initialLocationDefaults.district);
      defaultRegionSelect.addEventListener("change", () => renderDistrictOptions(defaultDistrictSelect, defaultRegionSelect.value));
      synchronizeFieldToggles("region");
    }
    visibilityToggles.forEach((toggle) => {
      toggle.addEventListener("change", () => synchronizeFieldToggles(toggle.value));
    });
    requiredToggles.forEach((toggle) => {
      toggle.addEventListener("change", () => {
        if (toggle.checked) visibleToggle(toggle.value).checked = true;
        synchronizeFieldToggles(toggle.value);
      });
    });
  }
  const regionSelect = document.getElementById("catalog-region");
  const districtSelect = document.getElementById("catalog-district");
  if (districtSelect) {
    renderDistrictOptions(districtSelect, regionSelect.value, officeToEdit?.district || "");
    regionSelect.addEventListener("change", () => renderDistrictOptions(districtSelect, regionSelect.value));
  }
  document.getElementById("catalog-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const catalogsBeforeMutation = structuredClone(state.catalogs);
    const districtsBeforeMutation = structuredClone(districtsByRegion);
    const name = form.get("name").trim();
    const region = form.get("region")?.trim() || "";
    const hasCategoryFieldControls = isCategory && event.currentTarget.querySelector('input[name="visibleFields"]');
    const selectedFieldSettings = isCategory
      ? {
        ...getAssetCategoryFieldSettings(isEditingCategory ? categoryToEdit : ""),
        ...getAssetCategoryLocationDefaults(isEditingCategory ? categoryToEdit : "")
      }
      : null;
    if (hasCategoryFieldControls) {
      categoryFieldDefinitionsForForm.forEach(({ key, fixedRequired, fixedVisible }) => {
        const visible = fixedVisible || form.getAll("visibleFields").includes(key);
        const required = fixedRequired ? visible : visible && form.getAll("requiredFields").includes(key);
        selectedFieldSettings[key] = { visible, required };
      });
      const locationFieldsVisible = selectedFieldSettings.region.visible && selectedFieldSettings.district.visible;
      selectedFieldSettings.region = { visible: locationFieldsVisible, required: locationFieldsVisible };
      selectedFieldSettings.district = { visible: locationFieldsVisible, required: locationFieldsVisible };
      selectedFieldSettings.defaultRegion = event.currentTarget.querySelector("#category-default-region").value;
      selectedFieldSettings.defaultDistrict = event.currentTarget.querySelector("#category-default-district").value;
      if (!locationFieldsVisible && (!regions.includes(selectedFieldSettings.defaultRegion)
        || !districtsByRegion[selectedFieldSettings.defaultRegion]?.includes(selectedFieldSettings.defaultDistrict))) {
        return showToast("Choose a valid default region and district before hiding them.", true);
      }
    }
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
      const categoryFieldSettings = { ...state.catalogs.categoryFieldSettings };
      delete categoryFieldSettings[currentCategory.toLowerCase()];
      categoryFieldSettings[name.toLowerCase()] = selectedFieldSettings;
      state.catalogs = {
        ...state.catalogs,
        categories: state.catalogs.categories.map((category) => category.toLowerCase() === currentCategory.toLowerCase() ? name : category).sort((a, b) => a.localeCompare(b)),
        deletedCategories: state.catalogs.deletedCategories.filter((category) => category.toLowerCase() !== name.toLowerCase()),
        defaultCategory: state.catalogs.defaultCategory.toLowerCase() === currentCategory.toLowerCase() ? name : state.catalogs.defaultCategory,
        categoryFieldSettings,
        categoryTypes: Object.fromEntries(Object.entries(state.catalogs.categoryTypes).map(([type, category]) => [
          type,
          category.toLowerCase() === currentCategory.toLowerCase() ? name : category
        ]))
      };
      state.assets = state.assets.map((asset) => asset.category?.toLowerCase() === currentCategory.toLowerCase() ? { ...asset, category: name } : asset);
      const previousFieldSettings = previousCatalogs.categoryFieldSettings[currentCategory.toLowerCase()];
      const fieldSettingsChanged = JSON.stringify(previousFieldSettings) !== JSON.stringify(selectedFieldSettings);
      state.auditLog = [
        ...(fieldSettingsChanged ? [createCategoryAuditEntry(
          "Fields updated",
          name,
          describeCategoryFieldSettings(previousFieldSettings),
          describeCategoryFieldSettings(selectedFieldSettings)
        )] : []),
        ...(currentCategory !== name ? [createCategoryAuditEntry("Renamed", name, currentCategory, name)] : []),
        ...state.auditLog
      ];
      if (!await saveState()) {
        state.catalogs = previousCatalogs;
        state.assets = previousAssets;
        state.auditLog = previousAuditLog;
        return;
      }
      if (assetCategoryFilter.toLowerCase() === currentCategory.toLowerCase()) assetCategoryFilter = name;
      closeModal();
      render();
      showToast("Category updated.");
      return;
    }
    if (isEditingOffice) {
      const currentOffice = state.catalogs.offices.find((office) =>
        office.name === officeToEdit.name && office.region === officeToEdit.region && office.district === officeToEdit.district);
      if (!currentOffice) return showToast("This office no longer exists.", true);
      const district = String(form.get("district") || "").trim();
      if (!regions.includes(region) || !districtsByRegion[region]?.includes(district)) {
        return showToast("Select a valid region and district for this office.", true);
      }
      if (state.catalogs.offices.some((office) =>
        office !== currentOffice && office.region === region && office.district === district && office.name.toLowerCase() === name.toLowerCase())) {
        return showToast("That office already exists in this district.", true);
      }
      const previousCatalogs = state.catalogs;
      const previousAssets = state.assets;
      const updatedOffice = { name, region, district };
      state.catalogs = {
        ...state.catalogs,
        offices: state.catalogs.offices.map((office) => office === currentOffice ? updatedOffice : office)
          .sort((a, b) => a.region.localeCompare(b.region) || a.district.localeCompare(b.district) || a.name.localeCompare(b.name))
      };
      state.assets = state.assets.map((asset) =>
        assetMatchesOffice(asset, currentOffice) ? { ...asset, location: name, region, district } : asset);
      if (!await saveState()) {
        state.catalogs = previousCatalogs;
        state.assets = previousAssets;
        return;
      }
      closeModal();
      render();
      showToast("Office updated.");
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
        categories: [...state.catalogs.categories, name].sort((a, b) => a.localeCompare(b)),
        deletedCategories: state.catalogs.deletedCategories.filter((category) => category.toLowerCase() !== name.toLowerCase()),
        categoryFieldSettings: { ...state.catalogs.categoryFieldSettings, [name.toLowerCase()]: selectedFieldSettings }
      };
      state.auditLog = [createCategoryAuditEntry("Created", name, "", describeCategoryFieldSettings(selectedFieldSettings)), ...state.auditLog];
      if (!await saveState()) {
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
      const previousCatalogs = state.catalogs;
      state.catalogs = {
        ...state.catalogs,
        offices: [...state.catalogs.offices, { name, region, district }]
          .sort((a, b) => a.region.localeCompare(b.region) || a.district.localeCompare(b.district) || a.name.localeCompare(b.name))
      };
      if (!await saveState()) {
        state.catalogs = previousCatalogs;
        return;
      }
      closeModal();
      render();
      showToast("Office created.");
      return;
    }
    if (!await saveState()) {
      state.catalogs = catalogsBeforeMutation;
      districtsByRegion = districtsBeforeMutation;
      return;
    }
    closeModal();
    render();
    showToast(`${isDepartment ? "Department" : isCategory ? "Category" : isDistrict ? "District" : "Office"} created.`);
  });
}

function renderSignup() {
  return `<div class="auth-signup">
    <button class="login-link auth-back" data-action="back-to-login">← Back to sign in</button>
    <section class="panel signup-auth-card">
      <div class="login-brand"><img class="login-logo" src="assets/ecg-logo.png" alt=""><div class="login-brand-copy"><strong>EASTERN-TEMA-VOLTA</strong><span>ICT ASSET-HUB</span></div></div>
      <div class="login-heading"><h1>Create your account</h1><p>Submit your staff details. An administrator must approve your request and assign a role before you can access any workspace resources.</p></div>
      ${authInitializationError ? `<div class="signup-auth-note" role="alert">${escapeHtml(authInitializationError)}</div>` : ""}
      <form id="signup-form" class="signup-auth-form">
        <div class="field"><label for="signup-first-name">First name *</label><input id="signup-first-name" name="firstName" required maxlength="60" autocomplete="given-name" placeholder="Your first name"></div>
        <div class="field"><label for="signup-last-name">Last name *</label><input id="signup-last-name" name="lastName" required maxlength="60" autocomplete="family-name" placeholder="Your last name"></div>
        <div class="field"><label for="signup-email">Email address *</label><input id="signup-email" name="email" type="email" required maxlength="120" autocomplete="email" placeholder="name@organisation.org"></div>
        <div class="field"><label for="signup-password">Password *</label><input id="signup-password" name="password" type="password" required minlength="8" autocomplete="new-password" placeholder="At least 8 characters"></div>
        <div class="field"><label for="signup-phone">Phone number *</label><input id="signup-phone" name="phone" type="tel" required maxlength="30" autocomplete="tel" placeholder="Your phone number"></div>
        <div class="field"><label for="signup-region">Region *</label><select id="signup-region" name="region" required><option value="" selected disabled>Select your region</option>${regions.map((region) => `<option value="${region}">${region}</option>`).join("")}</select></div>
        <div class="field"><span class="field-label">Districts *</span><div id="signup-districts" class="district-picker-container" role="group" aria-label="Select up to two districts"></div></div>
        <div class="field"><label for="signup-staff-id">Staff ID *</label><input id="signup-staff-id" name="staffId" required maxlength="40" autocomplete="off" placeholder="Your organisation staff ID"></div>
        <div class="signup-auth-note">Your account is created without workspace permissions. An administrator verifies your details and assigns your role and district access.</div>
        <button type="submit" class="primary-button">Submit access request</button>
      </form>
      <p class="signup-auth-footer">Already have an account? <button class="login-link" data-action="back-to-login">Sign in</button></p>
    </section>
  </div>`;
}

async function compressAssetPicture(file) {
  if (!file || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Choose a JPEG, PNG, or WebP picture.");
  }
  if (file.size > maxAssetPictureSourceBytes) {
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
      if (pictureUrl.length <= maxAssetPictureDataUrlLength) return pictureUrl;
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
  const fieldSettings = getAssetCategoryFieldSettings(asset.category);
  const details = [
    ["Asset ID", asset.id],
    ["Category", asset.category],
    ...(fieldSettings.modelNumber.visible ? [["Model Number", asset.modelNumber || "—"]] : []),
    ...(fieldSettings.serial.visible ? [["Serial number", asset.serial || "—"]] : []),
    ...(fieldSettings.domainName.visible ? [["Domain / machine name", asset.domainName || "—"]] : []),
    ...(fieldSettings.assignee.visible ? [["Full name of assigned staff", asset.assignee || "Unassigned"]] : []),
    ...(fieldSettings.designation.visible ? [["Designation", asset.designation || "—"]] : []),
    ...(fieldSettings.assigneeStaffId.visible ? [["Assigned staff ID", asset.assigneeStaffId || "—"]] : []),
    ...(asset.status === "Assigned" ? [["Assigned staff phone", asset.assigneePhone || "—"]] : []),
    ...(fieldSettings.numberOfPorts.visible ? [["Number of ports", asset.numberOfPorts ?? "—"]] : []),
    ...(fieldSettings.installationDate.visible ? [["Date of installation", asset.installationDate ? formatDate(asset.installationDate) : "—"]] : []),
    ...(fieldSettings.department.visible ? [["Department", asset.department || "—"]] : []),
    ...(fieldSettings.region.visible ? [["Region", asset.region || "Unassigned"]] : []),
    ...(fieldSettings.district.visible ? [["District", asset.district || "Unassigned"]] : []),
    ...(fieldSettings.office.visible ? [["Office", asset.location || "Not specified"]] : []),
    ...(fieldSettings.status.visible ? [["Status", asset.status || "—"]] : [])
  ];
  if (asset.status === "Repair") {
    const repair = repairDetailsForAsset(asset);
    details.push(
      ["Repair issue", repair.issue || "Issue details not recorded"],
      ["Repair reported", repair.reportedAt ? formatAuditTimestamp(repair.reportedAt) : "Not recorded"]
    );
  }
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
      ["Manufacturer", asset.manufacturer || "—"]
    );
  }
  const detailMarkup = details.map(([label, value]) => `<div class="asset-detail-item"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join("");
  const pictureMarkup = fieldSettings.picture.visible && asset.pictureUrl
    ? `<div class="asset-detail-picture"><span>Picture</span><img src="${escapeHtml(asset.pictureUrl)}" alt="${escapeHtml(asset.name)}"></div>`
    : "";
  const assetActions = canManageAssets()
    ? `<button type="button" class="primary-button" data-action="new-asset">＋ Add asset</button><button type="button" class="secondary-button" data-action="edit-asset" data-id="${escapeHtml(asset.id)}">Edit asset</button>${hasRole("Administrator") ? `<button type="button" class="secondary-button" data-action="delete-asset" data-id="${escapeHtml(asset.id)}">Delete asset</button>` : ""}`
    : "";
  showModal("Asset details", asset.name, `<div class="asset-detail-content"><dl class="asset-detail-grid">${detailMarkup}</dl>${pictureMarkup}<div class="modal-actions asset-detail-actions">${assetActions}<button type="button" class="secondary-button" data-action="close-modal">Close</button></div></div>`);
}

function createAssetTransaction(action, asset, status, notes, timestamp = new Date().toISOString()) {
  const actor = currentUser();
  return {
    id: crypto.randomUUID(),
    action,
    assetId: asset.id,
    assetName: asset.name,
    category: asset.category,
    staffName: asset.assignee || "Unassigned",
    staffId: asset.assigneeStaffId || "",
    staffPhone: asset.assigneePhone || "",
    department: asset.department || "",
    region: asset.region || "",
    district: asset.district || "",
    status,
    notes,
    actor: actor?.name || "Unknown user",
    timestamp
  };
}

function openAssetCheckout(assetId) {
  if (!canManageAssets()) return showToast("You do not have permission to check out assets.", true);
  const asset = state.assets.find((item) => item.id === assetId);
  if (!asset || !assetInScope(asset)) return showToast("This asset is outside your assigned scope.", true);
  if (!hasRepairResolutionForCheckOut(asset)) return showToast("Only available assets with a resolved repair can be checked out.", true);

  const checkoutDate = formatAuditTimestamp(new Date().toISOString());
  showModal("Check out an asset", `${asset.name} · ${asset.id}`, `<form id="asset-checkout-form" class="modal-form"><div class="form-grid">
      <div class="field"><label for="checkout-assignee">Received by *</label><input id="checkout-assignee" name="assignee" required maxlength="80" placeholder="Enter full name" autocomplete="name"></div>
      <div class="field"><label for="checkout-phone">Phone number *</label><input id="checkout-phone" name="phone" type="tel" required maxlength="40" placeholder="Enter phone number" autocomplete="tel"></div>
      <div class="field"><label for="checkout-staff-id">Staff ID</label><input id="checkout-staff-id" name="staffId" maxlength="40" placeholder="Enter staff ID"></div>
      <div class="field"><label for="checkout-department">Department *</label><select id="checkout-department" name="department" required>${departmentOptions(asset.department)}</select></div>
      <div class="field full"><span class="field-label">Check-out date</span><div class="role-description">${escapeHtml(checkoutDate)} (recorded automatically)</div></div>
      <div class="field full"><label for="checkout-notes">Notes</label><input id="checkout-notes" name="notes" maxlength="240" placeholder="Optional notes"></div>
    </div><div class="modal-actions"><button type="button" class="secondary-button" data-action="close-modal">Cancel</button><button type="submit" class="primary-button">Confirm check out</button></div></form>`);

  document.getElementById("asset-checkout-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const assignee = String(form.get("assignee") || "").trim();
    const phone = String(form.get("phone") || "").trim();
    const staffId = String(form.get("staffId") || "").trim();
    const department = String(form.get("department") || "").trim();
    const notes = String(form.get("notes") || "").trim();
    if (!assignee) return showToast("Enter the full name of the person receiving the asset.", true);
    if (!phone) return showToast("Enter the phone number of the person receiving the asset.", true);
    if (!state.catalogs.departments.includes(department)) return showToast("Select a valid department.", true);

    const currentAsset = state.assets.find((item) => item.id === assetId);
    if (!currentAsset || !assetInScope(currentAsset)) return showToast("This asset is outside your assigned scope.", true);
    if (currentAsset.status !== "Available") return showToast("Only available assets can be checked out.", true);

    const previousAssets = state.assets;
    const previousTransactions = state.assetTransactions;
    const timestamp = new Date().toISOString();
    const updatedAsset = { ...currentAsset, status: "Assigned", assignee, assigneePhone: phone, assigneeStaffId: staffId, repairResolvedAt: "", department };
    const transaction = createAssetTransaction("Check out", updatedAsset, "Assigned", notes, timestamp);
    state.assets = state.assets.map((item) => item.id === assetId ? updatedAsset : item);
    state.assetTransactions = [transaction, ...state.assetTransactions];
    if (!await saveState()) {
      state.assets = previousAssets;
      state.assetTransactions = previousTransactions;
      return;
    }
    closeModal();
    render();
    showToast(`${updatedAsset.name} checked out to ${assignee}.`);
  });
}

function openAssetCheckin(assetId) {
  if (!canManageAssets()) return showToast("You do not have permission to check in assets.", true);
  const asset = state.assets.find((item) => item.id === assetId);
  if (!asset || !assetInScope(asset)) return showToast("This asset is outside your assigned scope.", true);
  if (asset.status !== "Assigned") return showToast("Only assigned assets can be checked in.", true);

  showModal("Check in an asset", `${asset.name} · ${asset.id}`, `<form id="asset-checkin-form" class="modal-form"><div class="form-grid">
      <div class="role-description field full">Currently assigned to: <strong>${escapeHtml(asset.assignee || "Unassigned")}</strong>${asset.assigneeStaffId ? ` · ${escapeHtml(asset.assigneeStaffId)}` : ""}.</div>
      <div class="field full"><label for="checkin-status">Status after return *</label><select id="checkin-status" name="status" required><option value="Available" selected>Available — ready for use</option><option value="Repair">Repair — needs attention</option></select></div>
      <div class="field full"><label id="checkin-notes-label" for="checkin-notes">Return notes</label><input id="checkin-notes" name="notes" maxlength="240" placeholder="Optional condition or return notes"></div>
    </div><div class="modal-actions"><button type="button" class="secondary-button" data-action="close-modal">Cancel</button><button type="submit" class="primary-button">Confirm check in</button></div></form>`);

  const returnStatusSelect = document.getElementById("checkin-status");
  const returnNotesInput = document.getElementById("checkin-notes");
  const returnNotesLabel = document.getElementById("checkin-notes-label");
  const updateRepairIssueRequirement = () => {
    const needsRepair = returnStatusSelect.value === "Repair";
    returnNotesInput.required = needsRepair;
    returnNotesLabel.textContent = needsRepair ? "Repair issue *" : "Return notes";
    returnNotesInput.placeholder = needsRepair ? "Describe the issue that needs repair" : "Optional condition or return notes";
  };
  returnStatusSelect.addEventListener("change", updateRepairIssueRequirement);
  updateRepairIssueRequirement();

  document.getElementById("asset-checkin-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const status = String(form.get("status") || "");
    const notes = String(form.get("notes") || "").trim();
    if (!["Available", "Repair"].includes(status)) return showToast("Choose a valid status after return.", true);
    if (status === "Repair" && !notes) return showToast("Describe the repair issue before checking in this asset.", true);

    const currentAsset = state.assets.find((item) => item.id === assetId);
    if (!currentAsset || !assetInScope(currentAsset)) return showToast("This asset is outside your assigned scope.", true);
    if (currentAsset.status !== "Assigned") return showToast("Only assigned assets can be checked in.", true);

    const previousAssets = state.assets;
    const previousTransactions = state.assetTransactions;
    const timestamp = new Date().toISOString();
    const updatedAsset = {
      ...currentAsset,
      status,
      assignee: "Unassigned",
      assigneePhone: "",
      assigneeStaffId: "",
      repairResolvedAt: "",
      repairIssue: status === "Repair" ? notes : "",
      repairReportedAt: status === "Repair" ? timestamp : ""
    };
    const transaction = createAssetTransaction("Check in", currentAsset, status, notes, timestamp);
    state.assets = state.assets.map((item) => item.id === assetId ? updatedAsset : item);
    state.assetTransactions = [transaction, ...state.assetTransactions];
    if (!await saveState()) {
      state.assets = previousAssets;
      state.assetTransactions = previousTransactions;
      return;
    }
    closeModal();
    render();
    showToast(`${updatedAsset.name} has been checked in with status ${status}.`);
  });
}

function openRepairIssueForm(assetId) {
  if (!canManageAssets()) return showToast("You do not have permission to update repair details.", true);
  const asset = state.assets.find((item) => item.id === assetId);
  if (!asset || !assetInScope(asset)) return showToast("This asset is outside your assigned scope.", true);
  if (asset.status !== "Repair") return showToast("Only assets under repair can have repair details updated.", true);
  const repairDetails = repairDetailsForAsset(asset);

  showModal("Repair issue details", `${asset.name} · ${asset.id}`, `<form id="repair-issue-form" class="modal-form"><div class="form-grid">
      <div class="field full"><label for="repair-issue">Issue details *</label><input id="repair-issue" name="issue" required maxlength="240" placeholder="Describe the issue that needs repair" value="${escapeHtml(repairDetails.issue)}"></div>
      <div class="field full"><span class="picture-help">The issue report time is recorded automatically when you save.</span></div>
    </div><div class="modal-actions"><button type="button" class="secondary-button" data-action="close-modal">Cancel</button><button type="submit" class="primary-button">Save issue details</button></div></form>`);

  document.getElementById("repair-issue-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const issue = String(new FormData(event.currentTarget).get("issue") || "").trim();
    if (!issue) return showToast("Describe the repair issue.", true);
    const currentAsset = state.assets.find((item) => item.id === assetId);
    if (!currentAsset || !assetInScope(currentAsset)) return showToast("This asset is outside your assigned scope.", true);
    if (currentAsset.status !== "Repair") return showToast("Only assets under repair can have repair details updated.", true);

    const previousAssets = state.assets;
    const previousTransactions = state.assetTransactions;
    const timestamp = new Date().toISOString();
    const updatedAsset = { ...currentAsset, repairIssue: issue, repairReportedAt: timestamp };
    const action = repairDetailsForAsset(currentAsset).issue ? "Repair issue updated" : "Repair issue recorded";
    const transaction = createAssetTransaction(action, updatedAsset, "Repair", issue, timestamp);
    state.assets = state.assets.map((item) => item.id === assetId ? updatedAsset : item);
    state.assetTransactions = [transaction, ...state.assetTransactions];
    if (!await saveState()) {
      state.assets = previousAssets;
      state.assetTransactions = previousTransactions;
      return;
    }
    closeModal();
    render();
    showToast(`Repair details saved for ${updatedAsset.name}.`);
  });
}

function openRepairResolutionForm(assetId) {
  if (!canManageAssets()) return showToast("You do not have permission to resolve repairs.", true);
  const asset = state.assets.find((item) => item.id === assetId);
  if (!asset || !assetInScope(asset)) return showToast("This asset is outside your assigned scope.", true);
  if (asset.status !== "Repair") return showToast("Only assets under repair can be marked resolved.", true);
  const repairDetails = repairDetailsForAsset(asset);
  if (!repairDetails.issue || !repairDetails.reportedAt) return showToast("Record the issue details before resolving this repair.", true);

  showModal("Resolve repair", `${asset.name} · ${asset.id}`, `<form id="repair-resolution-form" class="modal-form"><div class="form-grid">
      <div class="role-description field full">Issue: <strong>${escapeHtml(repairDetails.issue)}</strong><br>Reported ${escapeHtml(formatAuditTimestamp(repairDetails.reportedAt))}.</div>
      <div class="field full"><label for="repair-resolution-notes">Resolution notes</label><input id="repair-resolution-notes" name="notes" maxlength="240" placeholder="Optional repair or resolution notes"></div>
    </div><div class="modal-actions"><button type="button" class="secondary-button" data-action="close-modal">Cancel</button><button type="submit" class="primary-button">Mark resolved</button></div></form>`);

  document.getElementById("repair-resolution-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const notes = String(new FormData(event.currentTarget).get("notes") || "").trim();
    const currentAsset = state.assets.find((item) => item.id === assetId);
    if (!currentAsset || !assetInScope(currentAsset)) return showToast("This asset is outside your assigned scope.", true);
    const currentRepairDetails = repairDetailsForAsset(currentAsset);
    if (!currentAsset || currentAsset.status !== "Repair" || !currentRepairDetails.issue || !currentRepairDetails.reportedAt) {
      return showToast("Record the issue details before resolving this repair.", true);
    }

    const previousAssets = state.assets;
    const previousTransactions = state.assetTransactions;
    const timestamp = new Date().toISOString();
    const transaction = createAssetTransaction("Repair resolved", currentAsset, "Available", notes, timestamp);
    const updatedAsset = {
      ...currentAsset,
      status: "Available",
      assignee: "Unassigned",
      assigneePhone: "",
      assigneeStaffId: "",
      repairIssue: "",
      repairReportedAt: "",
      repairResolvedAt: timestamp
    };
    state.assets = state.assets.map((item) => item.id === assetId ? updatedAsset : item);
    state.assetTransactions = [transaction, ...state.assetTransactions];
    if (!await saveState()) {
      state.assets = previousAssets;
      state.assetTransactions = previousTransactions;
      return;
    }
    closeModal();
    render();
    showToast(`${updatedAsset.name} has been marked as resolved and is ready for check-out.`);
  });
}

function openAssetForm(asset = null) {
  if (!canManageAssets()) return showToast("You do not have permission to change assets.", true);
  if (asset && !assetInScope(asset)) return showToast("This asset is outside your assigned scope.", true);
  const user = currentUser();
  const isAdmin = hasRole("Administrator");
  if (!isAdmin && (!user.region || !userDistricts(user).length)) {
    return showToast("Ask an administrator to assign your region and districts before managing assets.", true);
  }
  const editing = Boolean(asset);
  const value = (key) => escapeHtml(asset?.[key] ?? "");
  const selectedCategory = asset?.category || state.catalogs.defaultCategory;
  const selectedFieldSettings = getAssetCategoryFieldSettings(selectedCategory);
  const selectedLocationDefaults = getAssetCategoryLocationDefaults(selectedCategory);
  const selectedLocationFieldsVisible = selectedFieldSettings.region.visible && selectedFieldSettings.district.visible;
  const assigneeValue = asset?.assignee && asset.assignee !== "Unassigned" ? value("assignee") : "";
  const assigneeStaffIdValue = value("assigneeStaffId");
  const currentStatus = asset?.status || "Available";
  const existingRepairDetails = asset ? repairDetailsForAsset(asset) : { issue: "", reportedAt: "" };
  const region = selectedLocationFieldsVisible
    ? asset?.region || user.region || ""
    : selectedLocationDefaults.region || asset?.region || user.region || "";
  const district = selectedLocationFieldsVisible
    ? asset?.district || (!isAdmin ? userDistricts(user)[0] : "")
    : selectedLocationDefaults.district || asset?.district || (!isAdmin ? userDistricts(user)[0] : "");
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
      <div class="field"><label for="asset-category">Asset category *</label><select id="asset-category" name="category" required><option value="" disabled ${selectedCategory ? "" : "selected"}>Select a category</option>${categoriesForAssetForm(asset).map((item) => `<option value="${escapeHtml(item)}" ${selectedCategory?.toLowerCase() === item.toLowerCase() ? "selected" : ""}>${escapeHtml(item)}</option>`).join("")}</select>${editing ? `<span class="asset-category-edit-hint">Choose a different category to reclassify this asset.</span>` : ""}</div>
      <div class="field"><label id="asset-name-label" for="asset-name">Asset name *</label><input id="asset-name" name="name" required maxlength="80" placeholder="e.g. MacBook Pro 14-inch" value="${value("name")}"></div>
      <div class="field" id="asset-region-field"><label for="asset-region">Region *</label>${regionField}</div>
      <div class="field" id="asset-district-field"><label for="asset-district">District *</label>${districtField}</div>
      <div class="field" id="asset-location-field"><label id="asset-location-label" for="asset-location">Office</label><select id="asset-location" name="location">${officeOptions(region, district, asset?.location || "")}</select></div>
      <div class="field" id="asset-network-device-type-field" hidden><label for="asset-network-device-type">Device type *</label><select id="asset-network-device-type" name="deviceType">${networkDeviceTypes.map((type) => `<option value="${escapeHtml(type)}" ${selectedDeviceType === type ? "selected" : ""}>${escapeHtml(type)}</option>`).join("")}<option value="Other" ${selectedDeviceType === "Other" ? "selected" : ""}>Other</option></select></div>
      <div class="field" id="asset-network-custom-device-type-field" hidden><label for="asset-network-custom-device-type">Other device type *</label><input id="asset-network-custom-device-type" name="customDeviceType" maxlength="80" placeholder="Enter device type" value="${escapeHtml(customDeviceType)}"></div>
      <div class="field" id="asset-network-manufacturer-field" hidden><label for="asset-network-manufacturer">Manufacturer</label><input id="asset-network-manufacturer" name="manufacturer" maxlength="80" placeholder="Manufacturer" value="${value("manufacturer")}"></div>
      <div class="field" id="asset-model-number-field"><label for="asset-model-number">Model Number</label><input id="asset-model-number" name="modelNumber" maxlength="80" placeholder="Enter model number" value="${value("modelNumber")}"></div>
      <div class="field" id="asset-serial-field"><label for="asset-serial">Serial number *</label><input id="asset-serial" name="serial" required maxlength="60" placeholder="Enter one unique serial number" title="Enter one serial number only; each asset must have a unique serial number." value="${value("serial")}"><span class="district-picker-hint">Enter one unique serial number without spaces or separators. Multiple serial numbers and duplicates are not accepted.</span></div>
      <div class="field full" id="asset-picture-field"><label for="asset-picture">Image / take picture</label><div class="picture-controls"><input id="asset-picture" type="file" accept="image/jpeg,image/png,image/webp"><button id="take-asset-picture" class="secondary-button" type="button">Take picture</button><input id="asset-picture-camera" type="file" accept="image/*" capture="environment" hidden></div><input id="asset-picture-url" name="pictureUrl" type="hidden" value="${value("pictureUrl")}"><div id="asset-picture-preview" class="asset-picture-preview" ${asset?.pictureUrl ? "" : "hidden"}>${asset?.pictureUrl ? `<img src="${value("pictureUrl")}" alt="Asset picture">` : ""}</div><button id="remove-asset-picture" class="text-button" type="button" ${asset?.pictureUrl ? "" : "hidden"}>Remove picture</button><span class="picture-help">Choose a JPEG, PNG, or WebP file, or use Take picture on a device with a camera. Images up to 5 MB are compressed for browser storage.</span></div>
      <div class="field" id="asset-network-ports-field" hidden><label for="asset-network-ports">Number of ports</label><input id="asset-network-ports" name="numberOfPorts" type="number" min="0" max="999" step="1" value="${value("numberOfPorts")}"></div>
      <div class="field" id="asset-installation-date-field"><label for="asset-installation-date">Date of installation</label><input id="asset-installation-date" name="installationDate" type="date" value="${value("installationDate")}"></div>
      <div class="field full" id="asset-metering-systems-field" hidden><span class="field-label">Metering systems</span><div class="metering-system-list">${["Ecash 1 & 3", "MMS", "MBH", "INEST"].map((system) => `<label class="metering-system-option"><input type="checkbox" name="meteringSystems" value="${escapeHtml(system)}" ${selectedMeteringSystems.includes(system) ? "checked" : ""}><span>${escapeHtml(system)}</span></label>`).join("")}</div></div>
      <div class="field" id="asset-gps-field" hidden><label for="asset-gps">GPS</label><input id="asset-gps" name="gps" maxlength="100" placeholder="GPS coordinates" value="${value("gps")}"></div>
      <div class="field" id="asset-owner-name-field" hidden><label for="asset-owner-name">Owner's name</label><input id="asset-owner-name" name="ownerName" maxlength="80" placeholder="Owner name" value="${value("ownerName")}"></div>
      <div class="field" id="asset-telephone-number-field" hidden><label for="asset-telephone-number">Telephone number</label><input id="asset-telephone-number" name="telephoneNumber" type="tel" maxlength="40" placeholder="Telephone number" value="${value("telephoneNumber")}"></div>
      <div class="field" id="asset-vpn-name-field" hidden><label for="asset-vpn-name">VPN name</label><input id="asset-vpn-name" name="vpnName" maxlength="80" placeholder="VPN name" value="${value("vpnName")}"></div>
      <div class="field" id="asset-domain-name-field"><label for="asset-domain-name">Domain / machine name</label><input id="asset-domain-name" name="domainName" maxlength="100" placeholder="Enter domain or machine name" value="${value("domainName")}"></div>
      <input id="asset-system-info-file" type="file" accept=".json,application/json" hidden>
      <div class="field" id="asset-assignee-field"><label id="asset-assignee-label" for="asset-assignee">Assigned to</label><input id="asset-assignee" name="assignee" maxlength="80" placeholder="Staff ID" value="${assigneeValue}"></div>
      <div class="field" id="asset-designation-field"><label for="asset-designation">Designation</label><input id="asset-designation" name="designation" maxlength="80" placeholder="Enter designation" value="${value("designation")}"></div>
      <div class="field" id="asset-assignee-staff-id-field" hidden><label for="asset-assignee-staff-id">Assigned staff ID</label><input id="asset-assignee-staff-id" name="assigneeStaffId" maxlength="80" placeholder="Staff ID" value="${assigneeStaffIdValue}"></div>
      <div class="field" id="asset-department-field"><label for="asset-department">Department</label><select id="asset-department" name="department">${departmentOptions(asset?.department || "ICT")}</select></div>
      <div class="field" id="asset-status-field"><label for="asset-status">Status</label><select id="asset-status" name="status">${["Available", "Assigned", "Repair", "Retired"].map((item) => `<option ${currentStatus === item ? "selected" : ""}>${item}</option>`).join("")}</select></div>
      <div class="field full" id="asset-repair-issue-field" ${currentStatus === "Repair" ? "" : "hidden"}><label for="asset-repair-issue">Repair issue *</label><input id="asset-repair-issue" name="repairIssue" maxlength="240" placeholder="Describe the issue that needs repair" value="${escapeHtml(existingRepairDetails.issue)}" ${currentStatus === "Repair" ? "required" : "disabled"}><span class="picture-help">The report timestamp is recorded automatically when saved.</span></div>
    </div><div class="modal-actions"><button type="button" class="secondary-button" data-action="close-modal">Cancel</button><button type="submit" class="primary-button">${editing ? "Save changes" : "Add asset"}</button></div></form>`);
  const assetRegionSelect = isAdmin ? document.getElementById("asset-region") : null;
  const assetDistrictSelect = document.getElementById("asset-district");
  const assetOfficeSelect = document.getElementById("asset-location");
  const assetCategorySelect = document.getElementById("asset-category");
  const assetStatusSelect = document.getElementById("asset-status");
  const repairIssueField = document.getElementById("asset-repair-issue-field");
  const repairIssueInput = document.getElementById("asset-repair-issue");
  const networkDeviceTypeSelect = document.getElementById("asset-network-device-type");
  const customNetworkDeviceType = document.getElementById("asset-network-custom-device-type");
  const allowedDistricts = isAdmin ? null : userDistricts(user);
  const systemInfoPicker = document.getElementById("asset-system-info-file");
  const updateCustomNetworkDeviceType = () => {
    const showCustomType = isNetworkInfrastructureCategory(assetCategorySelect.value) && networkDeviceTypeSelect.value === "Other";
    const field = document.getElementById("asset-network-custom-device-type-field");
    field.hidden = !showCustomType;
    customNetworkDeviceType.disabled = !showCustomType;
    customNetworkDeviceType.required = showCustomType;
  };
  const updateRepairIssueField = () => {
    const needsRepairIssue = assetStatusSelect.value === "Repair";
    repairIssueField.hidden = !needsRepairIssue;
    repairIssueInput.disabled = !needsRepairIssue;
    repairIssueInput.required = needsRepairIssue;
  };
  const updateCategoryFields = () => {
    const category = assetCategorySelect.value;
    const isPrepaidVendor = isPrepaidVendorCategory(category);
    const isNetworkInfrastructure = isNetworkInfrastructureCategory(category);
    const fieldSettings = getAssetCategoryFieldSettings(category);
    const locationDefaults = getAssetCategoryLocationDefaults(category);
    const locationFieldsVisible = fieldSettings.region.visible && fieldSettings.district.visible;
    [
      { key: "modelNumber", fieldId: "asset-model-number-field", inputId: "asset-model-number" },
      { key: "designation", fieldId: "asset-designation-field", inputId: "asset-designation" },
      { key: "serial", fieldId: "asset-serial-field", inputId: "asset-serial" },
      { key: "domainName", fieldId: "asset-domain-name-field", inputId: "asset-domain-name" },
      { key: "numberOfPorts", fieldId: "asset-network-ports-field", inputId: "asset-network-ports" },
      { key: "assignee", fieldId: "asset-assignee-field", inputId: "asset-assignee" },
      { key: "assigneeStaffId", fieldId: "asset-assignee-staff-id-field", inputId: "asset-assignee-staff-id" },
      { key: "installationDate", fieldId: "asset-installation-date-field", inputId: "asset-installation-date" },
      { key: "office", fieldId: "asset-location-field", inputId: "asset-location" },
      { key: "status", fieldId: "asset-status-field", inputId: "asset-status" },
      { key: "department", fieldId: "asset-department-field", inputId: "asset-department" },
      { key: "region", fieldId: "asset-region-field", inputId: "asset-region" },
      { key: "district", fieldId: "asset-district-field", inputId: "asset-district" }
    ].forEach(({ key, fieldId, inputId }) => {
      const field = document.getElementById(fieldId);
      const input = document.getElementById(inputId);
      const isPrepaidDedicatedField = isPrepaidVendor && ["serial", "domainName", "assignee", "assigneeStaffId", "department"].includes(key);
      const isLocationField = key === "region" || key === "district";
      const visible = !isPrepaidDedicatedField
        && (isLocationField ? locationFieldsVisible : fieldSettings[key].visible);
      field.hidden = !visible;
      input.disabled = !visible;
      input.required = visible && (isLocationField || fieldSettings[key].required);
      const label = field.querySelector("label");
      if (label) {
        const labelText = label.textContent.replace(/\s+\*$/, "");
        label.textContent = input.required ? `${labelText} *` : labelText;
      }
    });
    const pictureField = document.getElementById("asset-picture-field");
    pictureField.hidden = !fieldSettings.picture.visible;
    pictureField.querySelectorAll('input[type="file"], button').forEach((control) => { control.disabled = !fieldSettings.picture.visible; });
    const pictureLabel = pictureField.querySelector("label");
    const pictureLabelText = pictureLabel.textContent.replace(/\s+\*$/, "");
    pictureLabel.textContent = fieldSettings.picture.visible && fieldSettings.picture.required ? `${pictureLabelText} *` : pictureLabelText;
    ["asset-metering-systems-field", "asset-gps-field", "asset-owner-name-field", "asset-telephone-number-field", "asset-vpn-name-field"].forEach((id) => {
      const field = document.getElementById(id);
      field.hidden = !isPrepaidVendor;
      field.querySelectorAll("input, select, button").forEach((control) => { control.disabled = !isPrepaidVendor; });
    });
    ["asset-network-device-type-field", "asset-network-custom-device-type-field", "asset-network-manufacturer-field"].forEach((id) => {
      const field = document.getElementById(id);
      field.hidden = !isNetworkInfrastructure;
      field.querySelectorAll("input, select, button").forEach((control) => { control.disabled = !isNetworkInfrastructure; });
    });
    const regionInput = document.getElementById("asset-region");
    const districtInput = document.getElementById("asset-district");
    const currentRegion = regionInput.value;
    const currentDistrict = districtInput.value;
    const effectiveRegion = locationFieldsVisible ? currentRegion || asset?.region || user.region || "" : locationDefaults.region;
    const effectiveDistrict = locationFieldsVisible
      ? currentDistrict || asset?.district || (user.role === "ICT Support" ? userDistricts(user)[0] : "")
      : locationDefaults.district;
    if (!locationFieldsVisible) {
      regionInput.value = effectiveRegion;
      if (districtInput.tagName !== "SELECT") districtInput.value = effectiveDistrict;
    }
    if (districtInput.tagName === "SELECT") renderDistrictOptions(districtInput, effectiveRegion, effectiveDistrict, allowedDistricts);
    renderOfficeOptions(assetOfficeSelect, effectiveRegion, effectiveDistrict, asset?.location || "");
    document.getElementById("asset-assignee-label").textContent = "Assigned staff full name";
    document.getElementById("asset-assignee").placeholder = "Enter staff full name";
    document.getElementById("asset-name-label").textContent = isPrepaidVendor ? "Vending station name *" : "Asset name *";
    document.getElementById("asset-name").placeholder = isPrepaidVendor ? "Enter the vending station name" : "e.g. MacBook Pro 14-inch";
    document.getElementById("asset-location-label").textContent = isPrepaidVendor ? "Location" : "Office";
    networkDeviceTypeSelect.required = isNetworkInfrastructure;
    updateCustomNetworkDeviceType();
  };
  assetCategorySelect.addEventListener("change", () => {
    updateCategoryFields();
    if (isSystemInfoCategory(assetCategorySelect.value)) systemInfoPicker.click();
  });
  assetStatusSelect.addEventListener("change", updateRepairIssueField);
  networkDeviceTypeSelect.addEventListener("change", updateCustomNetworkDeviceType);
  updateCategoryFields();
  updateRepairIssueField();
  if (!editing && isSystemInfoCategory(assetCategorySelect.value)) systemInfoPicker.click();
  const pictureInputs = [
    document.getElementById("asset-picture"),
    document.getElementById("asset-picture-camera")
  ];
  const pictureUrlInput = document.getElementById("asset-picture-url");
  const picturePreview = document.getElementById("asset-picture-preview");
  const removePictureButton = document.getElementById("remove-asset-picture");
  document.getElementById("take-asset-picture").addEventListener("click", () => {
    document.getElementById("asset-picture-camera").click();
  });
  const updatePicturePreview = (pictureUrl) => {
    picturePreview.replaceChildren();
    if (!pictureUrl) {
      picturePreview.hidden = true;
      removePictureButton.hidden = true;
      return;
    }
    const image = document.createElement("img");
    image.src = pictureUrl;
    image.alt = "Asset picture";
    picturePreview.append(image);
    picturePreview.hidden = false;
    removePictureButton.hidden = false;
  };
  const handlePictureInput = async (event) => {
    const input = event.currentTarget;
    const file = input.files[0];
    if (!file) return;
    try {
      const pictureUrl = await compressAssetPicture(file);
      const existingPictureChars = state.assets.reduce((total, item) => total + (item.id === asset?.id ? 0 : item.pictureUrl?.length || 0), 0);
      if (existingPictureChars + pictureUrl.length > maxTotalAssetPictureChars) {
        throw new Error("Local picture storage is full. Remove or replace an existing asset picture first.");
      }
      pictureUrlInput.value = pictureUrl;
      updatePicturePreview(pictureUrl);
      showToast("Asset picture added.");
    } catch (error) {
      console.error("Could not load the asset picture.", error);
      showToast(error instanceof Error ? error.message : "Could not load the selected picture.", true);
    } finally {
      input.value = "";
    }
  };
  pictureInputs.forEach((input) => input.addEventListener("change", handlePictureInput));
  removePictureButton.addEventListener("click", () => {
    pictureUrlInput.value = "";
    updatePicturePreview("");
  });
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
      const fieldSettings = getAssetCategoryFieldSettings(assetCategorySelect.value);
      const serialWasImported = Boolean(serial && fieldSettings.serial.visible);
      const domainWasImported = Boolean(domainName && fieldSettings.domainName.visible);
      if (!assetName && !serial && !domainName) throw new Error("The selected file has no asset name, serial number, or machine name.");
      if (assetName) document.getElementById("asset-name").value = assetName;
      if (serialWasImported) document.getElementById("asset-serial").value = serial;
      if (domainWasImported) document.getElementById("asset-domain-name").value = domainName;
      showToast(assetName && serialWasImported && domainWasImported
        ? "Asset and system details imported. Review or edit them before saving."
        : "Some system details were unavailable or hidden for this category; review the imported values and enter any missing details.");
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
  document.getElementById("asset-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const category = form.get("category");
    const isPrepaidVendor = isPrepaidVendorCategory(category);
    const isNetworkInfrastructure = isNetworkInfrastructureCategory(category);
    const categoryFieldSettings = getAssetCategoryFieldSettings(category);
    const formValue = (key) => String(form.get(key) || "").trim();
    const status = categoryFieldSettings.status.visible
      ? String(form.get("status") || asset?.status || "Available")
      : asset?.status || "Available";
    const repairIssue = formValue("repairIssue");
    const currentRepairDetails = asset ? repairDetailsForAsset(asset) : { issue: "", reportedAt: "" };
    const repairReportedAt = status === "Repair"
      ? asset?.status === "Repair" && currentRepairDetails.issue === repairIssue && currentRepairDetails.reportedAt
        ? currentRepairDetails.reportedAt
        : new Date().toISOString()
      : "";
    const serial = formValue("serial");
    const selectedDeviceType = formValue("deviceType");
    const customDeviceType = formValue("customDeviceType");
    const portCount = formValue("numberOfPorts");
    const numberOfPorts = portCount ? Number(portCount) : null;
    const locationDefaults = getAssetCategoryLocationDefaults(category);
    const locationFieldsVisible = categoryFieldSettings.region.visible && categoryFieldSettings.district.visible;
    const assetRegion = locationFieldsVisible ? formValue("region") : locationDefaults.region;
    const assetDistrict = locationFieldsVisible ? formValue("district") : locationDefaults.district;
    const previousLocationIsValid = asset?.location && state.catalogs.offices.some((office) => office.name === asset.location
      && office.region === assetRegion && office.district === assetDistrict);
    const location = categoryFieldSettings.office.visible ? formValue("location") : previousLocationIsValid ? asset.location : "Not specified";
    if (status === "Repair" && !repairIssue) {
      showToast("Describe the repair issue before saving this asset.", true);
      return;
    }
    if (!isPrepaidVendor && categoryFieldSettings.serial.required && !serial) {
      showToast("Enter a serial number for this asset.", true);
      return;
    }
    if (categoryFieldSettings.serial.visible && /[\s,;|]/.test(serial)) {
      showToast("Enter one serial number without spaces or separators; use a separate asset record for each serial number.", true);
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
    if (categoryFieldSettings.numberOfPorts.visible && portCount && (!Number.isSafeInteger(numberOfPorts) || numberOfPorts < 0 || numberOfPorts > 999)) {
      showToast("Enter a whole number of ports between 0 and 999.", true);
      return;
    }
    if (categoryFieldSettings.picture.required && !formValue("pictureUrl")) {
      showToast("Add a picture for this asset.", true);
      return;
    }
    if (serial && state.assets.some((item) => String(item.serial || "").toLowerCase() === serial.toLowerCase() && item.id !== asset?.id)) {
      showToast("That serial number is already in the register.", true);
      return;
    }
    if (!districtsByRegion[assetRegion]?.includes(assetDistrict)) {
      showToast("Select a valid district for the chosen region.", true);
      return;
    }
    if (!assetInScope({ region: assetRegion, district: assetDistrict })) {
      showToast("You can only manage assets in your assigned scope.", true);
      return;
    }
    if (location && location !== "Not specified" && !state.catalogs.offices.some((office) => office.name === location && office.region === assetRegion && office.district === assetDistrict)) {
      showToast("Select an office configured for the chosen district.", true);
      return;
    }
    const newAsset = {
      id: asset?.id || nextAssetId(), name: formValue("name"), category,
      designation: categoryFieldSettings.designation.visible ? formValue("designation") : asset?.designation || "",
      modelNumber: categoryFieldSettings.modelNumber.visible ? formValue("modelNumber") : asset?.modelNumber || "",
      serial: isPrepaidVendor || !categoryFieldSettings.serial.visible ? asset?.serial || null : serial,
      domainName: isPrepaidVendor || !categoryFieldSettings.domainName.visible ? asset?.domainName || "" : formValue("domainName"),
      status,
      repairIssue: status === "Repair" ? repairIssue : "",
      repairReportedAt,
      repairResolvedAt: status === "Available" && asset?.status === "Available" ? asset.repairResolvedAt || "" : "",
      assignee: isPrepaidVendor || !categoryFieldSettings.assignee.visible ? asset?.assignee || "Unassigned" : formValue("assignee") || "Unassigned",
      assigneePhone: status === "Assigned" ? asset?.assigneePhone || "" : "",
      assigneeStaffId: isPrepaidVendor || !categoryFieldSettings.assigneeStaffId.visible
        ? asset?.assigneeStaffId || ""
        : formValue("assigneeStaffId"),
      department: isPrepaidVendor || !categoryFieldSettings.department.visible ? asset?.department || "ICT" : formValue("department") || "ICT",
      location: location || "Not specified",
      installationDate: categoryFieldSettings.installationDate.visible ? formValue("installationDate") : asset?.installationDate || "",
      region: assetRegion,
      district: assetDistrict,
      purchaseDate: asset?.purchaseDate || "",
      value: Number(asset?.value) || 0,
      meteringSystems: isPrepaidVendor ? form.getAll("meteringSystems") : asset?.meteringSystems || [],
      gps: isPrepaidVendor ? formValue("gps") : asset?.gps || "",
      ownerName: isPrepaidVendor ? formValue("ownerName") : asset?.ownerName || "",
      telephoneNumber: isPrepaidVendor ? formValue("telephoneNumber") : asset?.telephoneNumber || "",
      vpnName: isPrepaidVendor ? formValue("vpnName") : asset?.vpnName || "",
      deviceType: isNetworkInfrastructure ? selectedDeviceType === "Other" ? customDeviceType : selectedDeviceType : asset?.deviceType || "",
      manufacturer: isNetworkInfrastructure ? formValue("manufacturer") : asset?.manufacturer || "",
      pictureUrl: categoryFieldSettings.picture.visible ? formValue("pictureUrl") : asset?.pictureUrl || "",
      numberOfPorts: categoryFieldSettings.numberOfPorts.visible ? numberOfPorts : asset?.numberOfPorts ?? null
    };
    const previousAssets = state.assets;
    const previousTransactions = state.assetTransactions;
    let repairTransaction = null;
    if (status === "Repair" && (!asset || asset.status !== "Repair" || currentRepairDetails.issue !== repairIssue || !currentRepairDetails.reportedAt)) {
      repairTransaction = createAssetTransaction(
        currentRepairDetails.issue ? "Repair issue updated" : "Repair issue recorded",
        newAsset,
        "Repair",
        repairIssue,
        repairReportedAt
      );
    } else if (asset?.status === "Repair" && status !== "Repair") {
      repairTransaction = createAssetTransaction(
        status === "Available" ? "Repair resolved" : "Repair status changed",
        asset,
        status,
        status === "Available" ? "Resolved from asset details." : `Status changed to ${status}.`
      );
    }
    state.assets = asset
      ? state.assets.map((item) => item.id === asset.id ? newAsset : item)
      : [newAsset, ...state.assets];
    if (repairTransaction) state.assetTransactions = [repairTransaction, ...state.assetTransactions];
    if (!await saveState()) {
      state.assets = previousAssets;
      state.assetTransactions = previousTransactions;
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
  if (!user) return showToast("New members must create their own account before an administrator can grant access.", true);
  const editing = Boolean(user);
  const value = (key) => escapeHtml(user?.[key] || "");
  showModal(editing ? "Edit workspace member" : "Add a workspace member", editing ? `Update ${user.name}’s profile and access.` : "Create a member profile and choose their access role.", `<form id="user-form" class="modal-form"><div class="form-grid">
      <div class="field"><label for="user-name">Full name *</label><input id="user-name" name="name" required maxlength="80" placeholder="e.g. Taylor Green" value="${value("name")}"></div>
      <div class="field"><label for="user-email">Email address</label><input id="user-email" name="email" type="email" readonly value="${value("email")}"></div>
      <div class="field"><label for="user-phone">Phone number</label><input id="user-phone" name="phone" type="tel" maxlength="30" autocomplete="tel" value="${value("phone")}"></div>
      <div class="field"><label for="user-department">Department</label><select id="user-department" name="department">${departmentOptions(user?.department || "")}</select></div>
      <div class="field"><label for="user-region">Region <span id="user-region-required-marker">${["Administrator", "Regional ICT Support"].includes(user?.role) ? "" : "*"}</span></label><select id="user-region" name="region"><option value="">Select a region</option>${user?.region && !regions.includes(user.region) ? `<option value="${value("region")}" selected>${value("region")} (existing)</option>` : ""}${regions.map((region) => `<option value="${region}" ${user?.region === region ? "selected" : ""}>${region}</option>`).join("")}</select></div>
      <div class="field full" id="user-district-field"><span class="field-label">Assigned districts *</span><div id="user-districts" class="district-picker-container" role="group" aria-label="Select up to two assigned districts"></div></div>
      <div class="field"><label for="user-staff-id">Staff ID</label><input id="user-staff-id" name="staffId" maxlength="40" value="${value("staffId")}"></div>
      <div class="field"><label for="user-role">Access role</label><select id="user-role" name="role">${["Viewer", "ICT Support", "Regional ICT Support", "Administrator"].map((role) => `<option ${user?.role === role || (!user && role === "Viewer") ? "selected" : ""}>${role}</option>`).join("")}</select></div>
      <div class="field"><label for="user-status">Account status</label><select id="user-status" name="status">${["Active", "Inactive", "Declined"].map((status) => `<option ${(user?.status || "Active") === status ? "selected" : ""}>${status}</option>`).join("")}</select></div>
    </div><div class="modal-actions"><button type="button" class="secondary-button" data-action="close-modal">Cancel</button><button type="submit" class="primary-button">Save changes</button></div></form>`);
  const userRegion = document.getElementById("user-region");
  const userDistrictsField = document.getElementById("user-district-field");
  const userDistrictsPicker = document.getElementById("user-districts");
  const userRole = document.getElementById("user-role");
  const regionRequiredMarker = document.getElementById("user-region-required-marker");
  renderDistrictCheckboxes(userDistrictsPicker, userRegion.value, userDistricts(user || {}));
  userRegion.addEventListener("change", () => renderDistrictCheckboxes(userDistrictsPicker, userRegion.value));
  const updateScopeRequirements = () => {
    const requiresDistrictScope = !["Administrator", "Regional ICT Support"].includes(userRole.value);
    userRegion.required = requiresDistrictScope;
    regionRequiredMarker.textContent = requiresDistrictScope ? "*" : "";
    userDistrictsField.hidden = !requiresDistrictScope;
  };
  userRole.addEventListener("change", updateScopeRequirements);
  updateScopeRequirements();
  document.getElementById("user-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = form.get("email").trim().toLowerCase();
    const staffId = form.get("staffId").trim();
    const districts = [...new Set(form.getAll("districts").map((district) => district.trim()))];
    const region = form.get("region").trim();
    const role = String(form.get("role") || "");
    const status = String(form.get("status") || "Inactive");
    const requiresDistrictScope = !["Administrator", "Regional ICT Support"].includes(role);
    if (user.id === currentUser()?.id && (role !== "Administrator" || status !== "Active")) {
      showToast("You cannot remove your own administrator access or deactivate your account.", true);
      return;
    }
    if (requiresDistrictScope && (!region || !districts.length || districts.length > 2)) {
      showToast("Assign one or two districts to ICT Support and Viewer accounts.", true);
      return;
    }
    if (requiresDistrictScope && districts.some((district) => !districtsByRegion[region]?.includes(district))) {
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
      id: user.id, name: form.get("name").trim(),
      firstName: user?.firstName || "", lastName: user?.lastName || "", phone: form.get("phone").trim(),
      email: user.email, department: form.get("department").trim() || "Unassigned",
      region, district: districts[0] || "", districts, staffId,
      role, status,
      approvalStatus: status.toLowerCase()
    };
    const previousUsers = state.users;
    state.users = state.users.map((item) => item.id === user.id ? newUser : item);
    if (!await saveState()) {
      state.users = previousUsers;
      return;
    }
    closeModal();
    render();
    showToast(user ? "Member details updated." : "Workspace member added.");
  });
}

async function submitSignup(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const firstName = String(form.get("firstName") || "").trim();
  const lastName = String(form.get("lastName") || "").trim();
  const phone = String(form.get("phone") || "").trim();
  const email = String(form.get("email") || "").trim().toLowerCase();
  const password = String(form.get("password") || "");
  const region = String(form.get("region") || "").trim();
  const districts = [...new Set(form.getAll("districts").map((district) => String(district).trim()))];
  const staffId = String(form.get("staffId") || "").trim();
  if (!firstName || !lastName || !phone || !staffId || !districts.length || districts.length > 2) {
    showToast("Complete all required fields and select no more than two districts.", true);
    return;
  }
  if (password.length < 8) {
    showToast("Choose a password with at least 8 characters.", true);
    return;
  }
  if (districts.some((district) => !districtsByRegion[region]?.includes(district))) {
    showToast("Select valid districts for the chosen region.", true);
    return;
  }
  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          first_name: firstName,
          last_name: lastName,
          phone_number: phone,
          region,
          districts,
          staff_id: staffId
        }
      }
    });
    if (error) {
      authInitializationError = error.message;
      render();
      return;
    }
    signupSubmitted = true;
    authInitializationError = "";
    activePage = "login";
    if (data.session && data.user) {
      await handleAuthenticatedSession(data.user);
    } else {
      render();
      showToast("Account created. Confirm your email if requested; an administrator must approve your account before access is enabled.");
    }
  } catch (error) {
    authInitializationError = `Sign-up failed: ${error.message || "Please try again."}`;
    render();
  }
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
  document.getElementById("grant-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const role = new FormData(event.currentTarget).get("role");
    const districts = userDistricts(user);
    if (!["Administrator", "Regional ICT Support"].includes(role) && (!user.region || !districts.length || districts.length > 2 || districts.some((district) => !districtsByRegion[user.region]?.includes(district)))) {
      showToast("This user needs one or two valid assigned districts before access is granted.", true);
      return;
    }
    const { error } = await supabase.from("profiles").update({
      role,
      is_active: true,
      approval_status: "active"
    }).eq("id", id);
    if (error) {
      showToast(`Access could not be granted: ${error.message}`, true);
      return;
    }
    state.users = state.users.map((item) => item.id === id ? { ...item, role, status: "Active", approvalStatus: "active" } : item);
    remoteBaseline = structuredClone(state);
    closeModal();
    render();
    showToast(`Access granted to ${user.name} as ${role}.`);
  });
}

async function declineUser(id) {
  if (!hasRole("Administrator")) return showToast("Only administrators can review sign-up requests.", true);
  const user = state.users.find((item) => item.id === id && item.status === "Pending");
  if (!user || !window.confirm(`Decline and remove ${user.name}’s access request?`)) return;
  const { error } = await supabase.from("profiles").update({
    is_active: false,
    approval_status: "declined"
  }).eq("id", id);
  if (error) return showToast(`The access request could not be declined: ${error.message}`, true);
  state.users = state.users.map((item) => item.id === id ? { ...item, status: "Declined", approvalStatus: "declined" } : item);
  remoteBaseline = structuredClone(state);
  render();
  showToast("Sign-up request declined.");
}

async function deleteAsset(id) {
  if (!hasRole("Administrator")) return showToast("Only administrators can remove assets.", true);
  const asset = state.assets.find((item) => item.id === id);
  if (!asset || !window.confirm(`Remove ${asset.name} (${asset.id}) from the register?`)) return;
  state.assets = state.assets.filter((item) => item.id !== id);
  if (!await saveState()) {
    state.assets = [...remoteBaseline.assets];
    return;
  }
  closeModal();
  render();
  showToast("Asset removed from the register.");
}

async function deleteUser(id) {
  if (!hasRole("Administrator")) return showToast("Only administrators can manage users.", true);
  const user = state.users.find((item) => item.id === id);
  if (!user || user.id === currentUser().id || !window.confirm(`Remove ${user.name} from this workspace?`)) return;
  const { error } = await supabase.from("profiles").update({
    is_active: false,
    approval_status: "inactive"
  }).eq("id", id);
  if (error) return showToast(`Workspace access could not be revoked: ${error.message}`, true);
  state.users = state.users.map((item) => item.id === id ? { ...item, status: "Inactive", approvalStatus: "inactive" } : item);
  remoteBaseline = structuredClone(state);
  render();
  showToast("Workspace member removed.");
}

function csvCell(field) {
  const text = String(field ?? "");
  const safeText = typeof field === "string" && /^[\s\u0000-\u001f\uFEFF]*[=+\-@]/.test(field) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
}

function downloadCsv(filename, csv) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

function exportAssets() {
  const rows = visibleAssets().filter((asset) => {
    const haystack = [asset.id, asset.name, asset.designation, asset.modelNumber, asset.installationDate, asset.serial, asset.domainName, asset.assignee, asset.assigneeStaffId, asset.department, asset.region, asset.district, asset.location, asset.meteringSystems?.join(" "), asset.gps, asset.ownerName, asset.telephoneNumber, asset.vpnName, asset.deviceType, asset.manufacturer, asset.numberOfPorts].join(" ").toLowerCase();
    return haystack.includes(assetSearch.toLowerCase())
      && (assetStatusFilter === "All statuses" || asset.status === assetStatusFilter)
      && (assetCategoryFilter === "All categories" || asset.category?.toLowerCase() === assetCategoryFilter.toLowerCase());
  });
  const columns = ["Asset ID", "Asset", "Category", "Model Number", "Device type", "Manufacturer", "Serial number", "Number of ports", "Picture available", "Domain / machine name", "Assigned staff full name", "Designation", "Assigned staff ID", "Date of installation", "Department", "Region", "District", "Status", "Office", "Metering systems", "GPS", "Owner name", "Telephone number", "VPN name"];
  const csv = [columns, ...rows.map((asset) => {
    const fieldSettings = getAssetCategoryFieldSettings(asset.category);
    return [
      asset.id,
      asset.name,
      asset.category,
      fieldSettings.modelNumber.visible ? asset.modelNumber : "",
      asset.deviceType,
      asset.manufacturer,
      fieldSettings.serial.visible ? asset.serial : "",
      fieldSettings.numberOfPorts.visible ? asset.numberOfPorts : "",
      fieldSettings.picture.visible ? asset.pictureUrl ? "Yes" : "No" : "",
      fieldSettings.domainName.visible ? asset.domainName : "",
      fieldSettings.assignee.visible ? asset.assignee : "",
      fieldSettings.designation.visible ? asset.designation : "",
      fieldSettings.assigneeStaffId.visible ? asset.assigneeStaffId : "",
      fieldSettings.installationDate.visible ? asset.installationDate : "",
      fieldSettings.department.visible ? asset.department : "",
      fieldSettings.region.visible ? asset.region : "",
      fieldSettings.district.visible ? asset.district : "",
      fieldSettings.status.visible ? asset.status : "",
      fieldSettings.office.visible ? asset.location : "",
      asset.meteringSystems?.join("; "),
      asset.gps,
      asset.ownerName,
      asset.telephoneNumber,
      asset.vpnName
    ];
  })]
    .map((row) => row.map(csvCell).join(",")).join("\r\n");
  downloadCsv("ict-asset-register.csv", csv);
  showToast(`${rows.length} asset${rows.length === 1 ? "" : "s"} exported to CSV.`);
}

function exportRegionalReport() {
  if (!canViewReports()) return showToast("You do not have permission to export regional reports.", true);
  const { assets } = getRegionalReportAssets();
  const rows = summarizeRegionalAssets(assets);
  const columns = ["Region", "District", "Category filter", "Total assets", "Assigned", "Available", "Under repair", "Retired"];
  const csv = [columns, ...rows.map((row) => [
    row.region,
    row.district,
    regionalReportFilters.category,
    row.total,
    row.assigned,
    row.available,
    row.repair,
    row.retired
  ])]
    .map((row) => row.map(csvCell).join(",")).join("\r\n");
  downloadCsv("ict-regional-report.csv", csv);
  showToast(`${assets.length} asset${assets.length === 1 ? "" : "s"} included in the regional report export.`);
}

function setNavigationOpen(isOpen, restoreFocus = true) {
  const toggle = document.getElementById("navigation-toggle");
  const backdrop = document.getElementById("sidebar-backdrop");
  if (!toggle || !backdrop) return;
  document.body.classList.toggle("navigation-open", isOpen);
  toggle.setAttribute("aria-expanded", String(isOpen));
  toggle.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
  toggle.textContent = isOpen ? "×" : "☰";
  backdrop.hidden = !isOpen;
  if (isOpen) document.querySelector(".sidebar .nav-link:not([hidden])")?.focus();
  else if (restoreFocus) toggle.focus();
}

document.addEventListener("click", (event) => {
  const nav = event.target.closest("[data-page]");
  if (nav) {
    if (authenticated && nav.dataset.page === "signup") return;
    setNavigationOpen(false);
    activePage = nav.dataset.page;
    render();
    return;
  }
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const { action, id } = button.dataset;
  if (action === "toggle-navigation") {
    setNavigationOpen(!document.body.classList.contains("navigation-open"));
    return;
  }
  if (action === "close-navigation") {
    setNavigationOpen(false);
    return;
  }
  if (action === "set-asset-tree-group") {
    if (button.dataset.group === "category" || button.dataset.group === "user" || button.dataset.group === "list") {
      assetTreeGrouping = button.dataset.group;
      render();
    }
    return;
  }
  if (action === "show-assigned-user") {
    assetTreeGrouping = "user";
    assetTreeSearch = button.dataset.assignee || "";
    render();
    return;
  }
  if (action === "edit-category") {
    event.preventDefault();
    openCatalogForm("category", button.dataset.category);
    return;
  }
  if (action === "logout") {
    signOutOfWorkspace();
    return;
  }
  if (action === "refresh-approval") {
    refreshApprovalStatus();
    return;
  }
  if (action === "forgot-password") {
    const email = document.getElementById("login-email").value.trim();
    if (!email) return showToast("Enter your email address first.", true);
    supabase.auth.resetPasswordForEmail(email)
      .then(({ error }) => error ? showToast(`Password reset could not be sent: ${error.message}`, true) : showToast("Password reset instructions were sent if the account exists."))
      .catch((error) => showToast(`Password reset could not be sent: ${error.message || "Please try again."}`, true));
    return;
  }
  if (action === "google-login") {
    supabase.auth.signInWithOAuth({ provider: "google" })
      .then(({ error }) => { if (error) showToast(`Google sign-in failed: ${error.message}`, true); })
      .catch((error) => showToast(`Google sign-in failed: ${error.message || "Please try again."}`, true));
    return;
  }
  if (action === "microsoft-login") {
    supabase.auth.signInWithOAuth({
      provider: "azure",
      options: { scopes: "email" }
    })
      .then(({ error }) => { if (error) showToast(`Microsoft sign-in failed: ${error.message}`, true); })
      .catch((error) => showToast(`Microsoft sign-in failed: ${error.message || "Please try again."}`, true));
    return;
  }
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
  if (action === "dashboard-detail") {
    const detail = button.dataset.detail;
    if (detail === "users") {
      if (!hasRole("Administrator")) return showToast("Only administrators can view user details.", true);
      userSearch = "";
      activePage = "users";
    } else {
      const filters = {
        "active-assets": ["Active assets", "All categories"],
        assigned: ["Assigned", "All categories"],
        available: ["Available", "All categories"],
        repair: ["Repair", "All categories"],
        "all-assets": ["All statuses", "All categories"]
      };
      const selectedFilters = detail === "category"
        ? ["Active assets", button.dataset.category || "All categories"]
        : filters[detail];
      if (!selectedFilters) return;
      assetSearch = "";
      [assetStatusFilter, assetCategoryFilter] = selectedFilters;
      activePage = "assets";
    }
    render();
    return;
  }
  if (action === "new-asset") openAssetForm();
  if (action === "edit-asset") openAssetForm(state.assets.find((asset) => asset.id === id));
  if (action === "view-asset") openAssetDetails(state.assets.find((asset) => asset.id === id));
  if (action === "checkout-asset") { openAssetCheckout(id); return; }
  if (action === "checkin-asset") { openAssetCheckin(id); return; }
  if (action === "record-repair-issue") { openRepairIssueForm(id); return; }
  if (action === "resolve-repair") { openRepairResolutionForm(id); return; }
  if (action === "delete-asset") deleteAsset(id);
  if (action === "new-user") openUserForm();
  if (action === "edit-user") openUserForm(state.users.find((user) => user.id === id));
  if (action === "delete-user") deleteUser(id);
  if (action === "new-department") openCatalogForm("department");
  if (action === "new-category") openCatalogForm("category");
  if (action === "delete-category") deleteCategory(button.dataset.category);
  if (action === "new-district") openCatalogForm("district");
  if (action === "new-office") openCatalogForm("office");
  if (action === "edit-office") {
    const office = state.catalogs.offices.find((item) =>
      item.name === button.dataset.officeName
      && item.region === button.dataset.officeRegion
      && item.district === button.dataset.officeDistrict);
    if (!office) return showToast("This office no longer exists.", true);
    openCatalogForm("office", office);
    return;
  }
  if (action === "delete-office") {
    deleteOffice({
      name: button.dataset.officeName,
      region: button.dataset.officeRegion,
      district: button.dataset.officeDistrict
    });
    return;
  }
  if (action === "grant-user") grantUserAccess(id);
  if (action === "decline-user") declineUser(id);
  if (action === "export-assets") exportAssets();
  if (action === "export-regional-report") {
    exportRegionalReport();
    return;
  }
  if (action === "set-regional-report-view") {
    setRegionalReportView(button.dataset.reportView);
    return;
  }
  if (action === "print-regional-report") {
    if (!canViewReports()) return showToast("You do not have permission to print regional reports.", true);
    document.body.classList.add("printing-regional-report");
    window.addEventListener("afterprint", () => document.body.classList.remove("printing-regional-report"), { once: true });
    window.print();
    return;
  }
  if (action === "navigate-assets") {
    assetSearch = "";
    assetStatusFilter = "All statuses";
    assetCategoryFilter = "All categories";
    activePage = "assets";
    render();
  }
  if (action === "close-modal") closeModal();
});

document.addEventListener("input", (event) => {
  if (event.target.id === "asset-search") { assetSearch = event.target.value; render(); document.getElementById("asset-search")?.focus(); }
  if (event.target.id === "user-search") { userSearch = event.target.value; render(); document.getElementById("user-search")?.focus(); }
});

document.addEventListener("submit", (event) => {
  if (event.target.id === "asset-tree-search-form") {
    event.preventDefault();
    assetTreeSearch = String(new FormData(event.target).get("search") || "").trim();
    render();
    return;
  }
  if (event.target.id !== "checkout-search-form") return;
  event.preventDefault();
  const form = new FormData(event.target);
  const resolvedFrom = String(form.get("resolvedFrom") || "");
  const resolvedTo = String(form.get("resolvedTo") || "");
  if (resolvedFrom && resolvedTo && resolvedFrom > resolvedTo) {
    return showToast("Resolved from date must be on or before the resolved to date.", true);
  }
  checkOutFilters = {
    region: String(form.get("region") || "All regions"),
    district: String(form.get("district") || "All districts"),
    category: String(form.get("category") || "All categories"),
    resolvedFrom,
    resolvedTo,
    search: String(form.get("search") || "").trim()
  };
  render();
});

document.addEventListener("change", async (event) => {
  const reportFilter = {
    "report-region-filter": "region",
    "report-district-filter": "district",
    "report-category-filter": "category"
  }[event.target.id];
  if (reportFilter) {
    regionalReportFilters[reportFilter] = event.target.value;
    render();
    return;
  }
  if (event.target.id === "asset-region-filter") { assetRegionFilter = event.target.value; render(); }
  if (event.target.id === "asset-district-filter") { assetDistrictFilter = event.target.value; render(); }
  if (event.target.id === "asset-type-filter") { assetTypeFilter = event.target.value; render(); }
  if (event.target.id === "dashboard-assignee-filter") {
    dashboardAssigneeFilter = event.target.value;
    render();
  }
  if (event.target.id === "default-asset-category") {
    if (!hasRole("Administrator")) return;
    const category = event.target.value;
    if (!state.catalogs.categories.some((item) => item.toLowerCase() === category.toLowerCase())) {
      event.target.value = state.catalogs.defaultCategory;
      return showToast("Choose an active category.", true);
    }
    if (category.toLowerCase() === state.catalogs.defaultCategory.toLowerCase()) return;
    const previousCatalogs = state.catalogs;
    const previousAuditLog = state.auditLog;
    const previousDefaultCategory = state.catalogs.defaultCategory;
    state.catalogs = { ...state.catalogs, defaultCategory: category };
    state.auditLog = [createCategoryAuditEntry("Default changed", category, previousDefaultCategory, category), ...state.auditLog];
    if (!await saveState()) {
      state.catalogs = previousCatalogs;
      state.auditLog = previousAuditLog;
      event.target.value = previousDefaultCategory;
      return;
    }
    render();
    showToast(`Default category changed to ${category}.`);
  }
  if (event.target.id === "asset-status-filter") { assetStatusFilter = event.target.value; render(); }
  if (event.target.id === "asset-category-filter") { assetCategoryFilter = event.target.value; render(); }
});

document.addEventListener("keydown", (event) => {
  const reportTab = event.target.closest?.(".regional-report-tabs [role='tab']");
  if (reportTab && ["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) {
    event.preventDefault();
    const tabs = [...document.querySelectorAll(".regional-report-tabs [role='tab']")];
    const currentIndex = tabs.indexOf(reportTab);
    const nextIndex = event.key === "Home"
      ? 0
      : event.key === "End"
        ? tabs.length - 1
        : (currentIndex + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    setRegionalReportView(tabs[nextIndex].dataset.reportView);
    return;
  }
  if (event.key !== "Escape") return;
  if (document.body.classList.contains("navigation-open")) {
    setNavigationOpen(false);
    return;
  }
  closeModal();
});

state.catalogs = buildCatalogs(null, [], []);
districtsByRegion = state.catalogs.districts;
initializeSupabaseAuth().catch((error) => {
  resetWorkspaceState();
  authInitializationError = `Could not initialize sign-in: ${error.message || "Please reload and try again."}`;
  render();
});

window.addEventListener("resize", () => {
  if (window.innerWidth > 760 && document.body.classList.contains("navigation-open")) {
    setNavigationOpen(false, false);
  }
});

if ("serviceWorker" in navigator && window.isSecureContext) {
  navigator.serviceWorker.register("./service-worker.js").catch((error) => {
    console.error("Service worker registration failed.", error);
  });
}
