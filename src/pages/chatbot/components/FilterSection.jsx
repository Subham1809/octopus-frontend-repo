import PropTypes from 'prop-types';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import './FilterSection.css';
import { CORRELATION_HEADER, FLEET_API_PATH } from '../chatbot.constants.js';
import {
  safeLocalUser,
  filterBySearch,
  mapFleets,
  mapVessels,
  mapDocTypes,
  hasAnyFilter,
  normalizeSessionFilters,
  parsePermissionPaths,
  syncFiltersState,
  shouldSkipFleetAPI,
} from './FilterSection.helpers.js';
import {
  logUIEvent,
  logUIError,
  generateCorrelationId,
} from '../../../../src/telemetry/index.js';

const NoDataItem = ({ loading }) => (
  <li className="dropdown-item no-data">
    {loading ? 'Fetching filters…' : 'No data available'}
  </li>
);

const OptionItem = ({ opt, isSelected, onSelect, disabled }) => (
  <li key={opt.label}>
    <button
      className={`dropdown-item ${isSelected ? 'selected-option' : ''}`}
      disabled={disabled}
      onClick={() => {
        if (!disabled) {
          onSelect(opt);
        }
      }}
    >
      {opt.label}
    </button>
  </li>
);

// Deselect option component
const DeselectOption = ({ onDeselect, disabled, hasSelection }) => (
  <li key="deselect-option">
    <button
      className="dropdown-item deselect-option"
      disabled={disabled || !hasSelection}
      onClick={() => {
        if (!disabled && hasSelection) {
          onDeselect();
        }
      }}
    >
      Clear Filter
    </button>
  </li>
);

NoDataItem.propTypes = {
  loading: PropTypes.bool.isRequired,
};

OptionItem.propTypes = {
  opt: PropTypes.shape({
    label: PropTypes.string.isRequired,
  }).isRequired,
  isSelected: PropTypes.bool.isRequired,
  onSelect: PropTypes.func.isRequired,
  disabled: PropTypes.bool.isRequired,
};

DeselectOption.propTypes = {
  onDeselect: PropTypes.func.isRequired,
  disabled: PropTypes.bool.isRequired,
  hasSelection: PropTypes.bool.isRequired,
};

