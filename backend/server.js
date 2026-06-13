const express = require('express');
const cors = require('cors');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Helper function to recalculate employee risk score
function recalculateRiskScore(employee, dbData) {
  let score = 50; // Base risk score

  // 1. Training completion effect: -12 points per completed training
  const completedCount = employee.completedTrainings.length;
  score -= completedCount * 12;

  // 2. Phishing history effect
  employee.phishingHistory.forEach(h => {
    if (h.status === 'clicked') {
      score += 25; // Significant penalty for clicking
    } else if (h.status === 'reported') {
      score -= 10; // Bonus for reporting
    }
    // 'ignored' or 'sent' has no change
  });

  // 3. Policy acknowledgement effect: +5 points for each unsigned policy
  const totalPolicies = dbData.policies.length;
  const signedCount = employee.acknowledgedPolicies.length;
  const unsignedCount = Math.max(0, totalPolicies - signedCount);
  score += unsignedCount * 5;

  // Clamp risk score between 0 and 100
  employee.riskScore = Math.max(0, Math.min(100, Math.round(score)));
}

// 1. Get statistics and aggregates
app.get('/api/stats', (req, res) => {
  const data = db.readData();
  const { employees, trainings, campaigns, policies } = data;

  if (employees.length === 0) {
    return res.json({
      overallCompliance: 0,
      phishingClickRate: 0,
      phishingReportRate: 0,
      trainingCompletionRate: 0,
      policyAcknowledgementRate: 0,
      riskDistribution: { low: 0, medium: 0, high: 0 }
    });
  }

  // Calculate training completion rate
  // Total potential completions = employees * total training modules
  const totalPotentialTrainings = employees.length * trainings.length;
  const actualCompletedTrainings = employees.reduce((sum, emp) => sum + emp.completedTrainings.length, 0);
  const trainingCompletionRate = totalPotentialTrainings > 0
    ? Math.round((actualCompletedTrainings / totalPotentialTrainings) * 100)
    : 0;

  // Calculate phishing statistics across all campaigns
  let totalSent = 0;
  let totalClicked = 0;
  let totalReported = 0;
  campaigns.forEach(c => {
    totalSent += c.sentCount || 0;
    totalClicked += c.clickCount || 0;
    totalReported += c.reportCount || 0;
  });

  const phishingClickRate = totalSent > 0 ? Math.round((totalClicked / totalSent) * 1000) / 10 : 0;
  const phishingReportRate = totalSent > 0 ? Math.round((totalReported / totalSent) * 1000) / 10 : 0;

  // Calculate policy acknowledgement rate
  const totalPotentialPolicies = employees.length * policies.length;
  const actualSignedPolicies = employees.reduce((sum, emp) => sum + emp.acknowledgedPolicies.length, 0);
  const policyAcknowledgementRate = totalPotentialPolicies > 0
    ? Math.round((actualSignedPolicies / totalPotentialPolicies) * 100)
    : 0;

  // Calculate overall compliance score:
  // Weighted average: 40% training progress, 35% phishing avoidance (100 - click rate), 25% policy sign-off
  const phishingAvoidance = 100 - Math.min(100, phishingClickRate);
  const overallCompliance = Math.round(
    (trainingCompletionRate * 0.4) +
    (phishingAvoidance * 0.35) +
    (policyAcknowledgementRate * 0.25)
  );

  // Risk distribution
  let low = 0, medium = 0, high = 0;
  employees.forEach(emp => {
    if (emp.riskScore <= 30) low++;
    else if (emp.riskScore <= 70) medium++;
    else high++;
  });

  // Calculate monthly stats trend (simulated for last 5 months)
  const trends = [
    { month: 'Jan', compliance: 65, clickRate: 14.5, reportRate: 28 },
    { month: 'Feb', compliance: 68, clickRate: 12.0, reportRate: 32 },
    { month: 'Mar', compliance: 72, clickRate: 9.8, reportRate: 41 },
    { month: 'Apr', compliance: 75, clickRate: 7.2, reportRate: 48 },
    { month: 'May', compliance: overallCompliance, clickRate: phishingClickRate, reportRate: phishingReportRate }
  ];

  res.json({
    overallCompliance,
    phishingClickRate,
    phishingReportRate,
    trainingCompletionRate,
    policyAcknowledgementRate,
    riskDistribution: { low, medium, high },
    trends
  });
});

