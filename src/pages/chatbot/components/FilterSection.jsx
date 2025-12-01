import PropTypes from 'prop-types';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import './FilterSection.css';
import {
  logUIEvent,
  logUIError,
  generateCorrelationId,
} from '../../../../src/telemetry/index.js';

const CORRELATION_HEADER = 'x-correlation-id';
const FLEET_API_PATH = '/api/business-units/folders/';
/* ---------------- helpers (no side effects) ---------------- */

const safeLocalUser = () => {
  try {
    return JSON.parse(localStorage.getItem('user') || '{}');
  } catch {
    return {};
  }
};

const filterBySearch = (options, q) => {
  const needle = (q || '').toLowerCase();
  const out = [];
  for (const o of options) {
    const label = String(o.label || '').toLowerCase();
    if (label.includes(needle)) {
      out.push(o);
    }
  }
  return out;
};

const mapFleets = (folders) => {
  const out = [];
  if (!Array.isArray(folders)) {
    return out;
  }

  for (const f of folders) {
    if (f && typeof f.name === 'string') {
      out.push({
        label: f.name,
        path: f.path || f.name,
        children: f.children || [],
      });
    }
  }
  return out;
};

const mapVessels = (fleetNode) => {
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

const mapDocTypes = (vesselNode) => {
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

/* ---------------- filter sync helpers (Option C) ---------------- */

const hasAnyFilter = (activeFilters) => {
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

/* ---------------- permissions helpers (user role only) ---------------- */

// ------------------ OUTER HELPERS (required by unicorn rule) ------------------

const ensureFleetNode = (fleets, name) => {
  let node = fleets.get(name);
  if (!node) {
    node = {
      label: name,
      path: name,
      children: [],
    };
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

/* ---------------- NORMALIZE SESSION FILTER KEYS ---------------- */

const normalizeSessionFilters = (raw = {}) => {
  return {
    businessUnit: raw.businessUnit || raw?.BU?.name || raw?.BU?.label || '',
    businessUnitId: raw.businessUnitId || raw?.BU?.id || '',
    fleet: raw.fleet || raw.Fleet || '', // label coming from history
    fleetPath: raw.fleetPath || raw.Fleet || '', // history has only string, so fallback
    vessel: raw.vessel || raw.Vessel || '',
    vesselPath: raw.vesselPath || raw.Vessel || '',
    documentType: raw.documentType || raw.DocumentFolderType || '',
    documentTypePath: raw.documentTypePath || raw.DocumentFolderType || '',
  };
};

// ------------------ MAIN FUNCTION ------------------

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

const matchBU = (selectedBU, activeFilters) =>
  (selectedBU?.label || '') === (activeFilters.businessUnit || '') &&
  (selectedBU?.id || '') === (activeFilters.businessUnitId || '');

const matchFleet = (selectedFleet, activeFilters) =>
  (selectedFleet?.label || '') === (activeFilters.fleet || '') &&
  (selectedFleet?.path || '') === (activeFilters.fleetPath || '');

const matchVessel = (selectedVessel, activeFilters) =>
  (selectedVessel?.label || '') === (activeFilters.vessel || '') &&
  (selectedVessel?.path || '') === (activeFilters.vesselPath || '');

const matchDocType = (selectedDocType, activeFilters) =>
  (selectedDocType?.label || '') === (activeFilters.documentType || '') &&
  (selectedDocType?.path || '') === (activeFilters.documentTypePath || '');

const isSameSelection = ({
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

const syncBU = ({
  activeFilters,
  businessUnits,
  selectedBU,
  setSelectedBU,
}) => {
  if (!activeFilters.businessUnit) {
    return;
  }

  const nextBU = businessUnits.find(
    (b) =>
      b.label === activeFilters.businessUnit ||
      b.id === activeFilters.businessUnitId
  );

  if (!nextBU) {
    return;
  }

  // Replace only if different
  if (!selectedBU || selectedBU.label !== nextBU.label) {
    setSelectedBU(nextBU);
  }
};

const syncFleet = ({
  activeFilters,
  fleets,
  selectedFleet,
  setSelectedFleet,
}) => {
  const role = (safeLocalUser()?.role || '').toLowerCase();

  // USER ROLE only restricts if NO stored fleet from history
  if (role === 'user' && !activeFilters.fleet && !activeFilters.fleetPath) {
    return;
  }

  // 🧠 Smart matching (history sends "PSM" → match label or path)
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

  if (!nextFleet) {
    return;
  }

  if (!selectedFleet || selectedFleet.label !== nextFleet.label) {
    setSelectedFleet(nextFleet);
  }
};

const syncVessel = ({
  activeFilters,
  vessels,
  selectedVessel,
  setSelectedVessel,
}) => {
  if (!activeFilters.vessel) {
    return;
  }

  const nextVessel = vessels.find(
    (v) =>
      v.label === activeFilters.vessel || v.path === activeFilters.vesselPath
  );

  if (!nextVessel) {
    return;
  }

  if (!selectedVessel || selectedVessel.label !== nextVessel.label) {
    setSelectedVessel(nextVessel);
  }
};

const syncDocType = ({
  activeFilters,
  docTypes,
  selectedDocType,
  setSelectedDocType,
}) => {
  if (!activeFilters.documentType) {
    return;
  }

  const nextDT = docTypes.find(
    (d) =>
      d.label === activeFilters.documentType ||
      d.path === activeFilters.documentTypePath
  );

  if (!nextDT) {
    return;
  }

  if (!selectedDocType || selectedDocType.label !== nextDT.label) {
    setSelectedDocType(nextDT);
  }
};

const syncFiltersState = (params) => {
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
    isHydratingRef,
  } = params;

  // 1) VALIDATION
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

  // 2) ALWAYS sync BU first
  syncBU({ activeFilters, businessUnits, selectedBU, setSelectedBU });

  // 3) IF FLEETS ARE LOADED → auto-select when session has no fleet
  if (!activeFilters.fleet && fleets.length > 0 && !selectedFleet) {
    // IMPORTANT: Disable hydration BEFORE selecting fleet
    // so fleet → vessel → docType chain runs normally
    isHydratingRef.current = false;

    setSelectedFleet(fleets[0]);
    return; // STOP HERE – next effects will load vessels/docTypes
  }

  // 4) Normal fleet hydration when session DOES have fleet
  syncFleet({ activeFilters, fleets, selectedFleet, setSelectedFleet });

  // 5) Vessel hydration
  syncVessel({ activeFilters, vessels, selectedVessel, setSelectedVessel });

  // 6) Document type hydration
  syncDocType({
    activeFilters,
    docTypes,
    selectedDocType,
    setSelectedDocType,
  });
};

/* ---------------- component ---------------- */

export default function FilterSection({
  onTemporaryToggle,
  isTemporary,
  onFiltersChange,
  activeFilters = {},
  isPreviewMode = false,
}) {
  const justClearedRef = useRef(false);
  const isHydratingRef = useRef(false);
  const [businessUnits, setBusinessUnits] = useState([]);
  const [fleets, setFleets] = useState([]);
  const [vessels, setVessels] = useState([]);
  const [docTypes, setDocTypes] = useState([]);
  const [loadingFleet, setLoadingFleet] = useState(false);
  const [loadingVessel, setLoadingVessel] = useState(false);
  const [loadingDocType, setLoadingDocType] = useState(false);

  const [selectedBU, setSelectedBU] = useState(null);
  const [selectedFleet, setSelectedFleet] = useState(null);
  const [selectedVessel, setSelectedVessel] = useState(null);
  const [selectedDocType, setSelectedDocType] = useState(null);

  const [dropdownOpen, setDropdownOpen] = useState({
    bu: false,
    fleet: false,
    vessel: false,
    dt: false,
  });

  const [search, setSearch] = useState({
    bu: '',
    fleet: '',
    vessel: '',
    dt: '',
  });

  const wrapperRef = useRef(null);

  // Override dropdown behavior entirely in preview mode
  const safeDropdownOpen = useMemo(() => {
    if (isPreviewMode) {
      return { bu: false, fleet: false, vessel: false, dt: false };
    }
    return dropdownOpen;
  }, [isPreviewMode, dropdownOpen]);

  /* ---------------- Dropdown renderer ---------------- */
  const renderDropdown = (key, options, onSelect, loading = false) => (
    <div className="Filterdropdown">
      <div className="search-container">
        <input
          aria-label={`Search ${key}`}
          placeholder="Search"
          type="text"
          value={search[key] || ''}
          onChange={(e) =>
            setSearch((prev) => ({
              ...prev,
              [key]: e.target.value,
            }))
          }
        />
      </div>

      <div className="dropdown-divider" />

      <ul className="dropdown-list">
        {loading ? (
          <li className="dropdown-item no-data">Fetching filters…</li>
        ) : options.length === 0 ? (
          <li className="dropdown-item no-data">No data available</li>
        ) : (
          options.map((opt) => (
            <li key={`${key}-${opt.label}`}>
              <button
                className={`dropdown-item ${
                  (key === 'bu' && selectedBU?.label === opt.label) ||
                  (key === 'fleet' && selectedFleet?.label === opt.label) ||
                  (key === 'vessel' && selectedVessel?.label === opt.label) ||
                  (key === 'dt' && selectedDocType?.label === opt.label)
                    ? 'selected-option'
                    : ''
                }`}
                onClick={() => !isPreviewMode && onSelect(opt)}
                disabled={isPreviewMode}
              >
                {opt.label}
              </button>
            </li>
          ))
        )}
      </ul>
    </div>
  );

  /* ---------------- INITIAL LOAD OF BUSINESS UNITS ---------------- */
  useEffect(() => {
    const stored = safeLocalUser();
    const list = Array.isArray(stored.userBusinessUnits)
      ? stored.userBusinessUnits
      : [];

    const next = [];
    for (const bu of list) {
      const cfg = bu?.sharepointConfig;
      if (cfg && typeof cfg.name === 'string' && typeof cfg.id === 'string') {
        next.push({
          label: cfg.name,
          id: bu.id, // userBuId (MAIN MATCH)
          sharepointID: bu.sharepointID,
          sharepointConfig: cfg,
        });
      }
    }

    setBusinessUnits(next);
  }, []);

  /* ---------------- OUTSIDE CLICK ---------------- */
  useEffect(() => {
    const onDocClick = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setDropdownOpen({
          bu: false,
          fleet: false,
          vessel: false,
          dt: false,
        });
      }
    };

    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  /* ---------------- WHEN BU CHANGES → LOAD FLEETS ---------------- */
  useEffect(() => {
    if (!selectedBU?.id) {
      return;
    }

    const localUser = safeLocalUser();

    // 👉 IMPORTANT: In user mode we use permission-based fleets,
    // so DO NOT reset or call API here.
    const role = (localUser.role || '').toLowerCase();

    if (role === 'user') {
      return; // only skip for real user role
    }

    if (!isHydratingRef.current) {
      resetLowerLevels();
    }

    // --- Correct BU ID for API depending on role ---
    // const localUser = safeLocalUser();
    const apiBuId =
      localUser.role === 'super_admin' ||
      localUser.role === 'superadmin' ||
      localUser.role === 'business' ||
      localUser.role === 'business_admin'
        ? selectedBU?.sharepointConfig?.id
        : selectedBU?.id;

    fetchFleetData(apiBuId);
  }, [selectedBU]);

  const resetLowerLevels = () => {
    setSelectedFleet(null);
    setSelectedVessel(null);
    setSelectedDocType(null);

    setFleets([]);
    setVessels([]);
    setDocTypes([]);

    // IMPORTANT FIX for user mode filtering
    setSearch({
      bu: '',
      fleet: '',
      vessel: '',
      dt: '',
    });
  };

  const fetchFleetData = (buId) => {
    const { role, backendToken: token } = safeLocalUser();
    // USER ROLE should not call fleet API — permissions supply the tree
    const localUser = safeLocalUser();
    if (localUser.role === 'user') {
      return;
    }

    const baseUrl = process.env.REACT_APP_API_BASE_URL;

    const allowed =
      role === 'super_admin' ||
      role === 'superadmin' ||
      role === 'business' ||
      role === 'business_admin';

    if (!allowed || !baseUrl || !token) {
      return;
    }

    setLoadingFleet(true);

    const url = `${baseUrl}/api/business-units/folders/${encodeURIComponent(
      buId
    )}`;

    let correlationId = generateCorrelationId();
    const email = safeLocalUser()?.username || safeLocalUser()?.email;

    logUIEvent(
      `${correlationId} | ${email} | frontend | fetch fleet | ${FLEET_API_PATH}${buId}`
    );

    fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        [CORRELATION_HEADER]: correlationId,
      },
    })
      .then(async (res) => {
        correlationId = res.headers.get(CORRELATION_HEADER) || correlationId;

        if (!res.ok) {
          const text = await res.text();
          logUIError(
            `${correlationId} | ${email} | frontend | fetch fleet error | ${FLEET_API_PATH}${buId} | ${text}`
          );
          throw new Error(text);
        }

        logUIEvent(
          `${correlationId} | ${email} | frontend | fetch fleet success | ${FLEET_API_PATH}${buId}`
        );

        return res.json();
      })
      .then((json) => {
        const folders =
          json?.folders || json?.data?.folders || json?.foldersList || [];
        setFleets(mapFleets(Array.isArray(folders) ? folders : []));
        setLoadingFleet(false);
      })
      .catch((error) => {
        logUIError(
          `${correlationId} | ${email} | frontend | fetch fleet exception | ${FLEET_API_PATH}${buId} | Error: ${error.message}`
        );
        setLoadingFleet(false);
      });
  };

  /* ---------------- WHEN FLEET CHANGES ---------------- */
  useEffect(() => {
    if (!selectedFleet) {
      setVessels([]);
      setSelectedVessel(null);
      setDocTypes([]);
      setSelectedDocType(null);
      setLoadingVessel(true);
      return;
    }

    setSelectedVessel(null);
    setSelectedDocType(null);
    setVessels(mapVessels(selectedFleet));
    setDocTypes([]);
    setLoadingVessel(false);
  }, [selectedFleet]);

  /* ---------------- WHEN VESSEL CHANGES ---------------- */
  useEffect(() => {
    if (!selectedVessel) {
      setDocTypes([]);
      setSelectedDocType(null);
      setLoadingDocType(true);
      return;
    }

    setSelectedDocType(null);
    setDocTypes(mapDocTypes(selectedVessel));
    setLoadingDocType(false);
  }, [selectedVessel]);

  /* ---------------- FILTER CHANGE EMIT ---------------- */
  useEffect(() => {
    if (typeof onFiltersChange !== 'function') {
      return;
    }

    //   STOP upward emit during hydration from session switch
    if (isHydratingRef.current) {
      isHydratingRef.current = false;
      return;
    }

    const payload = {
      businessUnit: selectedBU?.label || '',
      businessUnitId: selectedBU?.id || '',
      fleet: selectedFleet?.label || '',
      fleetPath: selectedFleet?.path || '',
      vessel: selectedVessel?.label || '',
      vesselPath: selectedVessel?.path || '',
      documentType: selectedDocType?.label || '',
      documentTypePath: selectedDocType?.path || '',
      fullPath:
        selectedDocType?.path ||
        selectedVessel?.path ||
        selectedFleet?.path ||
        '',
    };
    onFiltersChange(payload);
  }, [selectedBU, selectedFleet, selectedVessel, selectedDocType]);

  /* ---------------- RESET FILTERS WHEN ACTIVEFILTERS CLEARS ---------------- */
  useEffect(() => {
    if (!activeFilters) {
      return;
    }

    const noFilters =
      !activeFilters.businessUnit &&
      !activeFilters.fleet &&
      !activeFilters.vessel &&
      !activeFilters.documentType;

    if (!noFilters) {
      return;
    }

    justClearedRef.current = true;

    //   IMPORTANT — prevents upward emit on next useEffect
    isHydratingRef.current = true;

    setSelectedBU(null);
    setSelectedFleet(null);
    setSelectedVessel(null);
    setSelectedDocType(null);

    setFleets([]);
    setVessels([]);
    setDocTypes([]);

    setSearch({ bu: '', fleet: '', vessel: '', dt: '' });
    setDropdownOpen({ bu: false, fleet: false, vessel: false, dt: false });
  }, [activeFilters]);

  /* ---------------- TEMPORARY RESET ---------------- */
  useEffect(() => {
    setSelectedBU(null);
    setSelectedFleet(null);
    setSelectedVessel(null);
    setSelectedDocType(null);

    setFleets([]);
    setVessels([]);
    setDocTypes([]);

    setSearch({ bu: '', fleet: '', vessel: '', dt: '' });
  }, [isTemporary]);

  /* ---------------- SAFE FILTER SYNC (Option C) ---------------- */
  useEffect(() => {
    if (!activeFilters || isTemporary) {
      return;
    }
    if (!hasAnyFilter(activeFilters)) {
      return;
    }

    // Wait until data is ready
    const ready =
      businessUnits.length > 0 &&
      (activeFilters.fleet ? fleets.length > 0 : true) &&
      (!activeFilters.vessel || vessels.length > 0) &&
      (!activeFilters.documentType || docTypes.length > 0);

    if (!ready) {
      return;
    }

    // allow sync
    syncFiltersState({
      activeFilters: normalizeSessionFilters(activeFilters),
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
      isHydratingRef,
    });
  }, [activeFilters, businessUnits, fleets, vessels, docTypes]);

  /* ---------------- Dropdown options ---------------- */

  useEffect(() => {
    if (!activeFilters || isTemporary) {
      return;
    }

    // Only run when data for dropdowns is available
    if (businessUnits.length === 0) {
      return;
    }

    // 👇 allow sync as soon as fleets load — even if vessels/docTypes not yet loaded
    if (activeFilters.fleet && fleets.length === 0) {
      return;
    }

    isHydratingRef.current = true;

    syncFiltersState({
      activeFilters: normalizeSessionFilters(activeFilters),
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
      isHydratingRef,
    });
  }, [fleets, vessels, docTypes]);

  useEffect(() => {
    if (isPreviewMode) {
      setDropdownOpen({
        bu: false,
        fleet: false,
        vessel: false,
        dt: false,
      });
    }
  }, [isPreviewMode]);

  useEffect(() => {
    if (isPreviewMode) {
      // HARD override state on every render when in Preview Mode
      setDropdownOpen({
        bu: false,
        fleet: false,
        vessel: false,
        dt: false,
      });
    }
  }, [
    isPreviewMode,
    selectedBU,
    selectedFleet,
    selectedVessel,
    selectedDocType,
  ]);

  const buOptions = useMemo(
    () => filterBySearch(businessUnits, search.bu),
    [businessUnits, search.bu]
  );

  const fleetOptions = useMemo(
    () => filterBySearch(fleets, search.fleet),
    [fleets, search.fleet]
  );

  const vesselOptions = useMemo(
    () => filterBySearch(vessels, search.vessel),
    [vessels, search.vessel]
  );

  const docTypeOptions = useMemo(
    () => filterBySearch(docTypes, search.dt),
    [docTypes, search.dt]
  );

  const toggleDropdown = (key) => {
    if (isPreviewMode) {
      return; // HARD STOP — do not change state
    }

    setDropdownOpen((prev) => ({
      bu: false,
      fleet: false,
      vessel: false,
      dt: false,
      [key]: !prev[key],
    }));
  };

  const handleTemporary = (e) => {
    if (typeof onTemporaryToggle === 'function') {
      onTemporaryToggle(e.target.checked);
    }
  };

  const selectBU = (opt) => {
    if (isPreviewMode) {
      return;
    }
    isHydratingRef.current = false;
    setSelectedBU(opt);
    setDropdownOpen((prev) => ({ ...prev, bu: false }));

    setSearch((prev) => ({
      ...prev,
      bu: '',
      fleet: '',
      vessel: '',
      dt: '',
    }));

    // Reset lower filters when BU changes
    setSelectedFleet(null);
    setSelectedVessel(null);
    setSelectedDocType(null);
    setFleets([]);
    setVessels([]);
    setDocTypes([]);

    // ---------------- USER ROLE: permission-based fleet loading ----------------
    const localUser = safeLocalUser();

    if (localUser.role === 'user') {
      const permissionList = Array.isArray(localUser.permissions)
        ? localUser.permissions.filter((p) => {
            return (
              p.userBuId === opt.id ||
              p.userBuId === opt.sharepointID ||
              p.userBuId === opt.sharepointConfig?.id
            );
          })
        : [];

      const fleetTree = parsePermissionPaths(permissionList);

      setFleets(fleetTree);
      setVessels([]);
      setDocTypes([]);

      return; // user should not call API
    }

    if (typeof onFiltersChange === 'function') {
      onFiltersChange({
        businessUnit: opt.label,
        businessUnitId: opt.id,
        fleet: '',
        fleetPath: '',
        vessel: '',
        vesselPath: '',
        documentType: '',
        documentTypePath: '',
        fullPath: '',
      });
    }
  };

  const selectFleet = (opt) => {
    if (isPreviewMode) {
      return;
    }
    isHydratingRef.current = false;
    const full = fleets.find((f) => f.path === opt.path);
    setSelectedFleet(full || opt);
    // Reset vessel + document type
    setSelectedVessel(null);
    setSelectedDocType(null);
    setVessels(mapVessels(full || opt));
    setDocTypes([]);

    setDropdownOpen((prev) => ({ ...prev, fleet: false }));
    setSearch((prev) => ({ ...prev, fleet: '' }));
  };

  const selectVessel = (opt) => {
    if (isPreviewMode) {
      return;
    }
    isHydratingRef.current = false;
    const full = vessels.find((v) => v.path === opt.path);
    setSelectedVessel(full || opt);
    // Reset only docType
    setSelectedDocType(null);
    setDocTypes(mapDocTypes(full || opt));

    setDropdownOpen((prev) => ({ ...prev, vessel: false }));
    setSearch((prev) => ({ ...prev, vessel: '' }));
  };

  const selectDocType = (opt) => {
    if (isPreviewMode) {
      return;
    }
    isHydratingRef.current = false;
    setSelectedDocType(opt);
    setDropdownOpen((prev) => ({ ...prev, dt: false }));
    setSearch((prev) => ({ ...prev, dt: '' }));
  };

  /* ---------------- JSX ---------------- */

  return (
    <div className="filters-wrapper-wrapper">
      <div
        className={`filters-wrapper ${isPreviewMode ? 'filtersDisabled' : ''}`}
        ref={wrapperRef}
      >
        <div className="filter-header">
          {!isTemporary && (
            <div className="breadcrumb-filter">
              {/* Business Unit */}
              <div className="filter-block">
                <span className="filter-label">Business Unit</span>
                <button
                  className={`breadcrumb-item ${safeDropdownOpen.bu ? 'active' : ''}`}
                  onClick={() => toggleDropdown('bu')}
                  disabled={isPreviewMode}
                >
                  <span>{selectedBU?.label || 'Select Site'}</span>
                  <span className="arrow-icon">
                    {safeDropdownOpen.bu ? '▴' : '▾'}
                  </span>
                </button>

                {!isPreviewMode &&
                  safeDropdownOpen.bu &&
                  renderDropdown('bu', buOptions, selectBU)}
              </div>

              <span className="breadcrumb-slash">/</span>

              {/* Fleet */}
              <div className="filter-block">
                <span className="filter-label">Fleet</span>
                <button
                  className={`breadcrumb-item ${safeDropdownOpen.fleet ? 'active' : ''}`}
                  onClick={() => toggleDropdown('fleet')}
                  disabled={isPreviewMode || !selectedBU}
                >
                  <span>{selectedFleet?.label || 'Select Library'}</span>
                  <span className="arrow-icon">
                    {safeDropdownOpen.fleet ? '▴' : '▾'}
                  </span>
                </button>

                {!isPreviewMode &&
                  safeDropdownOpen.fleet &&
                  renderDropdown(
                    'fleet',
                    fleetOptions,
                    selectFleet,
                    loadingFleet
                  )}
              </div>

              <span className="breadcrumb-slash">/</span>

              {/* Vessel */}
              <div className="filter-block">
                <span className="filter-label">Vessel</span>
                <button
                  className={`breadcrumb-item ${safeDropdownOpen.vessel ? 'active' : ''}`}
                  onClick={() => toggleDropdown('vessel')}
                  disabled={isPreviewMode || !selectedFleet}
                >
                  <span>{selectedVessel?.label || 'Select Folder'}</span>
                  <span className="arrow-icon">
                    {safeDropdownOpen.vessel ? '▴' : '▾'}
                  </span>
                </button>

                {!isPreviewMode &&
                  safeDropdownOpen.vessel &&
                  renderDropdown(
                    'vessel',
                    vesselOptions,
                    selectVessel,
                    loadingVessel
                  )}
              </div>

              <span className="breadcrumb-slash">/</span>

              {/* Doc Type */}
              <div className="filter-block">
                <span className="filter-label">Document Type</span>
                <button
                  className={`breadcrumb-item ${safeDropdownOpen.dt ? 'active' : ''}`}
                  onClick={() => toggleDropdown('dt')}
                  disabled={isPreviewMode || !selectedVessel}
                >
                  <span>
                    {selectedDocType?.label || 'Select Document Type'}
                  </span>
                  <span className="arrow-icon">
                    {safeDropdownOpen.dt ? '▴' : '▾'}
                  </span>
                </button>

                {!isPreviewMode &&
                  safeDropdownOpen.dt &&
                  renderDropdown(
                    'dt',
                    docTypeOptions,
                    selectDocType,
                    loadingDocType
                  )}
              </div>
            </div>
          )}

          <div className="filter-toggle">
            <label className="checkbox-label">
              <span className="checkbox-text">Temporary File</span>
              <input
                checked={isTemporary}
                type="checkbox"
                disabled={isPreviewMode}
                onChange={handleTemporary}
              />
            </label>
          </div>
        </div>
      </div>
      {isPreviewMode && <div className="filters-overlay" />}
    </div>
  );
}

FilterSection.propTypes = {
  onTemporaryToggle: PropTypes.func.isRequired,
  isTemporary: PropTypes.bool.isRequired,
  activeFilters: PropTypes.object,
  onFiltersChange: PropTypes.func,
  isPreviewMode: PropTypes.bool,
};
