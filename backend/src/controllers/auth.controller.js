import authService from '../services/auth.service.js';
import { sanitizeObject } from '../utils/sanitize.utils.js';

export const AuthRegister = async (req, res, next) => {
  try {
    const result = await authService.register(req.body, res);
    return res.status(201).json({
      success: true,
      message: result.message,
      user: result.user,
      token: result.token,
      requiresEmailVerification: result.requiresEmailVerification,
      data: result,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
        code: error.code,
      });
    }
    return next(error);
  }
};

export const VerifyAuth = async (req, res, next) => {
  try {
    const sanitized = sanitizeObject(req.body);
    const code =
      sanitized.verificationToken || sanitized.code || sanitized.token;
    const email = sanitized.email;

    const result = await authService.verify(code, email, res);
    return res.status(200).json({
      success: true,
      message: result.message,
      user: result.user,
      token: result.token,
      data: result,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    return next(error);
  }
};

export const AuthLogin = async (req, res, next) => {
  try {
    const result = await authService.login(req.body, res);
    return res.status(200).json({
      success: true,
      message: result.message,
      user: result.user,
      token: result.token,
      data: result,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
        code: error.code,
      });
    }
    return next(error);
  }
};

export const SelectRole = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.auth?.userId;
    const result = await authService.selectAccountRole(userId, req.body.role);
    return res.status(200).json({
      success: true,
      message: result.message,
      user: result.user,
      data: { user: result.user },
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    return next(error);
  }
};

export const checkAuth = async (req, res, next) => {
  try {
    const user = req.user
      ? authService.sanitizeUser(req.user)
      : await authService.getCurrentUser(req.auth?.userId);

    return res.status(200).json({
      success: true,
      user,
      token: req.auth?.token,
      data: { user },
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    return next(error);
  }
};

export const Logout = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.auth?.userId;
    const result = await authService.logout(userId, res);
    return res.status(200).json({
      success: true,
      message: result.message,
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteAccount = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.auth?.userId;
    const { password } = req.body || {};

    const result = await authService.deleteAccount(userId, password, res);
    return res.status(200).json(result);
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    return next(error);
  }
};

export const resendVerificationEmail = async (req, res, next) => {
  try {
    const sanitized = sanitizeObject(req.body);
    const email = sanitized.email;
    const userId = email ? null : req.user?._id || req.auth?.userId;

    if (!userId && !email) {
      return res.status(400).json({
        success: false,
        message: 'Email or authentication is required to resend verification code.',
      });
    }

    const result = await authService.resendVerificationEmail(userId, email);
    return res.status(200).json(result);
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    return next(error);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const sanitized = sanitizeObject(req.body);
    const result = await authService.forgotPassword(sanitized.email);
    return res.status(200).json(result);
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    return next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const sanitized = sanitizeObject(req.body);
    const token = req.params.token || sanitized.token || sanitized.resetToken;
    const password = sanitized.password || sanitized.newPassword;

    const result = await authService.resetPassword(token, password, sanitized.email);
    return res.status(200).json(result);
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    return next(error);
  }
};

export const changePassword = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.auth?.userId;
    const sanitized = sanitizeObject(req.body);
    const oldPassword = sanitized.oldPassword || sanitized.currentPassword;
    const newPassword = sanitized.newPassword;

    const result = await authService.changePassword(
      userId,
      oldPassword,
      newPassword
    );
    return res.status(200).json(result);
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    return next(error);
  }
};

export const updateProfile = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.auth?.userId;
    const result = await authService.updateProfile(userId, req.body);
    return res.status(200).json(result);
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    return next(error);
  }
};

export const getAllUser = async (req, res, next) => {
  try {
    if (req.user?.role !== 'admin' && req.user?.role !== 'superAdmin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Admins only.',
      });
    }

    const users = await authService.getAllUser();
    return res.status(200).json({
      success: true,
      users,
      data: { users },
    });
  } catch (error) {
    return next(error);
  }
};

export const updateUser = async (req, res, next) => {
  try {
    if (req.user?.role !== 'admin' && req.user?.role !== 'superAdmin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Admins only.',
      });
    }

    const userId = req.params._id;
    const result = await authService.updateUser(userId, req.body);
    return res.status(200).json(result);
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    return next(error);
  }
};

export const deleteUser = async (req, res, next) => {
  try {
    if (req.user?.role !== 'admin' && req.user?.role !== 'superAdmin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Admins only.',
      });
    }

    const userId = req.params._id;
    const result = await authService.deleteUser(userId);
    return res.status(200).json(result);
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    return next(error);
  }
};

// Aliases for compatibility
export const register = AuthRegister;
export const login = AuthLogin;
export const selectRole = SelectRole;
export const getCurrentUser = checkAuth;
export const logout = Logout;
export const verify = VerifyAuth;

export default {
  AuthRegister,
  VerifyAuth,
  AuthLogin,
  SelectRole,
  checkAuth,
  Logout,
  deleteAccount,
  resendVerificationEmail,
  forgotPassword,
  resetPassword,
  updateProfile,
  changePassword,
  getAllUser,
  updateUser,
  deleteUser,
  register,
  login,
  getCurrentUser,
  logout,
  verify,
};
