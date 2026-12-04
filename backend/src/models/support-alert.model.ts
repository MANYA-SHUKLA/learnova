import { Schema, model, type InferSchemaType, type Types } from 'mongoose';

const facultySnapshotSchema = new Schema(
  {
    facultyId: { type: Schema.Types.ObjectId, ref: 'Faculty', required: true },
    fullName: { type: String, required: true },
    gender: { type: String, default: null },
  },
  { _id: false },
);

const studentSnapshotSchema = new Schema(
  {
    fullName: { type: String, required: true },
    email: { type: String, required: true },
    rollNumber: { type: String, default: null },
    yearOfStudy: { type: Number, default: null },
    semesterLabel: { type: String, required: true },
  },
  { _id: false },
);

const supportAlertSchema = new Schema(
  {
    institutionId: {
      type: Schema.Types.ObjectId,
      ref: 'Institution',
      required: true,
      index: true,
    },
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
      index: true,
    },
    threadId: {
      type: Schema.Types.ObjectId,
      ref: 'SupportThread',
      required: true,
    },
    status: {
      type: String,
      enum: ['new', 'acknowledged'],
      default: 'new',
      index: true,
    },
    excerpts: { type: [String], default: [] },
    studentSnapshot: { type: studentSnapshotSchema, required: true },
    suggestedFaculty: { type: facultySnapshotSchema, default: null },
    emailSentTo: { type: [String], default: [] },
    notifiedAt: { type: Date, default: null },
    acknowledgedAt: { type: Date, default: null },
    acknowledgedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, collection: 'support_alerts' },
);

supportAlertSchema.index({ institutionId: 1, createdAt: -1 });
supportAlertSchema.index({ studentId: 1, createdAt: -1 });

export type SupportAlertDocument = InferSchemaType<typeof supportAlertSchema> & {
  _id: Types.ObjectId;
};

export const SupportAlertModel = model('SupportAlert', supportAlertSchema);
