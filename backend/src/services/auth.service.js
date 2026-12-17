import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import userRepository from '../repositories/user.repository.js';
import generateTokenAndSetCookie from '../utils/token.utils.js';
import { sanitizeObject } from '../utils/sanitize.utils.js';
import platformSettingsService from './platformSettings.service.js';
import {
  sendVerificationEmail,
  sendWelcomeEmail,
  sendPasswordResetEmail,
  sendResetSuccessEmail,
} from '../email/emails.js';

export const sanitizeUser = (user) => {
  if (!user) return null;
  const userObject = user.toObject ? user.toObject() : { ...user };
  delete userObject.password;
  delete userObject.passwordHash;
  delete userObject.sessionToken;
  delete userObject.verificationToken;
  delete userObject.verificationTokenExpiresAt;
  delete userObject.resetPasswordToken;
  delete userObject.resetpasswordExpiresAt;
  delete userObject.resetPasswordExpiresAt;
  return userObject;
};

export const register = async (inputData, res = null) => {
  const registrationOpen = await platformSettingsService.getRegistrationOpen();
  if (!registrationOpen) {
    const error = new Error('New account registration is currently disabled.');
    error.statusCode = 403;
    error.code = 'REGISTRATION_CLOSED';
    throw error;
  }
  const emailVerificationRequired =
    await platformSettingsService.getEmailVerificationRequired();

  const sanitized = sanitizeObject(inputData);
  const {
    firstName,
    lastName,
    userName,
    email,
    password,
    phone,
    role = 'job_seeker',
  } = sanitized;

  if (!['job_seeker', 'employer'].includes(role)) {
    const error = new Error('Role must be either job_seeker or employer.');
    error.statusCode = 400;
    error.code = 'INVALID_REGISTRATION_ROLE';
    throw error;
  }

  const normalizedEmail = (email || '').toLowerCase().trim();

  const existingEmail = await userRepository.findByEmail(normalizedEmail);
  if (existingEmail) {
    const error = new Error('An account already exists for this email. Sign in to add another workspace.');
    error.statusCode = 400;
    error.code = 'ACCOUNT_EXISTS_AUTH_REQUIRED';
    throw error;
  }

  const base = (firstName || 'user').toLowerCase().replace(/[^a-z0-9]/g, '');
  const rand = Math.floor(1000 + Math.random() * 9000);
  const finalUserName = userName || `${base}${rand}`;

  const verificationToken = emailVerificationRequired
    ? crypto.randomInt(100000, 1000000).toString()
    : undefined;
  const verificationTokenExpiresAt = emailVerificationRequired
    ? new Date(Date.now() + 60 * 60 * 1000)
    : undefined;
  const hashedPassword = await bcrypt.hash(password, 10);

  const newUser = await userRepository.create({
    firstName: (firstName || '').trim(),
    lastName: (lastName || '').trim(),
    userName: finalUserName,
    email: normalizedEmail,
    passwordHash: hashedPassword,
    phone: phone?.trim() || null,
    role,
    roles: [role],
    status: 'active',
    emailVerified: !emailVerificationRequired,
    verificationToken,
    verificationTokenExpiresAt,
  });

  const supportEmail = process.env.EMAIL_USER || process.env.SMTP_USER || 'support@example.com';
  const year = new Date().getFullYear();
  const exploreLink = `${process.env.FRONT_END_BASE_URL || 'http://localhost:2050'}/login`;

  let verificationEmailSent = true;
  if (emailVerificationRequired) {
    try {
      await sendVerificationEmail(
        normalizedEmail,
        verificationToken,
        exploreLink,
        `${newUser.firstName || firstName} ${newUser.lastName || lastName}`.trim(),
        supportEmail,
        year
      );
    } catch (err) {
      console.warn('Failed to send verification email:', err.message);
      verificationEmailSent = false;
    }
  }

  const token = emailVerificationRequired
    ? undefined
    : generateTokenAndSetCookie(res, newUser._id, newUser.tokenVersion || 0);

  return {
    success: true,
    message: !emailVerificationRequired
      ? 'Registration successful. Email verification is not required.'
      : verificationEmailSent
        ? 'Registration successful. Verification email sent.'
        : 'Account created, but the verification email could not be sent. Check SMTP settings or use Resend code to try again.',
    user: sanitizeUser(newUser),
    token,
    requiresEmailVerification: emailVerificationRequired,
  };
};

