/*
 * All website content lives here. Edit this file to update personal
 * information, experiences, projects and contact details — no other file
 * needs to change.
 *
 * Bracketed values like "[Full Name]" are placeholders. The experiences and
 * projects below are fictional samples used to evaluate the layout.
 *
 * Links: use { label, href }. href "#" marks a placeholder that goes nowhere.
 */
window.SITE = {
  // Shown in the top-left corner (the navigation toggle) and the tab title.
  name: 'Jayden Lee',

  profile: {
    fullName: '[Full Name]',
    headline: '[Professional or Academic Headline]',
    organization: '[University / Organization]',
    field: '[Field of Study]',
    location: '[Location]',
    about: '[A brief introduction describing my background, interests, and current professional or academic focus.]',
    interests: ['[Professional Interest 1]', '[Professional Interest 2]', '[Academic Interest 1]', '[Academic Interest 2]'],
    links: [
      { label: '[LinkedIn]', href: '#' },
      { label: '[GitHub]', href: '#' },
      { label: '[Resume]', href: '#' }
    ]
  },

  // The place each page's background shows (caption, bottom-left).
  places: {
    home: 'Alpine Valley',
    experiences: 'Bruges, Belgium',
    projects: 'Crater Lake',
    contact: 'Matterhorn, Zermatt'
  },

  // Optional line shown under the Experiences / Projects headings.
  sampleNote: 'Sample entries for layout purposes only.',

  // Listed in this order. `id` becomes the URL: #experiences/<id>
  experiences: [
    {
      id: 'northfield-analytics',
      organization: 'Northfield Analytics',
      role: 'Data Science Intern',
      location: 'Boston, MA',
      dates: 'Jun 2025 – Aug 2025',
      description: 'Worked with the product analytics team to improve reporting on customer retention. The team supported product managers across three product lines, and the internship focused on replacing ad-hoc analyses with repeatable reporting.',
      contributions: [
        'Built a weekly cohort analysis pipeline that replaced a set of manual spreadsheet reports.',
        'Presented findings on churn drivers to product managers and engineering leads.',
        'Documented data definitions for a shared internal metrics glossary.'
      ],
      skills: ['Python', 'SQL', 'Cohort analysis', 'Data visualization'],
      links: [{ label: 'Example write-up', href: '#' }]
    },
    {
      id: 'hci-lab',
      organization: 'Human–Computer Interaction Lab',
      role: 'Undergraduate Research Assistant',
      location: 'Pittsburgh, PA',
      dates: 'Jan 2025 – Present',
      description: 'Supporting a study on how students use digital tools to plan coursework. Responsibilities include recruiting participants, running semi-structured interviews, and coding qualitative data alongside graduate researchers.',
      contributions: [
        'Ran and transcribed more than twenty participant interviews.',
        'Helped develop and refine the qualitative coding scheme.',
        'Prepared summary figures for a lab meeting presentation.'
      ],
      skills: ['Qualitative research', 'Interview design', 'Thematic analysis'],
      links: []
    },
    {
      id: 'student-technology-association',
      organization: 'Student Technology Association',
      role: 'Vice President of Events',
      location: 'Pittsburgh, PA',
      dates: 'Sep 2024 – Present',
      description: 'Organize workshops and speaker events for a student organization of roughly 200 members.',
      contributions: [
        'Coordinate a calendar of roughly ten events per semester.',
        'Manage outreach to alumni speakers and partner organizations.'
      ],
      skills: ['Event planning', 'Communication'],
      links: [{ label: 'Organization website', href: '#' }]
    },
    {
      id: 'riverside-software',
      organization: 'Riverside Software Co.',
      role: 'Software Engineering Intern',
      location: 'Remote',
      dates: 'May 2024 – Aug 2024',
      description: 'Contributed to the internal tools team responsible for deployment dashboards used across several engineering groups.',
      contributions: [
        'Implemented filtering and search for a deployment history view.',
        'Wrote integration tests that reduced regressions in the release process.',
        'Participated in code review and weekly planning with a team of six engineers.',
        'Paired with a senior engineer on migrating a legacy service to a newer API.'
      ],
      skills: ['TypeScript', 'React', 'Testing', 'Code review'],
      links: []
    },
    {
      id: 'writing-center',
      organization: 'University Writing Center',
      role: 'Peer Tutor',
      location: 'Pittsburgh, PA',
      dates: 'Sep 2023 – May 2024',
      description: 'Held one-on-one sessions helping students structure technical reports and research papers.',
      contributions: [],
      skills: ['Technical writing', 'Tutoring'],
      links: []
    },
    {
      id: 'lakeside-community-center',
      organization: 'Lakeside Community Center',
      role: 'Volunteer Coding Instructor',
      location: 'Seattle, WA',
      dates: 'Jun 2023 – Aug 2023',
      description: 'Taught introductory programming to middle school students in a summer program, developing short weekly lessons and small group projects.',
      contributions: [
        'Designed eight weekly lessons introducing loops, conditionals and functions.',
        'Guided small groups through building simple browser games.'
      ],
      skills: ['Teaching', 'Curriculum design', 'JavaScript'],
      links: []
    },
    {
      id: 'statistics-ta',
      organization: 'Department of Statistics',
      role: 'Teaching Assistant, Introductory Statistics',
      location: 'Pittsburgh, PA',
      dates: 'Jan 2023 – May 2023',
      description: 'Led weekly recitations, held office hours, and graded assignments for a course of about 120 students.',
      contributions: [
        'Prepared recitation worksheets on probability and hypothesis testing.',
        'Held two office hours sessions per week.'
      ],
      skills: ['Statistics', 'R', 'Teaching'],
      links: []
    }
  ],

  projects: [
    {
      name: 'Transit Delay Explorer',
      category: 'Data Analysis',
      technologies: ['Python', 'pandas', 'SQL'],
      date: 'Fall 2025',
      description: 'An exploratory analysis of public bus delay data, looking at how weather and time of day relate to late arrivals. Includes a short written report summarizing the findings.',
      points: [],
      links: [{ label: 'Repository', href: '#' }, { label: 'Demo', href: '#' }]
    },
    {
      name: 'Study Planner',
      category: 'Web Application',
      technologies: ['TypeScript', 'React'],
      date: 'Spring 2025',
      description: 'A small web app for organizing assignments and deadlines by course.',
      points: [],
      links: [{ label: 'Repository', href: '#' }]
    },
    {
      name: 'Reading Habits Survey',
      category: 'Academic Research',
      technologies: ['Survey Design', 'R'],
      date: 'Jan 2025 – Apr 2025',
      description: 'A course project investigating how undergraduate students choose what to read outside of class. Designed the survey instrument, collected responses from about 150 participants, and ran descriptive and regression analyses.',
      points: [
        'Wrote the study protocol and consent materials.',
        'Produced a final paper and a short class presentation.'
      ],
      links: []
    },
    {
      name: 'Command-Line Budget Tracker',
      category: 'Personal Tool',
      technologies: ['Go'],
      date: 'Summer 2024',
      description: 'A terminal utility for logging expenses and generating monthly summaries from CSV files.',
      points: [],
      links: [{ label: 'Repository', href: '#' }]
    },
    {
      name: 'Image Classifier Comparison',
      category: 'Machine Learning',
      technologies: ['Python', 'PyTorch'],
      date: 'Spring 2024',
      description: 'Compared several small convolutional network architectures on a public image dataset, focusing on the trade-off between accuracy and training time.',
      points: [],
      links: [{ label: 'Repository', href: '#' }, { label: 'Demo', href: '#' }]
    },
    {
      name: 'Campus Events Bot',
      category: 'Automation',
      technologies: ['JavaScript', 'Node.js'],
      date: 'Fall 2023',
      description: 'A chat bot that posts a daily digest of upcoming campus events to a student group channel.',
      points: [],
      links: []
    }
  ],

  contact: [
    { label: 'Email', value: '[email@example.com]', href: '#' },
    { label: 'LinkedIn', value: '[linkedin.com/in/username]', href: '#' },
    { label: 'GitHub', value: '[github.com/username]', href: '#' },
    { label: 'Other', value: '[Additional Link]', href: '#' }
  ]
};
