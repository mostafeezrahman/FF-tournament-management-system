'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  ArrowRight, ChevronRight, CircleUserRound,
  Gamepad2, KeyRound, Laptop, Mail, Shield,
  Pencil, ShieldAlert, Star, Trash2, Trophy, User, UserPlus, Users, X,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Navbar } from '@/components/Navbar';
import { StatusLookup } from '@/components/StatusLookup';
import { usePublicLocale } from '@/components/PublicLocaleProvider';
import { safeAccountReturnPath } from '@/lib/account/returnTo';
import { formatDhakaDateTime } from '@/lib/timeline';
import {
  changePassword, deleteAccount, deleteTeam, getProfile, getSession, prefetchAccountData,
  listRegistrations, listSessions, listTeams, saveProfile, saveTeam,
  updateRegistrationRoster,
  requestPasswordReset, resetPassword, signInWithEmail, signOutOtherDevices, signUpWithEmail,
  type AccountDeviceSession, type AccountPageKey,
  type AccountProfile, type AccountRegistration, type AccountSession, type AccountTeam,
  type TeamInput, type TeamPlayer,
} from '@/lib/account/api';
import {
  accountText, validateEmail, validateFullName, validateIgn, validatePassword,
  validatePhone, validatePlayerName, validateTeamName, validateUid,
} from '@/lib/account/messages';
import styles from './AccountPortal.module.css';

const accountNavigation = [
  { href: '/profile', label: 'Profile', Icon: User },
  { href: '/team', label: 'My Team', Icon: Users },
  { href: '/tournaments', label: 'My Tournaments', Icon: Trophy },
  { href: '/settings', label: 'Settings', Icon: Shield },
] as const;

const publicAccountPages = new Set<AccountPageKey>(['signup', 'signin', 'reset-password']);

const playerNames = ['Player 2 name', 'Player 3 name', 'Player 4 name'] as const;
const playerUids = ['Player 2 UID', 'Player 3 UID', 'Player 4 UID'] as const;
type RegistrationRosterFormPlayer = { name: string; uid: string; kills: string };

function GoogleLogo() {
  return (
    <Image
      src="/images/logos/google-logo.jpg"
      alt=""
      width={20}
      height={20}
      className={styles.googleLogo}
      aria-hidden="true"
    />
  );
}

function defaultTeamForm(profile: AccountProfile | null) {
  return {
    id: '',
    name: '',
    leaderName: profile?.fullName ?? '',
    leaderUid: profile?.uid ?? '',
    leaderKills: '0',
    name2: '',
    uid2: '',
    kills2: '0',
    name3: '',
    uid3: '',
    kills3: '0',
    name4: '',
    uid4: '',
    kills4: '0',
    substituteName: '',
    substituteUid: '',
    substituteKills: '0',
  };
}

function teamToForm(team: AccountTeam) {
  return {
    id: team.id,
    name: team.name,
    leaderName: team.leaderName,
    leaderUid: team.leaderUid,
    leaderKills: String(team.leaderKills ?? 0),
    name2: team.players[0]?.name ?? '',
    uid2: team.players[0]?.uid ?? '',
    kills2: String(team.players[0]?.kills ?? 0),
    name3: team.players[1]?.name ?? '',
    uid3: team.players[1]?.uid ?? '',
    kills3: String(team.players[1]?.kills ?? 0),
    name4: team.players[2]?.name ?? '',
    uid4: team.players[2]?.uid ?? '',
    kills4: String(team.players[2]?.kills ?? 0),
    substituteName: team.substitute?.name ?? '',
    substituteUid: team.substitute?.uid ?? '',
    substituteKills: String(team.substitute?.kills ?? 0),
  };
}

