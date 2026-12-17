export type Job = {
  id: string;
  status?: "draft" | "open" | "published" | "paused" | "closed" | "filled" | "archived" | "expired";
  approvalStatus?: "not_required" | "pending" | "approved" | "rejected";
  approvalDecisionReason?: string;
  autoCloseAt?: string | null;
  employerId?: string;
  applicationDeadline?: string | null;
  title: string;
  company: string;
  companyLogo: string;
  location: string;
  type: "Full-time" | "Part-time" | "Internship" | "Contract" | "Temporary" | "Freelance" | "Remote";
  salary: string;
  posted: string;
  match: number;
  skills: string[];
  description: string;
  applicants: number;
  saved?: boolean;
  cover?: string;
  videoUrl?: string;
  industry?: string;
  companyDescription?: string;
  companyWebsite?: string;
  experienceLevel?: string;
  workMode?: string;
  requirements?: string[];
  responsibilities?: string[];
  benefits?: string[];
  views?: number;
};

export type Application = {
  id: string;
  candidateId?: string;
  jobId: string;
  jobTitle: string;
  company: string;
  companyLogo: string;
  appliedDate: string;
  status: "Pending" | "Reviewing" | "Interview" | "Accepted" | "Rejected";
  resumeUrl?: string;
  coverLetter?: string;
  notes?: string;
  withdrawn?: boolean;
  withdrawReason?: string;
  candidateName?: string;
  candidateAvatar?: string;
  candidateRole?: string;
  matchScore?: number;
  hasReadableResume?: boolean;
  aiScreening?: {
    score?: number;
    summary?: string;
    matchedSkills?: string[];
    missingSkills?: string[];
    processedAt?: string;
  };
};

export type Message = {
  id: string;
  name: string;
  avatar: string;
  lastMessage: string;
  time: string;
  unread: number;
  online: boolean;
};

export type Notification = {
  id: string;
  type: "match" | "message" | "application" | "interview" | "connection" | "payment" | "subscription" | "system" | "general";
  title: string;
  description: string;
  time: string;
  read: boolean;
  rawType?: string;
  resourceType?: string | null;
  resourceId?: string | null;
  data?: unknown;
  createdAt?: string;
};

export type PostAttachment = {
  kind: "image" | "video" | "file";
  url: string;
  name: string;
  mime?: string;
  file?: File;
};

export type Post = {
  id: string;
  author: string;
  avatar: string;
  role: string;
  time: string;
  content: string;
  likes: number;
  comments: number;
  attachments?: PostAttachment[];
  shares?: number;
  visibility?: "public" | "connections" | "private";
  authorId?: string;
  isBlocked?: boolean;
  blockReason?: string;
  reviewRequest?: {
    reason?: string;
    status?: "pending" | "approved" | "rejected";
    requestedAt?: string;
    decidedAt?: string;
    decisionReason?: string;
  };
};

const logos = [
  "https://api.dicebear.com/7.x/shapes/svg?seed=acme&backgroundColor=f59e0b",
  "https://api.dicebear.com/7.x/shapes/svg?seed=nimbus&backgroundColor=3b82f6",
  "https://api.dicebear.com/7.x/shapes/svg?seed=quanta&backgroundColor=10b981",
  "https://api.dicebear.com/7.x/shapes/svg?seed=vertex&backgroundColor=8b5cf6",
  "https://api.dicebear.com/7.x/shapes/svg?seed=helix&backgroundColor=ef4444",
  "https://api.dicebear.com/7.x/shapes/svg?seed=orbit&backgroundColor=f59e0b",
];

const avatars = (seed: string) => `https://api.dicebear.com/7.x/avataaars/svg?seed=${seed}`;

