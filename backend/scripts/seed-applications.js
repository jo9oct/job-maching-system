import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import User from '../src/models/User.js';
import Job from '../src/models/Job.js';
import JobApplication from '../src/models/JobApplication.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/job-matching-db';

async function seedApplications() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB');

    const candidate = await User.findOne({ email: 'candidate@goldhire.app' });
    const employer = await User.findOne({ email: 'employer@goldhire.app' });

    if (!candidate || !employer) {
      console.error('Candidate or Employer not found in DB!');
      process.exit(1);
    }

    const jobs = await Job.find({ employer: employer._id });
    console.log(`Found ${jobs.length} jobs for employer.`);

    if (jobs.length === 0) {
      console.error('No jobs found!');
      process.exit(1);
    }

    // Clear existing applications to start fresh with clean real database records
    await JobApplication.deleteMany({});
    console.log('Cleared existing applications.');

    const seedApps = [
      {
        job: jobs[0]._id,
        jobId: jobs[0]._id,
        applicant: candidate._id,
        applicantId: candidate._id,
        employer: employer._id,
        employerId: employer._id,
        status: 'interview',
        resumeUrl: 'https://goldhire.app/files/Alex_Morgan_Resume_2026.pdf',
        coverLetter: `Hello ${jobs[0].title} Team,\n\nI am thrilled to apply for this role. With extensive experience in ${jobs[0].skills.slice(0, 3).join(', ')}, I am confident in adding high architectural velocity to your team.`,
        notes: 'Passed screening call. Technical assessment scheduled for next Tuesday at 2 PM.',
        employerNotes: 'Passed screening call. Technical assessment scheduled for next Tuesday at 2 PM.',
        aiScreening: {
          score: 96,
          summary: 'Exceptional match with required frontend & full-stack competencies and team collaboration.',
          matchedSkills: jobs[0].skills.slice(0, 4),
          missingSkills: [],
          processedAt: new Date(),
        },
      },
      {
        job: jobs[1]._id,
        jobId: jobs[1]._id,
        applicant: candidate._id,
        applicantId: candidate._id,
        employer: employer._id,
        employerId: employer._id,
        status: 'reviewing',
        resumeUrl: 'https://goldhire.app/files/Alex_Morgan_Resume_2026.pdf',
        coverLetter: `Dear Hiring Manager,\n\nI am writing to express my strong interest in the ${jobs[1].title} role. I have delivered high-performing web apps and look forward to contributing.`,
        notes: 'Under review by lead engineering team.',
        employerNotes: 'Under review by lead engineering team.',
        aiScreening: {
          score: 89,
          summary: 'Strong skill alignment with project goals and modern frameworks.',
          matchedSkills: jobs[1].skills.slice(0, 3),
          missingSkills: [],
          processedAt: new Date(),
        },
      },
    ];

    if (jobs[2]) {
      seedApps.push({
        job: jobs[2]._id,
        jobId: jobs[2]._id,
        applicant: candidate._id,
        applicantId: candidate._id,
        employer: employer._id,
        employerId: employer._id,
        status: 'submitted',
        resumeUrl: 'https://goldhire.app/files/Alex_Morgan_Resume_2026.pdf',
        coverLetter: `Hello,\n\nI would love to be considered for the ${jobs[2].title} opening. My background fits the requirements well.`,
        notes: '',
        employerNotes: '',
        aiScreening: {
          score: 84,
          summary: 'Solid foundational experience in backend design.',
          matchedSkills: jobs[2].skills.slice(0, 2),
          missingSkills: [],
          processedAt: new Date(),
        },
      });
    }

    for (const app of seedApps) {
      await JobApplication.create(app);
      // Increment applicationCount on the job
      await Job.findByIdAndUpdate(app.job, { $inc: { applicationCount: 1 } });
    }

    console.log(`Successfully seeded ${seedApps.length} live database applications!`);
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Error seeding applications:', err);
    process.exit(1);
  }
}

seedApplications();