export function AccountPortal({ page }: { page: AccountPageKey }) {
  const { locale } = usePublicLocale();
  const router = useRouter();
  const [session, setSession] = useState<AccountSession | null>(null);
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [teams, setTeams] = useState<AccountTeam[]>([]);
  const [registrations, setRegistrations] = useState<AccountRegistration[]>([]);
  const [deviceSessions, setDeviceSessions] = useState<AccountDeviceSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [formError, setFormError] = useState('');
  const [signinNotice, setSigninNotice] = useState('');
  const [modal, setModal] = useState<'forgot' | 'team-delete' | 'delete-account' | null>(null);
  const [selectedTeam, setSelectedTeam] = useState<AccountTeam | null>(null);
  const [editingTeam, setEditingTeam] = useState(false);
  const [editingRegistrationId, setEditingRegistrationId] = useState<string | null>(null);
  const [registrationPlayersForm, setRegistrationPlayersForm] = useState<RegistrationRosterFormPlayer[]>([]);
  const [registrationPlayerErrors, setRegistrationPlayerErrors] = useState<Record<string, string>>({});
  const [typedName, setTypedName] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [resetToken, setResetToken] = useState('');
  const [resetPasswordForm, setResetPasswordForm] = useState({ password: '', confirm: '' });
  const [resetCompleted, setResetCompleted] = useState(false);
  const t = useCallback((key: string, values?: Record<string, string | number>) => accountText(locale, key, values), [locale]);
  const isPublicPage = publicAccountPages.has(page);

  const [auth, setAuth] = useState({ fullName: '', email: '', password: '', confirm: '' });
  const [authReturnTo, setAuthReturnTo] = useState('/');
  const [authErrors, setAuthErrors] = useState<Record<string, string>>({});
  const [profileForm, setProfileForm] = useState({ fullName: '', phone: '', ign: '', uid: '' });
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [teamForm, setTeamForm] = useState(defaultTeamForm(null));
  const [teamErrors, setTeamErrors] = useState<Record<string, string>>({});
  const [passwordForm, setPasswordForm] = useState({ current: '', next: '', confirm: '' });
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});
  const [passwordSubmitError, setPasswordSubmitError] = useState('');
  const [passwordShown, setPasswordShown] = useState<Record<string, boolean>>({});

  const warningRegistrations = registrations.filter(({ registrationStatus, paymentStatus }) =>
    ['ACTIVE', 'WAITLISTED'].includes(registrationStatus) || paymentStatus === 'APPROVED',
  );
  const loadAccount = useCallback(async () => {
    const needsProfile = ['profile', 'team', 'settings'].includes(page);
    const needsTeams = page === 'team' || page === 'tournaments';
    const needsRegistrations = ['profile', 'team', 'tournaments', 'settings'].includes(page);
    const needsSessions = page === 'settings';
    const [nextProfile, nextTeams, nextRegistrations, nextSessions] = await Promise.all([
      needsProfile ? getProfile() : Promise.resolve(null),
      needsTeams ? listTeams() : Promise.resolve(null),
      needsRegistrations ? listRegistrations() : Promise.resolve(null),
      needsSessions ? listSessions() : Promise.resolve(null),
    ]);
    return { nextProfile, nextTeams, nextRegistrations, nextSessions };
  }, [page]);

  useEffect(() => {
    let active = true;
    if (isPublicPage) {
      setLoading(false);
      setLoadError(false);
      return () => { active = false; };
    }
    setLoading(true);
    setLoadError(false);
    void Promise.allSettled([getSession(), loadAccount()]).then(([sessionResult, accountResult]) => {
      if (!active) return;
      if (sessionResult.status === 'rejected') {
        setLoadError(true);
        setLoading(false);
        return;
      }
      const current = sessionResult.value;
      if (!current) {
        setSession(null);
        setLoading(false);
        const returnTo = safeAccountReturnPath(`${window.location.pathname}${window.location.search}`);
        window.sessionStorage.setItem('bbc-account-signin-message', 'An account is needed to continue.');
        router.replace(`/signin?message=signin-required&next=${encodeURIComponent(returnTo)}`);
        return;
      }
      setSession(current);
      if (accountResult.status === 'rejected') {
        setLoadError(true);
        setLoading(false);
        return;
      }
      const { nextProfile, nextTeams, nextRegistrations, nextSessions } = accountResult.value;
      if (nextProfile) {
        setProfile(nextProfile);
        setProfileForm({
          fullName: nextProfile.fullName,
          phone: nextProfile.phone,
          ign: nextProfile.ign,
          uid: nextProfile.uid,
        });
      }
      if (nextTeams) setTeams(nextTeams);
      if (nextRegistrations) setRegistrations(nextRegistrations);
      if (nextSessions) setDeviceSessions(nextSessions);
      setLoading(false);
      void prefetchAccountData();
    });
    return () => { active = false; };
  }, [isPublicPage, page, router, loadAccount, loadAttempt]);

  useEffect(() => {
    if (isPublicPage) return;
    document.body.classList.add('account-pages');
    return () => {
      document.body.classList.remove('account-pages');
    };
  }, [isPublicPage]);

  useEffect(() => {
    if (page !== 'signin') return;
    const stored = window.sessionStorage.getItem('bbc-account-signin-message');
    if (stored) {
      setSigninNotice(stored);
      window.sessionStorage.removeItem('bbc-account-signin-message');
    } else {
      const message = new URLSearchParams(window.location.search).get('message');
      if (message === 'signin-required') setSigninNotice('An account is needed to continue.');
      else if (message === 'google-unavailable') setSigninNotice('Google sign-in is not configured.');
      else if (message === 'google-failed') setSigninNotice('Google sign-in failed. Please try again.');
    }
  }, [page]);

  useEffect(() => {
    if (!isPublicPage) return;
    setAuthReturnTo(safeAccountReturnPath(new URLSearchParams(window.location.search).get('next')));
  }, [isPublicPage, page]);

  useEffect(() => {
    if (page === 'reset-password') {
      setResetToken(new URLSearchParams(window.location.search).get('token') ?? '');
    }
  }, [page]);

  useEffect(() => {
    if (!modal) return;
    const focusTarget = modal === 'delete-account'
      ? '[data-delete-name]'
      : modal === 'forgot' ? '[data-reset-email]' : '[data-modal-autofocus]';
    const focusFrame = window.requestAnimationFrame(() => {
      document.querySelector<HTMLElement>(focusTarget)?.focus();
    });
    const handleKeyDown = (event: KeyboardEvent) => {
      const dialog = document.querySelector<HTMLElement>('[data-account-modal]');
      if (!dialog) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        if (!saving) setModal(null);
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])',
      ));
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [modal, saving]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleAuthChange = (field: keyof typeof auth, value: string) => {
    const next = { ...auth, [field]: value };
    setAuth(next);
    setAuthErrors((current) => ({
      ...current,
      [field]: field === 'fullName' ? validateFullName(value)
        : field === 'email' ? validateEmail(value)
          : field === 'password' ? validatePassword(value)
            : value === next.password ? '' : 'Passwords do not match.',
      ...(field === 'password' ? { confirm: next.confirm ? (next.confirm === value ? '' : 'Passwords do not match.') : '' } : {}),
    }));
  };

  const beginAuth = async () => {
    setFormError('');
    const nextErrors: Record<string, string> = {
      ...(page === 'signup' ? { fullName: validateFullName(auth.fullName) } : {}),
      email: validateEmail(auth.email),
      password: validatePassword(auth.password),
      ...(page === 'signup' ? { confirm: auth.confirm === auth.password ? '' : 'Passwords do not match.' } : {}),
    };
    setAuthErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;
    setSaving(true);
    try {
      const nextSession = page === 'signup'
        ? await signUpWithEmail(auth.fullName, auth.email, auth.password)
        : await signInWithEmail(auth.email, auth.password);
      await finishSignIn(nextSession);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to save. Please try again.';
      if (message === 'An account with this email already exists.') {
        setAuthErrors((current) => ({ ...current, email: 'This email is already registered. Sign in instead.' }));
      } else if (message === 'Email or password is incorrect.') {
        if (auth.email.trim()) setAuthErrors((current) => ({ ...current, email: 'Email or password is incorrect.' }));
        else setFormError(t('Email or password is incorrect.'));
      } else {
        setFormError(t('Unable to save. Please try again.'));
      }
    } finally {
      setSaving(false);
    }
  };

  const finishSignIn = async (nextSession: AccountSession) => {
    window.dispatchEvent(new Event('bbc-account-session'));
    setToast(t(page === 'signup' ? 'Your account was created.' : 'Welcome, {name}', { name: nextSession.fullName.split(/\s+/)[0] }));
    setModal(null);
    const returnTo = safeAccountReturnPath(new URLSearchParams(window.location.search).get('next'));
    router.push(returnTo === '/profile' ? '/' : returnTo);
  };

  const sendPasswordReset = async () => {
    setSaving(true);
    setFormError('');
    try {
      await requestPasswordReset(resetEmail);
      setResetSent(true);
    } catch {
      setFormError(t('Unable to save. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const submitPasswordReset = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errors = {
      password: validatePassword(resetPasswordForm.password),
      confirm: resetPasswordForm.confirm === resetPasswordForm.password ? '' : 'Passwords do not match.',
    };
    setPasswordErrors(errors);
    if (Object.values(errors).some(Boolean) || !resetToken) return;
    setSaving(true);
    setFormError('');
    try {
      await resetPassword(resetToken, resetPasswordForm.password);
      setResetCompleted(true);
    } catch {
      setFormError(t('Unable to save. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const saveProfileForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errors = {
      fullName: validateFullName(profileForm.fullName),
      phone: validatePhone(profileForm.phone),
      ign: validateIgn(profileForm.ign),
      uid: validateUid(profileForm.uid),
    };
    setProfileErrors(errors);
    if (Object.values(errors).some(Boolean)) return;
    setSaving(true);
    try {
      const saved = await saveProfile(profileForm);
      setProfile(saved);
      setProfileForm({ fullName: saved.fullName, phone: saved.phone, ign: saved.ign, uid: saved.uid });
      window.dispatchEvent(new Event('bbc-account-session'));
      setToast(t('Your profile was saved.'));
    } catch {
      setFormError(t('Unable to save. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const validateTeam = (form: typeof teamForm) => {
    const errors: Record<string, string> = {
      name: validateTeamName(form.name),
      leaderUid: validateUid(form.leaderUid, true),
      leaderKills: validateKills(form.leaderKills),
      name2: validatePlayerName(form.name2),
      uid2: validateUid(form.uid2, true),
      kills2: validateKills(form.kills2),
      name3: validatePlayerName(form.name3),
      uid3: validateUid(form.uid3, true),
      kills3: validateKills(form.kills3),
      name4: validatePlayerName(form.name4),
      uid4: validateUid(form.uid4, true),
      kills4: validateKills(form.kills4),
      substituteKills: validateKills(form.substituteKills),
    };
    if (Boolean(form.substituteName.trim()) !== Boolean(form.substituteUid.trim())) {
      errors.substituteName = form.substituteName.trim() ? '' : 'This field is required.';
      errors.substituteUid = form.substituteUid.trim() ? '' : 'This field is required.';
    } else {
      errors.substituteName = '';
      errors.substituteUid = validateUid(form.substituteUid);
    }
    const uidFields: Array<'leaderUid' | 'uid2' | 'uid3' | 'uid4' | 'substituteUid'> = ['leaderUid', 'uid2', 'uid3', 'uid4'];
    if (form.substituteUid) uidFields.push('substituteUid');
    const seen = new Set<string>();
    for (const field of uidFields) {
      const value = form[field].trim();
      if (!value) continue;
      if (seen.has(value)) errors[field] = 'This UID is already used in this team.';
      seen.add(value);
    }
    return errors;
  };

  const saveTeamForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!teamForm.id) {
      setFormError(t('Unable to save. Please try again.'));
      return;
    }
    const errors = validateTeam(teamForm);
    setTeamErrors(errors);
    if (Object.values(errors).some(Boolean)) return;
    const input: TeamInput = {
      ...(teamForm.id ? { id: teamForm.id } : {}),
      name: teamForm.name,
      leaderName: teamForm.leaderName,
      leaderUid: teamForm.leaderUid,
      leaderKills: Number(teamForm.leaderKills),
      players: [
        { name: teamForm.name2, uid: teamForm.uid2, kills: Number(teamForm.kills2) },
        { name: teamForm.name3, uid: teamForm.uid3, kills: Number(teamForm.kills3) },
        { name: teamForm.name4, uid: teamForm.uid4, kills: Number(teamForm.kills4) },
      ],
      substitute: teamForm.substituteName.trim()
        ? { name: teamForm.substituteName, uid: teamForm.substituteUid, kills: Number(teamForm.substituteKills) }
        : null,
    };
    setSaving(true);
    try {
      const saved = await saveTeam(input);
      const [nextTeams, nextRegistrations] = await Promise.all([listTeams(), listRegistrations()]);
      setTeams(nextTeams);
      setRegistrations(nextRegistrations);
      setToast(t('Your team was saved.'));
      setTeamForm(defaultTeamForm(profile));
      setTeamErrors({});
      setEditingTeam(false);
      setSelectedTeam(saved);
    } catch {
      setFormError(t('Unable to save. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const beginRegistrationEdit = (registration: AccountRegistration) => {
    setEditingRegistrationId(registration.id);
    setRegistrationPlayersForm((registration.players ?? []).map((player) => ({
      name: player.name,
      uid: player.uid,
      kills: String(player.kills ?? 0),
    })));
    setRegistrationPlayerErrors({});
    setFormError('');
  };

  const saveRegistrationRoster = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingRegistrationId) return;
    const errors: Record<string, string> = {};
    registrationPlayersForm.forEach((player, index) => {
      const name = player.name.trim();
      errors[`player${index}Name`] = !name
        ? 'A player name is required.'
        : name.length < 2 || name.length > 40
          ? 'Player name must be 2 to 40 characters.'
          : '';
    });
    setRegistrationPlayerErrors(errors);
    if (Object.values(errors).some(Boolean)) return;

    setSaving(true);
    setFormError('');
    try {
      const updated = await updateRegistrationRoster(
        editingRegistrationId,
        registrationPlayersForm.map((player): TeamPlayer => ({
          name: player.name.trim(),
          uid: player.uid,
        })),
      );
      setRegistrations((current) => current.map((registration) =>
        registration.id === updated.id ? { ...registration, players: updated.players } : registration,
      ));
      setEditingRegistrationId(null);
      setToast(t("Roster saved. Confirm each name matches the player's current in-game name."));
    } catch {
      setFormError(t('Unable to save. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const removeTeam = async () => {
    if (!selectedTeam) return;
    setSaving(true);
    try {
      await deleteTeam(selectedTeam.id);
      setTeams(await listTeams());
      setModal(null);
      setSelectedTeam(null);
      setToast(t('Your team was deleted.'));
    } catch {
      setFormError(t('Unable to save. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const savePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordSubmitError('');
    const errors = {
      current: profile?.passwordSet ? validatePassword(passwordForm.current) : '',
      next: validatePassword(passwordForm.next),
      confirm: passwordForm.confirm === passwordForm.next ? '' : 'Passwords do not match.',
    };
    setPasswordErrors(errors);
    if (Object.values(errors).some(Boolean)) return;
    setSaving(true);
    try {
      await changePassword(passwordForm.current, passwordForm.next);
      setPasswordForm({ current: '', next: '', confirm: '' });
      setPasswordErrors({});
      setProfile((current) => current ? { ...current, passwordSet: true } : current);
      setToast(t(profile?.passwordSet ? 'Your password was changed.' : 'Password added'));
    } catch (error) {
      const currentPasswordIncorrect = error instanceof Error &&
        error.message === 'Your current password is incorrect.';
      setPasswordErrors((current) => ({
        ...current,
        current: currentPasswordIncorrect && profile?.passwordSet ? 'Your current password is incorrect.' : '',
      }));
      if (!currentPasswordIncorrect || !profile?.passwordSet) {
        setPasswordSubmitError(t('Unable to save. Please try again.'));
      }
    } finally {
      setSaving(false);
    }
  };

  const signOutOther = async () => {
    setSaving(true);
    try {
      setDeviceSessions(await signOutOtherDevices());
      setToast(t('Other sessions were signed out.'));
    } catch {
      setToast(t('Unable to save. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteAccount = async () => {
    if (!profile || typedName.trim().toLowerCase() !== profile.fullName.trim().toLowerCase()) return;
    setSaving(true);
    try {
      await deleteAccount(typedName);
      window.dispatchEvent(new Event('bbc-account-session'));
      window.sessionStorage.setItem('bbc-account-toast', 'Your account was deleted');
      setModal(null);
      router.push('/');
    } catch {
      setFormError(t('Unable to save. Please try again.'));
      setSaving(false);
    }
  };

  const field = (
    label: string,
    value: string,
    onChange: (value: string) => void,
    error = '',
    options: { type?: string; readOnly?: boolean; hint?: string; id?: string; autoComplete?: string } = {},
  ) => {
    const id = options.id ?? label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    return (
      <label className={styles.field} htmlFor={id} key={id}>
        <span className={styles.fieldLabel}>{t(label)}</span>
        <input
          id={id}
          name={id}
          type={options.type ?? 'text'}
          value={value}
          readOnly={options.readOnly}
          autoComplete={options.autoComplete}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : options.hint ? `${id}-hint` : undefined}
          className={`${styles.input} ${error ? styles.inputInvalid : ''} ${options.readOnly ? styles.inputReadonly : ''}`}
        />
        {options.hint && <span className={styles.fieldHint} id={`${id}-hint`}>{t(options.hint)}</span>}
        {error && <span className={styles.fieldError} id={`${id}-error`} role="alert">{t(error)}</span>}
      </label>
    );
  };

  const passwordField = (label: string, fieldName: string, value: string, error: string, onChange: (value: string) => void) => {
    const id = `${String(fieldName)}-password`;
    const shown = Boolean(passwordShown[id]);
    return (
      <label className={styles.field} htmlFor={id} key={id}>
        <span className={styles.fieldLabel}>{t(label)}</span>
        <span className={styles.passwordInput}>
          <input
            id={id}
            name={id}
            type={shown ? 'text' : 'password'}
            value={value}
            autoComplete={label === 'Current password' || (label === 'Password' && page === 'signin') ? 'current-password' : 'new-password'}
            onChange={(event) => onChange(event.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-error` : undefined}
            className={`${styles.input} ${error ? styles.inputInvalid : ''}`}
          />
          <button type="button" className={styles.passwordToggle} aria-label={t(shown ? 'Hide password' : 'Show password')} onClick={() => setPasswordShown((current) => ({ ...current, [id]: !shown }))}>
            {shown ? <X size={16} aria-hidden="true" /> : <KeyRound size={16} aria-hidden="true" />}
          </button>
        </span>
        {error && <span className={styles.fieldError} id={`${id}-error`} role="alert">{t(error)}</span>}
      </label>
    );
  };

  const statusChip = (
    label: string,
    variant: 'success' | 'warning' | 'danger' | 'neutral' = 'neutral',
    values: Record<string, string | number> = {},
  ) => {
    const localizedLabel = ({
      ACTIVE: 'Active',
      WAITLISTED: 'Waitlisted',
      COMPLETED: 'Completed',
      CANCELLED: 'Cancelled',
    } as Record<string, string>)[label] ?? label;
    return <span className={`${styles.chip} ${styles[`chip${variant[0].toUpperCase()}${variant.slice(1)}`]}`}>{t(localizedLabel, values)}</span>;
  };

  const pageTitle = () => ({
    profile: 'My Profile',
    team: 'My Team',
    tournaments: 'My Tournaments',
    settings: 'Account settings',
    signin: 'Sign in',
    signup: 'Sign up',
    'reset-password': 'Reset password',
  }[page] ?? '');

  const accountLayout = (content: ReactNode) => (
    <div className={styles.accountLayout}>
      <nav className={styles.accountSideNav} aria-label={t('Account settings')}>
        {accountNavigation.map(({ href, label, Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={page === href.slice(1) ? 'page' : undefined}
            className={`${styles.sideLink} ${page === href.slice(1) ? styles.sideLinkActive : ''}`}
            onMouseEnter={() => { void prefetchAccountData(); }}
            onFocus={() => { void prefetchAccountData(); }}
          >
            <Icon size={17} aria-hidden="true" />
            <span>{t(label)}</span>
            <ChevronRight className={styles.sideChevron} size={14} aria-hidden="true" />
          </Link>
        ))}
      </nav>
      <section className={styles.accountContent}>
        <header className={styles.pageHeader}>
          <p className={styles.eyebrow}>BALIADANGI BOOYAH COMMUNITY</p>
          <h1>{t(pageTitle())}</h1>
          <p>{t('Account pages stay private to your sign-in.')}</p>
        </header>
        {content}
      </section>
    </div>
  );

  const authPage = () => {
    if (page === 'reset-password') {
      return (
        <main className={styles.authPage}>
          <div className={styles.authIntro}>
            <span className={styles.authIcon}><CircleUserRound size={25} aria-hidden="true" /></span>
            <p className={styles.eyebrow}>BALIADANGI BOOYAH COMMUNITY</p>
            <h1>{t('Reset password')}</h1>
            <p>{t('Enter a new password for your account.')}</p>
          </div>
          <section className={styles.authCard}>
            {resetCompleted ? (
              <>
                <p className={styles.successNotice} role="status">{t('Your password was changed.')}</p>
                <Link className={styles.primaryButton} href="/signin">{t('Back to sign in')}</Link>
              </>
            ) : (
              <form className={styles.form} onSubmit={submitPasswordReset} noValidate>
                {passwordField('New password', 'resetPassword', resetPasswordForm.password, passwordErrors.password, (value) => {
                  setResetPasswordForm((current) => ({ ...current, password: value }));
                  setPasswordErrors((current) => ({ ...current, password: validatePassword(value), confirm: resetPasswordForm.confirm === value ? '' : 'Passwords do not match.' }));
                })}
                {passwordField('Confirm password', 'resetConfirm', resetPasswordForm.confirm, passwordErrors.confirm, (value) => {
                  setResetPasswordForm((current) => ({ ...current, confirm: value }));
                  setPasswordErrors((current) => ({ ...current, confirm: resetPasswordForm.password === value ? '' : 'Passwords do not match.' }));
                })}
                {formError && <p className={styles.formError} role="alert">{t(formError)}</p>}
                {!resetToken && <p className={styles.formError} role="alert">{t('This password reset link is invalid or expired.')}</p>}
                <button className={styles.primaryButton} type="submit" disabled={saving || !resetToken}>
                  {saving ? t('Loading...') : t('Reset password')}
                </button>
              </form>
            )}
          </section>
        </main>
      );
    }

    return (
    <main className={styles.authPage}>
      <div className={styles.authIntro}>
        <span className={styles.authIcon}><CircleUserRound size={25} aria-hidden="true" /></span>
        <p className={styles.eyebrow}>BALIADANGI BOOYAH COMMUNITY</p>
        <h1>{t(page === 'signup' ? 'Create account' : 'Sign in')}</h1>
        <p>{t('Use your account to manage your tournament details.')}</p>
      </div>
      <section className={styles.authCard}>
        {page === 'signin' && signinNotice && <div className={styles.infoNotice} role="status">{t(signinNotice)}</div>}
        <button
          type="button"
          className={styles.googleButton}
          disabled={saving}
          onClick={() => {
            const returnTo = safeAccountReturnPath(new URLSearchParams(window.location.search).get('next'));
            const destination = new URL('/api/account/google', window.location.origin);
            if (returnTo !== '/profile') destination.searchParams.set('next', returnTo);
            window.location.assign(destination.href);
          }}
        >
          <GoogleLogo />
          {t('Continue with Google')}
        </button>
        <div className={styles.divider}><span>{t('OR')}</span></div>
        <form className={styles.form} onSubmit={(event) => { event.preventDefault(); void beginAuth(); }} noValidate>
          {page === 'signup' && field('Full name', auth.fullName, (value) => handleAuthChange('fullName', value), authErrors.fullName, { autoComplete: 'name' })}
          {field('Email address', auth.email, (value) => handleAuthChange('email', value), authErrors.email, { type: 'email', autoComplete: 'email' })}
          {passwordField('Password', 'password', auth.password, authErrors.password, (value) => handleAuthChange('password', value))}
          {page === 'signup' && passwordField('Confirm password', 'confirm', auth.confirm, authErrors.confirm, (value) => handleAuthChange('confirm', value))}
          {page === 'signin' && <button className={styles.textButton} type="button" onClick={() => { setResetEmail(auth.email); setResetSent(false); setModal('forgot'); }}>{t('Forgot password?')}</button>}
          {formError && <p className={styles.formError} role="alert">{formError}</p>}
          <button className={styles.primaryButton} type="submit" disabled={saving}>
            {page === 'signup' ? <UserPlus size={17} aria-hidden="true" /> : <KeyRound size={17} aria-hidden="true" />}
            {saving ? t(page === 'signup' ? 'Signing up...' : 'Signing in...') : t(page === 'signup' ? 'Create account' : 'Sign in')}
          </button>
        </form>
        <p className={styles.authSwitch}>
          {t(page === 'signup' ? 'Already have an account?' : 'No account yet?')}{' '}
          <Link href={`${page === 'signup' ? '/signin' : '/signup'}?next=${encodeURIComponent(authReturnTo)}`}>
            {t(page === 'signup' ? 'Sign in' : 'Sign up')}
          </Link>
        </p>
      </section>
    </main>
    );
  };

  const profilePage = () => {
    return (
      <>
        <section className={styles.panel}>
          <div className={styles.sectionHeading}><div><h2>{t('My Profile')}</h2><p>{t('Check each field as you type.')}</p></div></div>
          <form className={styles.formGrid} onSubmit={saveProfileForm} noValidate>
            {field('Full name', profileForm.fullName, (value) => {
              setProfileForm((current) => ({ ...current, fullName: value }));
              setProfileErrors((current) => ({ ...current, fullName: validateFullName(value) }));
            }, profileErrors.fullName, { autoComplete: 'name' })}
            {field('Email address', profile?.email ?? '', () => undefined, '', {
              type: 'email',
              readOnly: true,
              hint: 'Email cannot be changed here.',
            })}
            <div className={styles.formActions}><button type="submit" className={styles.primaryButton} disabled={saving}>{saving ? t('Loading...') : t('Save changes')}</button></div>
          </form>
        </section>
        <section className={styles.panel}>
          <div className={styles.sectionHeading}><div><h2>{t('Registration status')}</h2><p>{t('Check your tournament payment approval status.')}</p></div></div>
          {registrations.length ? (
            <div className={styles.registrationList}>
              {registrations.map((registration) => (
                <article key={registration.id} className={styles.registrationCard}>
                  <div className={styles.registrationTop}>
                    <div className={styles.registrationTitle}>
                      <h3>{registration.tournament}</h3>
                      <p>{registration.team} · {registration.mode}</p>
                    </div>
                    {paymentChip(registration)}
                  </div>
                  {registration.paymentStatus === 'REJECTED' && registration.rejectionReason && (
                    <p className={styles.rejectionReason}><strong>{t('Reason')}:</strong> {registration.rejectionReason}</p>
                  )}
                </article>
              ))}
            </div>
          ) : <p className={styles.emptyStatus}>{t('No registrations yet')}</p>}
        </section>
        {profile && (
          <section className={styles.panel}>
            <div className={styles.sectionHeading}>
              <div><h2>{t(profile.passwordSet ? 'Change password' : 'Set password')}</h2></div>
            </div>
            <form className={styles.formGrid} onSubmit={savePassword} noValidate>
              {profile.passwordSet && passwordField('Current password', 'profileCurrent', passwordForm.current, passwordErrors.current, (value) => {
                setPasswordForm((current) => ({ ...current, current: value }));
                setPasswordErrors((current) => ({ ...current, current: validatePassword(value) }));
                setPasswordSubmitError('');
              })}
              {passwordField('New password', 'profileNext', passwordForm.next, passwordErrors.next, (value) => {
                setPasswordForm((current) => ({ ...current, next: value }));
                setPasswordErrors((current) => ({
                  ...current,
                  next: validatePassword(value),
                  confirm: passwordForm.confirm === value ? '' : 'Passwords do not match.',
                }));
                setPasswordSubmitError('');
              })}
              {passwordField('Confirm password', 'profileConfirm', passwordForm.confirm, passwordErrors.confirm, (value) => {
                setPasswordForm((current) => ({ ...current, confirm: value }));
                setPasswordErrors((current) => ({
                  ...current,
                  confirm: passwordForm.next === value ? '' : 'Passwords do not match.',
                }));
                setPasswordSubmitError('');
              })}
              {passwordSubmitError && <p className={styles.formError} role="alert">{t(passwordSubmitError)}</p>}
              <div className={styles.formActions}>
                <button className={styles.primaryButton} type="submit" disabled={saving}>
                  {saving ? t('Loading...') : t(profile.passwordSet ? 'Change password' : 'Set password')}
                </button>
              </div>
            </form>
          </section>
        )}
      </>
    );
  };

  function paymentChip(registration: AccountRegistration) {
    if (registration.paymentStatus === 'APPROVED') return statusChip('Approved', 'success');
    if (registration.paymentStatus === 'PENDING') return statusChip('Not approved yet, under review', 'warning');
    if (registration.paymentStatus === 'REJECTED') return statusChip('Rejected', 'danger');
    return statusChip('No payment', 'neutral');
  }

  const teamPage = () => (
    <>
      {!editingTeam && (
        <div className={styles.sectionHeading}>
          <div><h2>{t('My Team')}</h2><p>{registrations.length ? `${registrations.length} ${t('Registered teams')}` : teams.length ? `${teams.length} ${t('Team')}` : t('No teams yet')}</p></div>
        </div>
      )}
      {editingTeam ? (
        <section className={styles.panel}>
          <div className={styles.sectionHeading}><div><h2>{t('Edit team')}</h2></div><button type="button" className={styles.iconButton} aria-label={t('Cancel')} onClick={() => { setEditingTeam(false); setTeamErrors({}); setFormError(''); }}><X size={17} aria-hidden="true" /></button></div>
          <form className={styles.formGrid} onSubmit={saveTeamForm} noValidate>
            {field('Team name', teamForm.name, (value) => { const next = { ...teamForm, name: value }; setTeamForm(next); setTeamErrors(validateTeam(next)); }, teamErrors.name)}
            <div className={styles.formFullWidth}>
              <h3 className={styles.subsectionTitle}>{t('Leader: you')}</h3>
            </div>
            {field('Full name', teamForm.leaderName, () => undefined, '', { readOnly: true })}
            <div className={styles.formPair}>
              {field('Leader UID', teamForm.leaderUid, (value) => { const next = { ...teamForm, leaderUid: value }; setTeamForm(next); setTeamErrors(validateTeam(next)); }, teamErrors.leaderUid)}
              {field('Leader kills', teamForm.leaderKills, (value) => { const next = { ...teamForm, leaderKills: value }; setTeamForm(next); setTeamErrors(validateTeam(next)); }, teamErrors.leaderKills, { type: 'number' })}
            </div>
            {playerNames.map((label, index) => {
              const nameField = `name${index + 2}` as keyof typeof teamForm;
              const uidField = `uid${index + 2}` as keyof typeof teamForm;
              const killsField = `kills${index + 2}` as keyof typeof teamForm;
              return (
                <div className={styles.formPair} key={label}>
                  {field(label, teamForm[nameField], (value) => { const next = { ...teamForm, [nameField]: value }; setTeamForm(next); setTeamErrors(validateTeam(next)); }, teamErrors[nameField])}
                  {field(playerUids[index], teamForm[uidField], (value) => { const next = { ...teamForm, [uidField]: value }; setTeamForm(next); setTeamErrors(validateTeam(next)); }, teamErrors[uidField])}
                  {field(`Player ${index + 2} kills`, teamForm[killsField], (value) => { const next = { ...teamForm, [killsField]: value }; setTeamForm(next); setTeamErrors(validateTeam(next)); }, teamErrors[killsField], { type: 'number' })}
                </div>
              );
            })}
            <div className={styles.formFullWidth}><h3 className={styles.subsectionTitle}>{t('Optional substitute')}</h3></div>
            <div className={styles.formPair}>
              {field('Substitute name', teamForm.substituteName, (value) => { const next = { ...teamForm, substituteName: value }; setTeamForm(next); setTeamErrors(validateTeam(next)); }, teamErrors.substituteName)}
              {field('Substitute UID', teamForm.substituteUid, (value) => { const next = { ...teamForm, substituteUid: value }; setTeamForm(next); setTeamErrors(validateTeam(next)); }, teamErrors.substituteUid)}
              {field('Substitute kills', teamForm.substituteKills, (value) => { const next = { ...teamForm, substituteKills: value }; setTeamForm(next); setTeamErrors(validateTeam(next)); }, teamErrors.substituteKills, { type: 'number' })}
            </div>
            {formError && <p className={styles.formError} role="alert">{t(formError)}</p>}
            <div className={styles.formActions}><button type="submit" className={styles.primaryButton} disabled={saving}>{saving ? t('Loading...') : t('Save team')}</button></div>
          </form>
        </section>
      ) : (
        <>
          {registrations.length > 0 && (
            <div className={styles.registrationList}>
              {registrations.map((registration) => (
                <article key={registration.id} className={styles.registrationCard}>
                  <div className={styles.registrationTop}>
                    <span className={styles.tournamentIcon}><Trophy size={20} aria-hidden="true" /></span>
                    <div className={styles.registrationTitle}>
                      <h3>{registration.team}</h3>
                      <p>{registration.tournament} · {registration.mode}</p>
                    </div>
                  </div>
                  {registration.leaderName && <p>{t('Captain')}: {registration.leaderName}</p>}
                  {editingRegistrationId === registration.id ? (
                    <form className={styles.registrationRosterForm} onSubmit={saveRegistrationRoster} noValidate>
                      <p className={styles.infoNotice} role="note">
                        {t("Only change a roster name to the player's current in-game name (IGN). If it does not match, organizers may not identify the player correctly on the team roster or leaderboard.")}
                      </p>
                      <div className={styles.formGrid}>
                        {(registration.players ?? []).map((player, index) => (
                          <div className={styles.formPair} key={`${player.uid}-${index}`}>
                            {field(`Player ${index + 1} name`, registrationPlayersForm[index]?.name ?? '', (value) => {
                              setRegistrationPlayersForm((current) => current.map((item, itemIndex) =>
                                itemIndex === index ? { ...item, name: value } : item,
                              ));
                            }, registrationPlayerErrors[`player${index}Name`])}
                            {field(`Player ${index + 1} UID`, player.uid, () => undefined, '', { readOnly: true })}
                            {field(
                              `Player ${index + 1} kills`,
                              registrationPlayersForm[index]?.kills ?? '0',
                              () => undefined,
                              '',
                              {
                                type: 'number',
                                readOnly: true,
                                hint: 'Kills are updated from published leaderboard results by managers.',
                              },
                            )}
                          </div>
                        ))}
                      </div>
                      {formError && <p className={styles.formError} role="alert">{t(formError)}</p>}
                      <div className={styles.teamActions}>
                        <button type="submit" className={styles.primaryButton} disabled={saving}>{saving ? t('Loading...') : t('Save roster')}</button>
                        <button type="button" className={styles.secondaryButton} onClick={() => { setEditingRegistrationId(null); setRegistrationPlayerErrors({}); setFormError(''); }} disabled={saving}>{t('Cancel')}</button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <ul className={styles.roster}>
                        {(registration.players ?? []).map((player, index) => (
                          <RosterMember
                            key={`${player.uid}-${index}`}
                            name={player.name}
                            uid={player.uid}
                            killsText={`${player.kills ?? 0} ${t((player.kills ?? 0) === 1 ? 'Kill' : 'Kills')}`}
                            label={`${t('Player')} ${index + 1}`}
                          />
                        ))}
                        {registration.substitute && (
                          <RosterMember
                            name={registration.substitute.name}
                            uid={registration.substitute.uid}
                            label={t('Optional substitute')}
                          />
                        )}
                      </ul>
                      {(registration.players?.length ?? 0) > 0 && (
                        <div className={styles.teamActions}>
                          <button type="button" className={styles.secondaryButton} onClick={() => beginRegistrationEdit(registration)}>
                            <Pencil size={15} aria-hidden="true" />{t('Edit roster')}
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </article>
              ))}
            </div>
          )}
          {teams.length > 0 ? (
            <div className={styles.teamGrid}>
              {teams.map((team) => (
                <article className={styles.teamCard} key={team.id}>
                  <div className={styles.teamCardHeader}><span className={styles.teamMark}><Users size={20} aria-hidden="true" /></span><span className={styles.teamMemberCount}>{team.players.length + 1 + Number(Boolean(team.substitute))} {t('Team')}</span></div>
                  <h3>{team.name}</h3>
                  <ul className={styles.roster}>
                    <RosterMember name={team.leaderName} uid={team.leaderUid} killsText={`${team.leaderKills ?? 0} ${t((team.leaderKills ?? 0) === 1 ? 'Kill' : 'Kills')}`} label={t('Leader: you')} />
                    {team.players.map((player, index) => <RosterMember key={player.uid} name={player.name} uid={player.uid} killsText={`${player.kills ?? 0} ${t((player.kills ?? 0) === 1 ? 'Kill' : 'Kills')}`} label={`${t('Player')} ${index + 2}`} />)}
                    {team.substitute && <RosterMember name={team.substitute.name} uid={team.substitute.uid} killsText={`${team.substitute.kills ?? 0} ${t((team.substitute.kills ?? 0) === 1 ? 'Kill' : 'Kills')}`} label={t('Optional substitute')} />}
                  </ul>
                  <div className={styles.teamActions}>
                    <button type="button" className={styles.secondaryButton} onClick={() => { setTeamForm(teamToForm(team)); setTeamErrors({}); setFormError(''); setEditingTeam(true); }}>{t('Edit')}</button>
                    <button type="button" className={styles.dangerButton} onClick={() => { setSelectedTeam(team); setModal('team-delete'); }}><Trash2 size={15} aria-hidden="true" />{t('Delete')}</button>
                  </div>
                </article>
              ))}
            </div>
          ) : registrations.length === 0 ? (
            <EmptyState
              title={t('No teams yet')}
              description={t('Your teams and tournament records will appear here after you register on the public registration page.')}
              action={<Link className={styles.primaryButton} href="/register">{t('Go to public registration')}<ArrowRight size={16} aria-hidden="true" /></Link>}
            />
          ) : null}
        </>
      )}
    </>
  );

  const tournamentsPage = () => (
    <>
      <section className={styles.panel}>
        <div className={styles.sectionHeading}><div><h2>{t('Credential search')}</h2><p>{t('Search using your Team Code and registered phone number.')}</p></div></div>
        <StatusLookup />
      </section>
      <section className={styles.panel}>
        <div className={styles.sectionHeading}><div><h2>{t('My Tournaments')}</h2><p>{registrations.length} {t('Registrations')}</p></div></div>
        {registrations.length ? <div className={styles.registrationList}>
          {registrations.map((registration) => (
            <article key={registration.id} className={styles.registrationCard}>
              <div className={styles.registrationTop}>
                <span className={styles.tournamentIcon}><Trophy size={20} aria-hidden="true" /></span>
                <div className={styles.registrationTitle}><h3>{registration.tournament}</h3><p>{registration.mode} · {registration.team || t('No team created')}</p></div>
                {statusChip(registration.registrationStatus, registration.registrationStatus === 'ACTIVE' ? 'success' : 'neutral')}
              </div>
              <div className={styles.registrationDetails}>
                <div><span>{t('Payment')}</span>{paymentChip(registration)}</div>
                <div><span>{t('Next match')}</span><strong>{registration.nextMatch ? formatDhakaDateTime(registration.nextMatch, locale) || t('Not announced') : t('Not announced')}</strong></div>
              </div>
              <div className={styles.resultsWrap}>
                <table className={styles.dataTable}><thead><tr><th>{t('Results')}</th><th>{t('Total points')}</th></tr></thead><tbody><tr><td>{registration.tournament} · {registration.mode}</td><td>{registration.totalPoints}</td></tr></tbody></table>
              </div>
            </article>
          ))}
        </div> : <EmptyState
          title={t('No registrations yet')}
          description={t('Your teams and tournament records will appear here after you register on the public registration page.')}
          action={<Link className={styles.primaryButton} href="/register">{t('Go to public registration')}<ArrowRight size={16} aria-hidden="true" /></Link>}
        />}
      </section>
    </>
  );

  const settingsPage = () => (
    <>
      <section className={styles.panel}>
        <div className={styles.sectionHeading}><div><h2>{t('Sign-in methods')}</h2><p>{t('Account')}</p></div></div>
        <div className={styles.methodList}>
          <div className={styles.methodRow}><span className={styles.methodIcon}><GoogleLogo /></span><div><strong>{t('Google account')}</strong><p>{profile?.googleLinked ? t('Google account linked') : t('Google account not linked')}</p></div>{statusChip(profile?.googleLinked ? 'Verified' : 'Pending', profile?.googleLinked ? 'success' : 'neutral')}</div>
          <div className={styles.methodRow}><span className={styles.methodIcon}><Mail size={18} aria-hidden="true" /></span><div><strong>{t('Email and password')}</strong><p>{profile?.email}</p></div><span className={styles.methodStatus}>{t(profile?.passwordSet ? 'Active' : 'Not set')}</span></div>
        </div>
      </section>
      <section className={styles.panel}>
        <div className={styles.sectionHeading}><div><h2>{t('Active sessions')}</h2><p>{deviceSessions.length}</p></div><button type="button" className={styles.secondaryButton} onClick={() => void signOutOther()} disabled={saving}>{t('Sign out all other devices')}</button></div>
        <div className={styles.sessionList}>
          {deviceSessions.map((device) => <div className={styles.sessionRow} key={device.id}><span className={styles.sessionIcon}><Laptop size={18} aria-hidden="true" /></span><div><strong>{device.device}</strong><p>{device.location} · {device.lastActive}</p></div>{device.current && statusChip('This device', 'success')}</div>)}
        </div>
      </section>
      <section className={`${styles.panel} ${styles.dangerZone}`}>
        <div className={styles.sectionHeading}><div><h2>{t('Delete account')}</h2><p>{t('This action cannot be undone.')}</p></div><ShieldAlert size={20} aria-hidden="true" /></div>
        <button type="button" className={styles.dangerButton} onClick={() => { setTypedName(''); setFormError(''); setModal('delete-account'); }}><Trash2 size={16} aria-hidden="true" />{t('Delete account')}</button>
      </section>
    </>
  );

  const modalContent = () => {
    if (!modal) return null;
    return (
      <div className={styles.modalBackdrop} onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) setModal(null);
      }}>
        <section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="account-modal-title" data-account-modal>
          <button className={styles.modalClose} type="button" aria-label={t('Cancel')} onClick={() => setModal(null)} disabled={saving}><X size={18} aria-hidden="true" /></button>
          {modal === 'forgot' && <>
            <span className={styles.modalIcon}><Mail size={20} aria-hidden="true" /></span>
            <h2 id="account-modal-title">{t('Forgot password?')}</h2>
            {resetSent ? <p className={styles.successNotice} role="status">{t('If this email has an account, a reset link was sent.')}</p> : <>
              <p>{t('Email address')}</p>
              <label className={styles.field} htmlFor="reset-email"><span className={styles.fieldLabel}>{t('Email address')}</span><input id="reset-email" data-reset-email type="email" className={styles.input} value={resetEmail} onChange={(event) => setResetEmail(event.target.value)} /></label>
              {formError && <p className={styles.formError} role="alert">{t(formError)}</p>}
              <button type="button" className={styles.primaryButton} onClick={() => void sendPasswordReset()} disabled={saving}>{saving ? t('Loading...') : t('Save')}</button>
            </>}
          </>}
          {modal === 'team-delete' && <>
            <span className={`${styles.modalIcon} ${styles.modalIconDanger}`}><Trash2 size={20} aria-hidden="true" /></span>
            <h2 id="account-modal-title">{t('Delete this team?')}</h2>
            <p><strong>{selectedTeam?.name}</strong></p><p>{t('This action cannot be undone.')}</p>
            <div className={styles.modalActions}><button type="button" className={styles.secondaryButton} onClick={() => setModal(null)} disabled={saving}>{t('Cancel')}</button><button type="button" className={styles.dangerButton} data-modal-autofocus onClick={() => void removeTeam()} disabled={saving}>{saving ? t('Loading...') : t('Delete team')}</button></div>
          </>}
          {modal === 'delete-account' && <>
            <span className={`${styles.modalIcon} ${styles.modalIconDanger}`}><ShieldAlert size={20} aria-hidden="true" /></span>
            <h2 id="account-modal-title">{t('Delete account')}</h2>
            <div className={styles.deleteWarning}>
              <p>{t('Delete account warning')}</p>
              <p>{t('Tournament records, payments and results remain for fairness and will show as deleted account. Payments are not refunded.')}</p>
            </div>
            {warningRegistrations.length > 0 && <div className={styles.registrationWarning}><strong>{t('Active registrations will remain on record:')}</strong><ul>{warningRegistrations.map((registration) => <li key={registration.id}>{registration.tournament} · {registration.mode} · {t(registration.paymentStatus === 'APPROVED' ? 'Approved' : registration.paymentStatus === 'PENDING' ? 'Pending' : registration.paymentStatus)}</li>)}</ul></div>}
            <p className={styles.exactNameLabel}>{t('Type your full name to confirm')}: <strong>{profile?.fullName}</strong></p>
            <label className={styles.field} htmlFor="delete-name"><span className={styles.fieldLabel}>{t('Type your full name to confirm')}</span><input id="delete-name" data-delete-name value={typedName} onChange={(event) => setTypedName(event.target.value)} className={styles.input} aria-invalid={Boolean(typedName) && typedName.trim().toLowerCase() !== profile?.fullName.trim().toLowerCase()} /></label>
            {typedName && <p className={typedName.trim().toLowerCase() === profile?.fullName.trim().toLowerCase() ? styles.matchIndicator : styles.mismatchIndicator} aria-live="polite">{t(typedName.trim().toLowerCase() === profile?.fullName.trim().toLowerCase() ? 'matches' : 'does not match')}</p>}
            {formError && <p className={styles.formError} role="alert">{formError}</p>}
            <div className={styles.modalActions}><button type="button" className={styles.secondaryButton} onClick={() => setModal(null)} disabled={saving}>{t('Cancel')}</button><button type="button" className={styles.dangerButton} onClick={() => void confirmDeleteAccount()} disabled={saving || typedName.trim().toLowerCase() !== profile?.fullName.trim().toLowerCase()}>{saving ? t('Loading...') : t('Delete my account permanently')}</button></div>
          </>}
        </section>
      </div>
    );
  };

  const content = page === 'profile' ? profilePage()
      : page === 'team' ? teamPage()
        : page === 'tournaments' ? tournamentsPage()
          : settingsPage();

  return (
    <>
      <Navbar tournamentName="Baliadangi BOOYAH Community" locale={locale} />
      {isPublicPage ? authPage() : (
        <main className={`${styles.accountMain} ${loading || loadError ? styles.accountMainLoading : ''}`}>
          {loading ? (
            <div className={styles.loadingPanel} role="status"><span className={styles.spinner} />{t('Loading...')}</div>
          ) : loadError ? (
            <div className={styles.loadingPanel} role="alert">
              <p>{t('Unable to load account details. Please try again.')}</p>
              <button type="button" className={styles.secondaryButton} onClick={() => setLoadAttempt((attempt) => attempt + 1)}>
                {t('Retry')}
              </button>
            </div>
          ) : session ? accountLayout(content) : null}
        </main>
      )}
      {toast && <div className={styles.toast} role="status" aria-live="polite">{toast}</div>}
      {modalContent()}
    </>
  );
}

function RosterMember({ name, uid, label, killsText }: { name: string; uid: string; label: string; killsText?: string }) {
  return <li><span className={styles.rosterIcon}><Gamepad2 size={15} aria-hidden="true" /></span><span className={styles.rosterInfo}><strong>{name}</strong><small>{label}{killsText ? ` · ${killsText}` : ''} · UID {uid}</small></span></li>;
}

function validateKills(value: string): string {
  const kills = Number(value);
  return value.trim() && Number.isInteger(kills) && kills >= 0 && kills <= 9999
    ? ''
    : 'Kills must be a whole number from 0 to 9999.';
}

function EmptyState({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return <div className={styles.emptyState}><span className={styles.emptyIcon}><Star size={20} aria-hidden="true" /></span><h3>{title}</h3><p>{description}</p>{action}</div>;
}
