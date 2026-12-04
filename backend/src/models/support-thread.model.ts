import { Schema, model, type InferSchemaType, type Types } from 'mongoose';

const supportThreadSchema = new Schema(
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
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true, collection: 'support_threads' },
);

supportThreadSchema.index({ institutionId: 1, studentId: 1 }, { unique: true });

export type SupportThreadDocument = InferSchemaType<typeof supportThreadSchema> & {
  _id: Types.ObjectId;
};

export const SupportThreadModel = model('SupportThread', supportThreadSchema);
