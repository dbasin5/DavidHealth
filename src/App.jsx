import { useState, useEffect } from 'react';
import './App.css';
import SearchForm from './components/SearchForm';
import PlanResults from './components/PlanResults';
import PlanComparison from './components/PlanComparison';

function App() {
  const [view, setView] = useState('search'); // 'search', 'results', 'compare'
  const [recommendations, setRecommendations] = useState([]);
  const [selectedPlans, setSelectedPlans] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searchParams, setSearchParams] = useState(null);

  // Scroll to top when view changes
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);

  const handleSearch = async (params) => {
    setLoading(true);
    setError(null);
    setSearchParams(params); // Save search params for persistence

    try {
      const response = await fetch('http://localhost:3001/api/recommendations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(params),
      });

      if (!response.ok) {
        throw new Error('Failed to fetch recommendations');
      }

      const data = await response.json();
      setRecommendations(data.plans);
      setView('results');
    } catch (err) {
      setError(err.message);
      console.error('Error fetching recommendations:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectPlan = (plan) => {
    if (selectedPlans.find(p => p.PlanId === plan.PlanId)) {
      setSelectedPlans(selectedPlans.filter(p => p.PlanId !== plan.PlanId));
    } else if (selectedPlans.length < 3) {
      setSelectedPlans([...selectedPlans, plan]);
    }
  };

  const handleCompare = () => {
    if (selectedPlans.length >= 2) {
      setView('compare');
    }
  };

  const handleBackToSearch = () => {
    setView('search');
    // Don't reset recommendations or searchParams to maintain state
    setSelectedPlans([]);
  };

  const handleBackToResults = () => {
    setView('results');
  };

  return (
    <div className="app">
      <header className="app-header">
        <h1>🏥 David Health</h1>
        <p className="subtitle">Find the best health insurance plan for you and your family</p>
      </header>

      <main className="app-main">
        {view === 'search' && (
          <SearchForm
            onSearch={handleSearch}
            loading={loading}
            error={error}
            initialData={searchParams}
          />
        )}

        {view === 'results' && (
          <PlanResults
            plans={recommendations}
            selectedPlans={selectedPlans}
            onSelectPlan={handleSelectPlan}
            onCompare={handleCompare}
            onBackToSearch={handleBackToSearch}
          />
        )}

        {view === 'compare' && (
          <PlanComparison
            plans={selectedPlans}
            onBack={handleBackToResults}
          />
        )}
      </main>

      <footer className="app-footer">
        <p>Data from CMS Public Use Files | For educational purposes only</p>
      </footer>
    </div>
  );
}

export default App;
