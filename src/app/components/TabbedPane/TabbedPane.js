import React from 'react';
import {
  formatToNaira,
  cleanAndCapitalize,
  getDataPlanPricingMeta,
  sortPlanGroupKeysByDuration,
} from '../../../lib/helper';

const normalizeDurationLabel = (days) => {
  if (days === 1) return "Daily";
  if (days === 7) return "Weekly";
  if (days >= 28 && days <= 31) return "Monthly";
  if (days === 365) return "Yearly";
  if (days % 30 === 0) return `${days / 30} Month(s)`;
  return `${days} Day(s)`;
};

const getDurationRank = (label = "") => {
  const normalized = String(label).toLowerCase();
  if (normalized === "daily") return 1;
  if (normalized === "weekly") return 7;
  if (normalized === "monthly") return 30;
  if (normalized === "yearly") return 365;
  const monthMatch = normalized.match(/(\d+)\s*month/);
  if (monthMatch) return Number(monthMatch[1]) * 30;
  const dayMatch = normalized.match(/(\d+)\s*day/);
  if (dayMatch) return Number(dayMatch[1]);
  return Number.MAX_SAFE_INTEGER;
};

const sortDurationKeys = (keys = []) => [...keys].sort((a, b) => getDurationRank(a) - getDurationRank(b));

function sortPlansByLowestVisiblePrice(plans = []) {
  return [...plans]
    .map((plan, index) => ({
      plan,
      index,
      amount: resolveVisiblePlanAmount(
        plan,
        getDataPlanPricingMeta(plan.package_api_code)
      ),
    }))
    .sort((planA, planB) => {
      if (planA.amount !== planB.amount) {
        return planA.amount - planB.amount;
      }
      return planA.index - planB.index;
    })
    .map((entry) => entry.plan);
}

function isPlanExcluded(plan = {}) {
  console.log(plan)
  const pricingMeta = getDataPlanPricingMeta(plan.package_api_code);
  const isTrue = (value) =>
    value === true ||
    value === 1 ||
    String(value || '').trim().toLowerCase() === 'true';

  return isTrue(plan?.exclude) || isTrue(pricingMeta?.exclude);
}

function getVisiblePlansForGroup(plans = []) {
  return sortPlansByLowestVisiblePrice(
    (Array.isArray(plans) ? plans : []).filter((plan) => !isPlanExcluded(plan))
  );
}

function resolveVisiblePlanAmount(plan = {}, pricingMeta = null) {
  const backendAmount = Number(
    plan?.sellingPrice ??
      plan?.price ??
      pricingMeta?.sellingPrice ??
      pricingMeta?.price ??
      plan?.package_amount ??
      plan?.package_original_amount ??
      pricingMeta?.package_original_amount ??
      pricingMeta?.originalPrice ??
      plan?.amount ??
      plan?.rawPrice ??
      0
  );

  return Number.isFinite(backendAmount) && backendAmount > 0 ? backendAmount : 0;
}

function getPlanRowDetails(plan = {}, durationLabel = '', selectedNetwork = '') {
  const packageName = String(plan?.package_name || plan?.name || '').trim();
  const sizeMatch = packageName.match(/\d+(?:\.\d+)?\s*(?:KB|MB|GB|TB)/i);
  const sizeValue = String(
    plan?.data_size || plan?.package_size || sizeMatch?.[0] || packageName || 'Data plan'
  ).trim();
  const size = sizeValue
    .replace(/(\d+(?:\.\d+)?)\s*-\s*(KB|MB|GB|TB)\b/i, '$1$2')
    .replace(/(\d+(?:\.\d+)?)\s+(KB|MB|GB|TB)\b/i, '$1$2')
    .toUpperCase();
  const validityValue =
    plan?.validity ??
    plan?.package_validity ??
    plan?.validity_days ??
    plan?.duration ??
    '';
  const validityText = String(validityValue).trim();
  const validity = durationLabel || (
    validityText && validityText.toLowerCase() !== 'validity'
      ? validityText
      : ''
  );
  const planName = packageName
    .replace(sizeMatch?.[0] || '', '')
    .replace(/\b(?:daily|weekly|monthly|yearly|annually|validity)\b/gi, '')
    .replace(/\b\d+\s*(?:days?|weeks?|months?|years?)\b/gi, '')
    .replace(/[\s|•,–—-]+/g, ' ')
    .trim();

  return {
    size,
    name: cleanAndCapitalize(
      planName || cleanAndCapitalize(selectedNetwork) || 'Data plan'
    ),
    validity: validity || 'Validity',
  };
}

