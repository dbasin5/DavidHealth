import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_PATH = path.join(__dirname, 'healthcare-plans.db');

let db = null;

/**
 * Get database connection (singleton)
 */
export function getDatabase() {
  if (!db) {
    db = new Database(DB_PATH, { readonly: true });
    db.pragma('journal_mode = WAL');
  }
  return db;
}

/**
 * Get metadata for dropdowns
 */
export function getMetadata() {
  const db = getDatabase();

  const states = db.prepare('SELECT DISTINCT StateCode FROM plans ORDER BY StateCode').all();
  const metalLevels = db.prepare('SELECT DISTINCT MetalLevel FROM plans WHERE MetalLevel IS NOT NULL ORDER BY MetalLevel').all();
  const planTypes = db.prepare('SELECT DISTINCT PlanType FROM plans WHERE PlanType IS NOT NULL ORDER BY PlanType').all();

  return {
    states: states.map(r => r.StateCode),
    metalLevels: metalLevels.map(r => r.MetalLevel),
    planTypes: planTypes.map(r => r.PlanType),
    businessYear: '2026'
  };
}

/**
 * Query plans by state with filters
 */
export function queryPlansByState(stateCode, options = {}) {
  const db = getDatabase();

  let query = `
    SELECT p.*, n.NetworkName, n.NetworkURL
    FROM plans p
    LEFT JOIN networks n ON p.NetworkId = n.NetworkId
    WHERE p.StateCode = ?
  `;

  const params = [stateCode];

  // Filter by dental only
  if (options.dentalOnly !== undefined) {
    if (options.dentalOnly) {
      query += ` AND p.DentalOnlyPlan = 'Yes'`;
    } else {
      query += ` AND (p.DentalOnlyPlan != 'Yes' OR p.DentalOnlyPlan IS NULL)`;
    }
  }

  // Filter by metal level
  if (options.metalLevel) {
    query += ` AND p.MetalLevel = ?`;
    params.push(options.metalLevel);
  }

  // Filter by plan type
  if (options.planType) {
    query += ` AND p.PlanType = ?`;
    params.push(options.planType);
  }

  query += ` LIMIT 100`;

  return db.prepare(query).all(...params);
}

/**
 * Get rates for specific plans and age
 * Note: Plans table has variant suffixes (-00, -01) but rates table doesn't
 */
export function getRatesForPlans(planIds, targetAge) {
  const db = getDatabase();

  // Strip variant suffixes from plan IDs (e.g., "PLANID-00" -> "PLANID")
  const basePlanIds = planIds.map(id => {
    const match = id.match(/^(.+?)-\d+$/);
    return match ? match[1] : id;
  });

  // Get unique base plan IDs
  const uniqueBasePlanIds = [...new Set(basePlanIds)];

  // Get rates for target age and nearby ages (for interpolation)
  const ages = [targetAge - 5, targetAge, targetAge + 5, 18, 21, 25, 30, 35, 40, 45, 50, 55, 60, 64];
  const uniqueAges = [...new Set(ages)].filter(a => a >= 0 && a <= 120);

  const placeholders = uniqueBasePlanIds.map(() => '?').join(',');
  const agePlaceholders = uniqueAges.map(() => '?').join(',');

  const query = `
    SELECT PlanId, Age, IndividualRate
    FROM rates
    WHERE PlanId IN (${placeholders})
      AND (Age IN (${agePlaceholders}) OR Age LIKE '%-%')
  `;

  return db.prepare(query).all(...uniqueBasePlanIds, ...uniqueAges);
}

/**
 * Get benefits for specific plans
 */
export function getBenefitsForPlans(planIds) {
  const db = getDatabase();

  const placeholders = planIds.map(() => '?').join(',');

  const query = `
    SELECT *
    FROM benefits
    WHERE PlanId IN (${placeholders})
    LIMIT 1000
  `;

  return db.prepare(query).all(...planIds);
}

/**
 * Get network information
 */
export function getNetworksByIds(networkIds) {
  const db = getDatabase();

  const placeholders = networkIds.map(() => '?').join(',');

  const query = `
    SELECT *
    FROM networks
    WHERE NetworkId IN (${placeholders})
  `;

  return db.prepare(query).all(...networkIds);
}

/**
 * Get service areas for a state
 */
export function getServiceAreasByState(stateCode) {
  const db = getDatabase();

  return db.prepare(`
    SELECT *
    FROM service_areas
    WHERE StateCode = ?
  `).all(stateCode);
}

/**
 * Check if database exists and is populated
 */
export function isDatabaseReady() {
  try {
    const db = getDatabase();
    const result = db.prepare('SELECT COUNT(*) as count FROM plans').get();
    return result.count > 0;
  } catch (error) {
    return false;
  }
}
