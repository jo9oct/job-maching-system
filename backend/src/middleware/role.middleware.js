const requireRole = (...allowedRoles) => {
  if (allowedRoles.length === 0) {
    throw new Error('At least one allowed role is required.');
  }

  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    const assignedRoles = Array.isArray(req.user.roles) && req.user.roles.length > 0
      ? req.user.roles
      : [req.user.role];
    const normalizeRole = (role) => {
      if (typeof role !== 'string') return role;
      const normalizedRole = role.toLowerCase();
      if (normalizedRole === 'user') return 'job_seeker';
      if (normalizedRole === 'superadmin') return 'admin';
      return normalizedRole;
    };
    const normalizedRoles = assignedRoles.map(normalizeRole);
    const normalizedAllowedRoles = allowedRoles.map(normalizeRole);

    if (!normalizedAllowedRoles.some((role) => normalizedRoles.includes(role))) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to access this resource.',
      });
    }

    next();
  };
};

export default requireRole;