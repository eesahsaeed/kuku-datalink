import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { AgGridReact } from 'ag-grid-react';
import {
  AllCommunityModule,
  ModuleRegistry,
  themeQuartz,
} from 'ag-grid-community';
import { Tab, TabList, TabPanel, Tabs } from 'react-aria-components';

import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Col,
  Row as BootstrapRow,
  Spinner,
} from 'components/ui/primitives';
import {
  calculateMargins,
  formatNaira,
  getUser,
  getUrl,
  networkTimeout,
  parseDataPlan,
} from '../../../../lib/helper';
import {
  formatSourceLabel,
  getPlanCode,
  getPlanName,
  getPlanSellingPriceClass,
  getSourceBadgeColor,
} from './utils/plans';
import PlanDetailsModal from './components/PlanDetailsModal';

import './plansDashboard.css';

const NETWORK_ORDER = ['mtn', 'glo', 'airtel', '9mobile'];
const NETWORK_LABELS = {
  mtn: 'MTN',
  glo: 'GLO',
  airtel: 'Airtel',
  '9mobile': '9mobile',
};
const NETWORK_LOGOS = {
  mtn: { src: '/img/mtn-logo.jpg', alt: 'mtn-logo' },
  glo: { src: '/img/glo-logo.png', alt: 'glo-logo' },
  airtel: { src: '/img/airtel-logo.png', alt: 'airtel-logo' },
  '9mobile': { src: '/img/t2mobile.png', alt: 't2-logo' },
};
const PLANS_TABLE_PAGE_SIZE = 10;
const PLANS_PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

ModuleRegistry.registerModules([AllCommunityModule]);

const PLANS_GRID_THEME = themeQuartz.withParams({
  accentColor: '#1d4ed8',
  borderColor: '#edf1f7',
  backgroundColor: '#ffffff',
  headerBackgroundColor: '#ffffff',
  headerTextColor: '#344054',
  foregroundColor: '#1f2937',
  rowHoverColor: '#f8fafc',
  fontSize: 13.5,
  headerFontWeight: 600,
  wrapperBorderRadius: 12,
});

function createEmptyPlanGroups() {
  return {
    mtn: [],
    glo: [],
    airtel: [],
    '9mobile': [],
  };
}

function getPlanStatusRank(plan = {}) {
  const isDatabasePlan = Boolean(plan?.planCode || plan?.packageCode);

  if (!isDatabasePlan) {
    return 0;
  }

  return plan?.exclude ? 2 : 1;
}

