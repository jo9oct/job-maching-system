import bcrypt from 'bcryptjs';

const DEFAULT_SALT_ROUNDS = 12;

const hashPassword = async (
  password,
  saltRounds = DEFAULT_SALT_ROUNDS,
) => {
  if (typeof password !== 'string' || password.length === 0) {
    throw new TypeError('Password must be a non-empty string.');
  }

  if (
    !Number.isInteger(saltRounds) ||
    saltRounds < 8 ||
    saltRounds > 15
  ) {
    throw new RangeError('Salt rounds must be an integer between 8 and 15.');
  }

  return bcrypt.hash(password, saltRounds);
};

export { hashPassword };
export default hashPassword;