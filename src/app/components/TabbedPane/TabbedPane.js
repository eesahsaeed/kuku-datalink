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

function getPlanSizeInMegabytes(plan = {}) {
  const sizePattern = /(\d+(?:\.\d+)?)\s*(KB|MB|GB|TB)\b/i;
  const sizeText = [plan?.data_size, plan?.package_size, plan?.package_name, plan?.name]
    .map((value) => String(value || '').trim())
    .find((value) => sizePattern.test(value));
  const match = sizeText?.match(sizePattern);
  if (!match) return Number.POSITIVE_INFINITY;

  const amount = Number(match[1]);
  const multiplier = { KB: 1 / 1024, MB: 1, GB: 1024, TB: 1024 * 1024 }[match[2].toUpperCase()];
  return amount * multiplier;
}

function sortPlansByLowestDataSize(plans = []) {
  return [...plans]
    .map((plan, index) => ({
      plan,
      index,
      size: getPlanSizeInMegabytes(plan),
    }))
    .sort((planA, planB) => {
      if (planA.size !== planB.size) {
        return planA.size - planB.size;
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
  return sortPlansByLowestDataSize(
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
  const validity = validityText && validityText.toLowerCase() !== 'validity'
    ? validityText
    : durationLabel;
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

function formatCompactValidity(value = '') {
  const normalized = String(value || '').trim().replace(/\s*validity$/i, '').toLowerCase();
  const knownDurations = { daily: 1, weekly: 7, monthly: 30, yearly: 365, annually: 365, weekend: 2 };
  const numericValue = normalized.match(/^(\d+(?:\.\d+)?)\s*(days?|d|weeks?|w|months?|mo|years?|y)?$/i);
  let durationDays = knownDurations[normalized];

  if (numericValue) {
    const amount = Number(numericValue[1]);
    const unit = String(numericValue[2] || 'd').toLowerCase();
    const multiplier = /^(?:week|weeks|w)$/.test(unit)
      ? 7
      : /^(?:month|months|mo)$/.test(unit)
        ? 30
        : /^(?:year|years|y)$/.test(unit)
          ? 365
          : 1;
    durationDays = amount * multiplier;
  }

  if (Number.isFinite(durationDays) && durationDays > 0) {
    const compactDays = Number.isInteger(durationDays) ? durationDays : Number(durationDays.toFixed(1));
    return `${compactDays}d`;
  }
  return 'flex';
}

const HOME_PLAN_BADGES = [
  { matches: /\b(?:awuf|awoof|awof)\b/, label: 'AWUF Data', shortLabel: 'AWUF', bg: '#FEF3C7', border: '#FCD34D', text: '#92400E' },
  { matches: /\b(?:whats\s*app|wa)\b/, label: 'WhatsApp', shortLabel: 'WhatsApp', bg: '#DCFCE7', border: '#86EFAC', text: '#166534' },
  { matches: /\b(?:you\s*tube|yt)\b/, label: 'YouTube', shortLabel: 'YouTube', bg: '#FEE2E2', border: '#FECACA', text: '#991B1B' },
  { matches: /\b(?:face\s*book|fb)\b/, label: 'Facebook', shortLabel: 'Facebook', bg: '#DBEAFE', border: '#93C5FD', text: '#1E40AF' },
  { matches: /\b(?:instagram|insta|ig)\b/, label: 'Instagram', shortLabel: 'Instagram', bg: '#FCE7F3', border: '#F9A8D4', text: '#9D174D' },
  { matches: /\b(?:tiktok|tik\s+tok|tt)\b/, label: 'TikTok', shortLabel: 'TikTok', bg: '#F3E8FF', border: '#D8B4FE', text: '#6B21A8' },
  { matches: /\b(?:social media|social plan|social only|social bundle|social data)\b/, label: 'Social Only', shortLabel: 'Social', bg: '#E0E7FF', border: '#A5B4FC', text: '#3730A3' },
  { matches: /\b(?:all night|night bonus|ngt|nite|night)\b/, label: 'Night Plan', shortLabel: 'Night', bg: '#E0F2FE', border: '#7DD3FC', text: '#075985' },
  { matches: /\b(?:d[-./\s]*t|data\s+transfer|transfer\s+data)\b/, label: 'Data Transfer', shortLabel: 'Transfer', bg: '#E0F2FE', border: '#7DD3FC', text: '#075985' },
];

function getHomePlanBadges(plan = {}) {
  const details = typeof plan === 'string'
    ? plan
    : [
      plan?.package_name,
      plan?.name,
      plan?.package_api_code,
      plan?.packageCode,
      plan?.package_code,
      plan?.planCode,
      plan?.provider_code,
      plan?.network,
    ]
      .filter(Boolean)
      .join(' ');
  const name = String(details).replace(/\s+/g, ' ').trim().toLowerCase();

  return HOME_PLAN_BADGES.filter(({ matches, excludes }) => matches.test(name) && !excludes?.test(name));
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
    grouped[bucket] = sortPlansByLowestDataSize(grouped[bucket]);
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
  isAuthenticated = true,
  onGuestPlanSignIn,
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

  const activePlans = visiblePlansByKey[activeTabKey] || [];

  return (
    <div className="home-plan-filter" aria-label="Available data plans">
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
          const planBadges = getHomePlanBadges(plan);
          const isSelected =
            plan.package_api_code === selectedPlanCode ||
            plan.package_code === selectedPlanCode;

          return (
            <div
              role="button"
              tabIndex={0}
              aria-pressed={isAuthenticated ? isSelected : undefined}
              aria-label={isAuthenticated
                ? `${isSelected ? 'Deselect' : 'Select'} ${planDetails.size} ${planDetails.name} data plan`
                : `Sign in to purchase ${planDetails.size} ${planDetails.name} data plan`}
              key={`${activeTabKey}-${plan.package_api_code}-${index}`}
              className={`home-data-plan-row${isSelected ? ' selected' : ''}`}
              onClick={() => {
                if (!isAuthenticated) {
                  onGuestPlanSignIn?.(plan, activeTabKey);
                  return;
                }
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
                <div className="home-data-plan-meta">
                  <span className="home-data-plan-validity" aria-label={`Validity ${planDetails.validity}`}>
                    <svg className="home-data-plan-validity-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.5" />
                      <path d="M8 4.5v3.7l2.4 1.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span>{formatCompactValidity(planDetails.validity)}</span>
                  </span>
                  {planBadges.length ? (
                    <>
                      <span className="home-data-plan-meta-separator" aria-hidden="true">•</span>
                      <span className="home-data-plan-badges" aria-label="Plan types">
                        {planBadges.slice(0, 2).map((badge) => (
                          <span
                            className="home-data-plan-badge"
                            key={badge.label}
                            style={{
                              backgroundColor: badge.bg,
                              borderColor: badge.border,
                              color: badge.text,
                            }}
                            title={badge.label}
                          >
                            <span className="home-data-plan-badge-label">{badge.shortLabel}</span>
                          </span>
                        ))}
                        {planBadges.length > 2 ? (
                          <span className="home-data-plan-badges-overflow">+{planBadges.length - 2}</span>
                        ) : null}
                      </span>
                    </>
                  ) : null}
                </div>
              </div>
              <div className="home-data-plan-actions">
                <div className="home-data-plan-price">
                  <strong className="home-data-plan-amount">{formatToNaira(displayAmount)}</strong>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
