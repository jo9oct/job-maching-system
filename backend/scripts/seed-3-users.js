import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import User from '../src/models/User.js';
import EmployerProfile from '../src/models/EmployerProfile.js';
import JobSeekerProfile from '../src/models/JobSeekerProfile.js';
import hashPassword from '../src/utils/hashPassword.js';

const MONGODB_URI = process.env.MONGODB_URI;

const usersToCreate = [
  {
    firstName: 'Admin',
    lastName: 'User',
    userName: 'admin_user',
    email: 'admin@goldhire.app',
    password: 'Password123!',
    role: 'admin',
    phone: '+1 555-0100',
    bio: 'System Administrator with full access to the platform.',
    location: { country: 'United States', city: 'San Francisco', address: 'Market St' },
  },
  {
    firstName: 'Acme',
    lastName: 'Recruiter',
    userName: 'employer_acme',
    email: 'employer@goldhire.app',
    password: 'Password123!',
    role: 'employer',
    phone: '+1 555-0101',
    bio: 'Senior Technical Recruiter at Acme Corp.',
    location: { country: 'United States', city: 'New York', address: 'Broadway' },
    employerData: {
      companyName: 'Acme Technologies',
      normalizedCompanyName: 'acme technologies',
      industry: 'Software & Technology',
      companySize: '51-200',
      description: 'Building world-class modern software solutions.',
      website: 'https://acme.example.com',
      location: { country: 'United States', city: 'New York', address: '100 Broadway' },
    },
  },
  {
    firstName: 'Alex',
    lastName: 'Candidate',
    userName: 'alex_candidate',
    email: 'candidate@goldhire.app',
    password: 'Password123!',
    role: 'job_seeker',
    phone: '+1 555-0102',
    bio: 'Full Stack Engineer specializing in TypeScript, React, and Node.js.',
    location: { country: 'United States', city: 'Austin', address: 'Congress Ave' },
    jobSeekerData: {
      headline: 'Senior Full Stack Engineer',
      skills: ['React', 'TypeScript', 'Node.js', 'TailwindCSS', 'MongoDB'],
      education: [
        {
          institution: 'University of Technology',
          degree: 'Bachelor of Science',
          fieldOfStudy: 'Computer Science',
          startDate: new Date('2016-09-01'),
          endDate: new Date('2020-06-01'),
        },
      ],
      experience: [
        {
          company: 'Tech Innovations Inc',
          position: 'Senior Software Engineer',
          startDate: new Date('2021-01-01'),
          current: true,
          description: 'Architecting scalable web applications and microservices.',
        },
      ],
    },
  },
];

async function seed() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI);
    console.log('Connected.');

    for (const data of usersToCreate) {
      const { password, employerData, jobSeekerData, ...userData } = data;
      const passwordHash = await hashPassword(password);

      let user = await User.findOne({ email: userData.email }).select('+passwordHash');
      if (user) {
        user.firstName = userData.firstName;
        user.lastName = userData.lastName;
        user.userName = userData.userName;
        user.passwordHash = passwordHash;
        user.role = userData.role;
        user.phone = userData.phone;
        user.bio = userData.bio;
        user.location = userData.location;
        user.emailVerified = true;
        user.status = 'active';
        await user.save();
        console.log(`Updated user: ${user.email} (Role: ${user.role})`);
      } else {
        user = await User.create({
          ...userData,
          passwordHash,
          emailVerified: true,
          status: 'active',
        });
        console.log(`Created user: ${user.email} (Role: ${user.role})`);
      }

      if (userData.role === 'employer' && employerData) {
        await EmployerProfile.findOneAndUpdate(
          { userId: user._id },
          { ...employerData, userId: user._id },
          { upsert: true, new: true }
        );
        console.log(`Saved EmployerProfile for: ${user.email}`);
      }

      if (userData.role === 'job_seeker' && jobSeekerData) {
        await JobSeekerProfile.findOneAndUpdate(
          { userId: user._id },
          { ...jobSeekerData, userId: user._id },
          { upsert: true, new: true }
        );
        console.log(`Saved JobSeekerProfile for: ${user.email}`);
      }
    }

    console.log('Seed completed successfully!');
    process.exit(0);
  } catch (err) {
    console.error('Error seeding users:', err);
    process.exit(1);
  }
}

seed();
