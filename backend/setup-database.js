import fs from 'fs';
import path from 'path';
import https from 'https';
import { fileURLToPath } from 'url';
import Database from 'better-sqlite3';
import AdmZip from 'adm-zip';
import Papa from 'papaparse';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(__dirname, 'healthcare-plans.db');
const BASE_URL = 'https://download.cms.gov/marketplace-puf/2026/';

// List of files to download
const FILES = [
  'benefits-and-cost-sharing-puf',
  'business-rules-puf',
  'network-puf',
  'plan-attributes-puf',
  'plan-id-crosswalk-puf',
  'rate-puf',
  'service-area-puf'
];

/**
 * Download a file if it doesn't exist
 */
async function downloadFile(filename) {
  const zipPath = path.join(DATA_DIR, `${filename}.zip`);
  const csvPath = path.join(DATA_DIR, `${filename}.csv`);

  // Check if CSV already exists
  if (fs.existsSync(csvPath)) {
    console.log(`✓ ${filename}.csv already exists, skipping download`);
    return csvPath;
  }

  // Check if ZIP exists
  if (fs.existsSync(zipPath)) {
    console.log(`✓ ${filename}.zip found, extracting...`);
    const zip = new AdmZip(zipPath);
    zip.extractAllTo(DATA_DIR, true);
    console.log(`✓ Extracted ${filename}.csv`);
    return csvPath;
  }

  // Download the ZIP file
  const url = `${BASE_URL}${filename}.zip`;
  console.log(`⬇ Downloading ${filename}.zip...`);

  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(zipPath);
    https.get(url, (response) => {
      if (response.statusCode !== 200) {
        reject(new Error(`Failed to download ${url}: ${response.statusCode}`));
        return;
      }

      response.pipe(file);
      file.on('finish', () => {
        file.close();
        console.log(`✓ Downloaded ${filename}.zip`);

        // Extract ZIP
        console.log(`  Extracting...`);
        const zip = new AdmZip(zipPath);
        zip.extractAllTo(DATA_DIR, true);
        console.log(`✓ Extracted ${filename}.csv`);

        resolve(csvPath);
      });
    }).on('error', (err) => {
      fs.unlinkSync(zipPath);
      reject(err);
    });
  });
}

/**
 * Create database schema
 */
function createSchema(db) {
  console.log('\n📊 Creating database schema...');

  // Plans table
  db.exec(`
    CREATE TABLE IF NOT EXISTS plans (
      PlanId TEXT PRIMARY KEY,
      BusinessYear INTEGER,
      StateCode TEXT,
      IssuerId TEXT,
      IssuerMarketPlaceMarketingName TEXT,
      PlanMarketingName TEXT,
      NetworkId TEXT,
      ServiceAreaId TEXT,
      PlanType TEXT,
      MetalLevel TEXT,
      DentalOnlyPlan TEXT,
      IsNewPlan TEXT,
      PremiumAdult INTEGER,
      PremiumChild INTEGER
    )
  `);

  // Rates table
  db.exec(`
    CREATE TABLE IF NOT EXISTS rates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      PlanId TEXT,
      Age TEXT,
      IndividualRate REAL,
      RatingAreaId TEXT,
      Tobacco TEXT,
      FOREIGN KEY (PlanId) REFERENCES plans(PlanId)
    )
  `);

  // Networks table
  db.exec(`
    CREATE TABLE IF NOT EXISTS networks (
      NetworkId TEXT PRIMARY KEY,
      NetworkName TEXT,
      NetworkURL TEXT,
      StateCode TEXT,
      MarketCoverage TEXT,
      DentalOnlyPlan TEXT
    )
  `);

  // Service Areas table
  db.exec(`
    CREATE TABLE IF NOT EXISTS service_areas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ServiceAreaId TEXT,
      ServiceAreaName TEXT,
      StateCode TEXT,
      County TEXT,
      ZipCodes TEXT,
      CoverEntireState TEXT,
      MarketCoverage TEXT,
      DentalOnlyPlan TEXT
    )
  `);

  // Benefits table
  db.exec(`
    CREATE TABLE IF NOT EXISTS benefits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      PlanId TEXT,
      BenefitName TEXT,
      IsCovered TEXT,
      CopayInnTier1 TEXT,
      CoinsInnTier1 TEXT,
      Explanation TEXT,
      FOREIGN KEY (PlanId) REFERENCES plans(PlanId)
    )
  `);

  // Business Rules table
  db.exec(`
    CREATE TABLE IF NOT EXISTS business_rules (
      StandardComponentId TEXT PRIMARY KEY,
      ProductId TEXT,
      StateCode TEXT,
      MaximumUnderageDependent INTEGER,
      DependentMaximumAgRule INTEGER,
      MarketCoverage TEXT,
      DentalOnlyPlan TEXT
    )
  `);

  // Crosswalk table
  db.exec(`
    CREATE TABLE IF NOT EXISTS plan_crosswalk (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      State TEXT,
      DentalPlan TEXT,
      PlanID_2025 TEXT,
      PlanID_2026 TEXT,
      MetalLevel_2026 TEXT,
      CrosswalkLevel INTEGER,
      ReasonForCrosswalk INTEGER
    )
  `);

  console.log('✓ Schema created');
}

