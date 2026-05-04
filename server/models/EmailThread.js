const mongoose = require('mongoose');

const emailThreadSchema = new mongoose.Schema({
  evaluationOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'EvaluationOrder' },
  clientName:        { type: String, required: true },
  clientEmail:       { type: String, required: true, lowercase: true },
  subject:           { type: String, required: true },
  direction:         { type: String, enum: ['outbound', 'inbound'], required: true },
  bodyHtml:          { type: String },
  bodyText:          { type: String },
  sentBy:            { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  sentAt:            { type: Date, default: Date.now },
  loggedBy:          { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  isReply:           { type: Boolean, default: false },
  messageId:         { type: String },
  status:            { type: String, enum: ['sent', 'delivered', 'failed', 'logged'], default: 'sent' },
  sesMessageId:      { type: String },
  errorMessage:      { type: String },
}, { timestamps: true });

emailThreadSchema.index({ evaluationOrderId: 1, createdAt: -1 });
emailThreadSchema.index({ clientEmail: 1, createdAt: -1 });

module.exports = mongoose.model('EmailThread', emailThreadSchema);
