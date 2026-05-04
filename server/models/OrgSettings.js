const mongoose = require('mongoose');
const { Schema } = mongoose;

const orgSettingsSchema = new Schema({
  ceoZoomLink:       { type: String, default: '' },
  companyName:       { type: String, default: 'International Evaluations' },
  eodReportTime:     { type: String, default: '18:00' },
  emailNotifications:{ type: Boolean, default: false },
  smtpHost:          { type: String },
  smtpPort:          { type: Number },
  smtpUser:          { type: String },
  smtpPass:          { type: String },
  fromEmail:         { type: String },
  fromName:          { type: String, default: 'International Evaluations' },
  inboxEmail:        { type: String },
  sesRegion:         { type: String },
  visaCategories:    { type: [String], default: ['EB-2','H-1B','H-4','L-1','O-1','Family-Based','PERM','I-140','I-485'] },
  internalReviewers: { type: [String], default: ['Bhavya', 'Akashdeep'] },
  ghlWebhookSecret:  { type: String, default: '' },

  // Google Workspace / OAuth2
  googleClientId:     { type: String },
  googleClientSecret: { type: String },
  googleCallbackUrl:  { type: String },

  // Service Configuration
  defaultSlaDays:       { type: Number, default: 14 },
  rushSlaDays:          { type: Number, default: 5 },
  rushSurchargePercent: { type: Number, default: 50 },
  defaultEvaluationFee: { type: Number, default: 0 },

  // Notification Preferences
  notifyOnNewOrder:        { type: Boolean, default: true },
  notifyOnStageChange:     { type: Boolean, default: false },
  notifyOnOverdue:         { type: Boolean, default: true },
  notifyOnPaymentReceived: { type: Boolean, default: true },
  overdueAlertDays:        { type: Number, default: 2 },

  updatedBy:         { type: Schema.Types.ObjectId, ref: 'User' },
  updatedAt:         { type: Date },
}, { timestamps: true });

module.exports = mongoose.model('OrgSettings', orgSettingsSchema);
