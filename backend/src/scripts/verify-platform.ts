/**
 * Platform verification — health, auth, RBAC, pages, DB collections, seed counts.
 * Usage (from repo root):
 *   pnpm verify:platform
 * Or from backend:
 *   pnpm verify:platform
 */

import '../config/load-env.js';
import mongoose from 'mongoose';
import { connectMongo, disconnectMongo } from '../database/index.js';
import { signRoleHint } from '../services/auth/role-hint.js';

const API = process.env.SMOKE_API_URL ?? 'http://127.0.0.1:4000/api/v1';
const WEB = process.env.SMOKE_WEB_URL ?? 'http://127.0.0.1:3000';

const CREDS = {
  admin: {
    email: 'shuklamanya99@gmail.com',
    password: process.env.SMOKE_ADMIN_PASSWORD ?? 'Admin@Test1',
  },
  faculty: { email: 'noreply@moonair.in', password: 'MANYAshukl@1' },
  student: { email: 'geragunjan02@gmail.com', password: 'MANYAshukla@1' },
} as const;

interface LoginResult {
  token: string;
  role: string;
  cookies: string;
}

async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; token?: string; cookies?: string } = {},
): Promise<{ status: number; json: T; headers: Headers }> {
  const res = await fetch(`${API}${path}`, {
    method: options.method ?? (options.body ? 'POST' : 'GET'),
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...(options.cookies ? { Cookie: options.cookies } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let json: T;
  try {
    json = JSON.parse(text) as T;
  } catch {
    json = { raw: text } as T;
  }
  return { status: res.status, json, headers: res.headers };
}

function extractCookies(setCookie: string | null): string {
  if (!setCookie) return '';
  return setCookie
    .split(/,(?=\s*[^;]+=[^;]+)/)
    .map((c) => c.split(';')[0]?.trim())
    .filter(Boolean)
    .join('; ');
}

async function login(role: keyof typeof CREDS): Promise<LoginResult | null> {
  const res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(CREDS[role]),
  });
  const json = (await res.json()) as {
    success: boolean;
    data?: { accessToken: string; user: { role: string; permissions?: string[] } };
    error?: { message?: string; code?: string };
  };
  if (!json.success || !json.data) {
    const msg = json.error?.message ?? String(res.status);
    const hint = msg.toLowerCase().includes('too many')
      ? ' (auth rate limit — wait ~1 min, re-run)'
      : '';
    console.log(`  LOGIN FAIL (${role}): ${msg}${hint}`);
    return null;
  }
  const cookies = extractCookies(res.headers.get('set-cookie'));
  return {
    token: json.data.accessToken,
    role: json.data.user.role,
    cookies,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function pageStatus(path: string, cookies = '', role?: string): Promise<number> {
  const cookieParts = [cookies, 'learnova_session=1'];
  if (role) {
    const hint = signRoleHint(role);
    if (hint) cookieParts.push(`learnova_role=${encodeURIComponent(hint)}`);
  }
  const res = await fetch(`${WEB}${path}`, {
    redirect: 'follow',
    headers:
      cookieParts.filter(Boolean).length > 0
        ? { Cookie: cookieParts.filter(Boolean).join('; ') }
        : {},
  });
  return res.status;
}

/** True when the user cannot access the requested path (403, /forbidden, or redirect away). */
async function pageAccessBlocked(
  path: string,
  cookies: string,
  role: string,
  blockedSegment: string,
): Promise<boolean> {
  const hint = signRoleHint(role) ?? role;
  const cookieHeader = `${cookies}; learnova_session=1; learnova_role=${encodeURIComponent(hint)}`;

  const manual = await fetch(`${WEB}${path}`, {
    redirect: 'manual',
    headers: { Cookie: cookieHeader },
  });
  if (manual.status === 403) return true;
  const manualBody = await manual.text();
  if (manualBody.includes('Access denied') || manualBody.includes('>403<')) return true;

  const res = await fetch(`${WEB}${path}`, {
    redirect: 'follow',
    headers: { Cookie: cookieHeader },
  });
  const body = await res.text();
  if (res.status === 403 || body.includes('Access denied') || body.includes('>403<')) return true;
  const finalUrl = res.url.toLowerCase();
  if (finalUrl.includes('/forbidden')) return true;
  if (finalUrl.includes('/login')) return true;
  if (res.status < 200 || res.status >= 400) return true;
  return !finalUrl.includes(blockedSegment.toLowerCase());
}

interface ApiListResponse {
  success: boolean;
  data?: { items?: unknown[] };
  meta?: { total?: number };
}

interface ApiProbe {
  path: string;
  expectOk: boolean;
  label?: string;
}

function listTotal(json: ApiListResponse): number {
  return json.meta?.total ?? json.data?.items?.length ?? 0;
}

function pass(ok: boolean): string {
  return ok ? 'PASS' : 'FAIL';
}

function track(failures: string[], label: string, ok: boolean): string {
  if (!ok) failures.push(label);
  return pass(ok);
}

async function main(): Promise<void> {
  const failures: string[] = [];
  console.log('\n=== Backend Health ===');
  for (const path of ['/health', '/ready', '/live']) {
    const { status, json } = await api<{ success?: boolean; data?: { status?: string } }>(path);
    const ok = status === 200 && (json as { success?: boolean }).success !== false;
    console.log(`  GET /api/v1${path}: HTTP ${status} ${pass(ok)}`);
  }

  console.log('\n=== Authentication ===');
  const admin = await login('admin');
  await sleep(300);
  const faculty = await login('faculty');
  await sleep(300);
  const student = await login('student');
  console.log(`  Login admin: ${admin ? pass(true) : 'FAIL (run set-admin-password.ts)'}`);
  console.log(`  Login faculty: ${faculty ? pass(true) : 'FAIL (run pnpm seed:demo)'}`);
  console.log(
    `  Login student: ${student ? pass(true) : 'FAIL (run pnpm seed:demo or wait for rate limit)'}`,
  );

  let adminCourseTotal = 0;
  let adminStudentTotal = 0;
  if (admin) {
    const [adminCourses, adminStudents] = await Promise.all([
      api<ApiListResponse>('/courses?page=1&limit=1', { token: admin.token }),
      api<ApiListResponse>('/students?page=1&limit=1', { token: admin.token }),
    ]);
    adminCourseTotal = listTotal(adminCourses.json);
    adminStudentTotal = listTotal(adminStudents.json);
  }

  if (admin && faculty) {
    const facultyCourses = await api<ApiListResponse>('/courses?page=1&limit=1', {
      token: faculty.token,
    });
    const facultyTotal = listTotal(facultyCourses.json);
    const scoped = facultyTotal > 0 && adminCourseTotal > facultyTotal;
    console.log(
      `\n=== RBAC (Faculty scope smoke) ===\n  Faculty course count scoped vs admin (${facultyTotal}/${adminCourseTotal}): ${track(failures, 'Faculty course count scoped vs admin', scoped)}`,
    );
  }

  if (admin) {
    const me = await api<{ success: boolean }>('/auth/me', { token: admin.token });
    console.log(`  GET /auth/me (admin): ${pass(me.status === 200 && me.json.success)}`);

    const meWithHint = await api<{
      success: boolean;
      data?: { roleHint?: string; user?: { role?: string } };
    }>('/auth/me', { token: admin.token });
    const roleHint = meWithHint.json.data?.roleHint ?? '';
    const signedHint = roleHint.split('.').length === 3;
    console.log(
      `  GET /auth/me roleHint (signed): ${track(failures, 'Auth me returns signed roleHint', signedHint)}`,
    );

    const sessions = await api<{ success: boolean; data?: { sessions?: unknown[] } }>(
      '/auth/sessions',
      { token: admin.token },
    );
    const sessionCount = Array.isArray(sessions.json.data?.sessions)
      ? sessions.json.data.sessions.length
      : 0;
    console.log(`  GET /auth/sessions: ${pass(sessions.json.success)} (${sessionCount} active)`);

    if (admin.cookies) {
      const refresh = await api<{ success: boolean; error?: { message?: string } }>(
        '/auth/refresh',
        { method: 'POST', cookies: admin.cookies },
      );
      const refreshOk = refresh.json.success;
      const rateLimited = refresh.json.error?.message?.toLowerCase().includes('too many');
      console.log(`  POST /auth/refresh: ${rateLimited ? 'SKIP (rate limited)' : pass(refreshOk)}`);
    }

    const logout = await api<{ success: boolean }>('/auth/logout', {
      method: 'POST',
      token: admin.token,
      cookies: admin.cookies,
    });
    console.log(`  POST /auth/logout: ${pass(logout.json.success)}`);
    // Re-authenticate — later API checks need a valid admin token after logout probe.
    const adminRelogin = await login('admin');
    if (adminRelogin) {
      Object.assign(admin, adminRelogin);
    }
  }

  await sleep(500);
  const forgot = await api<{ success: boolean; error?: { message?: string } }>(
    '/auth/forgot-password',
    { method: 'POST', body: { email: 'shuklamanya99@gmail.com' } },
  );
  const forgotRateLimited = forgot.json.error?.message?.toLowerCase().includes('too many');
  console.log(
    `  POST /auth/forgot-password: ${forgotRateLimited ? 'SKIP (rate limited)' : pass(forgot.status === 200 && forgot.json.success)}`,
  );

  for (const [name, path] of [
    ['Forgot Password page', '/en/forgot-password'],
    ['Reset Password page', '/en/reset-password'],
    ['Verify Email page', '/en/verify-email'],
    ['Sessions page', '/en/sessions'],
  ] as const) {
    const code = admin ? await pageStatus(path, admin.cookies, admin.role) : await pageStatus(path);
    console.log(`  ${name}: HTTP ${code} ${pass(code === 200)}`);
  }

  console.log('\n=== Faculty Pages ===');
  const facultyPages: [string, string][] = [
    ['Dashboard', '/en/faculty/dashboard'],
    ['My Courses', '/en/faculty/enrollments'],
    ['Assignments', '/en/faculty/assignments'],
    ['Labs', '/en/faculty/practice-labs'],
    ['Projects', '/en/faculty/projects'],
    ['Quizzes', '/en/faculty/quizzes'],
    ['Exams', '/en/faculty/exams'],
    ['Gradebook', '/en/faculty/gradebook'],
    ['Profile', '/en/faculty/profile'],
  ];
  if (faculty) {
    for (const [name, path] of facultyPages) {
      const code = await pageStatus(path, faculty.cookies, faculty.role);
      console.log(`  ${name}: HTTP ${code} ${pass(code === 200)}`);
    }
  } else {
    console.log('  Skipped — faculty login unavailable');
  }

  console.log('\n=== Student Pages ===');
  const studentPages: [string, string][] = [
    ['Dashboard', '/en/student/dashboard'],
    ['Courses', '/en/student/enrollments'],
    ['Learning', '/en/student/progress'],
    ['Assignments', '/en/student/assignments'],
    ['Practice Labs', '/en/student/practice-labs'],
    ['Projects', '/en/student/projects'],
    ['Quizzes', '/en/student/quizzes'],
    ['Exams', '/en/student/exams'],
    ['Grades', '/en/student/grades'],
    ['Certificates', '/en/student/certificates'],
    ['Profile', '/en/student/profile'],
  ];
  if (student) {
    for (const [name, path] of studentPages) {
      const code = await pageStatus(path, student.cookies, student.role);
      console.log(`  ${name}: HTTP ${code} ${pass(code === 200)}`);
    }
  } else {
    console.log('  Skipped — student login unavailable');
  }

  console.log('\n=== RBAC (Pages) ===');
  if (faculty) {
    const institutionBlocked = await pageAccessBlocked(
      '/en/institution/dashboard',
      faculty.cookies,
      faculty.role,
      '/institution/',
    );
    const studentBlocked = await pageAccessBlocked(
      '/en/student/dashboard',
      faculty.cookies,
      faculty.role,
      '/student/dashboard',
    );
    console.log(
      `  Faculty blocked from institution dashboard: ${track(failures, 'Faculty blocked from institution dashboard', institutionBlocked)}`,
    );
    console.log(
      `  Faculty blocked from student dashboard: ${track(failures, 'Faculty blocked from student dashboard', studentBlocked)}`,
    );
  }
  if (student) {
    const facultyBlocked = await pageAccessBlocked(
      '/en/faculty/dashboard',
      student.cookies,
      student.role,
      '/faculty/',
    );
    const institutionBlocked = await pageAccessBlocked(
      '/en/institution/dashboard',
      student.cookies,
      student.role,
      '/institution/',
    );
    const institutionStudentsBlocked = await pageAccessBlocked(
      '/en/institution/students',
      student.cookies,
      student.role,
      '/institution/students',
    );

    console.log(
      `  Student blocked from faculty dashboard: ${track(failures, 'Student blocked from faculty dashboard', facultyBlocked)}`,
    );
    console.log(
      `  Student blocked from institution dashboard: ${track(failures, 'Student blocked from institution dashboard', institutionBlocked)}`,
    );
    console.log(
      `  Student blocked from institution students: ${track(failures, 'Student blocked from institution students', institutionStudentsBlocked)}`,
    );
  }
  if (admin) {
    const studentBlocked = await pageAccessBlocked(
      '/en/student/dashboard',
      admin.cookies,
      admin.role,
      '/student/dashboard',
    );
    console.log(
      `  Admin blocked from student dashboard: ${track(failures, 'Admin blocked from student dashboard', studentBlocked)}`,
    );
  }

  console.log('\n=== RBAC (API) ===');
  if (faculty) {
    const readProbes: ApiProbe[] = [
      { path: '/courses?page=1&limit=5', expectOk: true, label: 'Faculty read courses' },
      {
        path: '/students?page=1&limit=5',
        expectOk: true,
        label: 'Faculty read enrolled students (student:read)',
      },
      {
        path: '/institution-settings',
        expectOk: false,
        label: 'Faculty read settings (must deny)',
      },
    ];
    for (const p of readProbes) {
      const r = await api<{ success: boolean }>(p.path, { token: faculty.token });
      const ok = p.expectOk ? r.json.success : !r.json.success;
      console.log(`  ${p.label}: ${track(failures, p.label ?? p.path, ok)}`);
    }

    const facultyList = await api<ApiListResponse>('/faculty?page=1&limit=5', {
      token: faculty.token,
    });
    const facultyListTotal = listTotal(facultyList.json);
    console.log(
      `  Faculty list scoped to self (<=1): ${track(failures, 'Faculty list scoped to self (<=1)', facultyList.json.success && facultyListTotal <= 1)} (${facultyListTotal})`,
    );

    const facultyStats = await api<{ success: boolean }>('/faculty/stats', {
      token: faculty.token,
    });
    console.log(
      `  Faculty stats (must deny): ${track(failures, 'Faculty stats (must deny)', !facultyStats.json.success)}`,
    );
    const patchSettings = await api<{ success: boolean }>('/institution-settings', {
      method: 'PATCH',
      token: faculty.token,
      body: { timezone: 'UTC' },
    });
    console.log(
      `  Faculty PATCH settings (must deny): ${track(failures, 'Faculty PATCH settings (must deny)', !patchSettings.json.success)}`,
    );
    const createStudent = await api<{ success: boolean }>('/students', {
      method: 'POST',
      token: faculty.token,
      body: {
        studentId: 'RBAC-TEST',
        firstName: 'Test',
        lastName: 'User',
        email: 'rbac-test@learnova.test',
      },
    });
    console.log(
      `  Faculty POST student (must deny): ${track(failures, 'Faculty POST student (must deny)', !createStudent.json.success)}`,
    );
  }

  if (student) {
    const createFaculty = await api<{ success: boolean }>('/faculty', {
      method: 'POST',
      token: student.token,
      body: {
        employeeId: 'RBAC-TEST',
        firstName: 'Test',
        lastName: 'Faculty',
        email: 'rbac-faculty@learnova.test',
      },
    });
    console.log(
      `  Student POST faculty (must deny): ${track(failures, 'Student POST faculty (must deny)', !createFaculty.json.success)}`,
    );

    const readFaculty = await api<{ success: boolean }>('/faculty?page=1&limit=5', {
      token: student.token,
    });
    console.log(
      `  Student read faculty list (must deny): ${track(failures, 'Student read faculty list (must deny)', !readFaculty.json.success)}`,
    );

    const readInstitution = await api<{ success: boolean }>('/institution-settings', {
      token: student.token,
    });
    console.log(
      `  Student read institution settings (must deny): ${track(failures, 'Student read institution settings (must deny)', !readInstitution.json.success)}`,
    );

    const readStudents = await api<ApiListResponse>('/students?page=1&limit=5', {
      token: student.token,
    });
    const studentListTotal = listTotal(readStudents.json);
    console.log(
      `  Student list scoped to self (<=1): ${track(failures, 'Student list scoped to self (<=1)', readStudents.json.success && studentListTotal <= 1)} (${studentListTotal})`,
    );

    const ownGrades = await api<{ success: boolean }>('/gradebook/dashboard/student', {
      token: student.token,
    });
    console.log(`  Student own gradebook dash: ${pass(ownGrades.json.success)}`);

    const ownCertificates = await api<{
      success: boolean;
      data?: {
        certificateCount?: number;
        recentCertificates?: { verificationCode?: string }[];
      };
    }>('/certificates/dashboard/student', { token: student.token });
    const certCount =
      ownCertificates.json.data?.certificateCount ??
      ownCertificates.json.data?.recentCertificates?.length ??
      0;
    console.log(
      `  Student own certificates: ${track(failures, 'Student own certificates', ownCertificates.json.success && certCount > 0)} (${certCount})`,
    );

    const verifyCode = ownCertificates.json.data?.recentCertificates?.[0]?.verificationCode;
    if (verifyCode) {
      const publicVerify = await api<{ success: boolean; data?: { valid?: boolean } }>(
        `/verify/${encodeURIComponent(verifyCode)}`,
      );
      console.log(
        `  Public certificate verify: ${track(failures, 'Public certificate verify', publicVerify.status === 200 && publicVerify.json.success)}`,
      );
      const verifyPage = await pageStatus(`/en/verify/${encodeURIComponent(verifyCode)}`);
      console.log(
        `  Verify page: HTTP ${verifyPage} ${track(failures, 'Verify page HTTP 200', verifyPage === 200)}`,
      );
    } else {
      console.log('  Public certificate verify: SKIP (no seeded verification code)');
    }
  }

  if (faculty) {
    const facultyRevokeDenied = await api<{ success: boolean }>('/certificates/revoke', {
      method: 'POST',
      token: faculty.token,
      body: { certificateId: '507f1f77bcf86cd799439011', reason: 'RBAC test' },
    });
    console.log(
      `  Faculty revoke denied: ${track(failures, 'Faculty revoke denied', !facultyRevokeDenied.json.success)}`,
    );
  }

  if (faculty && student) {
    const facultyCourses = await api<ApiListResponse>('/courses?page=1&limit=5', {
      token: faculty.token,
    });
    const facultyStudents = await api<ApiListResponse>('/students?page=1&limit=5', {
      token: faculty.token,
    });
    const courseTotal = listTotal(facultyCourses.json);
    const studentTotal = listTotal(facultyStudents.json);
    console.log(
      `  Faculty scoped courses (>0): ${track(failures, 'Faculty scoped courses (>0)', courseTotal > 0)} (${courseTotal})`,
    );
    console.log(
      `  Faculty scoped students (>0): ${track(failures, 'Faculty scoped students (>0)', studentTotal > 0)} (${studentTotal})`,
    );

    if (adminCourseTotal > 0) {
      const studentsScoped = studentTotal < adminStudentTotal;
      console.log(
        `  Faculty student count scoped vs admin (${studentTotal}/${adminStudentTotal}): ${track(failures, 'Faculty student count scoped vs admin', studentsScoped)}`,
      );
    }
  }

  if (admin) {
    const inst = await api<{ success: boolean }>('/campuses?page=1&limit=1', {
      token: admin.token,
    });
    console.log(`  Admin campuses: ${track(failures, 'Admin campuses', inst.json.success)}`);

    const instReport = await api<{ success: boolean }>('/reports/institution', {
      token: admin.token,
    });
    console.log(
      `  Admin institution report: ${track(failures, 'Admin institution report', instReport.json.success)}`,
    );

    const adminCerts = await api<{ success: boolean }>('/certificates?page=1&limit=1', {
      token: admin.token,
    });
    console.log(
      `  Admin certificates list: ${track(failures, 'Admin certificates list', adminCerts.json.success)}`,
    );
  }

  if (faculty) {
    const facultyCourses = await api<ApiListResponse>('/courses?page=1&limit=1', {
      token: faculty.token,
    });
    const firstCourseId = (
      facultyCourses.json.data?.items?.[0] as { id?: string; _id?: string } | undefined
    )?.id;
    const courseParam = firstCourseId ?? '507f1f77bcf86cd799439011';
    const facultyReport = await api<{ success: boolean }>(
      `/reports/faculty?courseId=${courseParam}`,
      { token: faculty.token },
    );
    const facultyReportOk = facultyReport.status === 200 && facultyReport.json.success;
    console.log(
      `  Faculty report (scoped course): ${track(failures, 'Faculty report (scoped course)', facultyReportOk)}`,
    );
  }

  console.log('\n=== Notifications (Step 17) ===');
  if (student) {
    const notifList = await api<{
      success: boolean;
      data?: { items?: unknown[]; unreadCount?: number };
    }>('/notifications?page=1&limit=10', { token: student.token });
    const notifUnread = await api<{ success: boolean; data?: { unreadCount?: number } }>(
      '/notifications/unread-count',
      { token: student.token },
    );
    console.log(
      `  Student notification list: ${track(failures, 'Student notification list', notifList.json.success)}`,
    );
    console.log(
      `  Student unread count: ${track(failures, 'Student unread count', notifUnread.json.success)}`,
    );
    const notifPage = await pageStatus('/en/notifications', student.cookies, student.role);
    console.log(
      `  Notifications page: HTTP ${notifPage} ${track(failures, 'Notifications page HTTP 200', notifPage === 200)}`,
    );
  } else {
    console.log('  Skipped — student login unavailable');
  }

  if (admin) {
    const adminNotif = await api<{ success: boolean }>('/notifications/unread-count', {
      token: admin.token,
    });
    console.log(
      `  Admin unread count: ${track(failures, 'Admin unread count', adminNotif.json.success)}`,
    );
    const adminReportsPage = await pageStatus('/en/institution/reports', admin.cookies, admin.role);
    console.log(
      `  Institution reports page: HTTP ${adminReportsPage} ${track(failures, 'Institution reports page HTTP 200', adminReportsPage === 200)}`,
    );
    const adminCertsPage = await pageStatus(
      '/en/institution/certificates',
      admin.cookies,
      admin.role,
    );
    console.log(
      `  Institution certificates page: HTTP ${adminCertsPage} ${track(failures, 'Institution certificates page HTTP 200', adminCertsPage === 200)}`,
    );
  }

  console.log('\n=== Reports (Step 16) ===');
  if (student) {
    const studentReport = await api<{ success: boolean }>('/reports/student', {
      token: student.token,
    });
    console.log(
      `  Student own report: ${track(failures, 'Student own report', studentReport.json.success)}`,
    );
  } else {
    console.log('  Skipped — student login unavailable');
  }

  console.log('\n=== Permissions (role bundles) ===');
  if (admin && faculty && student) {
    const permChecks = [
      { label: 'admin', token: admin.token, perm: 'certificate:manage', expect: true },
      { label: 'faculty', token: faculty.token, perm: 'certificate:write', expect: true },
      { label: 'faculty', token: faculty.token, perm: 'certificate:manage', expect: false },
      { label: 'student', token: student.token, perm: 'certificate:read', expect: true },
      { label: 'student', token: student.token, perm: 'gradebook:write', expect: false },
    ];
    for (const c of permChecks) {
      const me = await api<{ success: boolean; data?: { user?: { permissions?: string[] } } }>(
        '/auth/me',
        { token: c.token },
      );
      const perms = me.json.data?.user?.permissions ?? [];
      const has = perms.includes(c.perm);
      console.log(
        `  ${c.label} has ${c.perm}: ${track(failures, `${c.label} has ${c.perm}`, has === c.expect)} (${has})`,
      );
    }
  } else {
    console.log('  Skipped — need all three role logins (avoid rate limit: wait ~1 min)');
  }

  console.log('\n=== Database Collections ===');
  await connectMongo();
  const db = mongoose.connection.db!;
  const existing = new Set((await db.listCollections().toArray()).map((c) => c.name));

  const expectedCollections: Record<string, string[]> = {
    users: ['users'],
    roles: ['roles'],
    permissions: ['permissions'],
    sessions: ['sessions'],
    refresh_tokens: ['refreshtokens', 'refresh_tokens'],
    institutions: ['institutions'],
    campuses: ['campuses'],
    schools: ['schools'],
    departments: ['departments'],
    programs: ['programs'],
    academic_years: ['academic_years', 'academicyears'],
    semesters: ['semesters'],
    sections: ['sections'],
    batches: ['batches'],
    faculty: ['faculties', 'faculty'],
    students: ['students'],
    courses: ['courses'],
    course_modules: ['course_modules', 'coursemodules'],
    course_lessons: ['course_lessons', 'courselessons'],
    enrollments: ['enrollments'],
    progress: [
      'course_progress',
      'module_progress',
      'lesson_progress',
      'resource_progress',
      'progress_records',
    ],
    assignments: ['assignments'],
    assignment_submissions: ['assignment_submissions'],
    practice_labs: ['practice_labs'],
    lab_submissions: ['student_code_submissions', 'lab_submissions'],
    projects: ['projects'],
    project_teams: ['project_teams'],
    project_submissions: ['project_submissions'],
    question_bank: ['question_banks', 'questions'],
    quizzes: ['quizzes'],
    quiz_attempts: ['quiz_attempts'],
    examinations: ['exams', 'examinations'],
    exam_attempts: ['exam_attempts'],
    gradebooks: ['gradebook_entries', 'gradebooks'],
    gradebook_items: ['gradebook_entries'],
    gradebook_snapshots: ['gradebook_snapshots'],
    certificates: ['academic_certificates', 'certificates'],
    notifications: ['notifications'],
    audit_logs: ['audit_logs', 'gradebook_audit_logs', 'assignment_audit_logs'],
  };

  for (const [label, aliases] of Object.entries(expectedCollections)) {
    const found = aliases.find((a) => existing.has(a));
    console.log(`  ${label}: ${found ? pass(true) + ` (${found})` : 'FAIL (missing)'}`);
  }

  console.log('\n=== Seed Data Counts ===');
  const counts: { label: string; collection: string; min: number }[] = [
    { label: 'Institution', collection: 'institutions', min: 1 },
    { label: 'Faculty', collection: 'faculty', min: 100 },
    { label: 'Students', collection: 'students', min: 1000 },
    { label: 'Courses', collection: 'courses', min: 100 },
    { label: 'Projects', collection: 'projects', min: 50 },
    { label: 'Teams', collection: 'project_teams', min: 80 },
    { label: 'Quizzes', collection: 'quizzes', min: 50 },
    { label: 'Exams', collection: 'exams', min: 50 },
    { label: 'Grade Records', collection: 'gradebook_entries', min: 5000 },
  ];

  for (const { label, collection, min } of counts) {
    if (!existing.has(collection)) {
      console.log(`  ${label}: FAIL (collection ${collection} missing)`);
      continue;
    }
    const n = await db.collection(collection).countDocuments({});
    console.log(`  ${label}: ${n} ${pass(n >= min)} (min ${min})`);
  }

  const certCount = existing.has('academic_certificates')
    ? await db.collection('academic_certificates').countDocuments({})
    : 0;
  if (existing.has('academic_certificates')) {
    const certMin = 1000;
    console.log(
      `  Certificates: ${certCount} ${track(failures, 'Certificates (>=1000)', certCount >= certMin)} (min ${certMin})`,
    );
  }

  const gradeCount = existing.has('gradebook_entries')
    ? await db.collection('gradebook_entries').countDocuments({})
    : 0;
  if (gradeCount > 0 && gradeCount < 5000) {
    console.log(
      `  Note: gradebook seed may still be running (${gradeCount}/5000). Wait, then re-run verify — or run pnpm seed:complete`,
    );
  }

  console.log('\n=== Performance ===');
  const perfAdmin = admin ?? (await login('admin'));
  if (perfAdmin) {
    const courseListStart = performance.now();
    const courses = await api<ApiListResponse & { meta?: { limit?: number } }>(
      '/courses?page=1&limit=20',
      { token: perfAdmin.token },
    );
    const courseListMs = Math.round(performance.now() - courseListStart);
    const courseListOk = courses.status === 200 && courseListMs < 3000;
    console.log(
      `  GET /courses?page=1&limit=20: ${courseListMs}ms ${track(failures, 'Course list latency', courseListOk)}`,
    );

    const capped = await api<ApiListResponse & { meta?: { limit?: number } }>(
      '/courses?page=1&limit=9999',
      { token: perfAdmin.token },
    );
    const returned = capped.json.data?.items?.length ?? 0;
    const limitMeta = capped.json.meta?.limit ?? returned;
    const paginationOk = returned <= 100 && limitMeta <= 100;
    console.log(
      `  Pagination cap (limit=9999 → ${returned} items, meta.limit=${limitMeta}): ${track(failures, 'Pagination max limit', paginationOk)}`,
    );

    const courseIndexes = await db.collection('courses').indexes();
    const hasListIndex = courseIndexes.some((idx) => {
      const keys = Object.keys(idx.key ?? {});
      return (
        keys.includes('institutionId') && keys.includes('deletedAt') && keys.includes('status')
      );
    });
    console.log(
      `  Course list compound index: ${track(failures, 'Course list compound index', hasListIndex)}`,
    );
  } else {
    console.log('  Skipped — admin login required');
  }

  await disconnectMongo();

  if (failures.length > 0) {
    console.log(`\nRBAC / security verification failed (${failures.length}):`);
    for (const label of failures) {
      console.log(`  - ${label}`);
    }
    process.exit(1);
  }

  console.log('\nDone.\n');
}

main().catch(async (err: unknown) => {
  console.error(err);
  try {
    await disconnectMongo();
  } catch {
    // ignore
  }
  process.exit(1);
});