export const jobs: Job[] = [
  {
    id: "1",
    title: "Junior Frontend Developer",
    company: "Acme Studios",
    companyLogo: logos[0],
    location: "Remote · Worldwide",
    type: "Full-time",
    salary: "$45k – $60k",
    posted: "2h ago",
    match: 96,
    skills: ["React", "TypeScript", "Tailwind CSS", "Git"],
    description: "Join our friendly product team to build delightful interfaces for thousands of users. We focus on mentorship, code quality, and shipping fast.",
    applicants: 32,
  },
  {
    id: "2",
    title: "Graduate Data Analyst",
    company: "Nimbus Analytics",
    companyLogo: logos[1],
    location: "London, UK · Hybrid",
    type: "Full-time",
    salary: "£32k – £40k",
    posted: "5h ago",
    match: 89,
    skills: ["SQL", "Python", "Power BI", "Statistics"],
    description: "Work with our data science team to turn raw numbers into business insights. Perfect for new graduates eager to learn.",
    applicants: 78,
  },
  {
    id: "3",
    title: "UI/UX Design Intern",
    company: "Quanta Labs",
    companyLogo: logos[2],
    location: "Berlin · On-site",
    type: "Internship",
    salary: "€2,200/mo",
    posted: "1d ago",
    match: 84,
    skills: ["Figma", "Prototyping", "User Research"],
    description: "6-month paid internship working alongside senior designers on real product features.",
    applicants: 145,
  },
  {
    id: "4",
    title: "Junior Backend Engineer",
    company: "Vertex Cloud",
    companyLogo: logos[3],
    location: "Remote · EU",
    type: "Remote",
    salary: "€40k – €55k",
    posted: "1d ago",
    match: 78,
    skills: ["Node.js", "PostgreSQL", "AWS", "Docker"],
    description: "Help us build the APIs that power our cloud infrastructure platform.",
    applicants: 54,
  },
  {
    id: "5",
    title: "Marketing Coordinator",
    company: "Helix Media",
    companyLogo: logos[4],
    location: "New York, NY",
    type: "Full-time",
    salary: "$48k – $58k",
    posted: "2d ago",
    match: 72,
    skills: ["Content", "SEO", "Social Media", "Analytics"],
    description: "Coordinate campaigns across digital channels and contribute creative ideas.",
    applicants: 91,
  },
  {
    id: "6",
    title: "Mobile Developer (React Native)",
    company: "Orbit Apps",
    companyLogo: logos[5],
    location: "Remote",
    type: "Full-time",
    salary: "$55k – $70k",
    posted: "3d ago",
    match: 81,
    skills: ["React Native", "TypeScript", "iOS", "Android"],
    description: "Build cross-platform mobile experiences used by 500k+ active users.",
    applicants: 47,
  },
];

export const applications: Application[] = [
  {
    id: "a1",
    jobId: "1",
    jobTitle: "Junior Frontend Developer",
    company: "Acme Studios",
    companyLogo: logos[0],
    appliedDate: "Apr 28, 2026",
    status: "Interview",
    candidateName: "Alex Morgan",
    candidateAvatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=alex-morgan",
    candidateRole: "Junior Frontend Developer",
    matchScore: 96,
    resumeUrl: "https://goldhire.app/files/Alex_Morgan_Resume_2026.pdf",
    coverLetter: "I have been building React applications for 2 years with a strong focus on TypeScript, accessible UI components, and clean component architectures. I would love to contribute to Acme Studios.",
    notes: "Passed screening call. Technical assessment scheduled for May 2nd.",
  },
  {
    id: "a2",
    jobId: "1",
    jobTitle: "Junior Frontend Developer",
    company: "Acme Studios",
    companyLogo: logos[0],
    appliedDate: "Apr 27, 2026",
    status: "Reviewing",
    candidateName: "Diego Rivera",
    candidateAvatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=diego",
    candidateRole: "React Native & Web Developer",
    matchScore: 91,
    resumeUrl: "https://goldhire.app/files/Diego_Rivera_Resume.pdf",
    coverLetter: "Experienced with cross-platform mobile apps and modern Tailwind styling. Excited about Acme's collaborative workflow.",
  },
  {
    id: "a3",
    jobId: "2",
    jobTitle: "Graduate Data Analyst",
    company: "Nimbus Analytics",
    companyLogo: logos[1],
    appliedDate: "Apr 25, 2026",
    status: "Reviewing",
    candidateName: "Aisha Khan",
    candidateAvatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=aisha",
    candidateRole: "Data Analyst & Python Dev",
    matchScore: 88,
    resumeUrl: "https://goldhire.app/files/Aisha_Data_Resume.pdf",
    coverLetter: "Skilled in SQL window functions, Power BI dashboarding, and exploratory Python data science.",
  },
  {
    id: "a4",
    jobId: "4",
    jobTitle: "Junior Backend Engineer",
    company: "Vertex Cloud",
    companyLogo: logos[3],
    appliedDate: "Apr 22, 2026",
    status: "Pending",
    candidateName: "Liam Wong",
    candidateAvatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=liam",
    candidateRole: "Node.js & Go Engineer",
    matchScore: 84,
    resumeUrl: "https://goldhire.app/files/Liam_Backend.pdf",
    coverLetter: "Passionate about API design, microservices, and Docker containerization.",
  },
  {
    id: "a5",
    jobId: "3",
    jobTitle: "UI/UX Design Intern",
    company: "Quanta Labs",
    companyLogo: logos[2],
    appliedDate: "Apr 18, 2026",
    status: "Accepted",
    candidateName: "Alex Morgan",
    candidateAvatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=alex-morgan",
    candidateRole: "Junior Frontend Developer",
    matchScore: 84,
    resumeUrl: "https://goldhire.app/files/Alex_Morgan_Resume_2026.pdf",
    coverLetter: "Figma design system enthusiast and design tokens specialist.",
    notes: "Offer extended and signed. Joining June 2026.",
  },
  {
    id: "a6",
    jobId: "5",
    jobTitle: "Marketing Coordinator",
    company: "Helix Media",
    companyLogo: logos[4],
    appliedDate: "Apr 10, 2026",
    status: "Rejected",
    candidateName: "Alex Morgan",
    candidateAvatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=alex-morgan",
    candidateRole: "Junior Frontend Developer",
    matchScore: 72,
    resumeUrl: "https://goldhire.app/files/Alex_Morgan_Resume_2026.pdf",
    notes: "Position filled by internal candidate.",
  },
];

