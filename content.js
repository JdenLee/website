/*
 * All website content lives here. Edit this file to update personal
 * information, experiences, projects and contact details — no other file
 * needs to change. (Tip: editor.html edits this file visually.)
 *
 * Bracketed values like "[Full Name]" are placeholders.
 *
 * Links: use { label, href }. href "#" marks a placeholder that goes nowhere.
 */
window.SITE = {
  // Shown in the top-left corner (the navigation toggle) and the tab title.
  name: 'Jayden Lee',

  profile: {
    fullName: 'Jayden Lee',
    headline: 'Student',
    organization: 'Carnegie Mellon University',
    field: 'IS / Statistics & ML',
    location: 'Pittsburgh, PA',
    about: '[A brief introduction describing my background, interests, and current professional or academic focus.]    ',
    interests: ['Data science', 'Machine Learning', 'Product Management', 'Plants'],
    links: [
      { label: '[LinkedIn]', href: 'https://www.linkedin.com/in/jayden-s-lee/' },
      { label: '[GitHub]', href: 'https://github.com/JdenLee' },
      { label: '[Resume]', href: '#' }
    ]
  },

  // The place each page's background shows (caption, bottom-left).
  places: {
    home: 'Wengen, Alps',
    experiences: 'Bruges, Belgium',
    projects: 'Crater Lake, OR',
    contact: 'Matterhorn, Zermatt'
  },

  // Optional line shown under the Experiences / Projects headings.
  sampleNote: '',

  // Listed in this order. `id` becomes the URL: #experiences/<id>
  experiences: [
    {
      id: 'teaching-assistant',
      organization: 'Carnegie Mellon University ',
      role: '67-250 Teaching Assistant',
      location: 'Pittsburgh, PA',
      dates: 'Incoming Spring 2027',
      description: 'Incoming',
      contributions: ['Incoming'],
      skills: ['Python', 'SQL', 'Web design', 'User story'],
      links: [
        { label: 'Example write-up', href: '#' }
      ]
    },
    {
      id: 'cmu-btg',
      organization: 'Business Technology Group',
      role: 'Data Scientist',
      location: 'Pittsburgh, PA',
      dates: 'Aug 2026 – Present',
      description: '',
      contributions: [
        'Built a listing recommendation model for CMUsed, a CMU student marketplace with 1,868 users and 883 listings',
        'Engineered features from Firebase listing and user activity data with SQL and Python (pandas, scikit-learn)',
        'Integrating rankings via REST API to raise 49% sell-through and reach the 91% of users who never message'
      ],
      skills: ['Data Science', 'Python', 'Collaboration', 'Project management'],
      links: []
    },
    {
      id: 'emerging-leaders',
      organization: 'Emerging Leaders',
      role: 'Program Mentor',
      location: 'Pittsburgh, PA',
      dates: 'Jan 2026 – Present',
      description: '',
      contributions: [
        'Moved a student delivery service into development at CMU Dining as data lead on a 6-person team’s pitch',
        'Quantified 75% student demand for campus delivery by analyzing 200 survey responses in SQL, R, and Python',
        'Selected from top 4% of applicants to mentor 9 first-years in delivering a project with a partner organization'
      ],
      skills: ['Leadership', 'Partnership facilitation', 'Project pitching'],
      links: [
        { label: 'Emerging Leaders', href: 'https://www.cmu.edu/student-affairs/celd/leadership-development/emerging-leaders.html' }
      ]
    },
    {
      id: 'opplab-research',
      organization: 'CMU Opplab',
      role: 'Research Intern',
      location: 'Pittsburgh, PA',
      dates: 'Dec 2025 - Nov 2026',
      description: '',
      contributions: [
        'Automated cleaning of 200+ experiment sessions for a 3-person team with a Python (pandas) ETL pipeline',
        'Found a significant accuracy gap between AI-assisted and human-only decisions via SciPy hypothesis tests',
        'Built reusable Matplotlib reporting scripts the team used to track trend and variance across cohorts'
      ],
      skills: ['Research', 'Survey Design', 'Data Analytics'],
      links: []
    },
    {
      id: 'statistics-ta',
      organization: 'Multiple Cafes',
      role: 'Barista',
      location: 'Johns Creek, Georgia',
      dates: '2025-2026',
      description: 'Memorized a lot of bread names, learned the difference between a latte and a cappuccino, and how not to peel a lemon',
      contributions: [],
      skills: ['Espresso machine', 'Latte art', 'Customer serivice'],
      links: []
    }
  ],

  projects: [
    {
      name: 'Urban Sentinel',
      category: 'IBM Z Datathon 2nd Place',
      technologies: ['Python', 'pandas', 'SQL'],
      date: 'Oct 2026',
      description: '',
      points: [
        'Found about 50 more unsafe NYC facades per 500 inspections than the baseline, using XGBoost on 87K filings.',
        'Built the ML pipeline on IBM LinuxONE (z17, s390x), from data prep and training to a live FastAPI service.',
        'Cut live inference 2.9x (0.36 to 0.12 ms) by serving on IBM Telum II’s on-chip AI accelerator via Snap ML'
      ],
      links: [
        { label: 'Repository', href: 'https://github.com/JdenLee/Urban-Sentinel' },
        { label: 'Demo', href: 'https://urban-sentinel-bay.vercel.app/' }
      ]
    },
    {
      name: 'Student Early Warning System',
      category: 'ML Model',
      technologies: ['SQL', 'Python', 'scikit-learn', 'Streamlit'],
      date: 'Aug 2026',
      description: '',
      points: [
        'Flagged 81.9% of students who went on to fail or withdraw, using only their first 30 days of course activity',
        'Turned 10M+ online learning records into student-level risk signals with SQL and Python',
        'Built a Streamlit dashboard that lets advisors filter and prioritize at-risk students for early outreach'
      ],
      links: [
        { label: 'Repository', href: 'https://github.com/JdenLee/student-early-warning-system' }
      ]
    }
  ],

  contact: [
    { label: 'Email', value: 'jaydenlee.jsl@gmail.com', href: '#' },
    { label: 'Linkedin', value: 'linkedin.com/in/jayden-s-lee', href: 'https://www.linkedin.com/in/jayden-s-lee/' },
    { label: 'GitHub', value: 'github.com/JdenLee', href: 'https://github.com/JdenLee' },
    { label: 'Instagram', value: '@jdendl', href: 'https://www.instagram.com/jdendl/' }
  ]
};