// 2. Get all employees with filtering
app.get('/api/employees', (req, res) => {
  const data = db.readData();
  let result = [...data.employees];

  // Search filter
  const search = req.query.search;
  if (search) {
    const q = search.toLowerCase();
    result = result.filter(emp =>
      emp.name.toLowerCase().includes(q) ||
      emp.email.toLowerCase().includes(q) ||
      emp.department.toLowerCase().includes(q)
    );
  }

  // Department filter
  const department = req.query.department;
  if (department && department !== 'All') {
    result = result.filter(emp => emp.department === department);
  }

  res.json(result);
});

// 3. Get all training modules
app.get('/api/trainings', (req, res) => {
  const data = db.readData();
  res.json(data.trainings);
});

// Complete training module
app.post('/api/trainings/complete', (req, res) => {
  const { employeeId, trainingId } = req.body;
  if (!employeeId || !trainingId) {
    return res.status(400).json({ error: 'Missing employeeId or trainingId' });
  }

  const data = db.readData();
  const employee = data.employees.find(emp => emp.id === employeeId);
  const training = data.trainings.find(t => t.id === trainingId);

  if (!employee || !training) {
    return res.status(404).json({ error: 'Employee or training module not found' });
  }

  // Avoid duplicates
  if (!employee.completedTrainings.includes(trainingId)) {
    employee.completedTrainings.push(trainingId);
    recalculateRiskScore(employee, data);
    db.writeData(data);
  }

  res.json({ success: true, employee });
});

// 4. Get phishing campaigns
app.get('/api/campaigns', (req, res) => {
  const data = db.readData();
  res.json(data.campaigns);
});

// Launch custom phishing campaign (simulated metrics generator)
app.post('/api/campaigns', (req, res) => {
  const { name, template } = req.body;
  if (!name || !template) {
    return res.status(400).json({ error: 'Missing campaign name or email template' });
  }

  const data = db.readData();
  const newCampaignId = `camp-${data.campaigns.length + 1}`;
  
  // Set all employees as targets
  const targetEmployees = data.employees;
  let clickCount = 0;
  let reportCount = 0;
  const recipientStats = {};

  targetEmployees.forEach(emp => {
    let outcome = 'ignored';
    const roll = Math.random() * 100;
    
    // Outcome probability dependent on current employee riskScore
    if (emp.riskScore > 75) {
      if (roll < 65) {
        outcome = 'clicked';
        clickCount++;
      } else if (roll < 85) {
        outcome = 'reported';
        reportCount++;
      }
    } else if (emp.riskScore < 30) {
      if (roll < 5) {
        outcome = 'clicked';
        clickCount++;
      } else if (roll < 85) {
        outcome = 'reported';
        reportCount++;
      }
    } else {
      if (roll < 30) {
        outcome = 'clicked';
        clickCount++;
      } else if (roll < 70) {
        outcome = 'reported';
        reportCount++;
      }
    }

    recipientStats[emp.id] = outcome;
    
    // Add to employee's history log
    emp.phishingHistory.push({ campaignId: newCampaignId, status: outcome });
    recalculateRiskScore(emp, data);
  });

  const newCampaign = {
    id: newCampaignId,
    name,
    startDate: new Date().toISOString().split('T')[0],
    status: 'completed',
    template,
    sentCount: targetEmployees.length,
    clickCount,
    reportCount,
    recipientStats
  };

  data.campaigns.push(newCampaign);
  db.writeData(data);

  res.json(newCampaign);
});

// 5. Get all security policies
app.get('/api/policies', (req, res) => {
  const data = db.readData();
  res.json(data.policies);
});

// Acknowledge/sign a security policy
app.post('/api/policies/acknowledge', (req, res) => {
  const { employeeId, policyId } = req.body;
  if (!employeeId || !policyId) {
    return res.status(400).json({ error: 'Missing employeeId or policyId' });
  }

  const data = db.readData();
  const employee = data.employees.find(emp => emp.id === employeeId);
  const policy = data.policies.find(p => p.id === policyId);

  if (!employee || !policy) {
    return res.status(404).json({ error: 'Employee or policy not found' });
  }

  // Acknowledge the policy on both sides
  if (!employee.acknowledgedPolicies.includes(policyId)) {
    employee.acknowledgedPolicies.push(policyId);
  }
  if (!policy.acknowledgements.includes(employeeId)) {
    policy.acknowledgements.push(employeeId);
  }

  recalculateRiskScore(employee, data);
  db.writeData(data);

  res.json({ success: true, policy, employee });
});

