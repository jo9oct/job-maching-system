import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import User from '../src/models/User.js';
import EmployerProfile from '../src/models/EmployerProfile.js';
import Job from '../src/models/Job.js';

const MONGODB_URI = process.env.MONGODB_URI;

const jobsToSeed = [
  {
    title: 'Senior Full-Stack Engineer',
    description: 'We are seeking an experienced Senior Full-Stack Engineer to lead the development of our modern cloud applications. You will architect robust microservices, craft intuitive user interfaces, and collaborate closely with product and design teams.',
    requirements: [
      'At least 4+ years of professional experience with React and Node.js',
      'Strong proficiency in TypeScript, MongoDB, and REST/GraphQL APIs',
      'Familiarity with Docker, CI/CD pipelines, and AWS cloud deployment',
      'Excellent analytical thinking and communication skills',
    ],
    responsibilities: [
      'Design, build, and optimize high-throughput full-stack web applications',
      'Mentor junior engineers and champion clean code standards and automated tests',
      'Collaborate with product designers to implement pixel-perfect accessible UIs',
    ],
    skills: ['React', 'TypeScript', 'Node.js', 'Express.js', 'MongoDB', 'Docker', 'AWS'],
    benefits: [
      'Comprehensive health, dental, and vision insurance',
      'Flexible hybrid schedule with remote Fridays',
      'Annual learning stipend for conferences, books, and courses',
      'Stock options and performance bonus',
    ],
    employmentType: 'full_time',
    workMode: 'hybrid',
    experienceLevel: 'senior',
    location: { country: 'United States', city: 'San Francisco', address: 'Market St' },
    salary: { min: 110000, max: 155000, currency: 'USD', period: 'yearly' },
    vacancies: 2,
    openings: 2,
    status: 'open',
  },
  {
    title: 'Junior Frontend Developer',
    description: 'Great entry-level opportunity for recent graduates! Join our collaborative engineering team to build sleek, accessible, and performant web interfaces with modern React, TailwindCSS, and Next.js.',
    requirements: [
      'Solid foundation in JavaScript, HTML5, CSS3, and modern React hooks',
      'Familiarity with Git version control and responsive design principles',
      'Passion for UI/UX animations and accessible web standards (WCAG)',
    ],
    responsibilities: [
      'Implement responsive UI components according to Figma design specs',
      'Write modular, well-tested code with Jest/Vitest',
      'Participate in sprint retrospectives, standups, and team code reviews',
    ],
    skills: ['React', 'JavaScript', 'TailwindCSS', 'HTML5', 'CSS3', 'Git', 'Figma'],
    benefits: [
      'Structured 1-on-1 mentorship program from senior engineers',
      'Generous paid time off and flexible working hours',
      'Top-tier MacBook Pro workstation and home office setup allowance',
    ],
    employmentType: 'full_time',
    workMode: 'remote',
    experienceLevel: 'junior',
    location: { country: 'United States', city: 'Austin', address: 'Congress Ave' },
    salary: { min: 65000, max: 85000, currency: 'USD', period: 'yearly' },
    vacancies: 3,
    openings: 3,
    status: 'open',
  },
  {
    title: 'Backend Node.js Architect',
    description: 'Lead the evolution of our backend data pipelines, real-time messaging services, and distributed microservices architecture handling millions of requests daily.',
    requirements: [
      '5+ years building distributed backend services using Node.js or Go',
      'Deep knowledge of MongoDB indexing, query optimization, and Redis caching',
      'Experience with WebSocket/Socket.io real-time architectures',
    ],
    responsibilities: [
      'Architect resilient backend services with zero downtime deployments',
      'Tune MongoDB queries and implement distributed caching layers',
      'Establish security best practices, JWT session policies, and rate limiters',
    ],
    skills: ['Node.js', 'Express.js', 'TypeScript', 'MongoDB', 'Redis', 'WebSockets', 'Microservices'],
    benefits: [
      'Competitive salary with equity package',
      '100% remote flexibility',
      'Wellness and fitness monthly allowance',
    ],
    employmentType: 'full_time',
    workMode: 'remote',
    experienceLevel: 'lead',
    location: { country: 'United States', city: 'New York', address: 'Broadway' },
    salary: { min: 135000, max: 180000, currency: 'USD', period: 'yearly' },
    vacancies: 1,
    openings: 1,
    status: 'open',
  },
  {
    title: 'UI/UX Product Designer',
    description: 'We are looking for an empathetic Product Designer to design seamless experiences for candidates and employers across web and mobile platforms.',
    requirements: [
      '3+ years experience designing consumer web or SaaS digital products',
      'Mastery of Figma design systems, interactive prototypes, and auto-layout',
      'Portfolio showcasing end-to-end design thinking and user research',
    ],
    responsibilities: [
      'Design user flows, wireframes, and production-ready Figma specs',
      'Conduct user interviews, usability testing, and qualitative research',
      'Collaborate closely with frontend engineers during sprint implementation',
    ],
    skills: ['Figma', 'UI Design', 'UX Research', 'Design Systems', 'Prototyping', 'Accessibility'],
    benefits: [
      'Creative freedom and ownership of product visual direction',
      'Flexible hours and global remote policy',
      'Quarterly team retreats in top tech hubs',
    ],
    employmentType: 'full_time',
    workMode: 'hybrid',
    experienceLevel: 'mid',
    location: { country: 'United States', city: 'San Francisco', address: 'Howard St' },
    salary: { min: 90000, max: 125000, currency: 'USD', period: 'yearly' },
    vacancies: 1,
    openings: 1,
    status: 'open',
  },
  {
    title: 'DevOps & Cloud Infrastructure Engineer',
    description: 'Scale our cloud infrastructure, automate deployment pipelines, and maintain high availability monitoring for the platform.',
    requirements: [
      'Experience with AWS or GCP cloud infrastructures (ECS, EKS, RDS, S3)',
      'Hands-on proficiency with Terraform or Infrastructure as Code',
      'Strong Linux administration and shell scripting skills',
    ],
    responsibilities: [
      'Manage Kubernetes clusters, containerization, and automated CI/CD',
      'Implement Prometheus and Grafana alerting and real-time observability',
      'Harden cloud security, VPCs, and automated backup strategies',
    ],
    skills: ['Docker', 'Kubernetes', 'AWS', 'Terraform', 'CI/CD', 'Linux', 'Prometheus'],
    benefits: [
      'Comprehensive insurance coverage',
      'Equipment and workspace upgrade reimbursement',
      'Generous paid parental leave',
    ],
    employmentType: 'full_time',
    workMode: 'remote',
    experienceLevel: 'mid',
    location: { country: 'United States', city: 'Seattle', address: 'Pine St' },
    salary: { min: 105000, max: 140000, currency: 'USD', period: 'yearly' },
    vacancies: 2,
    openings: 2,
    status: 'open',
  },
  {
    title: 'Mobile App Developer (React Native)',
    description: 'Build native-feel mobile applications for iOS and Android using React Native and modern mobile development toolchains.',
    requirements: [
      '2+ years experience building mobile applications with React Native',
      'Experience publishing applications to Apple App Store and Google Play Store',
      'Understanding of offline storage, push notifications, and deep linking',
    ],
    responsibilities: [
      'Develop feature-rich React Native iOS & Android client applications',
      'Integrate with backend REST APIs and secure authentication flows',
      'Ensure 60fps animations and responsive UI across all screen sizes',
    ],
    skills: ['React Native', 'TypeScript', 'iOS', 'Android', 'Redux', 'REST APIs'],
    benefits: [
      'Competitive compensation package',
      'Flexible remote schedule',
      'Annual team innovation hackathons',
    ],
    employmentType: 'full_time',
    workMode: 'hybrid',
    experienceLevel: 'mid',
    location: { country: 'United States', city: 'Austin', address: 'Lavaca St' },
    salary: { min: 85000, max: 115000, currency: 'USD', period: 'yearly' },
    vacancies: 2,
    openings: 2,
    status: 'open',
  },
];