/**
 * Create indexes for fast queries
 */
function createIndexes(db) {
  console.log('\n📇 Creating indexes...');

  // Single-column indexes
  db.exec('CREATE INDEX IF NOT EXISTS idx_plans_state ON plans(StateCode)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_plans_network ON plans(NetworkId)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_plans_service_area ON plans(ServiceAreaId)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_rates_planid ON rates(PlanId)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_rates_age ON rates(Age)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_service_areas_state ON service_areas(StateCode)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_service_areas_id ON service_areas(ServiceAreaId)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_benefits_planid ON benefits(PlanId)');

  // Compound indexes for filtered queries (significantly improves query performance)
  db.exec('CREATE INDEX IF NOT EXISTS idx_plans_state_metal ON plans(StateCode, MetalLevel)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_plans_state_type ON plans(StateCode, PlanType)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_plans_state_dental ON plans(StateCode, DentalOnlyPlan)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_rates_planid_age ON rates(PlanId, Age)');

  console.log('✓ Indexes created (including compound indexes for filtered queries)');
}

/**
 * Import CSV into database table (streaming for large files)
 */
function importCSV(db, csvPath, tableName, columnMapping) {
  console.log(`\n📥 Importing ${path.basename(csvPath)}...`);

  const fileContent = fs.readFileSync(csvPath, 'utf-8');

  // Prepare insert statement
  const columns = Object.keys(columnMapping);
  const placeholders = columns.map(() => '?').join(', ');
  const insert = db.prepare(
    `INSERT OR REPLACE INTO ${tableName} (${columns.join(', ')}) VALUES (${placeholders})`
  );

  let rowCount = 0;
  const startTime = Date.now();
  const BATCH_SIZE = 1000;
  let batch = [];

  // Stream parse for memory efficiency
  Papa.parse(fileContent, {
    header: true,
    skipEmptyLines: true,
    dynamicTyping: false,
    step: (row) => {
      if (row.errors.length > 0) return;

      const values = columns.map(col => {
        const sourceCol = columnMapping[col];
        return row.data[sourceCol] || null;
      });

      batch.push(values);
      rowCount++;

      // Insert in batches
      if (batch.length >= BATCH_SIZE) {
        const insertBatch = db.transaction((rows) => {
          for (const vals of rows) {
            insert.run(...vals);
          }
        });
        insertBatch(batch);
        batch = [];

        // Progress indicator every 50k rows
        if (rowCount % 50000 === 0) {
          const elapsed = Date.now() - startTime;
          console.log(`  Progress: ${rowCount.toLocaleString()} rows (${Math.round(elapsed/1000)}s)`);
        }
      }
    },
    complete: () => {
      // Insert remaining batch
      if (batch.length > 0) {
        const insertBatch = db.transaction((rows) => {
          for (const vals of rows) {
            insert.run(...vals);
          }
        });
        insertBatch(batch);
      }

      const elapsed = Date.now() - startTime;
      console.log(`✓ Imported ${rowCount.toLocaleString()} rows in ${Math.round(elapsed/1000)}s`);
    }
  });
}

/**
 * Main setup function
 */
