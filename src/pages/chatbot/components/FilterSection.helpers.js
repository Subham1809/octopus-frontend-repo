// FilterSection.helpers.js

/* ---------------- safe user fetch ---------------- */
export const safeLocalUser = () => {
  try {
    return JSON.parse(localStorage.getItem('user') || '{}');
  } catch {
    return {};
  }
};

/* ---------------- search filter ---------------- */
export const filterBySearch = (options, q) => {
  const needle = (q || '').toLowerCase();
  return options.filter((o) =>
    String(o.label || '')
      .toLowerCase()
      .includes(needle)
  );
};

/* ---------------- map fleet ---------------- */
export const mapFleets = (folders) => {
  if (!Array.isArray(folders)) {
    return [];
  }

  return folders
    .filter((f) => f && typeof f.name === 'string')
    .map((f) => ({
      label: f.name,
      path: f.path || f.name,
      children: Array.isArray(f.children) ? f.children : [],
    }));
};

/* ---------------- map vessels ---------------- */
export const mapVessels = (fleetNode) => {
  const kids = Array.isArray(fleetNode?.children) ? fleetNode.children : [];

  return kids.map((v) => {
    const label = v.label || v.name || '';
    const path = v.path || `${fleetNode.path || ''}/${label}`;
    return {
      ...v,
      label,
      path,
      children: Array.isArray(v.children) ? v.children : [],
    };
  });
};

/* ---------------- map doc types ---------------- */
export const mapDocTypes = (vesselNode) => {
  const kids = Array.isArray(vesselNode?.children) ? vesselNode.children : [];

  return kids.map((d) => {
    const label = d.label || d.name || '';
    const path = d.path || `${vesselNode.path || ''}/${label}`;
    return {
      ...d,
      label,
      path,
    };
  });
};

/* ---------------- has filters ---------------- */
export const hasAnyFilter = (activeFilters) => {
  if (!activeFilters) {
    return false;
  }

  return Boolean(
    activeFilters.businessUnit ||
      activeFilters.fleet ||
      activeFilters.vessel ||
      activeFilters.documentType
  );
};

/* ---------------- tree utility ---------------- */
const ensureFleetNode = (fleets, name) => {
  let node = fleets.get(name);
  if (!node) {
    node = { label: name, path: name, children: [] };
    fleets.set(name, node);
  }
  return node;
};

const ensureVesselNode = (fleetNode, fleetName, vesselName) => {
  let vessel = fleetNode.children.find((v) => v.label === vesselName);
  if (!vessel) {
    vessel = {
      label: vesselName,
      path: `${fleetName}/${vesselName}`,
      children: [],
    };
    fleetNode.children.push(vessel);
  }
  return vessel;
};

const ensureDocNode = (vesselNode, fleetName, vesselName, doc) => {
  const exists = vesselNode.children.some((d) => d.label === doc);
  if (!exists) {
    vesselNode.children.push({
      label: doc,
      path: `${fleetName}/${vesselName}/${doc}`,
    });
  }
};

/* ---------------- normalize filters ---------------- */
export const normalizeSessionFilters = (raw = {}) => ({
  businessUnit: raw?.BU?.name || raw?.BU?.label || raw.businessUnit || '',
  businessUnitId: raw?.BU?.id || raw.businessUnitId || '',
  fleet: raw.fleet || raw.Fleet || '',
  fleetPath: raw.fleetPath || raw.Fleet || '',
  vessel: raw.vessel || raw.Vessel || '',
  vesselPath: raw.vesselPath || raw.Vessel || '',
  documentType: raw.documentType || raw.DocumentFolderType || '',
  documentTypePath: raw.documentTypePath || raw.DocumentFolderType || '',
});

/* ---------------- parse permissions ---------------- */
export const parsePermissionPaths = (permissionList = []) => {
  const fleets = new Map();

  for (const item of permissionList) {
    const raw = item?.path;
    if (!raw) {
      continue;
    }

    const [fleetName, vesselName, doc] = raw.split('/').filter(Boolean);
    if (!fleetName) {
      continue;
    }

    const fleetNode = ensureFleetNode(fleets, fleetName);

    if (vesselName) {
      const vesselNode = ensureVesselNode(fleetNode, fleetName, vesselName);

      if (doc) {
        ensureDocNode(vesselNode, fleetName, vesselName, doc);
      }
    }
  }

  return [...fleets.values()];
};

/* ---------------- match helpers ---------------- */
export const matchBU = (selectedBU, activeFilters) =>
  (selectedBU?.label || '') === (activeFilters.businessUnit || '') &&
  (selectedBU?.id || '') === (activeFilters.businessUnitId || '');

export const matchFleet = (selectedFleet, activeFilters) =>
  (selectedFleet?.label || '') === (activeFilters.fleet || '') &&
  (selectedFleet?.path || '') === (activeFilters.fleetPath || '');

export const matchVessel = (selectedVessel, activeFilters) =>
  (selectedVessel?.label || '') === (activeFilters.vessel || '') &&
  (selectedVessel?.path || '') === (activeFilters.vesselPath || '');

export const matchDocType = (selectedDocType, activeFilters) =>
  (selectedDocType?.label || '') === (activeFilters.documentType || '') &&
  (selectedDocType?.path || '') === (activeFilters.documentTypePath || '');

