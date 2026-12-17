const requirePermission = (...requiredPermissions) => {
  if (requiredPermissions.length === 0) {
    throw new Error('At least one permission is required.');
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

    if (assignedRoles.includes('admin')) {
      return next();
    }

    const userPermissions = Array.isArray(req.user.permissions)
      ? req.user.permissions
      : [];

    const hasPermission = requiredPermissions.every(
      (permission) => userPermissions.includes(permission),
    );

    if (!hasPermission) {
      return res.status(403).json({
        success: false,
        message: 'You do not have the required permission.',
      });
    }

    next();
  };
};

export default requirePermission;