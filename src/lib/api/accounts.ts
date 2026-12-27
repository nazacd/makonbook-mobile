import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getDeviceId } from '@/lib/auth/device';
import { PRIVACY_URL } from '@/lib/config';

import { api, API_URL, request, type RawBody } from './client';
import { meQueryKey } from './queries';
import type { LoginResponse, Profile } from './types';

// Accounts (makonbook-api docs/platform-spec.md, "Accounts"):
// - Telegram (Telegram's own page asks for the number and confirms it in the
//   app) and Google sign in straight away: an account that has that Telegram,
//   Google account, number or email, else a new one.
// - Email: a code; an account with that email signs in, a new address goes
//   on to name and password.
// - Phone, email or username with a password.
// An account without a phone number sees everything locked until the number
// is proven (SMS or Telegram); proving a number that already has an account
// moves the person into that account.
//
// The same calls as the web app's api/accounts.ts. What differs on a phone:
// Google and Telegram open in the browser and come back into the app by link
// (the API is asked for that with the return value "app": its callbacks then
// answer makonbookmobile://auth/google?ticket=… and the like, see app/auth);
// iPhones can sign in with Apple, with no browser at all; an account made
// here can be deleted here; and a photo is sent as bytes read from a file.

/** What this server offers: sign-up, Google, Telegram, Apple, email, password reset; and where the website is. */
export function useAppConfig() {
  return useQuery({
    queryKey: ['app-config'],
    staleTime: 10 * 60_000,
    queryFn: () => api.GET('/v1/app/config'),
  });
}

/** Where the privacy policy is: the server's word, or the page the stores have too. */
export function usePrivacyUrl(): string {
  return useAppConfig().data?.privacy_url || PRIVACY_URL;
}

/** Signed up on the web without a phone number yet: everything is locked until it's proven. */
export const needsPhone = (me: Profile | undefined) => !!me && me.kind === 'student' && me.status === 'registered' && !me.phone;

// --- Email ---

export function sendEmailCode(email: string) {
  return api.POST('/v1/auth/email/start', { body: { email } });
}

export type EmailCheck = { status: 'signed_in'; login: LoginResponse } | { status: 'new'; email_ticket: string };

/** The code checked: the account with this email signs in, or a ticket to create one. */
export async function checkEmailCode(email: string, code: string): Promise<EmailCheck> {
  const r = await api.POST('/v1/auth/email/verify', { body: { email, code, device_id: await getDeviceId() } });
  if (r.status === 'signed_in') return { status: 'signed_in', login: { token: r.token, expires_at: r.expires_at, user: r.user } };
  return { status: 'new', email_ticket: r.email_ticket };
}

export async function signUp(body: { email_ticket: string; first_name: string; last_name: string; password: string; /** The answer given before there is an account (lib/api/consent): after "no" the name waits for a person. */ ai_permission?: boolean }) {
  return api.POST('/v1/auth/signup', { body: { ...body, device_id: await getDeviceId() } });
}

// --- Google ---

/** The return value that asks the API to come back into this app, not to a page of the website. */
const BACK_TO_APP = 'app';

/**
 * The address that starts Google's sign-in, to open in the browser; Google's
 * answer comes back into the app as a ticket (app/auth/google). The start
 * sets a cookie that Google's callback reads, and the callback is on the
 * website's address, so the start is opened there too (`web_origin` in the
 * app config), not on the API's own.
 */
export function googleStartUrl(webOrigin: string | undefined) {
  return `${webOrigin || API_URL}/v1/auth/google/start?return=${BACK_TO_APP}`;
}

export async function googleTicket(ticket: string) {
  return api.POST('/v1/auth/google/ticket', { body: { ticket, device_id: await getDeviceId() } });
}

// --- Telegram ---

/**
 * The address of Telegram's page (it asks for the number and confirms in the
 * Telegram app), to open in the browser; its answer comes back into the app
 * as a ticket: app/auth/telegram for "signin", (app)/phone for "verify",
 * which proves the signed-in person's number.
 */