function comparePlansByStatus(left, right) {
  const statusDifference = left.statusRank - right.statusRank;
  if (statusDifference !== 0) {
    return statusDifference;
  }

  const codeDifference = String(left.planCode).localeCompare(
    String(right.planCode),
    undefined,
    { numeric: true, sensitivity: 'base' }
  );
  if (codeDifference !== 0) {
    return codeDifference;
  }

  return String(left.rowId).localeCompare(String(right.rowId), undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

function normalizeSourceTone(source) {
  const raw = String(source || '')
  .trim()
  .toLowerCase();
  if (!raw) return 'default';
  if (raw.includes('aida')) return 'aidapay';
  if (raw.includes('dds')) return 'dds';
  return raw.replace(/[^a-z0-9_-]/g, '');
}

function ActionIcon({ type }) {
  return type === 'delete' ? (
    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 5.5h12M7 5.5V4h6v1.5m-7.5 0 .7 10h7.6l.7-10M8.5 8v5m3-5v5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
  ) : (
    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12.8 3.5 3.7 3.7-9.7 9.6-4 .9.9-4zM11.3 5l3.7 3.7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
  );
}

function HeaderIcon({ type }) {
  switch (type) {
    case 'plan':
      return (
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 6h16" />
          <path d="M4 12h16" />
          <path d="M4 18h10" />
        </svg>
      );
    case 'provider':
      return (
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M2 8.82a15 15 0 0 1 20 0" />
          <path d="M5 12.85a10 10 0 0 1 14 0" />
          <path d="M8.5 16.42a5 5 0 0 1 7 0" />
          <circle cx="12" cy="20" r="1" />
        </svg>
      );
    case 'status':
      return (
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      );
    case 'price':
      return (
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M20.59 13.41 11 3H4v7l9.59 9.59a2 2 0 0 0 2.82 0l4.18-4.18a2 2 0 0 0 0-2.82Z" />
          <circle cx="7.5" cy="7.5" r="1.2" />
        </svg>
      );
    case 'margin':
      return (
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
          <polyline points="16 7 22 7 22 13" />
        </svg>
      );
    case 'source':
      return (
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <ellipse cx="12" cy="5" rx="9" ry="3" />
          <path d="M3 5v14a9 3 0 0 0 18 0V5" />
          <path d="M3 12a9 3 0 0 0 18 0" />
        </svg>
      );
    case 'actions':
    default:
      return (
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
        </svg>
      );
  }
}

function GridColumnHeader(props) {
  const [sortDir, setSortDir] = useState(props.column?.getSort() || null);

  useEffect(() => {
    const col = props.column;
    if (!col) return;
    const onSortChanged = () => setSortDir(col.getSort() || null);
    col.addEventListener('sortChanged', onSortChanged);
    return () => col.removeEventListener('sortChanged', onSortChanged);
  }, [props.column]);

  const handleClick = (event) => {
    if (props.enableSorting && typeof props.progressSort === 'function') {
      props.progressSort(event.shiftKey);
    }
  };

  return (
    <div
      className={`plans-ag-header-custom ${
        props.enableSorting ? 'is-sortable' : ''
      }`}
      onClick={handleClick}
    >
      <span className="plans-ag-header-icon">
        <HeaderIcon type={props.iconType} />
      </span>
      <span className="plans-ag-header-label">{props.displayName}</span>
      {props.enableSorting && sortDir ? (
        <span className="plans-ag-header-sort" aria-hidden="true">
          {sortDir === 'asc' ? '↑' : '↓'}
        </span>
      ) : null}
    </div>
  );
}

function NetworkTabBadge({ networkKey }) {
  const normalized = String(networkKey || '').toLowerCase();
  const [imgFailed, setImgFailed] = useState(false);

  if (normalized === 'all') {
    return (
      <span
        className="plans-tab-mini-icon plans-tab-mini-icon--all"
        aria-hidden="true"
      >
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      </span>
    );
  }

  const logo = NETWORK_LOGOS[normalized];
  const fallbackLabel =
    NETWORK_LABELS[normalized] || normalized.toUpperCase() || 'NET';

  if (logo && !imgFailed) {
    return (
      <span className="plans-tab-mini-avatar" aria-hidden="true">
        <img
          src={logo.src}
          alt={logo.alt}
          className="plans-tab-mini-img"
          onError={() => setImgFailed(true)}
        />
      </span>
    );
  }

  return (
    <span
      className={`plans-tab-mini-avatar plans-tab-mini-fallback plans-network-fallback--${
        normalized || 'default'
      }`}
      aria-hidden="true"
    >
      {fallbackLabel}
    </span>
  );
}

function NetworkBadgeIcon({ network }) {
  const normalized = String(network || '').toLowerCase();
  const logo = NETWORK_LOGOS[normalized];
  const fallbackLabel =
    NETWORK_LABELS[normalized] || normalized.toUpperCase() || 'NET';
  const [imgFailed, setImgFailed] = useState(false);

  if (logo && !imgFailed) {
    return (
      <span
        className={`plans-network-avatar plans-network-avatar--${
          normalized || 'default'
        }`}
        aria-hidden="true"
      >
        <img
          src={logo.src}
          alt={logo.alt}
          className="plans-network-img"
          onError={() => setImgFailed(true)}
        />
      </span>
    );
  }

  return (
    <span
      className={`plans-network-avatar plans-network-fallback plans-network-fallback--${
        normalized || 'default'
      }`}
      aria-hidden="true"
    >
      {fallbackLabel}
    </span>
  );
}

function RefreshIcon({ spinning = false }) {
  return (
    <svg
      className={`plans-refresh-icon ${spinning ? 'is-spinning' : ''}`}
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
      <path d="M16 16h5v5" />
    </svg>
  );
}

function BasicPlansTable({
                           plans = [],
                           emptyMessage = 'No plans found.',
                           onViewDetails = () => {},
  onDeletePlan = () => {},
                           loading = false,
                           globalFilter = '',
                           onGlobalFilterChange = () => {},
                           onFilteredCountChange = () => {},
                           transitionKey = 'all',
                         }) {
  const gridApiRef = useRef(null);
  const globalFilterRef = useRef(globalFilter);

  useEffect(() => {
    globalFilterRef.current = globalFilter;
    gridApiRef.current?.onFilterChanged();
  }, [globalFilter]);

  const tableItems = useMemo(() => {
    const rowKeyCounts = new Map();
    const rows = plans.map((plan, index) => {
      const baseCode = getPlanCode(plan) || `plan-${index}`;
      const sourceKey = String(plan?.source || 'provider')
      .trim()
      .toLowerCase();
      const identityKey = `${sourceKey}:${baseCode.toUpperCase()}`;
      const occurrence = rowKeyCounts.get(identityKey) || 0;
      rowKeyCounts.set(identityKey, occurrence + 1);
      const rowId = `${identityKey}:${occurrence}`;
      const statusLabel = plan?.exclude
        ? 'On Hold'
        : plan?.active
          ? 'Active'
          : 'New / Inactive';
      const sourceLabel = formatSourceLabel(plan?.sourceLabel || plan?.source);
      const sourceTone = normalizeSourceTone(plan?.source || plan?.sourceLabel);
      const networkKey = String(
        plan?.network || plan?.networkName || plan?.provider || ''
      )
      .trim()
      .toLowerCase();

      return {
        ...plan,
        rowId,
        networkKey,
        package_api_code:
          plan?.package_api_code ||
          plan?.package_code ||
          plan?.packageCode ||
          plan?.planCode ||
          baseCode,
        planCode: baseCode,
        planName: getPlanName(plan) || baseCode,
        statusLabel,
        statusRank: getPlanStatusRank(plan),
        originalPrice: Number(plan?.package_original_amount),
        sellingPrice: Number(plan?.sellingPrice),
        sourceLabel,
        sourceTone,
        searchText: [
          getPlanName(plan) || baseCode,
          baseCode,
          NETWORK_LABELS[networkKey] || networkKey,
          statusLabel,
          sourceLabel,
          plan?.durationGroup || plan?.duration_group,
          plan?.category,
        ]
        .filter(Boolean)
        .join(' '),
      };
    });

    return rows.sort(comparePlansByStatus);
  }, [plans]);

  const columnDefs = useMemo(
    () => [
      {
        field: 'planName',
        headerName: 'Plan Name',
        headerComponent: GridColumnHeader,
        headerComponentParams: { iconType: 'plan' },
        flex: 2.3,
        minWidth: 250,
        cellClass: 'plans-ag-grid-plan',
        cellRenderer: ({ data: plan }) =>
          plan ? (
            <div className="plans-ag-grid-plan-row">
              <span className="plans-row-chevron" aria-hidden="true">
                ›
              </span>
              <NetworkBadgeIcon network={plan.networkKey} />
              <div className="plans-ag-grid-plan-cell">
                <div className="plans-table-minimal-title text-truncate">
                  {parseDataPlan(plan.planName)}
                  {plan?.isNew ? (
                    <Badge color="success" pill className="ms-2 plans-new-badge" aria-label="New plan">
                      New plan
                    </Badge>
                  ) : null}
                </div>
                <div className="plans-table-minimal-subtext text-truncate">
                  <span className="plans-code-tag">{plan.planCode}</span>
                  <span className="plans-meta-dot">•</span>
                  <span>
                    {plan?.durationGroup || plan?.duration_group || 'More'} -{' '}
                    {plan?.category || 'Other'}
                  </span>
                </div>
              </div>
            </div>
          ) : null,
        getQuickFilterText: ({ data: plan }) => plan?.searchText || '',
      },
      {
        field: 'network',
        headerName: 'Provider',
        headerComponent: GridColumnHeader,
        headerComponentParams: { iconType: 'provider' },
        width: 125,
        minWidth: 105,
        valueGetter: ({ data }) =>
          data?.network ||
          data?.networkName ||
          data?.provider ||
          data?.sourceLabel,
        cellRenderer: ({ data: plan }) => {
          if (!plan) return null;
          const label =
            NETWORK_LABELS[plan.networkKey] ||
            plan.network ||
            plan.provider ||
            '—';
          return (
            <span
              className={`plans-provider-chip plans-provider-chip--${
                plan.networkKey || 'default'
              }`}
            >
              {label}
            </span>
          );
        },
        getQuickFilterText: () => '',
      },
      {
        field: 'statusRank',
        headerName: 'Status',
        headerComponent: GridColumnHeader,
        headerComponentParams: { iconType: 'status' },
        width: 155,
        minWidth: 130,
        comparator: (left, right) => Number(left) - Number(right),
        cellRenderer: ({ data: plan }) => {
          if (!plan) return null;

          const tone = plan?.exclude
            ? 'on-hold'
            : plan?.active
              ? 'active'
              : 'inactive';

          return (
            <div className="plans-status-stack">
              <span className={`plans-status-pill plans-status-pill--${tone}`}>
                <span className="plans-status-dot" />
                <span>{plan.statusLabel}</span>
              </span>
              {plan?.exclude && plan?.active ? (
                <span className="plans-excluded-tag">Excluded</span>
              ) : null}
            </div>
          );
        },
        getQuickFilterText: () => '',
      },
      {
        field: 'originalPrice',
        headerName: 'Original Price',
        headerComponent: GridColumnHeader,
        headerComponentParams: { iconType: 'price' },
        width: 140,
        minWidth: 120,
        cellClass: 'plans-price-cell',
        valueFormatter: ({ value }) => formatNaira(value),
        getQuickFilterText: () => '',
      },
      {
        field: 'sellingPrice',
        headerName: 'Selling Price',
        headerComponent: GridColumnHeader,
        headerComponentParams: { iconType: 'margin' },
        width: 158,
        minWidth: 135,
        cellRenderer: ({ data: plan }) => {
          if (!plan) return null;

          const computedSelling = Number(calculateMargins(plan));
          const diff = computedSelling - Number(plan.originalPrice || 0);
          const pct =
            plan.originalPrice > 0
              ? ((diff / plan.originalPrice) * 100).toFixed(1)
              : null;

          return (
            <div className="plans-selling-cell">
              <span
                className={`plans-selling-main ${getPlanSellingPriceClass(
                  plan
                )}`}
              >
                {formatNaira(computedSelling)}
              </span>
              {diff !== 0 && !Number.isNaN(diff) ? (
                <span
                  className={`plans-selling-sub ${
                    diff > 0
                      ? 'plans-selling-sub--positive'
                      : 'plans-selling-sub--negative'
                  }`}
                >
                  {diff > 0 ? `+${formatNaira(diff)}` : formatNaira(diff)}
                  {pct ? ` / ${pct}%` : ''}
                </span>
              ) : null}
            </div>
          );
        },
        getQuickFilterText: () => '',
      },
      {
        field: 'sourceLabel',
        headerName: 'Source',
        headerComponent: GridColumnHeader,
        headerComponentParams: { iconType: 'source' },
        width: 142,
        minWidth: 120,
        cellRenderer: ({ data: plan }) =>
          plan ? (
            <span
              className={`plans-source-badge plans-source-badge--${plan.sourceTone}`}
            >
              {plan.sourceLabel}
            </span>
          ) : null,
        getQuickFilterText: () => '',
      },
      {
        colId: 'actions',
        headerName: 'Actions',
        headerComponent: GridColumnHeader,
        headerComponentParams: { iconType: 'actions' },
        width: 176,
        minWidth: 168,
        sortable: false,
        cellRenderer: ({ data: plan }) =>
          plan ? (
            <div className="plans-actions-cell">
              <button
                type="button"
                className="plans-ag-grid-action plans-ag-grid-edit-button"
                aria-label={`Edit ${plan.planName}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onViewDetails(plan);
                }}
              >
                <ActionIcon type="edit" /><span>Edit</span>
              </button>
              <button
                type="button"
                className="plans-ag-grid-action plans-ag-grid-delete-button"
                aria-label={`Delete ${plan.planName}`}
                title="Delete plan"
                onClick={(event) => {
                  event.stopPropagation();
                  onDeletePlan(plan);
                }}
              >
                <ActionIcon type="delete" /><span>Delete</span>
              </button>
            </div>
          ) : null,
        getQuickFilterText: () => '',
      },
    ],
    [onDeletePlan, onViewDetails]
  );

  const defaultColDef = useMemo(
    () => ({
      sortable: true,
      resizable: false,
      suppressHeaderMenuButton: true,
    }),
    []
  );

  const getRowId = useCallback((params) => params.data.rowId, []);
  const isExternalFilterPresent = useCallback(
    () => Boolean(globalFilterRef.current.trim()),
    []
  );
  const doesExternalFilterPass = useCallback((node) => {
    const query = globalFilterRef.current.trim().toLowerCase();
    return (
      !query ||
      String(node.data?.searchText || '').toLowerCase().includes(query)
    );
  }, []);

  const syncFilteredCount = useCallback(
    ({ api }) => {
      onFilteredCountChange(api.getDisplayedRowCount());
    },
    [onFilteredCountChange]
  );

  const handleGridReady = useCallback(
    ({ api }) => {
      gridApiRef.current = api;
      onFilteredCountChange(api.getDisplayedRowCount());
    },
    [onFilteredCountChange]
  );

  return (
    <div className="plans-datatable plans-ag-grid-table">
      {globalFilter ? (
        <div className="plans-active-filter-strip">
          <span>Filtering by "{globalFilter}"</span>
          <button
            type="button"
            className="plans-clear-filter-btn"
            onClick={() => onGlobalFilterChange('')}
          >
            Clear
          </button>
        </div>
      ) : null}

      <div key={transitionKey} className="plans-ag-grid-shell plans-grid-enter">
        <AgGridReact
          className="plans-ag-grid"
          theme={PLANS_GRID_THEME}
          rowData={tableItems}
          columnDefs={columnDefs}
          defaultColDef={defaultColDef}
          getRowId={getRowId}
          isExternalFilterPresent={isExternalFilterPresent}
          doesExternalFilterPass={doesExternalFilterPass}
          onGridReady={handleGridReady}
          onModelUpdated={syncFilteredCount}
          pagination
          paginationPageSize={PLANS_TABLE_PAGE_SIZE}
          paginationPageSizeSelector={PLANS_PAGE_SIZE_OPTIONS}
          rowHeight={62}
          headerHeight={46}
          loading={loading}
          localeText={{ noRowsToShow: emptyMessage }}
        />
      </div>
    </div>
  );
}

function AdminPlansDashboard() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [plansByNetwork, setPlansByNetwork] = useState(createEmptyPlanGroups);
  const [lastUpdatedAt, setLastUpdatedAt] = useState('');
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [activeNetworkTab, setActiveNetworkTab] = useState('all');
  const [tabPulseId, setTabPulseId] = useState(0);
  const [globalFilter, setGlobalFilter] = useState('');
  const [filteredPlanCount, setFilteredPlanCount] = useState(0);
  const hasUserChosenTabRef = useRef(false);

  const loadPlans = useCallback(async ({ silent = false } = {}) => {
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError('');

    try {
      const session = getUser();
      const token = session?.token;

      if (!token) {
        throw new Error('Admin session expired. Please sign in again.');
      }

      const response = await axios.get('/api/admin/plans/get-plans', {
        headers: { Authorization: `Bearer ${token}` },
        timeout: networkTimeout,
      });

      const payload = response?.data || {};
      const rawPlans = payload.plans;
      const nextPlansByNetwork = Array.isArray(rawPlans)
        ? { all: rawPlans }
        : rawPlans && typeof rawPlans === 'object'
          ? rawPlans
          : createEmptyPlanGroups();

      setPlansByNetwork(nextPlansByNetwork);
      setLastUpdatedAt(
        payload.generatedAt ||
        response?.data?.generatedAt ||
        new Date().toISOString()
      );
    } catch (fetchError) {
      const message =
        fetchError?.response?.data?.message ||
        fetchError?.message ||
        'Failed to load plans dashboard';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  const networkSummary = useMemo(() => {
    const additionalNetworkKeys = Object.keys(plansByNetwork).filter(
      (networkKey) =>
        !NETWORK_ORDER.includes(networkKey) &&
        networkKey !== 'all' &&
        Array.isArray(plansByNetwork[networkKey])
    );

    const byNetwork = [...NETWORK_ORDER, ...additionalNetworkKeys].map(
      (networkKey) => ({
        key: networkKey,
        label:
          NETWORK_LABELS[networkKey] ||
          String(networkKey)
          .replace(/[-_]+/g, ' ')
          .replace(/\b\w/g, (letter) => letter.toUpperCase()),
        count: (plansByNetwork[networkKey] || []).length,
      })
    );

    const allCount = byNetwork.reduce((sum, item) => sum + item.count, 0);

    return [{ key: 'all', label: 'All', count: allCount }, ...byNetwork];
  }, [plansByNetwork]);

  const totalPlans = useMemo(
    () => networkSummary.find((item) => item.key === 'all')?.count || 0,
    [networkSummary]
  );

  useEffect(() => {
    if (hasUserChosenTabRef.current || !networkSummary.length) {
      return;
    }

    const activeSummary = networkSummary.find(
      (summary) => summary.key === activeNetworkTab
    );
    if (activeSummary?.count > 0) {
      return;
    }

    const nextActiveTab =
      networkSummary.find((summary) => summary.count > 0)?.key ||
      networkSummary[0]?.key ||
      'all';

    if (nextActiveTab && nextActiveTab !== activeNetworkTab) {
      setActiveNetworkTab(nextActiveTab);
    }
  }, [activeNetworkTab, networkSummary]);

  const activeTabCount = useMemo(() => {
    const current = networkSummary.find((item) => item.key === activeNetworkTab);
    return current ? current.count : totalPlans;
  }, [activeNetworkTab, networkSummary, totalPlans]);

  const displayedCount = globalFilter.trim()
    ? filteredPlanCount
    : activeTabCount;

  const lastUpdatedLabel = lastUpdatedAt
    ? new Date(lastUpdatedAt).toLocaleString('en-NG')
    : 'N/A';

  const handleViewDetails = useCallback((plan) => {
    setSelectedPlan(plan || null);
  }, []);

  const handleDeletePlan = useCallback(async (plan) => {
    if (!plan?.id || !window.confirm(`Delete “${getPlanName(plan) || plan.id}”? This cannot be undone.`)) return;
    try {
      const token = getUser()?.token;
      await axios.delete(getUrl(`/api/admin/plans/delete/${plan.id}`), {
        headers: { Authorization: `Bearer ${token}` },
        data: { id: plan.id },
        timeout: networkTimeout,
      });
      toast.success('Plan deleted successfully');
      loadPlans({ silent: true });
    } catch (deleteError) {
      toast.error(deleteError?.response?.data?.message || deleteError?.message || 'Failed to delete plan');
    }
  }, [loadPlans]);

  const handleClosePlanDetails = useCallback(() => {
    setSelectedPlan(null);
  }, []);

  const handlePlanSaved = useCallback(() => {
    handleClosePlanDetails();
    loadPlans({ silent: true });
  }, [handleClosePlanDetails, loadPlans]);

  const handlePlanDeleted = useCallback(() => {
    handleClosePlanDetails();
    loadPlans({ silent: true });
  }, [handleClosePlanDetails, loadPlans]);

  return (
    <div className="content plans-dashboard-shell admin-plans-page">
      {error ? (
        <BootstrapRow className="mb-3">
          <Col xs="12">
            <Alert color="danger" className="mb-0">
              {error}
            </Alert>
          </Col>
        </BootstrapRow>
      ) : null}

      {loading ? (
        <BootstrapRow>
          <Col xs="12">
            <Card className="plans-dashboard-card">
              <CardBody className="text-center py-5">
                <Spinner />
                <div className="mt-2 text-muted">Loading plans...</div>
              </CardBody>
            </Card>
          </Col>
        </BootstrapRow>
      ) : (
        <BootstrapRow>
          <Col xs="12">
            <Card className="plans-dashboard-card">
              <CardHeader className="plans-dashboard-card-header d-flex flex-wrap justify-content-between align-items-center gap-3">
                <div>
                  <CardTitle tag="h3" className="mb-1">
                    Plans
                  </CardTitle>
                  <div className="plans-subtitle">
                    {totalPlans} total plans loaded. Last updated:{' '}
                    {lastUpdatedLabel}
                  </div>
                </div>
                <div className="plans-header-actions">
                  <span className="plans-total-pill">{totalPlans}</span>
                  <button
                    type="button"
                    className="plans-refresh-btn"
                    onClick={() => loadPlans({ silent: true })}
                    disabled={refreshing}
                  >
                    <RefreshIcon spinning={refreshing} />
                    <span>{refreshing ? 'Refreshing...' : 'Refresh Data'}</span>
                  </button>
                </div>
              </CardHeader>

              <CardBody className="plans-page-header-body">
                <Tabs
                  className="kuku-tabs"
                  aria-label="Admin plans by network"
                  selectedKey={activeNetworkTab}
                  onSelectionChange={(key) => {
                    hasUserChosenTabRef.current = true;
                    setActiveNetworkTab(String(key || 'all'));
                    setTabPulseId((prev) => prev + 1);
                  }}
                >
                  <div className="plans-controls-bar">
                    <TabList
                      className="kuku-tab-list plans-segmented-tabs"
                      aria-label="Filter by network provider"
                    >
                      {networkSummary.map((summary) => (
                        <Tab
                          className={`kuku-tab plans-segmented-tab plans-segmented-tab--${summary.key}`}
                          id={summary.key}
                          key={summary.key}
                        >
                          <NetworkTabBadge networkKey={summary.key} />
                          <span className="plans-tab-label">{summary.label}</span>
                          <span className="plans-tab-count">{summary.count}</span>
                        </Tab>
                      ))}
                    </TabList>

                    <div className="plans-toolbar-right">
                      <div className="plans-search-box">
                        <svg
                          className="plans-search-icon"
                          width="15"
                          height="15"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <circle cx="11" cy="11" r="8" />
                          <path d="m21 21-4.3-4.3" />
                        </svg>
                        <input
                          type="search"
                          aria-label="Search plans"
                          value={globalFilter}
                          onChange={(event) =>
                            setGlobalFilter(event.target.value)
                          }
                          placeholder="Search plans..."
                        />
                      </div>
                      <span className="plans-result-count">
                        {displayedCount}{' '}
                        {displayedCount === 1 ? 'plan' : 'plans'}
                      </span>
                    </div>
                  </div>

                  {networkSummary.map((summary) => (
                    <TabPanel id={summary.key} key={summary.key}>
                      {summary.key === activeNetworkTab ? (
                        <BasicPlansTable
                          plans={
                            summary.key === 'all'
                              ? networkSummary
                              .filter((item) => item.key !== 'all')
                              .flatMap((item) =>
                                (plansByNetwork[item.key] || []).map(
                                  (plan) => ({
                                    ...plan,
                                    network: item.key,
                                  })
                                )
                              )
                              : (plansByNetwork[summary.key] || []).map(
                                (plan) => ({
                                  ...plan,
                                  network: summary.key,
                                })
                              )
                          }
                          emptyMessage={`No ${summary.label} plans were returned.`}
                          onViewDetails={handleViewDetails}
                          onDeletePlan={handleDeletePlan}
                          loading={refreshing}
                          globalFilter={globalFilter}
                          onGlobalFilterChange={setGlobalFilter}
                          onFilteredCountChange={setFilteredPlanCount}
                          transitionKey={`${summary.key}-${tabPulseId}`}
                        />
                      ) : null}
                    </TabPanel>
                  ))}
                </Tabs>

                <PlanDetailsModal
                  plan={selectedPlan}
                  onClose={handleClosePlanDetails}
                  onPlanSaved={handlePlanSaved}
                  onPlanDeleted={handlePlanDeleted}
                />
              </CardBody>
            </Card>
          </Col>
        </BootstrapRow>
      )}
    </div>
  );
}

export default AdminPlansDashboard;