async function setup() {
  console.log('🏥 Healthcare Plan Finder - Database Setup\n');
  console.log('================================================\n');

  // Create data directory if it doesn't exist
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    console.log(`✓ Created data directory: ${DATA_DIR}\n`);
  }

  // Download files
  console.log('📦 Downloading data files...\n');
  const csvPaths = {};
  for (const filename of FILES) {
    try {
      csvPaths[filename] = await downloadFile(filename);
    } catch (error) {
      console.error(`✗ Error downloading ${filename}:`, error.message);
      process.exit(1);
    }
  }

  // Create/open database
  console.log('\n💾 Setting up database...');
  const db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL'); // Better performance
  db.pragma('foreign_keys = OFF'); // Disable during import

  // Create schema
  createSchema(db);

  // Import data
  console.log('\n📊 Importing data into database...');

  importCSV(db, csvPaths['plan-attributes-puf'], 'plans', {
    PlanId: 'PlanId',
    BusinessYear: 'BusinessYear',
    StateCode: 'StateCode',
    IssuerId: 'IssuerId',
    IssuerMarketPlaceMarketingName: 'IssuerMarketPlaceMarketingName',
    PlanMarketingName: 'PlanMarketingName',
    NetworkId: 'NetworkId',
    ServiceAreaId: 'ServiceAreaId',
    PlanType: 'PlanType',
    MetalLevel: 'MetalLevel',
    DentalOnlyPlan: 'DentalOnlyPlan',
    IsNewPlan: 'IsNewPlan'
  });

  importCSV(db, csvPaths['rate-puf'], 'rates', {
    PlanId: 'PlanId',
    Age: 'Age',
    IndividualRate: 'IndividualRate',
    RatingAreaId: 'RatingAreaId',
    Tobacco: 'Tobacco'
  });

  importCSV(db, csvPaths['network-puf'], 'networks', {
    NetworkId: 'NetworkId',
    NetworkName: 'NetworkName',
    NetworkURL: 'NetworkURL',
    StateCode: 'StateCode',
    MarketCoverage: 'MarketCoverage',
    DentalOnlyPlan: 'DentalOnlyPlan'
  });

  importCSV(db, csvPaths['service-area-puf'], 'service_areas', {
    ServiceAreaId: 'ServiceAreaId',
    ServiceAreaName: 'ServiceAreaName',
    StateCode: 'StateCode',
    County: 'County',
    ZipCodes: 'ZipCodes',
    CoverEntireState: 'CoverEntireState',
    MarketCoverage: 'MarketCoverage',
    DentalOnlyPlan: 'DentalOnlyPlan'
  });

  importCSV(db, csvPaths['benefits-and-cost-sharing-puf'], 'benefits', {
    PlanId: 'PlanId',
    BenefitName: 'BenefitName',
    IsCovered: 'IsCovered',
    CopayInnTier1: 'CopayInnTier1',
    CoinsInnTier1: 'CoinsInnTier1',
    Explanation: 'Explanation'
  });

  importCSV(db, csvPaths['business-rules-puf'], 'business_rules', {
    StandardComponentId: 'StandardComponentId',
    ProductId: 'ProductId',
    StateCode: 'StateCode',
    MaximumUnderageDependent: 'MaximumUnderageDependent',
    DependentMaximumAgRule: 'DependentMaximumAgRule',
    MarketCoverage: 'MarketCoverage',
    DentalOnlyPlan: 'DentalOnlyPlan'
  });

  importCSV(db, csvPaths['plan-id-crosswalk-puf'], 'plan_crosswalk', {
    State: 'State',
    DentalPlan: 'DentalPlan',
    PlanID_2025: 'PlanID_2025',
    PlanID_2026: 'PlanID_2026',
    MetalLevel_2026: 'MetalLevel_2026',
    CrosswalkLevel: 'CrosswalkLevel',
    ReasonForCrosswalk: 'ReasonForCrosswalk'
  });

  // Create indexes
  createIndexes(db);

  // Display stats
  console.log('\n📈 Database Statistics:');
  const stats = {
    plans: db.prepare('SELECT COUNT(*) as count FROM plans').get(),
    rates: db.prepare('SELECT COUNT(*) as count FROM rates').get(),
    networks: db.prepare('SELECT COUNT(*) as count FROM networks').get(),
    service_areas: db.prepare('SELECT COUNT(*) as count FROM service_areas').get(),
    benefits: db.prepare('SELECT COUNT(*) as count FROM benefits').get()
  };

  Object.entries(stats).forEach(([table, { count }]) => {
    console.log(`  ${table}: ${count.toLocaleString()} rows`);
  });

  db.close();

  // Clean up ZIP files
  console.log('\n🧹 Cleaning up ZIP files...');
  let deletedCount = 0;
  for (const filename of FILES) {
    const zipPath = path.join(DATA_DIR, `${filename}.zip`);
    if (fs.existsSync(zipPath)) {
      fs.unlinkSync(zipPath);
      deletedCount++;
    }
  }
  if (deletedCount > 0) {
    console.log(`✓ Deleted ${deletedCount} ZIP file(s)`);
  }

  console.log('\n✅ Database setup complete!');
  console.log(`📁 Database location: ${DB_PATH}`);
  console.log(`📁 CSV files location: ${DATA_DIR}`);
  console.log('\n💡 You can now start the server with: npm start\n');
}

// Run setup
setup().catch(error => {
  console.error('\n❌ Setup failed:', error);
  process.exit(1);
});
