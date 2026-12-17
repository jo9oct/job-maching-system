import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth2';
import User from '../models/User.js';
import generateTokenAndSetCookie from '../utils/token.utils.js';
import env from '../config/env.js';
import platformSettingsService from '../services/platformSettings.service.js';

function makeUniqueUsername(baseName) {
  const nameStr = String(baseName || 'user');
  const cleaned = nameStr.replace(/\s+/g, '').toLowerCase();
  const randomNum = Math.floor(Math.random() * 10000);
  return `${cleaned}${randomNum}`;
}

const clientID = process.env.GOOGLE_CLIENT_ID;
const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

if (clientID && clientSecret) {
  if (!env.google.callbackUrl) {
    throw new Error('GOOGLE_CALLBACK_URL must be set when Google OAuth is enabled.');
  }

  try {
    passport.use(
      new GoogleStrategy(
        {
          clientID,
          clientSecret,
          callbackURL: env.google.callbackUrl,
          passReqToCallback: true,
        },
        async (request, accessToken, refreshToken, profile, done) => {
          try {
            const email = profile.emails?.[0]?.value?.toLowerCase();
            const photo = profile.photos?.[0]?.value;
            const name = profile.displayName || 'user';

            if (!email) {
              return done(new Error('No email found in Google profile'), null);
            }

            let user = await User.findOne({ email });

            if (user) {
              if (!user.googleId) {
                user.googleId = profile.id;
                user.provider = 'google';
                user.profileImage = user.profileImage || photo;
                user.status = 'active';
                user.emailVerified = true;
                await user.save();
                } else if (user.roleSelected !== true) {
                  user.roleSelected = false;
                  await user.save();
              }
            } else {
              const registrationOpen =
                await platformSettingsService.getRegistrationOpen();
              if (!registrationOpen) {
                const error = new Error('New account registration is currently disabled.');
                error.statusCode = 403;
                error.code = 'REGISTRATION_CLOSED';
                return done(error, null);
              }

              const username = makeUniqueUsername(name);
              const nameParts = name.trim().split(/\s+/);
              const firstName = nameParts[0] || 'User';
              const lastName = nameParts.slice(1).join(' ') || 'User';

              user = await User.create({
                firstName,
                lastName,
                userName: username,
                email,
                googleId: profile.id,
                provider: 'google',
                profileImage: photo,
                status: 'active',
                emailVerified: true,
                role: 'job_seeker',
                roleSelected: false,
              });
            }

            return done(null, user);
          } catch (err) {
            return done(err, null);
          }
        }
      )
    );
  } catch (err) {
    console.warn('Google Strategy initialization warning:', err.message);
  }
}

export const intro = (req, res) => {
  res.send("<a href='/api/v1/auth/google'>Authenticate with Google</a>");
};

export const googleCallback = async (req, res) => {
  generateTokenAndSetCookie(res, req.user._id, req.user.tokenVersion || 0);

  const frontendURL = (process.env.FRONT_END_BASE_URL || 'http://localhost:2050').replace(/\/+$/, '');
  return res.redirect(`${frontendURL}/auth/callback`);
};

export const Profile = (req, res) => {
  res.send('Welcome ' + (req.user.userName || req.user.firstName));
};

export const fail = (req, res) => {
  res.status(401).send('Failed to login with Google');
};

export default {
  intro,
  googleCallback,
  Profile,
  fail,
};