export const verify = async (verificationCode, email = null, res = null) => {
  if (!verificationCode) {
    const error = new Error('Invalid or expired verification code.');
    error.statusCode = 400;
    throw error;
  }

  const user = await userRepository.findByVerificationToken(verificationCode, email);

  if (!user) {
    const error = new Error('Invalid or expired verification code.');
    error.statusCode = 400;
    throw error;
  }

  const token = generateTokenAndSetCookie(res, user._id, user.tokenVersion || 0);

  const updatedUser = await userRepository.updateById(user._id, {
    status: 'active',
    emailVerified: true,
    verificationToken: undefined,
    verificationTokenExpiresAt: undefined,
  });

  const logo = process.env.EMAIL_LOGO_URL || '';
  const exploreLink = `${process.env.FRONT_END_BASE_URL || 'http://localhost:2050'}/jobs`;
  const supportEmail = process.env.EMAIL_USER || process.env.SMTP_USER || 'support@example.com';
  const year = new Date().getFullYear();

  try {
    await sendWelcomeEmail(
      user.email,
      user.firstName || user.userName,
      logo,
      exploreLink,
      supportEmail,
      year
    );
  } catch (err) {
    console.warn('Failed to send welcome email:', err.message);
  }

  return {
    success: true,
    message: 'Email verified successfully. You are now logged in.',
    user: sanitizeUser(updatedUser || user),
    token,
  };
};

export const login = async (inputData, res = null) => {
  const sanitized = sanitizeObject(inputData);
  const { email, password } = sanitized;

  const normalizedEmail = (email || '').toLowerCase().trim();

  const user = await userRepository.findByEmailWithPassword(normalizedEmail);
  if (!user) {
    const error = new Error('Invalid email');
    error.statusCode = 400;
    error.code = 'INVALID_CREDENTIALS';
    throw error;
  }

  if (!user.passwordHash && !user.password && user.provider === 'google') {
    const error = new Error('This account was registered with Google. Please sign in with Google.');
    error.statusCode = 400;
    error.code = 'GOOGLE_AUTH_REQUIRED';
    throw error;
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash || user.password);
  if (!isMatch) {
    const error = new Error('Invalid password');
    error.statusCode = 400;
    error.code = 'INVALID_CREDENTIALS';
    throw error;
  }

  if (user.status === 'suspended' || user.status === 'disabled') {
    const error = new Error('This account is suspended or disabled.');
    error.statusCode = 403;
    error.code = 'ACCOUNT_NOT_ACTIVE';
    throw error;
  }

  const emailVerificationRequired =
    await platformSettingsService.getEmailVerificationRequired();
  if (emailVerificationRequired && !user.emailVerified) {
    const error = new Error('Please verify your email before signing in. Enter the 6-digit code sent to your email.');
    error.statusCode = 403;
    error.code = 'EMAIL_NOT_VERIFIED';
    throw error;
  }

  const token = generateTokenAndSetCookie(res, user._id, user.tokenVersion || 0);

  const updatedUser = await userRepository.updateById(user._id, {
    lastLogin: new Date(),
    lastLoginAt: new Date(),
  });

  return {
    success: true,
    message: 'User login successfully',
    user: sanitizeUser(updatedUser || user),
    token,
  };
};

export const selectAccountRole = async (userId, role) => {
  if (!['job_seeker', 'employer'].includes(role)) {
    const error = new Error('Role must be either job_seeker or employer.');
    error.statusCode = 400;
    throw error;
  }

  const user = await userRepository.findById(userId);
  if (!user) {
    const error = new Error('User not found');
    error.statusCode = 404;
    throw error;
  }

  const existingRoles = Array.isArray(user.roles) && user.roles.length > 0
    ? user.roles
    : [user.role || 'job_seeker'];
  const assignedRoles = [...new Set(existingRoles.map((assignedRole) =>
    assignedRole === 'user' ? 'job_seeker' : assignedRole
  ))];
  if (assignedRoles.includes('admin') || assignedRoles.includes('superAdmin')) {
    const error = new Error('Administrative accounts cannot add candidate or employer workspaces.');
    error.statusCode = 403;
    throw error;
  }

  const updatedUser = await userRepository.updateById(userId, {
    $addToSet: {
      roles: { $each: [...new Set([...assignedRoles, role])] },
    },
    $set: {
      role,
      roleSelected: true,
    },
  });
  if (!updatedUser) {
    const error = new Error('User not found');
    error.statusCode = 404;
    throw error;
  }

  return {
    success: true,
    message: assignedRoles.includes(role)
      ? 'Workspace selected successfully.'
      : 'Workspace added successfully.',
    user: sanitizeUser(updatedUser),
  };
};

export const getCurrentUser = async (userId) => {
  const user = await userRepository.findById(userId);
  if (!user) {
    const error = new Error('User not found');
    error.statusCode = 404;
    throw error;
  }
  return sanitizeUser(user);
};