async function seedJobs() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB');

    const employer = await User.findOne({ email: 'employer@goldhire.app' });
    if (!employer) {
      console.error('Employer employer@goldhire.app not found!');
      process.exit(1);
    }

    const employerProfile = await EmployerProfile.findOne({ userId: employer._id });
    if (!employerProfile) {
      console.error('Employer profile for employer@goldhire.app not found!');
      process.exit(1);
    }

    for (const j of jobsToSeed) {
      const normalizedTitle = j.title.toLowerCase().trim();
      const existing = await Job.findOne({
        employer: employer._id,
        normalizedTitle,
      });

      if (existing) {
        Object.assign(existing, {
          ...j,
          employer: employer._id,
          employerId: employer._id,
          employerProfile: employerProfile._id,
          employerProfileId: employerProfile._id,
          normalizedTitle,
          applicationDeadline: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
        });
        await existing.save();
        console.log(`Updated job: ${j.title}`);
      } else {
        await Job.create({
          ...j,
          employer: employer._id,
          employerId: employer._id,
          employerProfile: employerProfile._id,
          employerProfileId: employerProfile._id,
          normalizedTitle,
          applicationDeadline: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
        });
        console.log(`Created job: ${j.title}`);
      }
    }

    console.log('Seeding jobs completed successfully!');
    process.exit(0);
  } catch (err) {
    console.error('Seed jobs error:', err);
    process.exit(1);
  }
}

seedJobs();
