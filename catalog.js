/* SkillGate goal catalog. Anything not listed can be typed in as a custom goal. */
var SG_CATALOG = {
  exam: {
    label: 'Exam or test',
    blurb: 'Entrance exams, school boards, licensing and certification exams worldwide.',
    groups: {
      'India': ['JEE Main', 'JEE Advanced', 'NEET-UG', 'NEET-PG', 'INI-CET', 'FMGE', 'UPSC Civil Services Prelims', 'UPSC Civil Services Mains (GS & Essay)', 'UPSC CSAT', 'State PSC exams', 'CAT (MBA)', 'XAT', 'GATE Computer Science', 'GATE Electrical', 'GATE Mechanical', 'GATE Civil', 'GATE Electronics', 'CLAT', 'CUET-UG', 'SSC CGL', 'IBPS PO', 'SBI PO', 'RBI Grade B', 'NDA', 'CDS', 'CA Foundation', 'CA Intermediate', 'CA Final', 'CS Executive', 'UGC NET', 'CBSE Class 10 Boards', 'CBSE Class 12 Boards – PCM', 'CBSE Class 12 Boards – PCB', 'CBSE Class 12 Boards – Commerce', 'ICSE Class 10', 'ISC Class 12', 'Maharashtra HSC Boards', 'Tamil Nadu HSC Boards', 'UP Board Class 12', 'IOQM / Math Olympiad', 'NSEP / Physics Olympiad', 'NIFT entrance', 'NATA (Architecture)'],
      'China': ['Gaokao – Mathematics', 'Gaokao – Chinese', 'Gaokao – English', 'Gaokao – Physics', 'Gaokao – Chemistry', 'Gaokao – Biology', 'Zhongkao', 'Kaoyan (postgraduate entrance)', 'Guokao (national civil service)', 'CET-4', 'CET-6', 'HSK 1–6 (Chinese proficiency)', 'China CPA', 'China National Medical Licensing Exam'],
      'United States': ['SAT', 'PSAT/NMSQT', 'ACT', 'AP Calculus AB', 'AP Calculus BC', 'AP Statistics', 'AP Physics 1', 'AP Physics C', 'AP Chemistry', 'AP Biology', 'AP Computer Science A', 'AP Microeconomics', 'AP Macroeconomics', 'AP US History', 'AP English Language', 'GRE', 'GMAT', 'LSAT', 'MCAT', 'USMLE Step 1', 'USMLE Step 2 CK', 'USMLE Step 3', 'COMLEX Level 1', 'NCLEX-RN', 'PANCE (Physician Assistant)', 'NAPLEX (Pharmacy)', 'INBDE (Dental)', 'Bar Exam (MBE/UBE)', 'US CPA', 'Series 7', 'Series 63', 'Series 65', 'FE Exam (Engineering)', 'PE Exam', 'ASVAB'],
      'United Kingdom & Ireland': ['GCSE Maths', 'GCSE Sciences', 'A-Level Mathematics', 'A-Level Further Maths', 'A-Level Physics', 'A-Level Chemistry', 'A-Level Biology', 'A-Level Economics', 'UCAT', 'LNAT', 'TMUA', 'MAT (Oxford)', 'STEP (Cambridge)', 'PLAB 1', 'PLAB 2', 'MRCP Part 1', 'MRCS Part A', 'SQE1 (Solicitors)', 'ACCA', 'CIMA', 'ICAEW ACA', 'Leaving Certificate (Ireland)'],
      'Europe': ['IB Diploma', 'Abitur (Germany)', 'Baccalauréat (France)', 'Matura', 'Selectividad / PAU (Spain)', 'Esame di Stato (Italy)', 'Concours (French grandes écoles)'],
      'East Asia & Pacific': ['CSAT / Suneung (Korea)', 'TOPIK (Korean)', 'Common Test for University Admissions (Japan)', 'EJU (Japan)', 'JLPT N5–N1', 'Singapore A-Levels', 'HKDSE (Hong Kong)', 'Taiwan GSAT', 'ATAR – NSW HSC', 'ATAR – VCE', 'UCAT ANZ', 'AMC MCQ (Australia)', 'NZ NCEA'],
      'Middle East & Africa': ['DHA (Dubai Health Authority)', 'DOH / HAAD (Abu Dhabi)', 'SCFHS Saudi Licensing', 'Prometric medical exams', 'Qudurat (Saudi aptitude)', 'Tahsili', 'WAEC / WASSCE', 'JAMB UTME (Nigeria)', 'KCSE (Kenya)', 'Matric NSC (South Africa)', 'Egyptian Thanaweya Amma'],
      'Americas (other)': ['ENEM (Brazil)', 'Vestibular (Brazil)', 'MCCQE Part I (Canada)', 'NAC OSCE (Canada)', 'Canadian Securities Course', 'EXANI-II (Mexico)', 'ICFES Saber 11 (Colombia)', 'PAES (Chile)'],
      'Global certifications': ['IELTS Academic', 'IELTS General', 'TOEFL iBT', 'PTE Academic', 'Duolingo English Test', 'CFA Level I', 'CFA Level II', 'CFA Level III', 'FRM Part I', 'FRM Part II', 'CAIA', 'CMA (US)', 'CIA (Internal Auditor)', 'PMP', 'PRINCE2', 'Six Sigma Green Belt', 'AWS Cloud Practitioner', 'AWS Solutions Architect Associate', 'Azure AZ-900', 'Azure AZ-104', 'Google Cloud Associate Cloud Engineer', 'CompTIA A+', 'CompTIA Security+', 'CISSP', 'CEH', 'CCNA', 'CKA (Kubernetes)', 'Terraform Associate', 'Salesforce Administrator', 'Google Data Analytics', 'Tableau Desktop Specialist', 'International Math Olympiad', 'International Physics Olympiad', 'International Olympiad in Informatics']
    }
  },
  job: {
    label: 'Job interview',
    blurb: 'Role-specific interview prep: technical questions, cases, and behavioural rounds.',
    groups: {
      'Technology': ['Software Engineer (big tech coding interviews)', 'Senior Software Engineer (system design)', 'Frontend Engineer', 'Backend Engineer', 'Full-stack Engineer', 'iOS Engineer', 'Android Engineer', 'Machine Learning Engineer', 'AI / LLM Engineer', 'AI Research Scientist', 'Data Scientist', 'Data Analyst', 'Data Engineer', 'Analytics Engineer', 'DevOps Engineer', 'Site Reliability Engineer', 'Cloud Architect', 'Security Engineer', 'Penetration Tester', 'QA / SDET', 'Embedded Systems Engineer', 'Game Developer', 'Blockchain Developer', 'Engineering Manager', 'Product Manager', 'Technical Program Manager', 'UX / Product Designer', 'UX Researcher', 'Solutions Engineer / Sales Engineer', 'IT Support Specialist'],
      'Finance & Markets': ['Quant Trader', 'Quant Researcher', 'Quant Developer', 'Investment Banking Analyst', 'Investment Banking Associate', 'Private Equity Associate', 'Venture Capital Analyst', 'Hedge Fund Analyst (long/short equity)', 'Equity Research Analyst', 'Sales & Trading Analyst', 'Asset Management Analyst', 'Portfolio Manager', 'Wealth Manager / Private Banker', 'Risk Analyst (market/credit)', 'Credit Analyst', 'Corporate Finance / FP&A', 'Corporate Development / M&A', 'Actuary', 'Fintech Product Analyst', 'Treasury Analyst', 'Financial Auditor (Big 4)', 'Tax Associate'],
      'Consulting & Business': ['Management Consultant (McKinsey/BCG/Bain case)', 'Big 4 Consultant', 'Strategy & Operations', 'Business Analyst', 'Operations Manager', 'Supply Chain Analyst', 'Project Manager', 'Marketing Manager', 'Growth / Performance Marketer', 'Brand Manager (FMCG)', 'Content Strategist', 'Sales Development Rep (SDR)', 'Account Executive', 'Customer Success Manager', 'HR Business Partner', 'Recruiter', 'Startup Founder (accelerator / investor pitch)', 'Chief of Staff'],
      'Healthcare': ['Medical School Interview (MMI)', 'Residency Match Interview', 'Physician – Internal Medicine', 'Surgeon', 'Nurse (RN)', 'Pharmacist', 'Dentist', 'Physician Assistant', 'Physiotherapist', 'Clinical Research Associate', 'Healthcare Administrator', 'Public Health Analyst'],
      'Engineering & Science': ['Mechanical Engineer', 'Electrical Engineer', 'Civil / Structural Engineer', 'Chemical Engineer', 'Aerospace Engineer', 'Robotics Engineer', 'Semiconductor / VLSI Engineer', 'Biotech Research Scientist', 'Lab Technician', 'Environmental / Energy Engineer'],
      'Law, Government & Other': ['Corporate Lawyer / Associate', 'Litigation Associate', 'Paralegal', 'UPSC Personality Test (IAS interview)', 'Diplomat / Foreign Service', 'Policy Analyst', 'Teacher', 'Professor / Academic job talk', 'Journalist', 'Commercial Pilot', 'Architect', 'Chef / Restaurant Manager', 'Real Estate Agent', 'Military Officer Selection (SSB)']
    }
  },
  skill: {
    label: 'Learn a skill',
    blurb: 'Trending and timeless skills, taught one concept at a time.',
    groups: {
      'AI & Data (trending)': ['Generative AI & LLMs', 'Building AI agents', 'Prompt engineering', 'Machine learning fundamentals', 'Deep learning & transformers', 'Data analysis with SQL', 'Data analysis with Python (pandas)', 'Excel & spreadsheets mastery', 'Statistics for data science', 'Data visualisation', 'AI ethics & safety'],
      'Software': ['Python', 'JavaScript & TypeScript', 'React', 'Data structures & algorithms', 'System design', 'Cloud computing (AWS/Azure/GCP)', 'DevOps & CI/CD', 'Kubernetes & Docker', 'Cybersecurity fundamentals', 'Git & GitHub', 'Rust', 'Go', 'SQL & databases', 'Blockchain & smart contracts', 'Quantum computing basics'],
      'Money & Business': ['Personal finance & budgeting', 'Stock market investing', 'Value investing', 'Options & derivatives', 'Financial modelling & valuation', 'Accounting fundamentals', 'Reading financial statements', 'Macroeconomics', 'Microeconomics', 'Crypto & digital assets', 'Real estate investing', 'Entrepreneurship & startups', 'Product management', 'Marketing & SEO', 'Sales & negotiation', 'Supply chain & operations'],
      'Maths & Science': ['Mental math', 'Probability & brainteasers', 'Calculus', 'Linear algebra', 'Discrete mathematics', 'Physics', 'Chemistry', 'Biology', 'Human anatomy', 'Pharmacology', 'Neuroscience', 'Astronomy', 'Climate & energy science'],
      'Communication & Mind': ['Public speaking', 'Writing clearly', 'Critical thinking & logic', 'Mental models', 'Leadership', 'Emotional intelligence', 'Productivity & focus', 'Psychology', 'Philosophy', 'Negotiation'],
      'Languages': ['English (advanced vocabulary & grammar)', 'Spanish', 'Mandarin Chinese', 'Japanese', 'Korean', 'French', 'German', 'Hindi', 'Arabic', 'Portuguese', 'Italian'],
      'Creative & Other': ['UX / UI design', 'Graphic design principles', 'Photography', 'Music theory', 'Chess strategy', 'History', 'Geopolitics', 'Law basics', 'Nutrition & fitness science', 'Cooking science']
    }
  },
  mentor: {
    label: 'Become the next…',
    blurb: 'Learn the documented principles and methods of people at the top of their field, then apply them to scenarios.',
    groups: {
      'Investing': ['Warren Buffett – value investing & capital allocation', 'Charlie Munger – mental models & rational decisions', 'Benjamin Graham – security analysis & margin of safety', 'Peter Lynch – growth investing from everyday insight', 'Ray Dalio – macro, cycles & principles', 'Jim Simons – quantitative research & systematic trading', 'John Bogle – index investing & costs', 'George Soros – reflexivity & macro trading', 'Howard Marks – risk, cycles & second-level thinking'],
      'Technology & Business': ['Bill Gates – software strategy & systems thinking', 'Steve Jobs – product, design & focus', 'Elon Musk – first-principles engineering', 'Jeff Bezos – customer obsession & long-term thinking', 'Satya Nadella – leadership & cloud transformation', 'Jensen Huang – accelerated computing strategy', 'Larry Page & Sergey Brin – scaling search & moonshots', 'Paul Graham – startups & doing things that don\'t scale', 'Naval Ravikant – leverage, wealth & specific knowledge', 'Ratan Tata – ethical, long-horizon business', 'Indra Nooyi – strategy & performance with purpose', 'Sam Walton – retail operations & frugality'],
      'Science & Medicine': ['Richard Feynman – physics & learning by explaining', 'Albert Einstein – thought experiments & relativity', 'Marie Curie – scientific method & radioactivity', 'Alan Turing – computation & cryptanalysis', 'Ada Lovelace – algorithms & computing vision', 'Atul Gawande – checklists & better medicine', 'Srinivasa Ramanujan – number theory intuition', 'APJ Abdul Kalam – aerospace engineering & leadership'],
      'Leadership & Communication': ['Abraham Lincoln – persuasion & leadership in crisis', 'Winston Churchill – communication under pressure', 'Oprah Winfrey – interviewing & storytelling', 'Michelle Obama – authentic communication']
    }
  },
  quant: {
    label: 'Quant finance (works offline)',
    blurb: 'The built-in bank of quant, trading and asset-management questions. No AI key needed.',
    groups: { 'Built-in': ['Quant finance, trading & asset management'] }
  }
};