const groupPlansByDuration = (plans = []) => {
  const grouped = {};
  const keywordMap = {
    daily: 1,
    weekly: 7,
    monthly: 30,
    yearly: 365,
    annually: 365,
  };

  for (const plan of plans) {
    if (plan?.exclude === true) {
      continue;
    }

    const packageName = String(plan?.package_name || "").toLowerCase();
    let bucket = "Other";

    for (const [keyword, days] of Object.entries(keywordMap)) {
      if (packageName.includes(keyword)) {
        bucket = normalizeDurationLabel(days);
        break;
      }
    }

    if (bucket === "Other") {
      const match = packageName.match(/(\d+)\s*(day|month|week|year)s?/i);
      if (match) {
        const value = Number(match[1]);
        const unit = String(match[2]).toLowerCase();
        const multiplier = {
          day: 1,
          week: 7,
          month: 30,
          year: 365,
        };
        bucket = normalizeDurationLabel(value * (multiplier[unit] || 0));
      }
    }

    if (!grouped[bucket]) grouped[bucket] = [];
    grouped[bucket].push(plan);
  }

  Object.keys(grouped).forEach((bucket) => {
    grouped[bucket] = sortPlansByLowestVisiblePrice(grouped[bucket]);
  });

  return grouped;
};

function normalizeToGroupedPlans(dataPlans, selectedNetwork) {
  // dataPlans can be:
  // 1. Flat array of plans
  // 2. Object keyed by network → Plan[]
  // 3. Already grouped by durationGroup
  let plans = [];

  if (Array.isArray(dataPlans)) {
    plans = dataPlans;
  } else if (dataPlans && typeof dataPlans === 'object') {
    const selectedNetworkKey = Object.keys(dataPlans).find(
      (key) =>
        String(key).trim().toLowerCase() ===
        String(selectedNetwork || '').trim().toLowerCase()
    );
    plans = selectedNetworkKey ? dataPlans[selectedNetworkKey] || [] : [];
  }

  return groupPlansByDuration(plans);
}

