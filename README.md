# David Health

A web application that helps users find and compare health insurance plans using CMS Public Use Files data.

## Overview

This project processes healthcare plan data from the Center for Medicare and Medicaid Services (CMS) to provide personalized plan recommendations based on user preferences. Users can search for plans by location, age, family size, and budget, then compare multiple plans side-by-side.

## Features

### 1. Plan Recommendation Engine
- **Smart Filtering**: Filter plans by state and dental-only options
- **Scoring Algorithm**: Ranks plans based on:
  - Price vs. budget fit (40 points max)
  - Metal level preference (20 points)
  - Plan type preference (15 points)
  - Network availability (10 points)
  - New plan bonus (5 points)
- **Premium Calculator**: Calculates monthly premiums based on age and family size

### 2. Plan Comparison Tool
- Side-by-side comparison of up to 3 plans
- Highlights best values (lowest price, highest match score)
- Displays key attributes: metal level, plan type, network, deductibles
- Summary cards showing what each plan is best for

### 3. Interactive UI
- Clean, modern interface with gradient backgrounds
- Responsive card-based design
- Real-time form validation
- Loading states and error handling

## Setup

### 1. Install Dependencies
```bash
# Install frontend dependencies
cd healthcare-plan-finder
npm install

# Install backend dependencies
cd backend
npm install
```

### 2. Setup Database (First Time Only)
```bash
# From backend directory
npm run setup-db
```

This script will:
- Download 7 ZIP files from CMS (~200MB total)
- Extract CSV files to `backend/data/`
- Create SQLite database at `backend/healthcare-plans.db`
- Import all data with progress indicators
- Takes ~2-3 minutes on first run

**Note**: Data files and database are excluded from git via `.gitignore`

### 3. Start the Application

**Terminal 1 - Backend:**
```bash
cd backend
npm start
# Server runs on http://localhost:3001
```

**Terminal 2 - Frontend:**
```bash
cd healthcare-plan-finder  # (root directory)
npm run dev
# App runs on http://localhost:5173
```

## Using the App
1. Open http://localhost:5173 in your browser
2. Fill out the search form:
   - Select your state **(required)**
   - Enter your age and family size **(required)**
   - Set your monthly budget using the slider
   - Click to expand "Preferences (optional)" for:
     - Metal level filter (Bronze, Silver, Gold, Platinum)
     - Plan type filter (HMO, PPO, EPO, POS)
     - Dental-only plans toggle
3. Click "Find Plans" to see top 10 recommendations
4. **Hover over score badges** to see scoring breakdown
5. Select up to 3 plans and click "Compare Plans"
6. View side-by-side comparison with highlighted best values
7. Click "New Search" to return with your form data preserved

## Architecture

### Backend (Node.js/Express)
- **SQLite Database**: Stores 2M+ records with indexed queries for fast retrieval
- **Automated Setup**: Downloads and imports CMS data files automatically
- **REST API**: Endpoints for metadata, recommendations, and plan details
- **Query Optimization**: Indexed database queries return results in <20ms

### Frontend (React + Vite)
- **Component-Based**: SearchForm, PlanResults, PlanComparison
- **State Management**: React hooks for view management and data flow
- **Persistent Search**: Maintains form state when navigating between views
- **Interactive Tooltips**: Score breakdown on hover
- **CSS Styling**: Custom CSS with gradient themes and animations

### Data Sources
Downloads and processes 7 CMS Public Use Files from 2026:
- `plan-attributes-puf.csv`: Core plan information
- `rate-puf.csv`: Pricing by age and family structure (2.2M+ records)
- `benefits-and-cost-sharing-puf.csv`: Coverage details
- `network-puf.csv`: Provider network information
- `service-area-puf.csv`: Geographic availability
- `business-rules-puf.csv`: Eligibility rules
- `plan-id-crosswalk-puf.csv`: Year-over-year plan tracking

## Technical Highlights

### Database-Driven Architecture
The application uses SQLite for efficient data management:
1. **Automated Setup**: `setup-database.js` downloads ZIP files from CMS and imports CSVs
2. **Streaming Import**: Processes 2.2M+ rate records using batched transactions (1000 rows/batch)
3. **Indexed Queries**: Fast lookups on state, plan ID, and age columns
4. **Plan ID Mapping**: Handles variant suffixes (-00, -01) between tables
5. **Instant Startup**: Database queries replace slow CSV loading

### Recommendation Algorithm
```javascript
Score =
  + Price Fit (0-40 points)          // Under budget = bonus, over budget = penalty
  + Metal Level Match (0-20 points)   // If matches user preference
  + Plan Type Match (0-15 points)     // If matches user preference
  + Dental Coverage (0-15 points)     // If dental preference matches
  + Network Info Available (0-10 points)
  + New Plan Bonus (0-5 points)
```

### Key Implementation Decisions
1. **SQLite Over In-Memory**: Moved from CSV parsing to database after memory overflow
2. **Batched Inserts**: Groups 1000 rows per transaction for efficient imports
3. **Streaming CSV Parser**: Uses Papa Parse streaming to prevent heap exhaustion
4. **Request-Time Scoring**: Calculates premiums and ranks on each query
5. **Limited Results**: Returns top 10 plans to keep UI responsive

## Installation & Usage

### Prerequisites
- Node.js 18+ and npm
- Internet connection (for downloading CMS data files)

## Future Enhancements

1. **Benefits Deep Dive**: Add detailed benefits comparison with dental coverage specifics
2. **Provider Search**: Integrate network data to show provider availability
3. **Premium Estimator**: Advanced calculator with tax credits and subsidies
4. **Plan History**: Use crosswalk data to show plan changes year-over-year
5. **Save & Share**: Allow users to save and share their comparisons
6. **Filters**: Add more filters (deductible range, out-of-pocket max, HSA eligible)
7. **Caching**: Add Redis or in-memory cache for repeat searches
8. **ZIP Code Support**: Use service area ZIP codes for more precise filtering
