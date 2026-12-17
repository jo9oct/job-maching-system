import bcrypt from 'bcryptjs';

const comparePassword = async (password, passwordHash) => {
  if (
    typeof password !== 'string' ||
    typeof passwordHash !== 'string' ||
    password.length === 0 ||
    passwordHash.length === 0
  ) {
    return false;
  }

  return bcrypt.compare(password, passwordHash);
};

export { comparePassword };
export default comparePassword;