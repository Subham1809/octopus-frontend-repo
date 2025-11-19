import PropTypes from 'prop-types';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import './FilterSection.css';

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
  const out = [];
  const kids = Array.isArray(fleetNode?.children) ? fleetNode.children : [];
  for (const v of kids) {
    if (v && typeof v.name === 'string') {
      out.push({
        label: v.name,
        path: v.path || v.name,
        children: v.children || [],
      });
    }
  }
  return out;
};

const mapDocTypes = (vesselNode) => {
  const out = [];
  const kids = Array.isArray(vesselNode?.children) ? vesselNode.children : [];
  for (const d of kids) {
    if (d && typeof d.name === 'string') {
      out.push({ label: d.name, path: d.path || d.name });
    }
  }
  return out;
};

/* ---------------- component ---------------- */

export default function FilterSection({
  onTemporaryToggle,
  isTemporary,
  onFiltersChange,
}) {
  const [businessUnits, setBusinessUnits] = useState([]);
  const [fleets, setFleets] = useState([]);
  const [vessels, setVessels] = useState([]);
  const [docTypes, setDocTypes] = useState([]);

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

  useEffect(() => {
    const stored = safeLocalUser();
    const list = Array.isArray(stored.userBusinessUnits)
      ? stored.userBusinessUnits
      : [];

    const next = [];
    for (const bu of list) {
      const cfg = bu?.sharepointConfig;
      if (cfg && typeof cfg.name === 'string' && typeof cfg.id === 'string') {
        next.push({ label: cfg.name, id: cfg.id });
      }
    }
    setBusinessUnits(next);
  }, []);

  useEffect(() => {
    const onDocClick = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setDropdownOpen({ bu: false, fleet: false, vessel: false, dt: false });
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    if (!selectedBU?.id) {
      return;
    }
    resetLowerLevels();
    fetchFleetData(selectedBU.id);
  }, [selectedBU]);

  const resetLowerLevels = () => {
    setSelectedFleet(null);
    setSelectedVessel(null);
    setSelectedDocType(null);
    setFleets([]);
    setVessels([]);
    setDocTypes([]);
  };

  const fetchFleetData = (buId) => {
    const { role, backendToken: token } = safeLocalUser();
    const baseUrl = process.env.REACT_APP_API_BASE_URL;

    const allowed =
      role === 'super_admin' || role === 'superadmin' || role === 'business';
    if (!allowed || !baseUrl || !token) {
      return;
    }

    const url = `${baseUrl}/api/business-units/folders/${encodeURIComponent(buId)}`;

    fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    })
      .then((res) => res.json())
      .then((json) => {
        const folders =
          json?.folders || json?.data?.folders || json?.foldersList || [];
        setFleets(mapFleets(Array.isArray(folders) ? folders : []));
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (!selectedFleet) {
      setVessels([]);
      setSelectedVessel(null);
      setDocTypes([]);
      setSelectedDocType(null);
      return;
    }
    setSelectedVessel(null);
    setSelectedDocType(null);
    setVessels(mapVessels(selectedFleet));
    setDocTypes([]);
  }, [selectedFleet]);

  useEffect(() => {
    if (!selectedVessel) {
      setDocTypes([]);
      setSelectedDocType(null);
      return;
    }
    setSelectedDocType(null);
    setDocTypes(mapDocTypes(selectedVessel));
  }, [selectedVessel]);

  useEffect(() => {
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

    if (typeof onFiltersChange === 'function') {
      onFiltersChange(payload);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBU, selectedFleet, selectedVessel, selectedDocType]);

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
    setSelectedBU(opt);
    setDropdownOpen((prev) => ({ ...prev, bu: false }));
    setSearch((prev) => ({ ...prev, bu: '' }));
  };

  const selectFleet = (opt) => {
    const full = fleets.find((f) => f.path === opt.path);
    setSelectedFleet(full || opt);
    setDropdownOpen((prev) => ({ ...prev, fleet: false }));
    setSearch((prev) => ({ ...prev, fleet: '' }));
  };

  const selectVessel = (opt) => {
    const full = vessels.find((v) => v.path === opt.path);
    setSelectedVessel(full || opt);
    setDropdownOpen((prev) => ({ ...prev, vessel: false }));
    setSearch((prev) => ({ ...prev, vessel: '' }));
  };

  const selectDocType = (opt) => {
    setSelectedDocType(opt);
    setDropdownOpen((prev) => ({ ...prev, dt: false }));
    setSearch((prev) => ({ ...prev, dt: '' }));
  };

  const renderDropdown = (key, options, onSelect) => (
    <div className="Filterdropdown">
      <div className="search-container">
        <input
          aria-label={`Search ${key}`}
          placeholder="Search"
          type="text"
          value={search[key] || ''}
          onChange={(e) =>
            setSearch((prev) => ({ ...prev, [key]: e.target.value }))
          }
        />
      </div>
      <div className="dropdown-divider" />
      <ul className="dropdown-list">
        {options.map((opt) => (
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
              onClick={() => onSelect(opt)}
            >
              {opt.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <div className="filters-wrapper" ref={wrapperRef}>
      <div className="filter-header">
        {!isTemporary && (
          <div className="breadcrumb-filter">
            <div className="filter-block">
              <span className="filter-label">Business Unit</span>
              <button
                className={`breadcrumb-item ${dropdownOpen.bu ? 'active' : ''}`}
                onClick={() => toggleDropdown('bu')}
              >
                <span>{selectedBU?.label || 'Select Site'}</span>
                <span className="arrow-icon">
                  {dropdownOpen.bu ? '▴' : '▾'}
                </span>
              </button>
              {dropdownOpen.bu && renderDropdown('bu', buOptions, selectBU)}
            </div>

            <span className="breadcrumb-slash">/</span>

            <div className="filter-block">
              <span className="filter-label">Fleet</span>
              <button
                className={`breadcrumb-item ${dropdownOpen.fleet ? 'active' : ''}`}
                disabled={!selectedBU}
                onClick={() => toggleDropdown('fleet')}
              >
                <span>{selectedFleet?.label || 'Select Library'}</span>
                <span className="arrow-icon">
                  {dropdownOpen.fleet ? '▴' : '▾'}
                </span>
              </button>
              {dropdownOpen.fleet &&
                renderDropdown('fleet', fleetOptions, selectFleet)}
            </div>

            <span className="breadcrumb-slash">/</span>

            <div className="filter-block">
              <span className="filter-label">Vessel</span>
              <button
                className={`breadcrumb-item ${dropdownOpen.vessel ? 'active' : ''}`}
                disabled={!selectedFleet}
                onClick={() => toggleDropdown('vessel')}
              >
                <span>{selectedVessel?.label || 'Select Folder'}</span>
                <span className="arrow-icon">
                  {dropdownOpen.vessel ? '▴' : '▾'}
                </span>
              </button>
              {dropdownOpen.vessel &&
                renderDropdown('vessel', vesselOptions, selectVessel)}
            </div>

            <span className="breadcrumb-slash">/</span>

            <div className="filter-block">
              <span className="filter-label">Document Type</span>
              <button
                className={`breadcrumb-item ${dropdownOpen.dt ? 'active' : ''}`}
                disabled={!selectedVessel}
                onClick={() => toggleDropdown('dt')}
              >
                <span>{selectedDocType?.label || 'Select Document Type'}</span>
                <span className="arrow-icon">
                  {dropdownOpen.dt ? '▴' : '▾'}
                </span>
              </button>
              {dropdownOpen.dt &&
                renderDropdown('dt', docTypeOptions, selectDocType)}
            </div>
          </div>
        )}

        <div className="filter-toggle">
          <label className="checkbox-label">
            <span className="checkbox-text">Temporary File</span>
            <input
              checked={isTemporary}
              type="checkbox"
              onChange={handleTemporary}
            />
          </label>
        </div>
      </div>
    </div>
  );
}

FilterSection.propTypes = {
  onTemporaryToggle: PropTypes.func.isRequired,
  isTemporary: PropTypes.bool.isRequired,
  filters: PropTypes.shape({
    businessUnit: PropTypes.string,
    fleet: PropTypes.string,
    vessel: PropTypes.string,
    documentType: PropTypes.string,
  }),
  onFiltersChange: PropTypes.func,
};