export async function telegramStartUrl(purpose: 'signin' | 'verify') {
  return (await api.POST('/v1/auth/telegram/start', { body: { purpose, return: BACK_TO_APP } })).url;
}

export async function telegramTicket(ticket: string) {
  return api.POST('/v1/auth/telegram/ticket', { body: { ticket, device_id: await getDeviceId() } });
}

export function verifyPhoneByTelegram(ticket: string) {
  return api.POST('/v1/me/phone/telegram', { body: { ticket } });
}

// --- Apple (iPhones) ---

/** What iOS hands the app after Apple's own sheet. The names come only the first time someone uses Apple here. */
export type AppleCredential = { identityToken: string; /** Lets the server end Apple's side of it when the account is deleted. */ authorizationCode?: string | null; firstName?: string | null; lastName?: string | null };

/** Signs in with Apple's identity token: the account that has this Apple account or its email, else a new one. */
export async function appleSignIn(credential: AppleCredential) {
  return api.POST('/v1/auth/apple', {
    body: {
      identity_token: credential.identityToken,
      authorization_code: credential.authorizationCode ?? undefined,
      first_name: credential.firstName ?? undefined,
      last_name: credential.lastName ?? undefined,
      device_id: await getDeviceId(),
    },
  });
}

// --- Leaving ---

/** Whether this is an account the person made themselves, which they can delete; the school's own are removed by the office. */
export const canDeleteAccount = (me: Profile | undefined) => !!me && me.kind === 'student' && me.status === 'registered';

/** Deletes the signed-in person's account for good. Use `useAuth().deleteAccount`, which also clears this phone. */
export function deleteMyAccount() {
  return api.DELETE('/v1/me');
}

// --- Phone ---

/** A code to a new number for the signed-in person. */
export function sendVerifyCode(phone: string) {
  return api.POST('/v1/me/phone/start', { body: { phone } });
}

/** The number proven: this account, or the account that already had it. */
export function verifyPhone(phone: string, code: string) {
  return api.POST('/v1/me/phone/verify', { body: { phone, code } });
}

/** A forgotten password: a code to the account's number. */
export function sendResetCode(phone: string) {
  return api.POST('/v1/auth/phone/start', { body: { phone, purpose: 'reset' } });
}

export async function checkResetCode(phone: string, code: string) {
  return (await api.POST('/v1/auth/phone/verify', { body: { phone, code, purpose: 'reset' } })).ticket;
}

export function resetPassword(ticket: string, password: string) {
  return api.POST('/v1/auth/reset', { body: { ticket, password } });
}

export function useSaveProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: { first_name: string | null; last_name: string | null }) => api.PUT('/v1/me/profile', { body }),
    onSuccess: (profile: Profile) => queryClient.setQueryData(meQueryKey, profile),
  });
}

/** Your own photo: a square JPEG (cropped to 512×512 before it is sent), as its bytes, not JSON. */
export function useSetPhoto() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (photo: RawBody) => request<Profile>('PUT', '/v1/me/photo', undefined, photo),
    onSuccess: (profile: Profile) => queryClient.setQueryData(meQueryKey, profile),
  });
}

export function useRemovePhoto() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.DELETE('/v1/me/photo'),
    onSuccess: (profile: Profile) => queryClient.setQueryData(meQueryKey, profile),
  });
}

/**
 * The 9 digits after +998 from what a person typed or pasted (the web's
 * uzLocalDigits). A leading 998 is the country code only when there are more
 * than 9 digits: a number of its own can start with 998 (99 847 35 20), and
 * stripping it then ate the digits as they were typed.
 */
export function uzLocalDigits(typed: string): string {
  const d = typed.replace(/\D/g, '');
  return (d.length > 9 && d.startsWith('998') ? d.slice(3) : d).slice(0, 9);
}

/** "90 123 45 67" from what a person typed (9 digits, or with 998 before them). */
export function formatUzPhone(digits: string): string {
  const d = uzLocalDigits(digits);
  return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(' ');
}
