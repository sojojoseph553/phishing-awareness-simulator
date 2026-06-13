import React, { useState, useEffect } from 'react';
import {
  Shield,
  ShieldAlert,
  Users,
  BookOpen,
  Mail,
  FileCheck,
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Plus,
  Search,
  RefreshCw,
  UserCheck,
  Calendar,
  ChevronRight,
  Info,
  Lock,
  ExternalLink,
  ChevronLeft
} from 'lucide-react';

function App() {
  const [activeTab, setActiveTab] = useState('overview');
  const [employees, setEmployees] = useState([]);
  const [trainings, setTrainings] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [stats, setStats] = useState({
    overallCompliance: 0,
    phishingClickRate: 0,
    phishingReportRate: 0,
    trainingCompletionRate: 0,
    policyAcknowledgementRate: 0,
    riskDistribution: { low: 0, medium: 0, high: 0 },
    trends: []
  });

  // Simulator settings
  const [selectedUser, setSelectedUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');

  // Modals state
  const [selectedEmployeeProfile, setSelectedEmployeeProfile] = useState(null);
  const [activeQuizTraining, setActiveQuizTraining] = useState(null);
  const [quizSlideIndex, setQuizSlideIndex] = useState(0); // 0 = learning, 1 = quiz questions
  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizResult, setQuizResult] = useState(null); // 'success' or 'fail'
  const [showLaunchCampaignModal, setShowLaunchCampaignModal] = useState(false);
  
  // New Campaign Form State
  const [campaignName, setCampaignName] = useState('');
  const [campaignTemplate, setCampaignTemplate] = useState('IT Helpdesk: Office 365 Password Reset Required');

  // Fetch all initial data
  const fetchData = async () => {
    try {
      setLoading(true);
      const [statsRes, empRes, trainRes, campRes, polRes] = await Promise.all([
        fetch('/api/stats'),
        fetch('/api/employees'),
        fetch('/api/trainings'),
        fetch('/api/campaigns'),
        fetch('/api/policies')
      ]);

      const statsData = await statsRes.json();
      const empData = await empRes.json();
      const trainData = await trainRes.json();
      const campData = await campRes.json();
      const polData = await polRes.json();

      setStats(statsData);
      setEmployees(empData);
      setTrainings(trainData);
      setCampaigns(campData);
      setPolicies(polData);

      // Default the selected simulated user to someone with lower completion or high risk
      if (empData.length > 0) {
        // If there was a previously selected user, find the updated version of them.
        const prev = selectedUser ? empData.find(e => e.id === selectedUser.id) : null;
        setSelectedUser(prev || empData.find(e => e.id === 'emp-2') || empData[0]);
      }
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Handle changing user selector
  const handleUserChange = (userId) => {
    const user = employees.find(e => e.id === userId);
    if (user) {
      setSelectedUser(user);
    }
  };

  // Reset database state to defaults
  const handleResetDatabase = async () => {
    if (window.confirm('Are you sure you want to reset the simulation database to original values?')) {
      try {
        const res = await fetch('/api/reset', { method: 'POST' });
        if (res.ok) {
          fetchData();
        }
      } catch (error) {
        console.error('Error resetting database:', error);
      }
    }
  };

  // Submit policy acknowledgement
  const handleAcknowledgePolicy = async (policyId) => {
    if (!selectedUser) return;
    try {
      const res = await fetch('/api/policies/acknowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employeeId: selectedUser.id, policyId })
      });
      if (res.ok) {
        // Refresh dashboard data
        await fetchData();
      }
    } catch (error) {
      console.error('Error signing policy:', error);
    }
  };

  // Launch Phishing Simulation Campaign
  const handleLaunchCampaign = async (e) => {
    e.preventDefault();
    if (!campaignName.trim()) return;

    try {
      const res = await fetch('/api/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: campaignName,
          template: campaignTemplate
        })
      });

      if (res.ok) {
        setCampaignName('');
        setShowLaunchCampaignModal(false);
        await fetchData();
      }
    } catch (error) {
      console.error('Error launching campaign:', error);
    }
  };

  // Launch Training Modal
  const startTrainingModule = (module) => {
    setActiveQuizTraining(module);
    setQuizSlideIndex(0);
    setQuizAnswers({});
    setQuizResult(null);
  };

  // Submit Training Quiz Answers
  const handleCheckQuiz = () => {
    if (!activeQuizTraining) return;
    let allCorrect = true;
    activeQuizTraining.questions.forEach((q, idx) => {
      if (quizAnswers[idx] !== q.answerIndex) {
        allCorrect = false;
      }
    });

    if (allCorrect) {
      setQuizResult('success');
      // Report completion to backend
      submitTrainingCompletion();
    } else {
      setQuizResult('fail');
    }
  };

  const submitTrainingCompletion = async () => {
    if (!selectedUser || !activeQuizTraining) return;
    try {
      const res = await fetch('/api/trainings/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employeeId: selectedUser.id,
          trainingId: activeQuizTraining.id
        })
      });
      if (res.ok) {
        await fetchData();
      }
    } catch (error) {
      console.error('Error completing training:', error);
    }
  };

  // Helper getters
  const departments = ['All', ...new Set(employees.map(e => e.department))];

  const filteredEmployees = employees.filter(emp => {
    const matchSearch = emp.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        emp.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        emp.department.toLowerCase().includes(searchQuery.toLowerCase());
    const matchDept = deptFilter === 'All' || emp.department === deptFilter;
    return matchSearch && matchDept;
  });

  const getRiskBadge = (score) => {
    if (score <= 30) return <span className="badge badge-success">Low ({score})</span>;
    if (score <= 70) return <span className="badge badge-warning">Medium ({score})</span>;
    return <span className="badge badge-danger">High ({score})</span>;
  };

  const getDepartmentStats = () => {
    const deptMap = {};
    employees.forEach(emp => {
      if (!deptMap[emp.department]) {
        deptMap[emp.department] = { count: 0, totalScore: 0 };
      }
      deptMap[emp.department].count++;
      deptMap[emp.department].totalScore += emp.riskScore;
    });

    return Object.keys(deptMap).map(name => ({
      name,
      avgRisk: Math.round(deptMap[name].totalScore / deptMap[name].count),
      count: deptMap[name].count
    }));
  };

  return (
    <div className="app-container">
      {/* Sidebar Navigation */}
      <aside className="sidebar">
        <div className="logo-container">
          <Shield />
          <span>CYBERDEFENSE</span>
        </div>

        <nav>
          <ul className="nav-menu">
            <li>
              <button
                className={`nav-item ${activeTab === 'overview' ? 'active' : ''}`}
                onClick={() => setActiveTab('overview')}
              >
                <TrendingUp />
                Overview Dashboard
              </button>
            </li>
            <li>
              <button
                className={`nav-item ${activeTab === 'employees' ? 'active' : ''}`}
                onClick={() => setActiveTab('employees')}
              >
                <Users />
                Employee Directory
              </button>
            </li>
            <li>
              <button
                className={`nav-item ${activeTab === 'training' ? 'active' : ''}`}
                onClick={() => setActiveTab('training')}
              >
                <BookOpen />
                Security Training
              </button>
            </li>
            <li>
              <button
                className={`nav-item ${activeTab === 'phishing' ? 'active' : ''}`}
                onClick={() => setActiveTab('phishing')}
              >
                <Mail />
                Phishing Simulator
              </button>
            </li>
            <li>
              <button
                className={`nav-item ${activeTab === 'policies' ? 'active' : ''}`}
                onClick={() => setActiveTab('policies')}
              >
                <FileCheck />
                Security Policies
              </button>
            </li>
          </ul>
        </nav>

        {/* Sidebar Footer - Simulation Persona Selector */}
        <div className="sidebar-footer">
          <label className="form-label" style={{ fontSize: '0.75rem', marginBottom: '6px' }}>
            Simulate Active Employee:
          </label>
          <select
            className="form-select"
            style={{ fontSize: '0.8rem', padding: '8px 12px', marginBottom: '16px' }}
            value={selectedUser?.id || ''}
            onChange={(e) => handleUserChange(e.target.value)}
          >
            {employees.map(emp => (
              <option key={emp.id} value={emp.id}>
                {emp.name} ({emp.department})
              </option>
            ))}
          </select>

          {selectedUser && (
            <div className="current-user-card">
              <div className="user-avatar">
                {selectedUser.name.split(' ').map(n => n[0]).join('')}
              </div>
              <div className="user-info">
                <span className="user-name">{selectedUser.name}</span>
                <span className="user-role">Risk Index: {selectedUser.riskScore}</span>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Main Panel Content */}
      <main className="main-content">
        {/* Header Bar */}
        <div className="header-bar">
          <div>
            <h1 className="header-title">
              {activeTab === 'overview' && 'Compliance & Threat Overview'}
              {activeTab === 'employees' && 'Employee Directory'}
              {activeTab === 'training' && 'Security Training Academy'}
              {activeTab === 'phishing' && 'Phishing Simulation Console'}
              {activeTab === 'policies' && 'Policy Acknowledgement Registrar'}
            </h1>
            <p className="header-subtitle">
              {activeTab === 'overview' && 'Organization-wide real-time human risk intelligence metrics.'}
              {activeTab === 'employees' && 'Track individual employee compliance standing, audit risk scores, and profile detail.'}
              {activeTab === 'training' && 'Provide interactive tutorials and verify capabilities via quizzes.'}
              {activeTab === 'phishing' && 'Design, dispatch, and monitor phishing exercises to test employee resilience.'}
              {activeTab === 'policies' && 'Submit, manage, and verify digital signatures for official enterprise policy.'}
            </p>
          </div>
          <div>
            <button className="reset-button" onClick={handleResetDatabase}>
              <RefreshCw size={14} style={{ marginRight: '6px' }} />
              Reset DB
            </button>
          </div>
        </div>

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '200px' }}>
            <RefreshCw className="animate-spin" size={32} style={{ color: 'var(--color-primary)' }} />
          </div>
        ) : (
          <div className="animate-fade">
            
            {/* Overview Tab */}
            {activeTab === 'overview' && (
              <>
                {/* Stats Cards Section */}
                <section className="card-grid">
                  <div className="stat-card compliance">
                    <div className="stat-header">
                      <span>Overall Compliance</span>
                      <div className="stat-icon-wrapper">
                        <Shield size={18} />
                      </div>
                    </div>
                    <div className="stat-value">{stats.overallCompliance}%</div>
                    <div className="stat-trend trend-up">
                      <TrendingUp size={12} />
                      <span>Security target 85%+</span>
                    </div>
                  </div>

                  <div className="stat-card phishing">
                    <div className="stat-header">
                      <span>Simulation Click Rate</span>
                      <div className="stat-icon-wrapper">
                        <Mail size={18} />
                      </div>
                    </div>
                    <div className="stat-value">{stats.phishingClickRate}%</div>
                    <div className="stat-trend trend-down">
                      <AlertTriangle size={12} />
                      <span>Limit objective &lt; 5%</span>
                    </div>
                  </div>

                  <div className="stat-card training">
                    <div className="stat-header">
                      <span>Training Completion</span>
                      <div className="stat-icon-wrapper">
                        <BookOpen size={18} />
                      </div>
                    </div>
                    <div className="stat-value">{stats.trainingCompletionRate}%</div>
                    <div className="stat-trend trend-up">
                      <CheckCircle size={12} />
                      <span>{employees.reduce((s, e) => s + e.completedTrainings.length, 0)} completed modules</span>
                    </div>
                  </div>

                  <div className="stat-card policy">
                    <div className="stat-header">
                      <span>Policy Sign-offs</span>
                      <div className="stat-icon-wrapper">
                        <FileCheck size={18} />
                      </div>
                    </div>
                    <div className="stat-value">{stats.policyAcknowledgementRate}%</div>
                    <div className="stat-trend trend-up">
                      <UserCheck size={12} />
                      <span>Awaiting {employees.reduce((s, e) => s + (policies.length - e.acknowledgedPolicies.length), 0)} signatures</span>
                    </div>
                  </div>
                </section>

                {/* Dashboard layout with details */}
                <div className="dashboard-columns">
                  {/* Left Column: Historical Trends Chart */}
                  <div className="panel-card">
                    <h3 className="panel-title">
                      <TrendingUp size={18} />
                      Compliance & Risk Score Progression
                    </h3>
                    <div className="chart-container">
                      <div className="y-axis-labels">
                        <span>100%</span>
                        <span>75%</span>
                        <span>50%</span>
                        <span>25%</span>
                        <span>0%</span>
                      </div>

                      {stats.trends.map((t, idx) => (
                        <div key={idx} className="chart-bar-group">
                          {/* Compliance Bar */}
                          <div
                            className="chart-bar"
                            style={{
                              height: `${t.compliance}%`,
                              left: '-16px'
                            }}
                          >
                            <span className="chart-bar-hover-val">Comp: {t.compliance}%</span>
                          </div>
                          {/* Phishing Click Rate Bar */}
                          <div
                            className="chart-bar"
                            style={{
                              height: `${t.clickRate * 4}%`, // scaled for visibility
                              backgroundColor: 'var(--color-danger)',
                              background: 'linear-gradient(180deg, var(--color-danger) 0%, rgba(239, 68, 68, 0.2) 100%)',
                              left: '16px'
                            }}
                          >
                            <span className="chart-bar-hover-val" style={{ borderColor: 'var(--color-danger)' }}>Clicks: {t.clickRate}%</span>
                          </div>

                          <span className="chart-label">{t.month}</span>
                        </div>
                      ))}
                    </div>
                    <div style={{ display: 'flex', gap: '20px', fontSize: '0.8rem', color: 'var(--text-secondary)', marginLeft: '40px', marginTop: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ display: 'inline-block', width: '12px', height: '12px', backgroundColor: 'var(--color-primary)', borderRadius: '2px' }}></span>
                        Overall Compliance Score
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ display: 'inline-block', width: '12px', height: '12px', backgroundColor: 'var(--color-danger)', borderRadius: '2px' }}></span>
                        Phishing Failure Rate (Scaled 4x)
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Risk Score Distribution & Department Risk */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                    
                    {/* Donut risk distribution panel */}
                    <div className="panel-card">
                      <h3 className="panel-title">
                        <ShieldAlert size={18} />
                        Risk Distribution
                      </h3>
                      <div className="donut-wrapper">
                        <div className="radial-chart">
                          <svg width="140" height="140">
                            <circle className="radial-track" cx="70" cy="70" r="50"></circle>
                            {/* Compute dashed stroke values based on risk counts */}
                            <circle
                              className="radial-indicator"
                              cx="70"
                              cy="70"
                              r="50"
                              style={{
                                stroke: stats.overallCompliance > 75 ? 'var(--color-success)' : 'var(--color-warning)',
                                strokeDasharray: '314',
                                strokeDashoffset: `${314 - (314 * stats.overallCompliance) / 100}`
                              }}
                            ></circle>
                          </svg>
                          <div className="radial-value">
                            <span className="radial-number">{stats.overallCompliance}%</span>
                            <span className="radial-desc">Score</span>
                          </div>
                        </div>

                        <div className="legend-list">
                          <div className="legend-item">
                            <span className="legend-dot-label">
                              <span className="legend-dot dot-low"></span>
                              Low Risk (0-30)
                            </span>
                            <span className="legend-val">{stats.riskDistribution.low}</span>
                          </div>
                          <div className="legend-item">
                            <span className="legend-dot-label">
                              <span className="legend-dot dot-medium"></span>
                              Medium Risk (31-70)
                            </span>
                            <span className="legend-val">{stats.riskDistribution.medium}</span>
                          </div>
                          <div className="legend-item">
                            <span className="legend-dot-label">
                              <span className="legend-dot dot-high"></span>
                              High Risk (71-100)
                            </span>
                            <span className="legend-val">{stats.riskDistribution.high}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Department Risk Rankings */}
                    <div className="panel-card">
                      <h3 className="panel-title">
                        <Users size={18} />
                        Department Risk Grades
                      </h3>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        {getDepartmentStats().map((dept, i) => (
                          <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                              <span>{dept.name}</span>
                              <span style={{ fontWeight: '600', color: dept.avgRisk > 60 ? 'var(--color-danger)' : dept.avgRisk > 30 ? 'var(--color-warning)' : 'var(--color-success)' }}>
                                Avg Risk: {dept.avgRisk} ({dept.count} staff)
                              </span>
                            </div>
                            <div className="progress-track">
                              <div
                                className="progress-fill"
                                style={{
                                  width: `${dept.avgRisk}%`,
                                  backgroundColor: dept.avgRisk > 60 ? 'var(--color-danger)' : dept.avgRisk > 30 ? 'var(--color-warning)' : 'var(--color-success)'
                                }}
                              ></div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                  </div>
                </div>
              </>
            )}

            {/* Employees Directory Tab */}
            {activeTab === 'employees' && (
              <div className="panel-card">
                <div className="search-controls">
                  <div className="search-input-wrapper">
                    <Search size={16} />
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Search employees by name, email, department..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                  <select
                    className="form-select"
                    style={{ width: '200px' }}
                    value={deptFilter}
                    onChange={(e) => setDeptFilter(e.target.value)}
                  >
                    {departments.map((dept, idx) => (
                      <option key={idx} value={dept}>{dept} Department</option>
                    ))}
                  </select>
                </div>

                <table className="compliance-table">
                  <thead>
                    <tr>
                      <th>Employee</th>
                      <th>Department</th>
                      <th>Risk score</th>
                      <th>Trainings completed</th>
                      <th>Phishing response</th>
                      <th>Signed policies</th>
                      <th style={{ textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEmployees.length === 0 ? (
                      <tr>
                        <td colSpan="7" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                          No employees match the specified criteria.
                        </td>
                      </tr>
                    ) : (
                      filteredEmployees.map(emp => {
                        const clickedCount = emp.phishingHistory.filter(h => h.status === 'clicked').length;
                        const reportedCount = emp.phishingHistory.filter(h => h.status === 'reported').length;

                        return (
                          <tr key={emp.id}>
                            <td>
                              <div style={{ fontWeight: '600' }}>{emp.name}</div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{emp.email}</div>
                            </td>
                            <td>{emp.department}</td>
                            <td>{getRiskBadge(emp.riskScore)}</td>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span style={{ fontFamily: 'var(--font-mono)' }}>{emp.completedTrainings.length}/{trainings.length}</span>
                                <div className="progress-track" style={{ width: '60px' }}>
                                  <div
                                    className="progress-fill fill-purple"
                                    style={{ width: `${(emp.completedTrainings.length / trainings.length) * 100}%` }}
                                  ></div>
                                </div>
                              </div>
                            </td>
                            <td>
                              <span style={{ color: 'var(--color-danger)', fontWeight: '600' }}>{clickedCount} Clicks</span>
                              <span style={{ color: 'var(--text-muted)' }}> / </span>
                              <span style={{ color: 'var(--color-success)', fontWeight: '600' }}>{reportedCount} Reported</span>
                            </td>
                            <td>
                              <span style={{ fontFamily: 'var(--font-mono)' }}>
                                {emp.acknowledgedPolicies.length}/{policies.length}
                              </span>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <button
                                className="btn btn-secondary"
                                style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                                onClick={() => setSelectedEmployeeProfile(emp)}
                              >
                                View Log
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* Training Academy Tab */}
            {activeTab === 'training' && (
              <div className="panel-card">
                <div style={{ background: 'var(--color-purple-glow)', border: '1px solid rgba(139, 92, 246, 0.2)', padding: '16px 20px', borderRadius: '8px', marginBottom: '28px', display: 'flex', gap: '16px', alignItems: 'center' }}>
                  <Info style={{ color: 'var(--color-purple)', flexShrink: 0 }} />
                  <p style={{ fontSize: '0.9rem', lineHeight: '1.4' }}>
                    Currently simulating courses as <strong>{selectedUser?.name}</strong>. Completing quizzes correctly drops their risk index. Try switching simulated employees in the bottom left sidebar to check individual progress.
                  </p>
                </div>

                <div className="training-card-grid">
                  {trainings.map(t => {
                    const isCompleted = selectedUser?.completedTrainings.includes(t.id);
                    return (
                      <div key={t.id} className="training-item">
                        <div>
                          <div className="training-meta">
                            <span>{t.category}</span>
                            <span>{t.duration}</span>
                          </div>
                          <h4 className="training-title">{t.title}</h4>
                          <p className="training-desc">{t.description}</p>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px' }}>
                          <span className={`badge ${isCompleted ? 'badge-success' : 'badge-neutral'}`}>
                            {isCompleted ? 'Completed' : 'Not Started'}
                          </span>
                          <button
                            className="btn btn-primary"
                            style={{
                              padding: '8px 16px',
                              fontSize: '0.8rem',
                              background: isCompleted ? 'rgba(255,255,255,0.05)' : 'linear-gradient(135deg, var(--color-purple) 0%, #7c3aed 100%)',
                              boxShadow: isCompleted ? 'none' : '0 4px 12px rgba(139, 92, 246, 0.25)',
                              color: isCompleted ? 'var(--text-secondary)' : '#fff',
                              border: isCompleted ? '1px solid var(--border-color)' : 'none'
                            }}
                            onClick={() => startTrainingModule(t)}
                          >
                            {isCompleted ? 'Review Class' : 'Launch Course'}
                            <ChevronRight size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Phishing Simulator Console */}
            {activeTab === 'phishing' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
                {/* Simulator dashboard top panel */}
                <div className="panel-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                    <h3 className="panel-title" style={{ margin: 0 }}>
                      <Mail size={18} />
                      Simulated Campaigns History
                    </h3>
                    <button
                      className="btn btn-primary"
                      onClick={() => setShowLaunchCampaignModal(true)}
                    >
                      <Plus size={16} />
                      Trigger Phishing Simulation
                    </button>
                  </div>

                  <table className="compliance-table">
                    <thead>
                      <tr>
                        <th>Campaign Name</th>
                        <th>Sent Date</th>
                        <th>Status</th>
                        <th>Email Template Used</th>
                        <th>Sent Size</th>
                        <th>Clicked Rate</th>
                        <th>Reporting Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {campaigns.map(camp => {
                        const clickRate = Math.round((camp.clickCount / camp.sentCount) * 100);
                        const reportRate = Math.round((camp.reportCount / camp.sentCount) * 100);
                        return (
                          <tr key={camp.id}>
                            <td>
                              <span style={{ fontWeight: '600' }}>{camp.name}</span>
                            </td>
                            <td>
                              <span style={{ fontFamily: 'var(--font-mono)' }}>{camp.startDate}</span>
                            </td>
                            <td>
                              <span className="badge badge-success">Completed</span>
                            </td>
                            <td>{camp.template}</td>
                            <td style={{ fontFamily: 'var(--font-mono)' }}>{camp.sentCount} employees</td>
                            <td>
                              <span style={{ fontWeight: '600', color: clickRate > 30 ? 'var(--color-danger)' : 'var(--text-primary)' }}>
                                {clickRate}% ({camp.clickCount})
                              </span>
                            </td>
                            <td>
                              <span style={{ fontWeight: '600', color: 'var(--color-success)' }}>
                                {reportRate}% ({camp.reportCount})
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Phishing template gallery */}
                <div className="panel-card">
                  <h3 className="panel-title">
                    <AlertTriangle size={18} />
                    Active Enterprise Simulation Templates
                  </h3>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px' }}>
                    <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '20px' }}>
                      <span className="badge badge-neutral" style={{ marginBottom: '8px' }}>Finance Department</span>
                      <h4 style={{ fontSize: '0.95rem', marginBottom: '8px' }}>CEO Wire Transfer Request</h4>
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                        Simulates an urgent mail from the CEO demanding a confidential payment to close a vendor contract. Checks vigilance regarding funds distribution.
                      </p>
                    </div>

                    <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '20px' }}>
                      <span className="badge badge-neutral" style={{ marginBottom: '8px' }}>IT / Administration</span>
                      <h4 style={{ fontSize: '0.95rem', marginBottom: '8px' }}>Office 365 Password Reset</h4>
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                        Alerts user that their enterprise password expires in 2 hours. Includes links to a clone credential harvester page.
                      </p>
                    </div>

                    <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '20px' }}>
                      <span className="badge badge-neutral" style={{ marginBottom: '8px' }}>Human Resources</span>
                      <h4 style={{ fontSize: '0.95rem', marginBottom: '8px' }}>Summer Bonus Schedule Change</h4>
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                        Presents an announcement detailing modification to the Q3 company payout. Requests review of a macro-enabled attachment file.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Security Policies Center */}
            {activeTab === 'policies' && (
              <div className="dashboard-columns">
                {/* Policy List */}
                <div className="panel-card">
                  <h3 className="panel-title">
                    <FileCheck size={18} />
                    Corporate Security Policies
                  </h3>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {policies.map(pol => {
                      const isSignedByMe = pol.acknowledgements.includes(selectedUser?.id);
                      const signPercentage = Math.round((pol.acknowledgements.length / employees.length) * 100);

                      return (
                        <div
                          key={pol.id}
                          style={{
                            background: 'rgba(255, 255, 255, 0.02)',
                            border: '1px solid var(--border-color)',
                            borderRadius: '12px',
                            padding: '20px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '12px'
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                            <div>
                              <h4 style={{ fontSize: '1.05rem', fontWeight: '600' }}>{pol.title}</h4>
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                Version {pol.version} • Effective: {pol.effectiveDate}
                              </span>
                            </div>
                            <span className={`badge ${isSignedByMe ? 'badge-success' : 'badge-danger'}`}>
                              {isSignedByMe ? 'Signed' : 'Awaiting Signature'}
                            </span>
                          </div>

                          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: '1.5' }}>
                            {pol.content}
                          </p>

                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-color)', paddingTop: '12px', marginTop: '6px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                              <span>Organization sign-off rate:</span>
                              <strong style={{ fontFamily: 'var(--font-mono)' }}>{signPercentage}% ({pol.acknowledgements.length}/{employees.length})</strong>
                            </div>
                            {!isSignedByMe && (
                              <button
                                className="btn btn-primary"
                                style={{ padding: '8px 16px', fontSize: '0.8rem' }}
                                onClick={() => handleAcknowledgePolicy(pol.id)}
                              >
                                Sign & Acknowledge
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Audit & Compliance details */}
                <div className="panel-card" style={{ height: 'fit-content' }}>
                  <h3 className="panel-title">
                    <ShieldAlert size={18} />
                    Regulatory Compliance Checklist
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    <div style={{ display: 'flex', gap: '12px' }}>
                      <CheckCircle style={{ color: 'var(--color-success)', flexShrink: 0 }} size={18} />
                      <div>
                        <h4 style={{ fontSize: '0.85rem', fontWeight: '600' }}>ISO 27001 Annex A.7</h4>
                        <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          Ensures that employees receive appropriate security training and policy updates.
                        </p>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '12px' }}>
                      <CheckCircle style={{ color: 'var(--color-success)', flexShrink: 0 }} size={18} />
                      <div>
                        <h4 style={{ fontSize: '0.85rem', fontWeight: '600' }}>SOC 2 Trust Criteria</h4>
                        <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          Requires validation of security training completion for staff inside 90 days.
                        </p>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '12px' }}>
                      <AlertTriangle style={{ color: 'var(--color-warning)', flexShrink: 0 }} size={18} />
                      <div>
                        <h4 style={{ fontSize: '0.85rem', fontWeight: '600' }}>GDPR Article 39</h4>
                        <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          Demands continuous awareness training regarding data protection and customer PII handling.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* MODAL 1: Employee Detailed Profile Audit */}
      {selectedEmployeeProfile && (
        <div className="modal-overlay" onClick={() => setSelectedEmployeeProfile(null)}>
          <div className="modal-content animate-slide-up" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setSelectedEmployeeProfile(null)}>
              <XCircle />
            </button>
            <h3 className="modal-title">Compliance Audit File</h3>
            <div style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '16px', marginBottom: '20px' }}>
              <h2 style={{ fontSize: '1.5rem', fontWeight: '700' }}>{selectedEmployeeProfile.name}</h2>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                {selectedEmployeeProfile.email} • {selectedEmployeeProfile.department} department
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div>
                <span className="form-label">Employee Risk Grade:</span>
                <div>{getRiskBadge(selectedEmployeeProfile.riskScore)}</div>
              </div>

              <div>
                <span className="form-label">Training Module Standing:</span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
                  {trainings.map(t => {
                    const comp = selectedEmployeeProfile.completedTrainings.includes(t.id);
                    return (
                      <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', background: 'rgba(255,255,255,0.02)', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                        {comp ? <CheckCircle size={14} style={{ color: 'var(--color-success)' }} /> : <XCircle size={14} style={{ color: 'var(--color-danger)' }} />}
                        <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>{t.title}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="form-label">Phishing Simulation History:</span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {selectedEmployeeProfile.phishingHistory.length === 0 ? (
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>No simulations recorded for this employee.</div>
                  ) : (
                    selectedEmployeeProfile.phishingHistory.map((h, i) => {
                      const campaign = campaigns.find(c => c.id === h.campaignId) || { name: `Campaign (${h.campaignId})` };
                      return (
                        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', background: 'rgba(255,255,255,0.01)', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                          <span>{campaign.name}</span>
                          <span className={`badge ${h.status === 'reported' ? 'badge-success' : h.status === 'clicked' ? 'badge-danger' : 'badge-neutral'}`}>
                            {h.status.toUpperCase()}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div>
                <span className="form-label">Policy Acknowledgements:</span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {policies.map(p => {
                    const ack = selectedEmployeeProfile.acknowledgedPolicies.includes(p.id);
                    return (
                      <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem' }}>
                        <span>{p.title}</span>
                        <span style={{ color: ack ? 'var(--color-success)' : 'var(--color-danger)', fontWeight: '600' }}>
                          {ack ? 'Acknowledged' : 'Pending'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Interactive Training Academy Lesson & Quiz */}
      {activeQuizTraining && (
        <div className="modal-overlay">
          <div className="modal-content animate-slide-up" style={{ maxWidth: '650px' }}>
            <button className="modal-close" onClick={() => setActiveQuizTraining(null)}>
              <XCircle />
            </button>

            <div className="wizard-header">
              <span style={{ textTransform: 'uppercase', fontSize: '0.7rem', color: 'var(--color-purple)', fontWeight: '700', letterSpacing: '0.05em' }}>
                Training Portal
              </span>
              <h3 style={{ fontSize: '1.25rem', fontWeight: '700', marginTop: '4px' }}>
                {activeQuizTraining.title}
              </h3>
            </div>

            {/* Slide Index 0: Learning Materials */}
            {quizSlideIndex === 0 && (
              <div>
                <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: '1.6', marginBottom: '24px' }}>
                  <p style={{ marginBottom: '16px' }}>
                    {activeQuizTraining.description}
                  </p>
                  <p style={{ padding: '16px', background: 'rgba(255,255,255,0.02)', borderLeft: '3px solid var(--color-purple)', borderRadius: '0 8px 8px 0', fontSize: '0.85rem' }}>
                    <strong>Key Lesson Takeaway:</strong> Security is a shared core responsibility. Attackers exploit psychological triggers like urgency, fear, authority, and curiosity to gain digital network access. Before clicking or typing credentials, always check the source URL and sender domains.
                  </p>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                  <button className="btn btn-secondary" onClick={() => setActiveQuizTraining(null)}>
                    Cancel
                  </button>
                  <button className="btn btn-primary" style={{ background: 'var(--color-purple)' }} onClick={() => setQuizSlideIndex(1)}>
                    Proceed to Quiz
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}

            {/* Slide Index 1: Multiple Choice Quiz Questions */}
            {quizSlideIndex === 1 && (
              <div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                  {activeQuizTraining.questions.map((q, qIdx) => (
                    <div key={qIdx} style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)', padding: '20px', borderRadius: '8px' }}>
                      <p style={{ fontWeight: '600', fontSize: '0.95rem', marginBottom: '12px' }}>
                        {qIdx + 1}. {q.question}
                      </p>
                      <div className="quiz-options">
                        {q.options.map((opt, optIdx) => {
                          let optClass = 'quiz-option-btn';
                          const isSelected = quizAnswers[qIdx] === optIdx;

                          if (quizResult === 'success' || quizResult === 'fail') {
                            if (optIdx === q.answerIndex) {
                              optClass += ' correct';
                            } else if (isSelected) {
                              optClass += ' incorrect';
                            }
                          } else if (isSelected) {
                            optClass += ' selected';
                          }

                          return (
                            <button
                              key={optIdx}
                              className={optClass}
                              disabled={quizResult !== null}
                              onClick={() => {
                                setQuizAnswers(prev => ({ ...prev, [qIdx]: optIdx }));
                              }}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Quiz Result Alerts */}
                {quizResult === 'success' && (
                  <div style={{ background: 'var(--color-success-glow)', color: 'var(--color-success)', border: '1px solid rgba(16, 185, 129, 0.2)', padding: '16px', borderRadius: '8px', marginTop: '20px', display: 'flex', gap: '12px', alignItems: 'center' }}>
                    <CheckCircle />
                    <div>
                      <h4 style={{ fontSize: '0.9rem', fontWeight: '700' }}>Congratulations! Quiz Passed.</h4>
                      <p style={{ fontSize: '0.8rem', marginTop: '2px' }}>
                        This compliance record is registered for <strong>{selectedUser?.name}</strong>. Their risk score has decreased.
                      </p>
                    </div>
                  </div>
                )}

                {quizResult === 'fail' && (
                  <div style={{ background: 'var(--color-danger-glow)', color: 'var(--color-danger)', border: '1px solid rgba(239, 68, 68, 0.2)', padding: '16px', borderRadius: '8px', marginTop: '20px', display: 'flex', gap: '12px', alignItems: 'center' }}>
                    <XCircle />
                    <div>
                      <h4 style={{ fontSize: '0.9rem', fontWeight: '700' }}>Incorrect Answers Detected.</h4>
                      <p style={{ fontSize: '0.8rem', marginTop: '2px' }}>
                        Please review the learning material and adjust your response answers.
                      </p>
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '28px', borderTop: '1px solid var(--border-color)', paddingTop: '20px' }}>
                  <button className="btn btn-secondary" onClick={() => setQuizSlideIndex(0)}>
                    <ChevronLeft size={16} />
                    Back to Lesson
                  </button>

                  <div style={{ display: 'flex', gap: '12px' }}>
                    {quizResult === null ? (
                      <button
                        className="btn btn-primary"
                        style={{ background: 'var(--color-purple)' }}
                        onClick={handleCheckQuiz}
                      >
                        Submit Answers
                      </button>
                    ) : (
                      <button
                        className="btn btn-primary"
                        onClick={() => {
                          setActiveQuizTraining(null);
                        }}
                      >
                        Close Module
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL 3: Launch Phishing Simulation Wizard */}
      {showLaunchCampaignModal && (
        <div className="modal-overlay" onClick={() => setShowLaunchCampaignModal(false)}>
          <div className="modal-content animate-slide-up" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowLaunchCampaignModal(false)}>
              <XCircle />
            </button>

            <div className="wizard-header">
              <span style={{ textTransform: 'uppercase', fontSize: '0.7rem', color: 'var(--color-danger)', fontWeight: '700', letterSpacing: '0.05em' }}>
                Phishing Simulation Wizard
              </span>
              <h3 style={{ fontSize: '1.25rem', fontWeight: '700', marginTop: '4px' }}>
                Launch New Mock Campaign
              </h3>
            </div>

            <form onSubmit={handleLaunchCampaign}>
              <div className="form-group">
                <label className="form-label">Campaign Name / Identifier</label>
                <input
                  type="text"
                  className="form-input"
                  required
                  placeholder="e.g. Q3 HR Benefit Program Notice"
                  value={campaignName}
                  onChange={(e) => setCampaignName(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Select Phishing Attack Vector Template</label>
                <select
                  className="form-select"
                  value={campaignTemplate}
                  onChange={(e) => setCampaignTemplate(e.target.value)}
                >
                  <option value="IT Helpdesk: Office 365 Password Reset Required">
                    IT Helpdesk: Office 365 Password Reset Required
                  </option>
                  <option value="CEO: Urgent Confidential Wire Transfer Demand">
                    CEO: Urgent Confidential Wire Transfer Demand
                  </option>
                  <option value="HR: Annual Bonus Plan & Performance Appraisal Changes">
                    HR: Annual Bonus Plan & Performance Appraisal Changes
                  </option>
                  <option value="Logistics: Package Shipment Delivery Failure Notice">
                    Logistics: Package Shipment Delivery Failure Notice
                  </option>
                </select>
              </div>

              <div style={{ background: 'rgba(239, 68, 68, 0.05)', border: '1px solid rgba(239, 68, 68, 0.15)', padding: '16px', borderRadius: '8px', marginBottom: '24px' }}>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                  <strong>Note:</strong> Dispatched messages will target <strong>all {employees.length}</strong> employees. The click and report reactions are computed based on the target employee's current risk score. High-risk employees are more likely to fail.
                </p>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowLaunchCampaignModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ background: 'var(--color-danger)' }}
                >
                  Dispatch Campaign
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
