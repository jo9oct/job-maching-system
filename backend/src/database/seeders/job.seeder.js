import Job from '../../models/Job.js';
import EmployerProfile from '../../models/EmployerProfile.js';
import User from '../../models/User.js';

const seedJobs = async () => {
  const employer = await User.findOne({
    email: 'employer@example.com',
  });

  if (!employer) {
    return {
      created: false,
      count: 0,
      message: 'Employer seed user does not exist.',
    };
  }

  const employerProfile = await EmployerProfile.findOne({
    user: employer._id,
  });

  if (!employerProfile) {
    return {
      created: false,
      count: 0,
      message: 'Employer profile does not exist.',
    };
  }

  const existingJob = await Job.findOne({
    employer: employer._id,
  });

  if (existingJob) {
    return {
      created: false,
      count: 0,
      message: 'Seed jobs already exist.',
    };
  }

  const jobs = await Job.insertMany([
    {
      employer: employer._id,
      title: 'Full-Stack Developer',
      description:
        'Develop and maintain scalable web applications using modern frontend and backend technologies.',
      location: 'Addis Ababa',
      employmentType: 'full_time',
      workMode: 'hybrid',
      experienceLevel: 'mid',
      skills: ['JavaScript', 'React', 'Node.js', 'MongoDB'],
      openings: 2,
      status: 'open',
    },
    {
      employer: employer._id,
      title: 'Backend Developer',
      description:
        'Build secure and scalable backend services and REST APIs.',
      location: 'Addis Ababa',
      employmentType: 'full_time',
      workMode: 'remote',
      experienceLevel: 'junior',
      skills: ['JavaScript', 'Express.js', 'MongoDB', 'REST API'],
      openings: 1,
      status: 'open',
    },
  ]);

  return {
    created: true,
    count: jobs.length,
  };
};

export default seedJobs;