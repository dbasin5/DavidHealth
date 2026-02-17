import express from 'express';
import cors from 'cors';
import { getMetadata, isDatabaseReady } from './database.js';
import { getRecommendations, getPlanDetails } from './recommender-db.js';

const app = express();
const PORT = 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Check if database is ready
console.log('Starting server...');
if (!isDatabaseReady()) {
  console.error('\n❌ Database not found or empty!');
  console.error('Please run: npm run setup-db\n');
  process.exit(1);
}

// Load metadata
console.log('Loading metadata from database...');
const metadata = getMetadata();
console.log('✓ Metadata loaded successfully!\n');

// Routes

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    database: 'ready',
    availableStates: metadata.states.length
  });
});

// Get metadata (states, metal levels, etc.)
app.get('/api/metadata', (req, res) => {
  res.json(metadata);
});

// Get recommendations
app.post('/api/recommendations', (req, res) => {
  try {
    const userInput = req.body;

    // Validate input
    if (!userInput.stateCode || !userInput.age) {
      return res.status(400).json({
        error: 'Missing required fields: stateCode and age are required'
      });
    }

    console.log('\n--- New recommendation request ---');
    const startTime = Date.now();

    const recommendations = getRecommendations(userInput);

    const elapsed = Date.now() - startTime;
    console.log(`✓ Request completed in ${elapsed}ms`);

    res.json({
      count: recommendations.length,
      plans: recommendations,
      processingTime: elapsed
    });
  } catch (error) {
    console.error('Error getting recommendations:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get plan details (for comparison)
app.post('/api/plans/details', (req, res) => {
  try {
    const { planIds } = req.body;

    if (!planIds || !Array.isArray(planIds)) {
      return res.status(400).json({ error: 'planIds array is required' });
    }

    const details = getPlanDetails(planIds);

    res.json(details);
  } catch (error) {
    console.error('Error getting plan details:', error);
    res.status(500).json({ error: error.message });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`\n🚀 Healthcare Plan Finder API running on http://localhost:${PORT}`);
  console.log(`📊 Available states: ${metadata.states.join(', ')}`);
  console.log(`💾 Using SQLite database for efficient queries`);
  console.log(`\n✨ Ready to accept requests!\n`);
});
