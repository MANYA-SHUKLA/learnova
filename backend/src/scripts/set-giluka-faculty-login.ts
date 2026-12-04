/**
 * Point Dr. Mukesh Kumar Giluka at gilukasir@gmail.com and set the demo password.
 * Usage: pnpm exec tsx --env-file=.env src/scripts/set-giluka-faculty-login.ts
 */

import { Types } from 'mongoose';
import '../config/load-env.js';
import { connectMongo, disconnectMongo } from '../database/index.js';
import { DepartmentModel, FacultyModel, InstitutionModel } from '../models/index.js';
import { userRepository } from '../repositories/auth/index.js';
import { hashPassword } from '../security/index.js';
import { provisionLoginUser } from '../services/users/provision-login-user.js';
import { DEMO_PASSWORD, GILUKA_LOGIN_EMAIL } from '../seeds/monsoon-2026/constants.js';
import { resolveSeedInstitutionId } from '../seeds/seed-utils.js';
import { logger } from '../utils/logger/index.js';

const EMAIL = GILUKA_LOGIN_EMAIL.toLowerCase();
const LEGACY_EMAIL = 'mkg@learnova.test';
const FACULTY_CODE = 'M26-MKG';

async function main(): Promise<void> {
  await connectMongo();

  const institutionId = await resolveSeedInstitutionId();
  const institutionOid = new Types.ObjectId(institutionId);
  const institution = await InstitutionModel.findById(institutionOid).select('slug name').lean();
  if (!institution) {
    throw new Error(`Institution not found: ${institutionId}`);
  }

  const department = await DepartmentModel.findOne({
    institutionId: institutionOid,
    code: 'CSE',
    deletedAt: null,
  })
    .select('_id')
    .lean();

  const faculty = await FacultyModel.findOneAndUpdate(
    {
      institutionId: institutionOid,
      $or: [
        { facultyCode: FACULTY_CODE },
        { email: EMAIL },
        { email: LEGACY_EMAIL },
        { fullName: /giluka/i },
      ],
    },
    {
      $set: {
        email: EMAIL,
        firstName: 'Mukesh Kumar',
        lastName: 'Giluka',
        fullName: 'Dr. Mukesh Kumar Giluka',
        ...(department ? { departmentId: department._id } : {}),
        designation: 'assistant_professor',
        employmentType: 'full_time',
        isActive: true,
        status: 'active',
        deletedAt: null,
      },
      $setOnInsert: {
        employeeId: 'FAC-M26-MKG',
        facultyCode: FACULTY_CODE,
        institutionId: institutionOid,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );

  const provisioned = await provisionLoginUser({
    email: EMAIL,
    firstName: 'Mukesh Kumar',
    lastName: 'Giluka',
    institutionId,
    role: 'faculty',
    password: DEMO_PASSWORD,
    mustChangePassword: false,
  });
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  await userRepository.updateById(provisioned.userId, {
    passwordHash,
    mustChangePassword: false,
    isActive: true,
    isEmailVerified: true,
    failedLoginAttempts: 0,
    lockedUntil: null,
  });

  const slug = institution.slug;
  logger.info(
    {
      facultyId: String(faculty._id),
      email: EMAIL,
      institution: institution.name,
      signIn: `http://localhost:3000/en/login?campus=${slug}`,
    },
    'Giluka faculty login ready',
  );

  await disconnectMongo();
}

main().catch(async (err: unknown) => {
  logger.error({ err }, 'Giluka faculty login failed');
  try {
    await disconnectMongo();
  } catch {
    // ignore
  }
  process.exit(1);
});
