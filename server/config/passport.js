// Requires: npm install passport passport-google-oauth20  (in server/)
// Wire into app.js with:
//   const passport = require('passport');
//   require('./config/passport');
//   app.use(passport.initialize());

const passport = require('passport');
const { Strategy: GoogleStrategy } = require('passport-google-oauth20');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');

const signAccess = (payload) =>
  jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '15m' });

const signRefresh = (payload) =>
  jwt.sign(payload, process.env.JWT_REFRESH_SECRET, { expiresIn: '7d' });

passport.use(
  new GoogleStrategy(
    {
      clientID:     process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL:  process.env.GOOGLE_CALLBACK_URL || 'http://localhost:5000/api/auth/google/callback',
      scope: ['profile', 'email'],
    },
    async (_accessToken, _refreshToken, profile, done) => {
      try {
        const googleEmail = profile.emails?.[0]?.value?.toLowerCase();
        const googleId    = profile.id;

        // Find by googleId first, then fall back to matching email.
        let user = await User.findOne({ googleId });
        if (!user && googleEmail) {
          user = await User.findOne({ email: googleEmail });
        }

        if (!user) {
          return done(null, false, { message: 'No CRM account found for this Google account. Ask your admin to create your account first.' });
        }
        if (!user.isActive) {
          return done(null, false, { message: 'Account is inactive.' });
        }

        // Link Google account if not yet linked.
        if (!user.googleLinked) {
          user.googleId     = googleId;
          user.googleEmail  = googleEmail;
          user.googleLinked = true;
          await user.save();
        }

        return done(null, user);
      } catch (e) {
        return done(e);
      }
    }
  )
);

// Called after successful OAuth — issues JWT pair and redirects to client.
passport.handleCallback = async (req, res) => {
  try {
    const user = req.user;
    const payload = {
      _id:  user._id,
      role: user.role,
      ...(user.role !== 'superadmin' ? { team: user.team } : {}),
    };
    const accessToken  = signAccess(payload);
    const refreshToken = signRefresh(payload);
    user.refreshTokenHash = await bcrypt.hash(refreshToken, 10);
    await user.save();

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    // Redirect to client with token in query param (client reads and stores it).
    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
    res.redirect(`${clientUrl}/auth/callback?token=${accessToken}`);
  } catch (e) {
    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
    res.redirect(`${clientUrl}/login?error=oauth_failed`);
  }
};

module.exports = passport;
