import {
  mailButton,
  mailEscape,
  mailGreeting,
  mailHtml,
  mailLoginUrl,
  mailParagraph,
} from './mail-copy.js';

export interface SupportAlertEmailInput {
  adminName: string;
  studentName: string;
  email: string;
  rollNumber: string | null;
  yearOfStudy: number | null;
  semesterLabel: string;
  excerpt: string;
  facultyName: string | null;
}

function careUrl(): string {
  return mailLoginUrl('en').replace(/\/login$/, '/institution/care');
}

export function buildSupportAlertEmail(input: SupportAlertEmailInput) {
  const year = input.yearOfStudy != null ? `Year ${input.yearOfStudy}` : 'Year not set';
  const roll = input.rollNumber?.trim() ? input.rollNumber : 'Not set';
  const faculty = input.facultyName
    ? `Liora suggested they talk with ${input.facultyName}.`
    : 'No faculty member was available to suggest.';

  const quote = mailEscape(input.excerpt).replace(/\n/g, '<br/>');

  const bodyHtml = [
    mailGreeting(input.adminName),
    mailParagraph(
      `<strong>${mailEscape(input.studentName)}</strong> wrote something serious in Liora. Please check in with them.`,
    ),
    mailParagraph(
      `${mailEscape(year)} · ${mailEscape(input.semesterLabel)} · Roll ${mailEscape(roll)}<br/>${mailEscape(input.email)}`,
    ),
    `<blockquote style="margin:16px 0;padding:12px 16px;border-left:3px solid #FB7185;background:#fff1f2;color:#14243A;font-size:14px;line-height:1.5;">${quote}</blockquote>`,
    mailParagraph(mailEscape(faculty)),
    mailButton(careUrl(), 'Open care alerts'),
  ].join('');

  const text = [
    `Hello ${input.adminName},`,
    '',
    `${input.studentName} wrote something serious in Liora.`,
    `${year} · ${input.semesterLabel} · Roll ${roll}`,
    input.email,
    '',
    input.excerpt,
    '',
    faculty,
    '',
    careUrl(),
  ].join('\n');

  return {
    subject: `Liora care alert — ${input.studentName}`,
    html: mailHtml(bodyHtml, { preheader: `${input.studentName} needs a person to check in.` }),
    text,
  };
}
