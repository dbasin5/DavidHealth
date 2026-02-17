import { useState, useEffect } from 'react';
import './SearchForm.css';

function SearchForm({ onSearch, loading, error, initialData }) {
  const [metadata, setMetadata] = useState(null);
  const defaultFormData = {
    stateCode: '',
    zipCode: '',
    age: '',
    familySize: '',
    budget: 500,
    preferences: {
      metalLevel: '',
      planType: '',
      dentalOnly: false
    }
  };
  const [formData, setFormData] = useState(initialData || defaultFormData);
  const [showPreferences, setShowPreferences] = useState(false);

  useEffect(() => {
    // Fetch metadata on mount
    fetch('http://localhost:3001/api/metadata')
      .then(res => res.json())
      .then(data => setMetadata(data))
      .catch(err => console.error('Error fetching metadata:', err));
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    if (name.startsWith('preferences.')) {
      const prefKey = name.split('.')[1];
      setFormData({
        ...formData,
        preferences: {
          ...formData.preferences,
          [prefKey]: type === 'checkbox' ? checked : value
        }
      });
    } else {
      setFormData({
        ...formData,
        [name]: type === 'number' ? Number(value) : value
      });
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSearch(formData);
  };

  return (
    <div className="search-form-container">
      <form onSubmit={handleSubmit} className="search-form">
        <h2>Tell us about yourself</h2>

        <div className="form-section">
          <h3>State *</h3>
          <div className="form-group">
            <select
              id="stateCode"
              name="stateCode"
              value={formData.stateCode}
              onChange={handleChange}
              required
            >
              <option value="">Select a state</option>
              {metadata?.states.map(state => (
                <option key={state} value={state}>{state}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-section">
          <h3>About You</h3>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="age">Age *</label>
              <input
                type="number"
                id="age"
                name="age"
                value={formData.age}
                onChange={handleChange}
                placeholder="Example: 18"
                min="0"
                max="120"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="familySize">Family Size *</label>
              <input
                type="number"
                id="familySize"
                name="familySize"
                value={formData.familySize}
                onChange={handleChange}
                placeholder="1"
                min="1"
                max="10"
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="budget">Monthly Budget: ${formData.budget}</label>
            <input
              type="range"
              id="budget"
              name="budget"
              value={formData.budget}
              onChange={handleChange}
              min="0"
              max="2000"
              step="50"
            />
          </div>
        </div>

        <div className="form-section">
          <div
            className="preferences-header"
            onClick={() => setShowPreferences(!showPreferences)}
          >
            <h3>Preferences (optional)</h3>
            <span className="toggle-icon">
              {showPreferences ? (
                <svg width="24" height="32" viewBox="0 0 16 16" fill="currentColor">
                  <path d="M8 11L3 6h10l-5 5z" />
                </svg>
              ) : (
                <svg width="24" height="32" viewBox="0 0 16 16" fill="currentColor">
                  <path d="M6 3l5 5-5 5V3z" />
                </svg>
              )}
            </span>
          </div>

          {showPreferences && (
            <div className="preferences-content">
              <div className="form-group">
                <label htmlFor="preferences.metalLevel">Metal Level</label>
                <select
                  id="preferences.metalLevel"
                  name="preferences.metalLevel"
                  value={formData.preferences.metalLevel}
                  onChange={handleChange}
                >
                  <option value="">Any</option>
                  {metadata?.metalLevels.filter(l => l).map(level => (
                    <option key={level} value={level}>{level}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="preferences.planType">Plan Type</label>
                <select
                  id="preferences.planType"
                  name="preferences.planType"
                  value={formData.preferences.planType}
                  onChange={handleChange}
                >
                  <option value="">Any</option>
                  {metadata?.planTypes.filter(t => t).map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              <div className="form-group checkbox">
                <label>
                  <input
                    type="checkbox"
                    name="preferences.dentalOnly"
                    checked={formData.preferences.dentalOnly}
                    onChange={handleChange}
                  />
                  Show dental-only plans
                </label>
              </div>
            </div>
          )}
        </div>

        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

        <button type="submit" className="submit-btn" disabled={loading}>
          {loading ? 'Searching...' : 'Find Plans'}
        </button>
      </form>
    </div>
  );
}

export default SearchForm;