export const messages: Message[] = [];

export const notifications: Notification[] = [
  { id: "n1", type: "match", title: "New 96% match", description: "Junior Frontend Developer at Acme Studios", time: "5m ago", read: false },
  { id: "n2", type: "interview", title: "Interview scheduled", description: "Tomorrow at 2:00 PM with Acme Studios", time: "1h ago", read: false },
  { id: "n3", type: "message", title: "Sarah Chen sent you a message", description: "Loved your portfolio! Are you available...", time: "2h ago", read: false },
  { id: "n4", type: "application", title: "Application reviewed", description: "Nimbus Analytics is reviewing your application", time: "1d ago", read: true },
  { id: "n5", type: "match", title: "3 new jobs match your profile", description: "Based on your recent activity", time: "2d ago", read: true },
];

export const posts: Post[] = [
  {
    id: "p1",
    author: "Acme Studios",
    avatar: logos[0],
    role: "Tech Company · 12k followers",
    time: "2h",
    content: "🚀 We're hiring! Looking for talented junior frontend developers to join our growing team. Mentorship included, no prior industry experience required. Apply today!",
    likes: 248,
    comments: 31,
  },
  {
    id: "p2",
    author: "Career Tips Daily",
    avatar: avatars("tips"),
    role: "Career Coach · 45k followers",
    time: "5h",
    content: "Top 5 skills employers want from graduates in 2026:\n\n1. Communication\n2. Problem solving\n3. AI literacy\n4. Adaptability\n5. Data fluency\n\nWhich one are you focusing on this month?",
    likes: 1284,
    comments: 156,
  },
  {
    id: "p3",
    author: "Nimbus Analytics",
    avatar: logos[1],
    role: "Data Company · 8k followers",
    time: "1d",
    content: "Meet Aisha — our newest graduate analyst who joined through JobMatch. She built her first dashboard in week one. Welcome aboard! 💙",
    likes: 562,
    comments: 47,
  },
];

export const trendingSkills = [
  { name: "TypeScript", growth: "+24%" },
  { name: "AI Prompting", growth: "+187%" },
  { name: "React", growth: "+12%" },
  { name: "Python", growth: "+18%" },
  { name: "Figma", growth: "+9%" },
];

export type Experience = { role: string; company: string; years: string; desc: string };
export type Education = { school: string; degree: string; years: string; gpa: string };

export const candidate = {
  name: "Alex Morgan",
  title: "Junior Frontend Developer · Recent CS Graduate",
  location: "San Francisco, CA",
  avatar: avatars("alex-morgan"),
  cover: "",
  bio: "Passionate about building accessible, beautiful web experiences. Recent CS grad with internship experience at two early-stage startups.",
  skills: ["React", "TypeScript", "Tailwind CSS", "Node.js", "Figma", "Git", "Python", "SQL"],
  education: [
    { school: "UC Berkeley", degree: "B.S. Computer Science", years: "2022 – 2026", gpa: "3.8 GPA" },
  ] as Education[],
  experience: [
    { role: "Frontend Intern", company: "Stellar Labs", years: "Jun 2025 – Sep 2025", desc: "Built React components used across 4 products." },
    { role: "Teaching Assistant", company: "UC Berkeley", years: "2024 – 2025", desc: "TA for Intro to Web Development." },
  ] as Experience[],
  certifications: ["Meta Frontend Developer", "AWS Cloud Practitioner"],
  interests: ["Open source", "UI animation", "Hackathons", "Accessibility"],
  languages: ["English (Native)", "Spanish (Conversational)"],
  profileViews: 142,
  searchAppearances: 38,
};
