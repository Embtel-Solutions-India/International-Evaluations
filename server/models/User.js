const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: { 
    type: String, 
    required: true, 
    trim: true 
  },

  email: { 
    type: String, 
    required: true, 
    unique: true, 
    lowercase: true, 
    trim: true 
  },

  passwordHash: { 
    type: String, 
    required: true 
  },

  role: { 
    type: String, 
    enum: [
      'user', 
      'admin', 
      'hr_user', 
      'hr_admin', 
      'superadmin', 
      'overall_admin'
    ], 
    default: 'user' 
  },

  team: {
    type: String,
    enum: ['Sales', 'Marketing', 'Development', 'Professors', 'HR', 'Admin'],
    required: function () {
      return !['superadmin', 'overall_admin'].includes(this.role);
    },
  },

  isActive: { 
    type: Boolean, 
    default: true 
  },

  refreshTokenHash: { 
    type: String 
  },

  googleId: { 
    type: String, 
    sparse: true 
  },

  googleEmail: { 
    type: String 
  },

  googleLinked: { 
    type: Boolean, 
    default: false 
  },

  twoFactorEnabled: { 
    type: Boolean, 
    default: false 
  },

  professorProfile: {
    universityAffiliation: { type: String },
    department: { type: String },
    title: { type: String },
    expertise: [{ type: String }],
    bio: { type: String },
    available: { type: Boolean, default: true },
  },

}, { timestamps: true });

/* ================= INDEXES ================= */
userSchema.index({ team: 1, role: 1 });

/* ================= FIXED MIDDLEWARE ================= */

userSchema.pre('validate', async function () {

  // normalize role
  if (this.role === 'hr') {
    this.role = 'hr_admin';
  }

  // enforce team rules
  if (this.role === 'superadmin' || this.role === 'overall_admin') {
    this.team = undefined;
  } else if (this.role === 'hr_admin' || this.role === 'hr_user') {
    this.team = 'HR';
  }
});

/**
 * 🔐 Password hashing (IMPORTANT)
 */
userSchema.pre('save', async function () {
  if (!this.isModified('passwordHash')) return;

  const salt = await bcrypt.genSalt(10);
  this.passwordHash = await bcrypt.hash(this.passwordHash, salt);
});

/* ================= METHODS ================= */

userSchema.methods.matchPassword = async function (plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

userSchema.methods.toSafeObject = function () {
  const obj = this.toObject();

  delete obj.passwordHash;
  delete obj.refreshTokenHash;

  if (obj.role === 'superadmin' || obj.role === 'overall_admin') {
    delete obj.team;
  }

  return obj;
};


module.exports = mongoose.model('User', userSchema);