export const checkAuth = async (user) => {
  if (!user) {
    const error = new Error('Unauthorized');
    error.statusCode = 401;
    throw error;
  }
  return sanitizeUser(user);
};

export const logout = async (userId, res = null) => {
  if (res && typeof res.clearCookie === 'function') {
    res.clearCookie('refreshToken');
    res.clearCookie('token');
  }

  if (userId) {
    await userRepository.updateById(userId, {
      $inc: { tokenVersion: 1 },
    });
  }

  return {
    message: 'Logout successful.',
  };
};

export const deleteAccount = async (userId, password = null, res = null) => {
  const user = await userRepository.findByIdWithPassword(userId);
  if (!user) {
    const error = new Error('User not found');
    error.statusCode = 404;
    throw error;
  }

  if (user.passwordHash || user.password) {
    if (!password) {
      const error = new Error('Password is required to delete account');
      error.statusCode = 400;
      throw error;
    }
    const isMatch = await bcrypt.compare(password, user.passwordHash || user.password);
    if (!isMatch) {
      const error = new Error('Incorrect password');
      error.statusCode = 401;
      throw error;
    }
  }

  await userRepository.deleteById(userId);

  if (res && typeof res.clearCookie === 'function') {
    res.clearCookie('token');
    res.clearCookie('refreshToken');
  }

  return {
    success: true,
    message: 'Account deleted successfully',
  };
};

export const resendVerificationEmail = async (userId = null, email = null) => {
  let user = null;
  if (userId) {
    user = await userRepository.findById(userId);
  } else if (email) {
    user = await userRepository.findByEmail(email);
  }

  if (!user) {
    const error = new Error('User not found');
    error.statusCode = 404;
    throw error;
  }

  if (user.emailVerified) {
    const error = new Error('User already verified.');
    error.statusCode = 400;
    throw error;
  }

  const verificationToken = crypto.randomInt(100000, 1000000).toString();
  const verificationTokenExpiresAt = new Date(Date.now() + 60 * 60 * 1000);

  await userRepository.updateById(user._id, {
    verificationToken,
    verificationTokenExpiresAt,
  });

  const supportEmail = process.env.EMAIL_USER || process.env.SMTP_USER || 'support@example.com';
  const year = new Date().getFullYear();
  const exploreLink = `${process.env.FRONT_END_BASE_URL || 'http://localhost:2050'}/login`;

  try {
    await sendVerificationEmail(
      user.email,
      verificationToken,
      exploreLink,
      `${user.firstName} ${user.lastName}`.trim() || user.userName,
      supportEmail,
      year
    );
  } catch (err) {
    console.warn('Failed to send verification email:', err.message);
    const deliveryError = new Error('Verification email could not be sent. Check your SMTP settings and try again.');
    deliveryError.statusCode = 502;
    throw deliveryError;
  }

  return {
    success: true,
    message: 'Verification email resent.',
  };
};

export const forgotPassword = async (email) => {
  const normalizedEmail = (email || '').toLowerCase().trim();
  const user = await userRepository.findByEmail(normalizedEmail);

  if (!user) {
    const error = new Error('email not exists');
    error.statusCode = 400;
    throw error;
  }

  const resetToken = crypto.randomBytes(32).toString('hex');
  const resetTokenExpiresAt = new Date(Date.now() + 60 * 60 * 1000);

  await userRepository.updateById(user._id, {
    resetPasswordToken: resetToken,
    resetpasswordExpiresAt: resetTokenExpiresAt,
  });

  const logo = process.env.EMAIL_LOGO_URL || '';
  const supportEmail = process.env.EMAIL_USER || process.env.SMTP_USER || 'support@example.com';
  const year = new Date().getFullYear();
  const frontendUrl = process.env.CLIENT_URL || process.env.FRONT_END_BASE_URL || 'http://localhost:2050';
  const resetLink = `${frontendUrl.replace(/\/+$/, '')}/reset-password/${resetToken}`;

  try {
    await sendPasswordResetEmail(
      user.email,
      resetLink,
      user.firstName || user.userName,
      logo,
      supportEmail,
      year
    );
  } catch (err) {
    console.warn('Failed to send password reset email:', err.message);
    const deliveryError = new Error('Password reset email could not be sent. Check your SMTP settings and try again.');
    deliveryError.statusCode = 502;
    throw deliveryError;
  }

  return {
    success: true,
    message: 'Password reset link sent. Check your email.',
  };
};