export default function FilterSection({
  onTemporaryToggle,
  isTemporary,
  isBotStreaming,
  onFiltersChange,
  activeFilters = {},
  isPreviewMode = false,
  previewUser = null,
  setPayloadFleets,
}) {
  const wrapperRef = useRef(null);
  const fleetCache = useRef(new Map());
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

  const safeDropdownOpen = useMemo(() => {
    if (isPreviewMode) {
      return {
        bu: false,
        fleet: false,
        vessel: false,
        dt: false,
      };
    }
    return dropdownOpen;
  }, [isPreviewMode, dropdownOpen]);

  // Deselect handlers for each filter level
  const deselectBU = () => {
    if (isPreviewMode || businessUnits.length === 1) {
      return;
    }

    isHydratingRef.current = false;

    setSelectedBU(null);
    setSelectedFleet(null);
    setSelectedVessel(null);
    setSelectedDocType(null);

    setFleets([]);
    setVessels([]);
    setDocTypes([]);

    setSearch({
      bu: '',
      fleet: '',
      vessel: '',
      dt: '',
    });

    setDropdownOpen((prev) => ({ ...prev, bu: false }));

    if (typeof onFiltersChange === 'function') {
      onFiltersChange({
        businessUnit: '',
        businessUnitId: '',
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

  const deselectFleet = () => {
    if (isPreviewMode || !selectedBU) {
      return;
    }

    // First close dropdown → gives cleaner UX and avoids stale visual state
    setDropdownOpen((prev) => ({
      ...prev,
      fleet: false,
      // optionally force-close children too
      vessel: false,
      dt: false,
    }));

    // Then clear selections (order usually doesn't matter much)
    setSelectedFleet(null);
    setSelectedVessel(null);
    setSelectedDocType(null);

    // Clear child data
    setVessels([]);
    setDocTypes([]);

    // Reset search (optional but good)
    setSearch((prev) => ({ ...prev, fleet: '', vessel: '', dt: '' }));

    // Optional: force parent update immediately with cleared values
    if (typeof onFiltersChange === 'function') {
      onFiltersChange({
        ...activeFilters,
        fleet: '',
        fleetPath: '',
        vessel: '',
        vesselPath: '',
        documentType: '',
        documentTypePath: '',
        fullPath: selectedBU?.path || '', // or whatever makes sense
      });
    }
  };

  const deselectVessel = () => {
    if (isPreviewMode || !selectedFleet) {
      return;
    }

    isHydratingRef.current = false;

    setSelectedVessel(null);
    setSelectedDocType(null);

    setDocTypes([]);

    setDropdownOpen((prev) => ({ ...prev, vessel: false }));
    setSearch((prev) => ({ ...prev, vessel: '' }));
    if (typeof onFiltersChange === 'function') {
      onFiltersChange({
        ...activeFilters,
        vessel: '',
        vesselPath: '',
        documentType: '',
        documentTypePath: '',
        fullPath: selectedFleet?.path || selectedVessel?.path || '',
      });
    }
  };

  const deselectDocType = () => {
    if (isPreviewMode || !selectedVessel) {
      return;
    }

    isHydratingRef.current = false;

    setSelectedDocType(null);

    setDropdownOpen((prev) => ({ ...prev, dt: false }));
    setSearch((prev) => ({ ...prev, dt: '' }));
  };

  // Helper to get dropdown state based on key
  const getDropdownState = (key) => {
    switch (key) {
      case 'bu': {
        return {
          isDropdownDisabled: isPreviewMode || businessUnits.length === 1,
          hasSelection: !!selectedBU,
          deselectHandler: deselectBU,
        };
      }
      case 'fleet': {
        return {
          isDropdownDisabled: isPreviewMode || !selectedBU,
          hasSelection: !!selectedFleet,
          deselectHandler: deselectFleet,
        };
      }
      case 'vessel': {
        return {
          isDropdownDisabled: isPreviewMode || !selectedFleet,
          hasSelection: !!selectedVessel,
          deselectHandler: deselectVessel,
        };
      }
      case 'dt': {
        return {
          isDropdownDisabled: isPreviewMode || !selectedVessel,
          hasSelection: !!selectedDocType,
          deselectHandler: deselectDocType,
        };
      }
      default: {
        return {
          isDropdownDisabled: isPreviewMode,
          hasSelection: false,
          deselectHandler: () => {},
        };
      }
    }
  };

  const isSelected = (key, opt) => {
    switch (key) {
      case 'bu': {
        return selectedBU?.label === opt.label;
      }
      case 'fleet': {
        return selectedFleet?.label === opt.label;
      }
      case 'vessel': {
        return selectedVessel?.label === opt.label;
      }
      case 'dt': {
        return selectedDocType?.label === opt.label;
      }
      default: {
        return false;
      }
    }
  };

  const renderDropdown = (key, options, onSelect, loading = false) => {
    const searchValue = search[key] || '';
    const { isDropdownDisabled, hasSelection, deselectHandler } =
      getDropdownState(key);

    return (
      <div className="Filterdropdown">
        <div className="search-container">
          <input
            aria-label={`Search ${key}`}
            placeholder="Search"
            type="text"
            value={searchValue}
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
          <DeselectOption
            onDeselect={deselectHandler}
            disabled={isDropdownDisabled}
            hasSelection={hasSelection}
          />

          {loading || options.length === 0 ? (
            <NoDataItem loading={loading} />
          ) : (
            options.map((opt) => (
              <OptionItem
                disabled={isPreviewMode}
                isSelected={isSelected(key, opt)}
                key={opt.label}
                opt={opt}
                onSelect={onSelect}
              />
            ))
          )}
        </ul>
      </div>
    );
  };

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
          id: bu.id,
          sharepointID: bu.sharepointID,
          sharepointConfig: cfg,
        });
      }
    }

    setBusinessUnits(next);
  }, []);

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

    return () => {
      document.removeEventListener('mousedown', onDocClick);
    };
  }, []);

  const resetLowerLevels = () => {
    setSelectedFleet(null);
    setSelectedVessel(null);
    setSelectedDocType(null);

    setFleets([]);
    setVessels([]);
    setDocTypes([]);

    setSearch({
      bu: '',
      fleet: '',
      vessel: '',
      dt: '',
    });
  };

  const fetchFleetData = (buId) => {
    const localUser = safeLocalUser();
    const {
      role,
      backendToken: token,
      permissions = [],
      username,
      email,
    } = localUser;

    const baseUrl = process.env.REACT_APP_API_BASE_URL;
    const loweredRole = (role || '').toLowerCase();
    const allowedRoles = [
      'super_admin',
      'superadmin',
      'business',
      'business_admin',
      'user',
    ];

    if (!allowedRoles.includes(loweredRole) || !baseUrl || !token) {
      return;
    }

    if (shouldSkipFleetAPI(loweredRole, permissions, buId, selectedBU)) {
      return;
    }

    if (fleetCache.current.has(buId)) {
      const cachedFleets = fleetCache.current.get(buId);
      setFleets(cachedFleets);
      setPayloadFleets(cachedFleets);
      setLoadingFleet(false);
      return;
    }
    setLoadingFleet(true);

    const url = `${baseUrl}${FLEET_API_PATH}${encodeURIComponent(buId)}`;
    let correlationId = generateCorrelationId();

    logUIEvent(
      `${correlationId} | ${username || email} | FE | fetch fleet | ${FLEET_API_PATH}${buId}`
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
            `${correlationId} | ${username || email} | fetch fleet error | ${text}`
          );
          throw new Error(text);
        }

        return res.json();
      })
      .then((json) => {
        const folders =
          json?.folders || json?.data?.folders || json?.foldersList || [];

        const mapped = mapFleets(Array.isArray(folders) ? folders : []);
        setFleets(mapped);

        setPayloadFleets(mapped);
        fleetCache.current.set(buId, mapped);
      })
      .catch((error) => {
        logUIError(
          `${correlationId} | ${username || email} | fetch fleet exception | ${error.message}`
        );
      })
      .finally(() => {
        setLoadingFleet(false);
      });
  };

  useEffect(() => {
    if (!selectedBU?.id) {
      return;
    }

    const { role } = safeLocalUser();
    const loweredRole = (role || '').toLowerCase();

    if (loweredRole === 'user') {
      return;
    }
    const buChanged = !selectedBU;
    if (!isHydratingRef.current && buChanged) {
      resetLowerLevels();
    }

    const apiBuId =
      loweredRole === 'super_admin' ||
      loweredRole === 'superadmin' ||
      loweredRole === 'business' ||
      loweredRole === 'business_admin'
        ? selectedBU?.sharepointConfig?.id
        : selectedBU?.id;

    fetchFleetData(apiBuId);
  }, [selectedBU]);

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

  useEffect(() => {
    if (typeof onFiltersChange !== 'function') {
      return;
    }

    if (isHydratingRef.current) {
      const vesselExpected = activeFilters.vessel;
      if (
        (!vesselExpected || selectedVessel) &&
        !loadingFleet &&
        !loadingVessel &&
        !loadingDocType
      ) {
        isHydratingRef.current = false;
      }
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
  }, [
    selectedBU,
    selectedFleet,
    selectedVessel,
    selectedDocType,
    loadingFleet,
    loadingVessel,
    loadingDocType,
    activeFilters,
    onFiltersChange,
  ]);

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
    isHydratingRef.current = true;

    setSelectedBU(null);
    setSelectedFleet(null);
    setSelectedVessel(null);
    setSelectedDocType(null);

    setFleets([]);
    setVessels([]);
    setDocTypes([]);

    setSearch({
      bu: '',
      fleet: '',
      vessel: '',
      dt: '',
    });

    setDropdownOpen({
      bu: false,
      fleet: false,
      vessel: false,
      dt: false,
    });
  }, [activeFilters]);

  useEffect(() => {
    setSelectedBU(null);
    setSelectedFleet(null);
    setSelectedVessel(null);
    setSelectedDocType(null);

    setFleets([]);
    setVessels([]);
    setDocTypes([]);

    setSearch({
      bu: '',
      fleet: '',
      vessel: '',
      dt: '',
    });
  }, [isTemporary]);

  useEffect(() => {
    if (!activeFilters || isTemporary) {
      return;
    }

    if (!hasAnyFilter(activeFilters)) {
      return;
    }

    if (businessUnits.length === 0) {
      return;
    }

    if (activeFilters.fleet && fleets.length === 0 && loadingFleet) {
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
      resetLowerLevels,
      fetchFleetData,
    });
  }, [
    activeFilters,
    isTemporary,
    businessUnits,
    fleets,
    vessels,
    docTypes,
    loadingFleet,
  ]);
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

  useEffect(() => {
    if (businessUnits.length === 1 && !selectedBU && !isPreviewMode) {
      const onlyBU = businessUnits[0];
      selectBU(onlyBU);
    }
  }, [businessUnits, selectedBU, isPreviewMode]);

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
      return;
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
    setDropdownOpen((prev) => ({
      ...prev,
      bu: false,
    }));

    setSearch({
      bu: '',
      fleet: '',
      vessel: '',
      dt: '',
    });

    setSelectedFleet(null);
    setSelectedVessel(null);
    setSelectedDocType(null);

    setFleets([]);
    setVessels([]);
    setDocTypes([]);

    const localUser = safeLocalUser();

    if (localUser.role === 'user') {
      const permissions = Array.isArray(localUser.permissions)
        ? localUser.permissions
        : [];
      const permissionList = permissions.filter((p) => {
        return (
          p.userBuId === opt.id ||
          p.userBuId === opt.sharepointID ||
          p.userBuId === opt.sharepointConfig?.id
        );
      });

      if (permissionList.length > 0) {
        const fleetTree = parsePermissionPaths(permissionList);

        setFleets(fleetTree);
        setVessels([]);
        setDocTypes([]);
        setPayloadFleets(fleetTree);
        return;
      }

      const libraryId = opt.sharepointConfig?.id;
      if (libraryId) {
        fetchFleetData(libraryId);
      }

      return;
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
    const fleetNode = full || opt;

    setSelectedFleet(fleetNode);
    setSelectedVessel(null);
    setSelectedDocType(null);
    setVessels(mapVessels(fleetNode));
    setDocTypes([]);

    setDropdownOpen((prev) => ({
      ...prev,
      fleet: false,
    }));

    setSearch((prev) => ({
      ...prev,
      fleet: '',
    }));
  };

  const selectVessel = (opt) => {
    if (isPreviewMode) {
      return;
    }

    isHydratingRef.current = false;

    const full = vessels.find((v) => v.path === opt.path);
    const vesselNode = full || opt;

    setSelectedVessel(vesselNode);
    setSelectedDocType(null);
    setDocTypes(mapDocTypes(vesselNode));

    setDropdownOpen((prev) => ({
      ...prev,
      vessel: false,
    }));

    setSearch((prev) => ({
      ...prev,
      vessel: '',
    }));
  };

  const selectDocType = (opt) => {
    if (isPreviewMode) {
      return;
    }

    isHydratingRef.current = false;

    setSelectedDocType(opt);
    setDropdownOpen((prev) => ({
      ...prev,
      dt: false,
    }));

    setSearch((prev) => ({
      ...prev,
      dt: '',
    }));
  };

  return (
    <div className="filters-wrapper-wrapper">
      <div
        className={`filters-wrapper ${isPreviewMode ? 'filtersDisabled' : ''}`}
        ref={wrapperRef}
      >
        <div className="filter-header">
          {!isTemporary && (
            <div className="breadcrumb-filter">
              {/* BU */}
              <div className="filter-block">
                <span className="filter-label">Business Unit *</span>
                <button
                  className={`breadcrumb-item ${safeDropdownOpen.bu ? 'active' : ''}`}
                  disabled={isPreviewMode || businessUnits.length === 1}
                  onClick={() => {
                    if (businessUnits.length > 1) {
                      toggleDropdown('bu');
                    }
                  }}
                >
                  <span>{selectedBU?.label || 'Select Site'}</span>
                  <span className="arrow-icon">
                    {safeDropdownOpen.bu ? '▴' : '▾'}
                  </span>
                </button>

                {!isPreviewMode &&
                  businessUnits.length > 1 &&
                  safeDropdownOpen.bu &&
                  renderDropdown('bu', buOptions, selectBU)}
              </div>

              <span className="breadcrumb-slash">/</span>

              {/* Fleet */}
              <div className="filter-block">
                <span className="filter-label">Fleet</span>
                <button
                  className={`breadcrumb-item ${
                    safeDropdownOpen.fleet ? 'active' : ''
                  }`}
                  disabled={isPreviewMode || !selectedBU}
                  onClick={() => toggleDropdown('fleet')}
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
                  className={`breadcrumb-item ${
                    safeDropdownOpen.vessel ? 'active' : ''
                  }`}
                  disabled={isPreviewMode || !selectedFleet}
                  onClick={() => toggleDropdown('vessel')}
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
                  className={`breadcrumb-item ${
                    safeDropdownOpen.dt ? 'active' : ''
                  }`}
                  disabled={isPreviewMode || !selectedVessel}
                  onClick={() => toggleDropdown('dt')}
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
            {isPreviewMode ? (
              <div className="preview-user-info">
                <div className="preview-user-text">
                  <span className="preview-user-name">
                    {previewUser?.name ||
                      previewUser?.displayName ||
                      previewUser?.email}
                  </span>
                </div>

                <div
                  className="preview-user-avatar"
                  style={{
                    backgroundImage: `url(${previewUser?.avatar})`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    width: '36px',
                    height: '36px',
                    borderRadius: '50%',
                  }}
                />
              </div>
            ) : (
              <label className="checkbox-label">
                <span className="checkbox-text">Temporary File</span>

                <span className="temp-checkbox">
                  <input
                    aria-label="Temporary chat"
                    checked={isTemporary}
                    disabled={isPreviewMode || (!isTemporary && isBotStreaming)}
                    type="checkbox"
                    onChange={handleTemporary}
                  />
                  <span className="temp-checkbox-ui" />
                </span>
              </label>
            )}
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
  isBotStreaming: PropTypes.bool,
  activeFilters: PropTypes.object,
  onFiltersChange: PropTypes.func,
  isPreviewMode: PropTypes.bool,
  previewUser: PropTypes.object,
  setPayloadFleets: PropTypes.func,
};
