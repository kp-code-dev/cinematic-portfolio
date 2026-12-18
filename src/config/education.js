const BASE = `${import.meta.env.BASE_URL}assets/education`;

export const educationPhases = [
  {
    id: 'bca-foundation',
    phaseNumber: '01',
    phaseTitle: 'THE FOUNDATION',
    degree: 'Bachelor of Computer Applications (BCA)',
    university: 'Gokul Global University',
    college: '',
    location: 'Sidhpur, Gujarat, India',
    startYear: '',
    endYear: '',
    status: '',
    semester: '',
    description:
      'The foundation of my journey into computer applications, programming and software development.',
    learningAreas: [
      'Programming fundamentals',
      'Web development',
      'Database systems',
      'Computer fundamentals',
      'Software development',
    ],
    semesters: [],
    academicProjectIds: [],
    achievements: [],
    assets: {
      logo: `${BASE}/gokul-global-university/logo.svg`,
      campus: `${BASE}/gokul-global-university/campus.webp`,
    },
    websiteUrl: '',
  },
  {
    id: 'mca-evolution',
    phaseNumber: '02',
    phaseTitle: 'THE EVOLUTION',
    degree: 'Master of Computer Applications (MCA)',
    university: 'Silver Oak University',
    college: 'Silver Oak College of Computer Application',
    location: 'Ahmedabad, Gujarat, India',
    startYear: '',
    endYear: '',
    status: 'Currently pursuing',
    semester: 'Semester 1',
    description:
      'Expanding my technical knowledge through advanced computer applications, software development, database systems and computer networking.',
    learningAreas: [],
    semesters: [
      {
        semester: 'Semester 1',
        subjects: [
          { name: 'Foundation of Mathematics', code: 'MDC5001C' },
          { name: 'Core Java', code: 'CAM5001C' },
          { name: 'Computer Network', code: 'CAM5021C' },
          { name: 'Database Management System', code: 'CAM5011C' },
        ],
      },
    ],
    academicProjectIds: ['student-management-system'],
    achievements: [],
    assets: {
      logo: `${BASE}/silver-oak-university/logo.svg`,
      campus: `${BASE}/silver-oak-university/campus.webp`,
    },
    websiteUrl: '',
  },
];

export const educationClosing = {
  phaseNumber: '03',
  phaseTitle: 'THE NEXT CHAPTER',
  heading: 'TO BE CONTINUED...',
  description: 'The journey of learning never ends.',
};