export const resetPassword = async (token, newPassword, email = null) => {
  if (!token) {
    const error = new Error('Reset token is required.');
    error.statusCode = 400;
    throw error;
  }

  if (!newPassword) {
    const error = new Error('New password is required.');
    error.statusCode = 400;
    throw error;
  }

  const user = await userRepository.findByResetToken(token, email);

  if (!user) {
    const error = new Error('Invalid or expired reset token.');
    error.statusCode = 400;
    throw error;
  }

  const hashedPassword = await bcrypt.hash(newPassword, 10);
  await userRepository.updateById(user._id, {
    passwordHash: hashedPassword,
    passwordChangedAt: new Date(),
    $inc: { tokenVersion: 1 },
    resetPasswordToken: undefined,
    resetpasswordExpiresAt: undefined,
  });

  const logo = process.env.EMAIL_LOGO_URL || '';
  const loginLink = `${process.env.FRONT_END_BASE_URL || 'http://localhost:2050'}/login`;
  const supportEmail = process.env.EMAIL_USER || process.env.SMTP_USER || 'support@example.com';
  const year = new Date().getFullYear();

  try {
    await sendResetSuccessEmail(
      user.email,
      logo,
      user.firstName || user.userName,
      loginLink,
      supportEmail,
      year
    );
  } catch (emailErr) {
    console.warn('Failed to send reset success email:', emailErr.message);
  }

  return {
    success: true,
    message: 'Password reset successfully.',
  };
};

export const changePassword = async (userId, oldPassword, newPassword) => {
  if (!oldPassword || !newPassword) {
    const error = new Error('Old and new passwords are required');
    error.statusCode = 400;
    throw error;
  }

  const user = await userRepository.findByIdWithPassword(userId);
  if (!user) {
    const error = new Error('User Not Found');
    error.statusCode = 404;
    throw error;
  }

  const isMatch = await bcrypt.compare(oldPassword, user.passwordHash || user.password);
  if (!isMatch) {
    const error = new Error('Invalid password');
    error.statusCode = 400;
    throw error;
  }

  const hashedPassword = await bcrypt.hash(newPassword, 10);
  await userRepository.updateById(userId, {
    passwordHash: hashedPassword,
    passwordChangedAt: new Date(),
    $inc: { tokenVersion: 1 },
  });

  return {
    success: true,
    message: 'Password Changed Successfully',
  };
};

export const updateProfile = async (userId, updateData) => {
  const sanitized = sanitizeObject(updateData);
  delete sanitized.password;
  delete sanitized.passwordHash;
  delete sanitized.role;
  delete sanitized.status;

  const foundUser = await userRepository.updateById(userId, sanitized);
  if (!foundUser) {
    const error = new Error('User Not Found');
    error.statusCode = 404;
    throw error;
  }

  return {
    success: true,
    message: 'Profile Updated Successfully',
    user: sanitizeUser(foundUser),
  };
};

export const getAllUser = async () => {
  const result = await userRepository.findAll({ limit: 1000 });
  return (result.items || []).map((u) => sanitizeUser(u));
};

export const updateUser = async (userId, updateData) => {
  const sanitized = sanitizeObject(updateData);
  const { role, status, firstName, lastName, phone } = sanitized;

  const validRoles = ['job_seeker', 'employer', 'admin', 'user', 'superAdmin'];
  const validStatus = ['inactive', 'active', 'suspended', 'disabled', 'pending'];

  if (role && !validRoles.includes(role)) {
    const error = new Error('Invalid role');
    error.statusCode = 400;
    throw error;
  }

  if (status && !validStatus.includes(status)) {
    const error = new Error('Invalid status');
    error.statusCode = 400;
    throw error;
  }

  const updates = {
    ...(role && { role }),
    ...(role && { roles: [role] }),
    ...(status && { status }),
    ...(firstName && { firstName: firstName.trim() }),
    ...(lastName && { lastName: lastName.trim() }),
    ...(phone !== undefined && { phone }),
  };

  const foundUser = await userRepository.updateById(userId, updates);

  if (!foundUser) {
    const error = new Error('User Not Found');
    error.statusCode = 404;
    throw error;
  }

  return {
    success: true,
    message: 'User Updated Successfully',
    user: sanitizeUser(foundUser),
  };
};

export const deleteUser = async (userId) => {
  const deletedUser = await userRepository.deleteById(userId);
  if (!deletedUser) {
    const error = new Error('User Not Found');
    error.statusCode = 404;
    throw error;
  }

  return {
    success: true,
    message: 'User Deleted Successfully',
  };
};

export default {
  register,
  verify,
  login,
  getCurrentUser,
  selectAccountRole,
  checkAuth,
  logout,
  deleteAccount,
  resendVerificationEmail,
  forgotPassword,
  resetPassword,
  changePassword,
  updateProfile,
  getAllUser,
  updateUser,
  deleteUser,
  sanitizeUser,
};
