const mongoose = require('mongoose');
const { Schema } = mongoose;

const commentSchema = new Schema({
  authorId:  { type: Schema.Types.ObjectId, ref: 'User' },
  text:      { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
}, { _id: true });

const workUnitSchema = new Schema({
  userId:      { type: Schema.Types.ObjectId, ref: 'User', required: true },
  team:        { type: String, enum: ['Sales', 'Marketing', 'Development', 'Professors'], required: true },
  workType:    { type: String, enum: ['task', 'call', 'email', 'case_update', 'campaign', 'lead_update'], required: true },
  title:       { type: String, required: true, trim: true },
  description: { type: String },
  startTime:   { type: Date },
  endTime:     { type: Date },
  timerActive: { type: Boolean, default: false },
  status:      { type: String, enum: ['Pending', 'In Progress', 'Completed', 'Blocked'], default: 'Pending' },
  outputValue: { type: Number, default: 0 },
  tags:        [{ type: String }],
  date:        { type: Date, default: () => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }},
  comments:    [commentSchema],
  isRecurring: { type: Boolean, default: false },
  recurringPattern: { type: String },
}, { timestamps: true, discriminatorKey: 'kind' });

workUnitSchema.index({ userId: 1, date: -1 });
workUnitSchema.index({ team: 1, date: -1, status: 1 });
workUnitSchema.index({ date: -1, status: 1 });

const WorkUnit = mongoose.model('WorkUnit', workUnitSchema);

const SERVICE_TYPES = [
  'Academic Evaluation',
  'Course-by-Course Evaluation',
  'Expert Opinion Letter',
  'Work Experience Evaluation',
  'RFE Response',
  'NOID Response',
  'Business Plan',
  'Translation',
  'Other',
];

const VISA_CATEGORIES = ['H-1B', 'EB-2 NIW', 'EB-1A', 'O-1', 'TN', 'PERM', 'F-1', 'Other'];

// ── Sales ──────────────────────────────────────────────────────────────────
WorkUnit.discriminator('SalesUnit', new Schema({
  callsMade:        { type: Number, default: 0 },
  emailsSent:       { type: Number, default: 0 },
  leadsAdded:       { type: Number, default: 0 },
  leadStage:        { type: String, enum: ['Hot', 'Warm', 'Cold', 'Won', 'Lost'] },
  dealValue:        { type: Number },
  expectedCloseDate:{ type: Date },
  dailyRevenue:     { type: Number, default: 0 },
  weeklyForecast:   { type: Number },
  contactName:      { type: String },
  contactPhone:     { type: String },
  contactEmail:     { type: String },
  serviceInterest:  { type: String, enum: SERVICE_TYPES },
  visaCategory:     { type: String, enum: VISA_CATEGORIES },
}));

// ── Marketing ──────────────────────────────────────────────────────────────
WorkUnit.discriminator('MarketingUnit', new Schema({
  campaignType:      { type: String, enum: ['Employer', 'Attorney', 'Individual', 'Bulk'] },
  emailsSent:        { type: Number, default: 0 },
  openRate:          { type: Number },
  clickRate:         { type: Number },
  leadsGenerated:    { type: Number, default: 0 },
  conversionsToSales:{ type: Number, default: 0 },
  campaignCost:      { type: Number },
  campaignName:      { type: String },
  targetAudience:    { type: String, enum: ['Immigration Attorneys', 'HR Teams', 'Students', 'Professionals', 'Other'] },
  servicePromoted:   { type: String, enum: SERVICE_TYPES },
}));

// ── Development ────────────────────────────────────────────────────────────
WorkUnit.discriminator('DevelopmentUnit', new Schema({
  evaluationOrderId: { type: Schema.Types.ObjectId, ref: 'EvaluationOrder' },
  clientName:        { type: String },
  serviceType:       { type: String, enum: SERVICE_TYPES },
  stage:             { type: String },
  professorAssigned: { type: Schema.Types.ObjectId, ref: 'User' },
  statusUpdates: [{
    note:      { type: String },
    updatedAt: { type: Date, default: Date.now },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  }],
  deliveredAt: { type: Date },
}));

// ── Professors ─────────────────────────────────────────────────────────────
WorkUnit.discriminator('ProfessorsUnit', new Schema({
  evaluationOrderId:    { type: Schema.Types.ObjectId, ref: 'EvaluationOrder' },
  clientName:           { type: String },
  serviceType:          { type: String, enum: SERVICE_TYPES },
  expertLetterType:     { type: String, enum: ['H-1B', 'EB-2 NIW', 'EB-1A', 'O-1', 'TN', 'PERM', 'RFE', 'NOID', 'Other'] },
  universityAffiliation:{ type: String },
  letterDraftedAt:      { type: Date },
  letterApprovedAt:     { type: Date },
  sentToClientAt:       { type: Date },
  professorNotes:       { type: String },
  statusUpdates: [{
    note:      { type: String },
    updatedAt: { type: Date, default: Date.now },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  }],
}));

module.exports = WorkUnit;