// Reset endpoint to recover original state
app.post('/api/reset', (req, res) => {
  const defaultData = {
    employees: [
      {
        id: "emp-1",
        name: "Sarah Connor",
        email: "sconnor@cyberdyne.org",
        department: "Engineering",
        riskScore: 18,
        completedTrainings: ["train-1", "train-2"],
        phishingHistory: [
          { "campaignId": "camp-1", "status": "reported" },
          { "campaignId": "camp-2", "status": "reported" }
        ],
        acknowledgedPolicies: ["pol-1", "pol-2"]
      },
      {
        id: "emp-2",
        name: "John Connor",
        email: "jconnor@cyberdyne.org",
        department: "Operations",
        riskScore: 75,
        completedTrainings: ["train-1"],
        phishingHistory: [
          { "campaignId": "camp-1", "status": "clicked" },
          { "campaignId": "camp-2", "status": "ignored" }
        ],
        acknowledgedPolicies: ["pol-1"]
      },
      {
        id: "emp-3",
        name: "Miles Dyson",
        email: "mdyson@cyberdyne.org",
        department: "R&D",
        riskScore: 28,
        completedTrainings: ["train-1", "train-2", "train-3"],
        phishingHistory: [
          { "campaignId": "camp-1", "status": "reported" },
          { "campaignId": "camp-2", "status": "reported" }
        ],
        acknowledgedPolicies: ["pol-1", "pol-2", "pol-3"]
      },
      {
        id: "emp-4",
        name: "Marcus Wright",
        email: "mwright@cyberdyne.org",
        department: "Security",
        riskScore: 12,
        completedTrainings: ["train-1", "train-2", "train-3", "train-4"],
        phishingHistory: [
          { "campaignId": "camp-1", "status": "reported" },
          { "campaignId": "camp-2", "status": "reported" }
        ],
        acknowledgedPolicies: ["pol-1", "pol-2", "pol-3"]
      },
      {
        id: "emp-5",
        name: "T-800",
        email: "t800@cyberdyne.org",
        department: "Operations",
        riskScore: 92,
        completedTrainings: [],
        phishingHistory: [
          { "campaignId": "camp-1", "status": "clicked" },
          { "campaignId": "camp-2", "status": "clicked" }
        ],
        acknowledgedPolicies: []
      },
      {
        id: "emp-6",
        name: "Kate Brewster",
        email: "kbrewster@cyberdyne.org",
        department: "Marketing",
        riskScore: 45,
        completedTrainings: ["train-1"],
        phishingHistory: [
          { "campaignId": "camp-1", "status": "ignored" },
          { "campaignId": "camp-2", "status": "reported" }
        ],
        acknowledgedPolicies: ["pol-1"]
      },
      {
        id: "emp-7",
        name: "Peter Silberman",
        email: "psilberman@cyberdyne.org",
        department: "HR",
        riskScore: 62,
        completedTrainings: ["train-2"],
        phishingHistory: [
          { "campaignId": "camp-1", "status": "clicked" },
          { "campaignId": "camp-2", "status": "ignored" }
        ],
        acknowledgedPolicies: ["pol-1", "pol-2"]
      }
    ],
    trainings: [
      {
        id: "train-1",
        title: "Phishing Fundamentals",
        description: "Learn how to spot common phishing attempts, verify email senders, and check suspicious links before clicking them.",
        duration: "15 min",
        category: "Phishing",
        difficulty: "Beginner",
        questions: [
          {
            "question": "What is the best way to verify if an email claiming to be from your CEO is legitimate?",
            "options": [
              "Reply directly to the email and ask.",
              "Check the sender's full email address and verify through another trusted communication channel (like Slack or phone call).",
              "Trust it if it has the company logo in the header.",
              "Forward it to a colleague to see what they think."
            ],
            "answerIndex": 1
          },
          {
            "question": "If you hover over a hyperlink in an email and the URL shows a different website than the display text, what should you do?",
            "options": [
              "Click it anyway to check where it goes.",
              "Delete the email immediately.",
              "Ignore the difference, it's probably a redirect shortener.",
              "Report it as a potential phishing attempt and do not click."
            ],
            "answerIndex": 3
          }
        ]
      },
      {
        "id": "train-2",
        "title": "Password & MFA Best Practices",
        "description": "Understand password complexity criteria, the importance of password managers, and how Multi-Factor Authentication prevents unauthorized access.",
        "duration": "20 min",
        "category": "Identity",
        "difficulty": "Beginner",
        "questions": [
          {
            "question": "Which of the following describes the most secure password practice?",
            "options": [
              "Using a complex password like 'P@ssw0rd123!' across all your accounts.",
              "Changing your password to a new similar variant every 30 days.",
              "Using unique, random passphrases generated and saved inside a secure password manager.",
              "Writing passwords in a physical notebook locked in your desk."
            ],
            "answerIndex": 2
          },
          {
            "question": "An MFA prompt suddenly pops up on your phone, but you are not actively trying to log in. What should you do?",
            "options": [
              "Approve it because it might be a background syncing process.",
              "Deny the request immediately and report the suspicious login attempt to IT security.",
              "Ignore it and hope it goes away.",
              "Log into your account and change your password, but don't bother reporting it."
            ],
            "answerIndex": 1
          }
        ]
      },
      {
        "id": "train-3",
        "title": "Social Engineering & Vishing",
        "description": "Explore non-email attack surfaces, including voice calls (vishing), SMS messages (smishing), and physical tailgating techniques.",
        "duration": "25 min",
        "category": "Social Engineering",
        "difficulty": "Intermediate",
        "questions": [
          {
            "question": "An IT technician calls you out of the blue, claiming they need your password to install an urgent patch. What should you do?",
            "options": [
              "Give it to them quickly so they can secure your machine.",
              "Politely decline and verify their identity through the internal company directory or ticket system.",
              "Ask them to email you instead and send it there.",
              "Hang up immediately and ignore it."
            ],
            "answerIndex": 1
          }
        ]
      },
      {
        "id": "train-4",
        "title": "Data Protection & Privacy",
        "description": "Understand GDPR, CCPA, PII protection, secure storage practices, and safe handling of sensitive customer metrics.",
        "duration": "30 min",
        "category": "Compliance",
        "difficulty": "Advanced",
        "questions": [
          {
            "question": "Which of the following constitutes Personally Identifiable Information (PII)?",
            "options": [
              "Company IP addresses only.",
              "A dataset containing names, emails, and physical addresses of customers.",
              "Anonymized usage analytics containing no identifiers.",
              "General financial projections for the upcoming fiscal quarter."
            ],
            "answerIndex": 1
          }
        ]
      }
    ],
    "campaigns": [
      {
        "id": "camp-1",
        "name": "Q1 Urgent CEO Impersonation",
        "startDate": "2026-02-15",
        "status": "completed",
        "template": "CEO Urgent Wire Transfer Demand",
        "sentCount": 7,
        "clickCount": 3,
        "reportCount": 3,
        "recipientStats": {
          "emp-1": "reported",
          "emp-2": "clicked",
          "emp-3": "reported",
          "emp-4": "reported",
          "emp-5": "clicked",
          "emp-6": "ignored",
          "emp-7": "clicked"
        }
      },
      {
        "id": "camp-2",
        "name": "Spring IT Service Desk Portal",
        "startDate": "2026-05-10",
        "status": "completed",
        "template": "IT Helpdesk: Office 365 Password Reset Required",
        "sentCount": 7,
        "clickCount": 1,
        "reportCount": 4,
        "recipientStats": {
          "emp-1": "reported",
          "emp-2": "ignored",
          "emp-3": "reported",
          "emp-4": "reported",
          "emp-5": "clicked",
          "emp-6": "reported",
          "emp-7": "ignored"
        }
      }
    ],
    "policies": [
      {
        "id": "pol-1",
        "title": "Acceptable Use Policy (AUP)",
        "content": "This policy defines the acceptable use of Cyberdyne Systems' information systems, computers, and network infrastructure. All staff members are responsible for utilizing these resources in a professional, ethical, and lawful manner. Prohibited activities include downloading unlicensed software, bypassing security controls, or exposing internal code assets publicly.",
        "version": "2.4",
        "effectiveDate": "2026-01-01",
        "acknowledgements": ["emp-1", "emp-2", "emp-3", "emp-4", "emp-6", "emp-7"]
      },
      {
        "id": "pol-2",
        "title": "Remote Work Security Protocol",
        "content": "When working remotely, all employees must connect via the authorized enterprise VPN. Multi-Factor Authentication must remain active at all times. Physical machines should never be left unlocked when unattended, and public Wi-Fi networks must only be accessed through an encrypted tunnel.",
        "version": "1.1",
        "effectiveDate": "2026-03-15",
        "acknowledgements": ["emp-1", "emp-3", "emp-4", "emp-7"]
      },
      {
        "id": "pol-3",
        "title": "Incident Response & Data Breach Reporting",
        "content": "In the event of a suspected security incident, cyberattack, or unauthorized data exposure, employees are required to notify the Security Operations Center (SOC) immediately within 1 hour. Do not attempt to investigate, reboot, or clean the affected machine on your own unless instructed to do so.",
        "version": "3.0",
        "effectiveDate": "2026-05-01",
        "acknowledgements": ["emp-3", "emp-4"]
      }
    ]
  };

  db.writeData(defaultData);
  res.json({ success: true, message: 'Database reset to default settings.' });
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
