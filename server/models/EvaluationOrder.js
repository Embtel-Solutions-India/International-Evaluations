const mongoose = require('mongoose');
const { Schema } = mongoose;

const STAGES = [
  'New Inquiry',
  'Documents Requested',
  'Documents Received',
  'Evaluation In Progress',
  'Professor Assignment',
  'Draft Ready for Review',
  'Client Review',
  'Revisions Requested',
  'Final Report Ready',
  'Delivered',
  'Rejected / Cancelled',
];

const SERVICE_TYPES = [
  'Academic Evaluation',
  'Course-by-Course Evaluation',
  'Expert Opinion Letter',
  'Work Experience Evaluation',
  'RFE Response',
  'NOID Response',
  'Business Plan',
  'Translation',
  'H-1B Package',
  'EB-2 NIW Package',
  'EB-1A Package',
  'PERM Evaluation',
  'TN Evaluation',
  'Other',
];

const stageHistorySchema = new Schema({
  stage:   { type: String },
  movedAt: { type: Date, default: Date.now },
  movedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  notes:   { type: String },
}, { _id: false });

const statusUpdateSchema = new Schema({
  note:      { type: String, required: true },
  updatedAt: { type: Date, default: Date.now },
  updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { _id: false });

const evaluationOrderSchema = new Schema({
  orderId:    { type: String, unique: true },

  clientName:    { type: String, required: true, trim: true },
  clientEmail:   { type: String, required: true, lowercase: true, trim: true },
  clientPhone:   { type: String },
  clientCountry: { type: String },

  serviceType: {
    type: String,
    required: true,
    enum: SERVICE_TYPES,
  },
  visaCategory: {
    type: String,
    enum: ['H-1B', 'EB-2 NIW', 'EB-1A', 'O-1', 'TN', 'PERM', 'F-1',
           'Green Card', 'Employment', 'Licensure', 'Admissions', 'Other'],
  },

  assignedSalesRep:  { type: Schema.Types.ObjectId, ref: 'User' },
  assignedEvaluator: { type: Schema.Types.ObjectId, ref: 'User' },
  assignedProfessor: { type: Schema.Types.ObjectId, ref: 'User' },
  internalReviewer:  { type: String },

  stage: {
    type: String,
    enum: STAGES,
    default: 'New Inquiry',
  },
  stageEnteredAt: { type: Date, default: Date.now },
  stageHistory:   [stageHistorySchema],
  statusUpdates:  [statusUpdateSchema],

  priority:          { type: String, enum: ['High', 'Medium', 'Low'], default: 'Medium' },
  requestedDeadline: { type: Date },
  slaDeadline:       { type: Date },
  deliveredAt:       { type: Date },

  price:       { type: Number },
  paid:        { type: Boolean, default: false },
  paymentDate: { type: Date },

  documentsRequired: [{ type: String }],
  documentsReceived: [{ type: String }],

  leadSource: {
    type: String,
    enum: ['Website', 'Referral', 'Attorney', 'Social Media',
           'Email Campaign', 'Direct', 'Other'],
  },
  referredBy: { type: String },
  notes:      { type: String },
}, { timestamps: true });

evaluationOrderSchema.virtual('daysInCurrentStage').get(function () {
  return Math.floor((Date.now() - this.stageEnteredAt) / 86400000);
});

evaluationOrderSchema.virtual('isOverdue').get(function () {
  if (!this.slaDeadline) return false;
  return this.slaDeadline < new Date() &&
    !['Delivered', 'Rejected / Cancelled'].includes(this.stage);
});

evaluationOrderSchema.set('toJSON', { virtuals: true });
evaluationOrderSchema.set('toObject', { virtuals: true });

evaluationOrderSchema.pre('save', async function () {
  if (!this.orderId) {
    const year = new Date().getFullYear();
    let attempts = 0;
    let candidate;
    do {
      const rand = String(Math.floor(1000 + Math.random() * 9000));
      candidate = `IE-${year}-${rand}`;
      attempts += 1;
      if (attempts > 20) {
        throw new Error('Failed to generate unique order ID');
      }
    } while (await this.constructor.exists({ orderId: candidate }));
    this.orderId = candidate;
  }
  if (this.isModified('stage') && !this.isNew) {
    this.stageEnteredAt = new Date();
  }
});

evaluationOrderSchema.index({ assignedSalesRep: 1 });
evaluationOrderSchema.index({ assignedEvaluator: 1 });
evaluationOrderSchema.index({ assignedProfessor: 1 });
evaluationOrderSchema.index({ stage: 1 });
evaluationOrderSchema.index({ slaDeadline: 1 });
evaluationOrderSchema.index({ clientEmail: 1 });

module.exports = mongoose.model('EvaluationOrder', evaluationOrderSchema);
module.exports.STAGES = STAGES;
module.exports.SERVICE_TYPES = SERVICE_TYPES;