export default function TabbedPane({
  selectedNetwork,
  dataPlans,
  airtimeOrdata, // kept for compatibility, currently unused
  selectedTabKey: controlledTabKey,
  selectedPlanCode: controlledPlanCode,
  onSelectedTabChange,
  onPlanSelect,
  onPlanDeselect,
}) {
  const [selectedPlanData, setSelectedPlanData] = React.useState(null);
  const [selectedTabKey, setSelectedTabKey] = React.useState('');

  const groupedPlans = React.useMemo(
    () => normalizeToGroupedPlans(dataPlans, selectedNetwork),
    [dataPlans, selectedNetwork]
  );

  const visiblePlansByKey = React.useMemo(() => {
    return Object.fromEntries(
      sortDurationKeys(Object.keys(groupedPlans))
        .map((key) => {
          const visiblePlans = getVisiblePlansForGroup(groupedPlans[key]);
          return [key, visiblePlans];
        })
        .filter(([, visiblePlans]) => Array.isArray(visiblePlans) && visiblePlans.length > 0)
    );
  }, [groupedPlans]);

  const planKeys = React.useMemo(
    () => Object.keys(visiblePlansByKey),
    [visiblePlansByKey]
  );

  const preferredTabKey = controlledTabKey ?? selectedTabKey;
  const activeTabKey = planKeys.includes(preferredTabKey)
    ? preferredTabKey
    : planKeys[0] || '';

  const selectedPlanCode = controlledPlanCode ?? selectedPlanData?.package_api_code;

  const selectTab = (key) => {
    const nextTabKey = String(key || '');
    setSelectedTabKey(nextTabKey);
    onSelectedTabChange?.(nextTabKey);
  };

  // Keep selected tab in sync when planKeys change
  React.useEffect(() => {
    if (planKeys.length && !planKeys.includes(preferredTabKey)) {
      selectTab(planKeys[0]);
    }
  }, [planKeys, preferredTabKey]);

  const planKeysWithNew = React.useMemo(() => {
    return planKeys.reduce((acc, key) => {
      const plans = visiblePlansByKey[key] || [];
      acc[key] = plans.some((plan) => Boolean(plan?.isNew) && !isPlanExcluded(plan));
      return acc;
    }, {});
  }, [planKeys, visiblePlansByKey]);

  if (planKeys.length === 0) {
    return null;
  }

  const activePlans = (visiblePlansByKey[activeTabKey] || []).slice(0, 1);

  return (
    <div className="home-plan-filter" aria-label="Available data plans">
      <style>{`
        .home-data-plan-row {
          align-items: center;
          background: #fff;
          border: 1px solid #e2e8f0;
          border-radius: 13px;
          box-shadow: 0 3px 9px rgba(20, 31, 55, 0.06);
          box-sizing: border-box;
          color: #172033;
          display: flex;
          font: inherit;
          gap: 14px;
          justify-content: space-between;
          margin: 0 0 10px;
          min-height: 68px;
          padding: 6px 14px;
          width: 100%;
          text-align: left;
          cursor: pointer;
        }
        .home-data-plan-row.selected {
          border: 2px solid #2857df;
        }
        .home-data-plan-row:hover { border-color: #c6d2e7; }
        .home-data-plan-row:focus-visible { outline: 3px solid rgba(40, 87, 223, 0.3); outline-offset: 2px; }
        .home-data-plan-copy { min-width: 0; flex: 1; }
        .home-data-plan-heading {
          align-items: center;
          display: flex;
          flex-wrap: wrap;
          gap: 4px 8px;
        }
        .home-data-plan-size {
          color: #172033;
          font-size: clamp(19px, 2vw, 25px);
          font-weight: 750;
          letter-spacing: -0.04em;
          line-height: 1.05;
        }
        .home-data-plan-separator { color: #bdc4d0; font-size: 16px; }
        .home-data-plan-name {
          color: #172033;
          font-size: 14px;
          font-weight: 650;
        }
        .home-data-plan-validity {
          color: #687386;
          font-size: 11px;
          margin-top: 2px;
        }
        .home-data-plan-actions {
          align-items: center;
          display: flex;
          flex: 0 0 auto;
          gap: 12px;
        }
        .home-data-plan-price { min-width: 70px; text-align: right; }
        .home-data-plan-amount {
          color: #2545bd;
          display: block;
          font-size: 20px;
          font-weight: 750;
          line-height: 1.1;
          white-space: nowrap;
        }
        .home-data-plan-payment {
          color: #687386;
          font-size: 10px;
          margin-top: 2px;
          white-space: nowrap;
        }
        .home-data-plan-select {
          align-items: center;
          background: #fff;
          border: 1px solid #d7deeb;
          border-radius: 50%;
          color: #2857df;
          display: inline-grid;
          flex: 0 0 auto;
          justify-content: center;
          place-items: center;
          width: 28px;
          height: 28px;
          padding: 0;
        }
        .home-data-plan-select svg { display: block; width: 14px; height: 14px; }
        .home-data-plan-row.selected .home-data-plan-select {
          background: #2857df;
          border-color: #2857df;
          color: #fff;
        }
        .home-data-plan-row:hover .home-data-plan-select { border-color: #b8c7e5; }
        .home-data-plan-row.selected:hover .home-data-plan-select { background: #1748c5; border-color: #1748c5; }
        @media (max-width: 680px) {
          .home-data-plan-row {
            gap: 8px;
            padding: 6px 11px;
          }
          .home-data-plan-heading { gap: 3px 5px; }
          .home-data-plan-name { font-size: 13px; }
          .home-data-plan-actions { gap: 8px; }
          .home-data-plan-price { min-width: 0; text-align: right; }
          .home-data-plan-amount { font-size: 18px; }
          .home-data-plan-payment { font-size: 9px; }
          .home-data-plan-select { width: 28px; height: 28px; }
        }
        @media (max-width: 380px) {
          .home-data-plan-row { padding: 5px 8px; }
          .home-data-plan-actions { gap: 6px; }
          .home-data-plan-amount { font-size: 16px; }
          .home-data-plan-select { width: 26px; height: 26px; }
        }
      `}</style>
      <div className="home-duration-filter" role="tablist" aria-label="Plan duration">
        {planKeys.map((key) => (
          <button
            className={`home-duration-filter-button${
              activeTabKey === key ? ' active' : ''
            }`}
            type="button"
            role="tab"
            aria-selected={activeTabKey === key}
            key={key}
            onClick={() => selectTab(key)}
          >
            <span>{cleanAndCapitalize(key)}</span>
            {planKeysWithNew[key] ? <small>New</small> : null}
          </button>
        ))}
      </div>

      <div className="home-plan-filter-list" role="tabpanel">
        {activePlans.map((plan, index) => {
          const pricingMeta = getDataPlanPricingMeta(plan.package_api_code);
          const displayAmount = resolveVisiblePlanAmount(plan, pricingMeta);
          const planDetails = getPlanRowDetails(plan, activeTabKey, selectedNetwork);
          const isSelected =
            plan.package_api_code === selectedPlanCode ||
            plan.package_code === selectedPlanCode;

          return (
            <div
              role="button"
              tabIndex={0}
              aria-pressed={isSelected}
              aria-label={`${isSelected ? 'Deselect' : 'Select'} ${planDetails.size} ${planDetails.name} data plan`}
              key={`${activeTabKey}-${plan.package_api_code}-${index}`}
              className={`home-data-plan-row${isSelected ? ' selected' : ''}`}
              onClick={() => {
                if (isSelected) {
                  onPlanDeselect?.(plan, activeTabKey);
                  if (!onPlanDeselect) setSelectedPlanData(null);
                  return;
                }
                setSelectedPlanData(plan);
                onPlanSelect?.(plan, activeTabKey);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  event.currentTarget.click();
                }
              }}
            >
              <div className="home-data-plan-copy">
                <div className="home-data-plan-heading">
                  <strong className="home-data-plan-size">{planDetails.size}</strong>
                  <span className="home-data-plan-separator" aria-hidden="true">•</span>
                  <span className="home-data-plan-name">{planDetails.name}</span>
                  {plan.isNew ? <small>New</small> : null}
                </div>
                <div className="home-data-plan-validity">Validity: {planDetails.validity}</div>
              </div>
              <div className="home-data-plan-actions">
                <div className="home-data-plan-price">
                  <strong className="home-data-plan-amount">{formatToNaira(displayAmount)}</strong>
                  <div className="home-data-plan-payment">One-time payment</div>
                </div>
                <span className="home-data-plan-select" aria-hidden="true">
                  {isSelected ? (
                    <svg viewBox="0 0 16 16" fill="none" focusable="false">
                      <path d="m3.5 8.2 2.8 2.8 6.2-6.3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 16 16" fill="none" focusable="false">
                      <path d="M8 3.5v9M3.5 8h9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                  )}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
