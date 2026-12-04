import { getRequestConfig } from 'next-intl/server';
import en from '../../../messages/en.json';
import hi from '../../../messages/hi.json';
import te from '../../../messages/te.json';
import { defaultLocale, isValidLocale, type AppLocale } from './config';

const messagesByLocale: Record<AppLocale, typeof en> = { en, hi, te };

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = requested && isValidLocale(requested) ? requested : defaultLocale;

  return {
    locale,
    messages: messagesByLocale[locale],
  };
});
