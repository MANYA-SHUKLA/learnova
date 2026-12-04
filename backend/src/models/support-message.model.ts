import { Schema, model, type InferSchemaType, type Types } from 'mongoose';

const supportMessageSchema = new Schema(
  {
    institutionId: {
      type: Schema.Types.ObjectId,
      ref: 'Institution',
      required: true,
      index: true,
    },
    threadId: {
      type: Schema.Types.ObjectId,
      ref: 'SupportThread',
      required: true,
      index: true,
    },
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
      index: true,
    },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true, maxlength: 4000 },
    crisis: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'support_messages' },
);

supportMessageSchema.index({ threadId: 1, createdAt: 1 });
supportMessageSchema.index({ threadId: 1, role: 1, createdAt: -1 });

export type SupportMessageDocument = InferSchemaType<typeof supportMessageSchema> & {
  _id: Types.ObjectId;
};

export const SupportMessageModel = model('SupportMessage', supportMessageSchema);