var SG_SITES = [
  ['instagram.com', 'Instagram'], ['youtube.com', 'YouTube'], ['linkedin.com', 'LinkedIn'], ['tiktok.com', 'TikTok'],
  ['x.com', 'X'], ['twitter.com', 'Twitter'], ['facebook.com', 'Facebook'], ['reddit.com', 'Reddit'],
  ['snapchat.com', 'Snapchat'], ['threads.net', 'Threads'], ['pinterest.com', 'Pinterest'], ['tumblr.com', 'Tumblr'],
  ['netflix.com', 'Netflix'], ['primevideo.com', 'Prime Video'], ['hotstar.com', 'JioHotstar'], ['twitch.tv', 'Twitch'],
  ['discord.com', 'Discord'], ['web.whatsapp.com', 'WhatsApp Web'], ['web.telegram.org', 'Telegram Web'], ['quora.com', 'Quora'],
  ['9gag.com', '9GAG'], ['bilibili.com', 'Bilibili'], ['weibo.com', 'Weibo'], ['douyin.com', 'Douyin']
];

var SG_REGIONS = ['Global', 'India', 'China', 'United States', 'United Kingdom', 'Europe', 'Japan', 'South Korea', 'Southeast Asia', 'Australia / NZ', 'Middle East', 'Africa', 'Latin America', 'Canada'];
var SG_LANGUAGES = ['English', 'Hindi', 'Mandarin Chinese', 'Spanish', 'French', 'German', 'Portuguese', 'Arabic', 'Japanese', 'Korean', 'Bengali', 'Tamil', 'Telugu', 'Marathi', 'Urdu', 'Indonesian', 'Russian', 'Italian', 'Turkish', 'Vietnamese'];