/* ---------------- selection equality ---------------- */
export const isSameSelection = ({
  activeFilters,
  selectedBU,
  selectedFleet,
  selectedVessel,
  selectedDocType,
}) => {
  if (!activeFilters) {
    return false;
  }

  return (
    matchBU(selectedBU, activeFilters) &&
    matchFleet(selectedFleet, activeFilters) &&
    matchVessel(selectedVessel, activeFilters) &&
    matchDocType(selectedDocType, activeFilters)
  );
};

/* ---------------- SYNC chain ---------------- */
export const syncBU = ({
  activeFilters,
  businessUnits,
  selectedBU,
  setSelectedBU,
  fetchFleetData,
  resetLowerLevels,
}) => {
  if (!activeFilters.businessUnit) {
    return;
  }

  const nextBU = businessUnits.find((b) => {
    const nameMatch =
      b.label === activeFilters.businessUnit ||
      b.sharepointConfig?.name === activeFilters.businessUnit;

    const siteMatch =
      b.sharepointConfig?.siteId === activeFilters.businessUnitId;

    return nameMatch || siteMatch;
  });

  if (!nextBU) {
    return;
  }

  const loweredRole = (safeLocalUser()?.role || '').toLowerCase();

  if (!selectedBU || selectedBU.id !== nextBU.id) {
    setSelectedBU(nextBU);

    if (typeof resetLowerLevels === 'function') {
      resetLowerLevels();
    }

    // ⭐ USER ROLE MUST NOT CALL API
    if (loweredRole === 'user') {
      return;
    }

    const libraryId = nextBU.sharepointConfig?.id;
    if (libraryId) {
      fetchFleetData(libraryId);
    }
  }
};

export const syncFleet = ({
  activeFilters,
  fleets,
  selectedFleet,
  setSelectedFleet,
}) => {
  const role = (safeLocalUser()?.role || '').toLowerCase();

  if (!fleets || fleets.length === 0) {
    return;
  }
  if (role === 'user' && !activeFilters.fleet && !activeFilters.fleetPath) {
    return;
  }

  const nextFleet = fleets.find((f) => {
    const fl = (activeFilters.fleet || '').toLowerCase();
    const fp = (activeFilters.fleetPath || '').toLowerCase();
    return (
      f.label.toLowerCase() === fl ||
      f.label.toLowerCase() === fp ||
      f.path?.toLowerCase().endsWith(fl) ||
      f.path?.toLowerCase().endsWith(fp)
    );
  });

  if (
    nextFleet &&
    (!selectedFleet || selectedFleet.label !== nextFleet.label)
  ) {
    setSelectedFleet(nextFleet);
  }
};

export const syncVessel = ({
  activeFilters,
  vessels,
  selectedVessel,
  setSelectedVessel,
}) => {
  if (!activeFilters.vessel) {
    return;
  }

  const next = vessels.find(
    (v) =>
      v.label === activeFilters.vessel || v.path === activeFilters.vesselPath
  );

  if (next && (!selectedVessel || selectedVessel.label !== next.label)) {
    setSelectedVessel(next);
  }
};

export const syncDocType = ({
  activeFilters,
  docTypes,
  selectedDocType,
  setSelectedDocType,
}) => {
  if (!activeFilters.documentType) {
    return;
  }

  const next = docTypes.find(
    (d) =>
      d.label === activeFilters.documentType ||
      d.path === activeFilters.documentTypePath
  );

  if (next && (!selectedDocType || selectedDocType.label !== next.label)) {
    setSelectedDocType(next);
  }
};

/* ---------------- master sync ---------------- */
export const syncFiltersState = (params) => {
  const {
    activeFilters,
    isTemporary,
    businessUnits,
    fleets,
    vessels,
    docTypes,
    selectedBU,
    selectedFleet,
    selectedVessel,
    selectedDocType,
    setSelectedBU,
    setSelectedFleet,
    setSelectedVessel,
    setSelectedDocType,
    fetchFleetData,
    resetLowerLevels,
  } = params;

  if (!activeFilters || isTemporary || !hasAnyFilter(activeFilters)) {
    return;
  }

  if (
    isSameSelection({
      activeFilters,
      selectedBU,
      selectedFleet,
      selectedVessel,
      selectedDocType,
    })
  ) {
    return;
  }

  syncBU({
    activeFilters,
    businessUnits,
    selectedBU,
    setSelectedBU,
    fetchFleetData,
    resetLowerLevels,
  });

  if (!activeFilters.fleet) {
    // user only selected BU in session → stop here
    return;
  }

  syncFleet({ activeFilters, fleets, selectedFleet, setSelectedFleet });
  syncVessel({ activeFilters, vessels, selectedVessel, setSelectedVessel });
  syncDocType({
    activeFilters,
    docTypes,
    selectedDocType,
    setSelectedDocType,
  });
};

export const userHasPermissionForBU = (permissions, buId, selectedBU) => {
  return permissions.some(
    (p) =>
      p.userBuId === buId ||
      p.userBuId === selectedBU?.sharepointID ||
      p.userBuId === selectedBU?.sharepointConfig?.id
  );
};

export const shouldSkipFleetAPI = (role, permissions, buId, selectedBU) => {
  if (role !== 'user') {
    return false;
  }
  return userHasPermissionForBU(permissions, buId, selectedBU);
};
