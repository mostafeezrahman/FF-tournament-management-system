import type { Locale } from '@/lib/i18n';
import type { GameMode, PaymentMethod, PlayerEntry, PublicTournamentConfig } from '@/lib/types';

export type RegistrationField =
  | 'mode'
  | 'teamName'
  | 'leaderName'
  | 'leaderPhone'
  | `players.${number}.name`
  | `players.${number}.uid`
  | 'subName'
  | 'subUid'
  | 'senderPhone'
  | 'transactionId'
  | 'paymentMethod'
  | 'rulebookAccepted'
  | 'amount';

export type RegistrationIssueCode =
  | 'MODE_INVALID'
  | 'MODE_FULL'
  | 'MODE_DISABLED'
  | 'REGISTRATION_CLOSED'
  | 'PLAYER_COUNT'
  | 'TEAM_NAME_REQUIRED'
  | 'TEAM_NAME_LENGTH'
  | 'TEAM_NAME_SPACES'
  | 'TEAM_NAME_TAKEN'
  | 'LEADER_NAME_REQUIRED'
  | 'LEADER_NAME_LENGTH'
  | 'PHONE_FORMAT'
  | 'PHONE_ALREADY_REGISTERED'
  | 'PLAYER_NAME_REQUIRED'
  | 'PLAYER_NAME_LENGTH'
  | 'PLAYER_NAME_DUPLICATE_TEAM'
  | 'PLAYER_NAME_TAKEN'
  | 'PLAYER_UID_FORMAT'
  | 'PLAYER_UID_DUPLICATE'
  | 'PLAYER_UID_TAKEN'
  | 'SUBSTITUTE_PAIR_REQUIRED'
  | 'SUBSTITUTE_NAME_LENGTH'
  | 'SUBSTITUTE_UID_FORMAT'
  | 'SUBSTITUTE_UID_DUPLICATE'
  | 'SUBSTITUTE_UID_TAKEN'
  | 'PAYMENT_METHOD_INVALID'
  | 'SENDER_PHONE_FORMAT'
  | 'TRANSACTION_ID_REQUIRED'
  | 'TRANSACTION_ID_LENGTH'
  | 'TRANSACTION_ID_CHARACTERS'
  | 'TRANSACTION_ID_TAKEN'
  | 'RULEBOOK_REQUIRED'
  | 'AMOUNT_MISMATCH'
  | 'CHECK_FAILED'
  | 'AVAILABILITY_UNAVAILABLE'
  | 'AVAILABILITY_SETUP_REQUIRED'
  | 'SUBMIT_RETRY';

export interface RegistrationIssue {
  field: RegistrationField;
  code: RegistrationIssueCode;
  message: string;
}

export interface RegistrationFormData {
  mode: GameMode;
  teamName: string;
  leaderName: string;
  leaderPhone: string;
  players: PlayerEntry[];
  subName: string;
  subUid: string;
  paymentMethod: PaymentMethod;
  senderPhone: string;
  transactionId: string;
  amount: number;
  rulebookAccepted: boolean;
}

const validationMessages: Record<RegistrationIssueCode, Record<Locale, string>> = {
  MODE_INVALID: {
    en: 'Choose Solo, Duo, or Squad to continue.',
    bn: 'চালিয়ে যেতে Solo, Duo অথবা Squad বেছে নিন।',
  },
  MODE_FULL: {
    en: 'This mode is full. Choose another mode with an open slot.',
    bn: 'এই মোডের স্লট পূর্ণ। খালি স্লট আছে এমন অন্য মোড বেছে নিন।',
  },
  MODE_DISABLED: {
    en: 'This mode is not open for registration. Choose an available mode.',
    bn: 'এই মোডে নিবন্ধন চালু নেই। চালু থাকা অন্য মোড বেছে নিন।',
  },
  REGISTRATION_CLOSED: {
    en: 'Registration is closed. Please try again when it reopens.',
    bn: 'নিবন্ধন বন্ধ। আবার চালু হলে চেষ্টা করুন।',
  },
  PLAYER_COUNT: {
    en: 'The roster does not have the number of players required for this mode. Return to the roster and check it.',
    bn: 'এই মোডের জন্য খেলোয়াড়ের সংখ্যা সঠিক নয়। খেলোয়াড়ের তালিকা যাচাই করুন।',
  },
  TEAM_NAME_REQUIRED: {
    en: 'Enter a team name, 2 to 40 characters.',
    bn: 'দলের নাম লিখুন, ২ থেকে ৪০ অক্ষরের মধ্যে।',
  },
  TEAM_NAME_LENGTH: {
    en: 'Team name must be 2 to 40 characters.',
    bn: 'দলের নাম ২ থেকে ৪০ অক্ষরের হতে হবে।',
  },
  TEAM_NAME_SPACES: {
    en: 'Remove spaces from the beginning and end of the team name.',
    bn: 'দলের নামের শুরু ও শেষের অতিরিক্ত স্পেস সরান।',
  },
  TEAM_NAME_TAKEN: {
    en: 'This team name is already registered. Choose a different name.',
    bn: 'এই দলের নামটি আগে নিবন্ধিত হয়েছে। অন্য নাম দিন।',
  },
  LEADER_NAME_REQUIRED: {
    en: 'Enter the captain’s real name, 2 to 40 characters.',
    bn: 'দলনেতার আসল নাম লিখুন, ২ থেকে ৪০ অক্ষরের মধ্যে।',
  },
  LEADER_NAME_LENGTH: {
    en: 'Captain’s name must be 2 to 40 characters.',
    bn: 'দলনেতার নাম ২ থেকে ৪০ অক্ষরের হতে হবে।',
  },
  PHONE_FORMAT: {
    en: 'Enter 11 digits starting with 01, for example 01712345678.',
    bn: '০১ দিয়ে শুরু হওয়া ১১টি সংখ্যা লিখুন, যেমন 01712345678।',
  },
  PHONE_ALREADY_REGISTERED: {
    en: 'This phone already has an active registration in this mode.',
    bn: 'এই মোডে এই ফোন নম্বর দিয়ে একটি সক্রিয় নিবন্ধন আছে।',
  },
  PLAYER_NAME_REQUIRED: {
    en: 'Enter this player’s exact in-game name, 2 to 40 characters.',
    bn: 'খেলোয়াড়ের হুবহু গেমের নাম লিখুন, ২ থেকে ৪০ অক্ষরের মধ্যে।',
  },
  PLAYER_NAME_LENGTH: {
    en: 'In-game name must be 2 to 40 characters. Copy it exactly from the game.',
    bn: 'গেমের নাম ২ থেকে ৪০ অক্ষরের হতে হবে। গেম থেকে হুবহু কপি করুন।',
  },
  PLAYER_NAME_DUPLICATE_TEAM: {
    en: 'Each player on your team needs a different in-game name.',
    bn: 'আপনার দলের প্রত্যেক খেলোয়াড়ের গেমের নাম আলাদা হতে হবে।',
  },
  PLAYER_NAME_TAKEN: {
    en: 'This in-game name is already registered by another team. Check the spelling.',
    bn: 'এই গেমের নামটি অন্য একটি দল নিবন্ধন করেছে। বানানটি যাচাই করুন।',
  },
  PLAYER_UID_FORMAT: {
    en: 'Enter the player’s Free Fire UID using 8 to 12 digits.',
    bn: 'খেলোয়াড়ের Free Fire UID ৮ থেকে ১২টি সংখ্যা দিয়ে লিখুন।',
  },
  PLAYER_UID_DUPLICATE: {
    en: 'Each player must have a different Free Fire UID.',
    bn: 'প্রত্যেক খেলোয়াড়ের Free Fire UID আলাদা হতে হবে।',
  },
  PLAYER_UID_TAKEN: {
    en: 'This Free Fire UID is already used by another active registration.',
    bn: 'এই Free Fire UID অন্য একটি সক্রিয় নিবন্ধনে ব্যবহৃত হয়েছে।',
  },
  SUBSTITUTE_PAIR_REQUIRED: {
    en: 'Enter both the substitute’s in-game name and UID, or leave both blank.',
    bn: 'বিকল্প খেলোয়াড়ের গেমের নাম ও UID দুটিই লিখুন, অথবা দুটিই ফাঁকা রাখুন।',
  },
  SUBSTITUTE_NAME_LENGTH: {
    en: 'Substitute name must be 2 to 40 characters.',
    bn: 'বিকল্প খেলোয়াড়ের নাম ২ থেকে ৪০ অক্ষরের হতে হবে।',
  },
  SUBSTITUTE_UID_FORMAT: {
    en: 'Enter the substitute’s Free Fire UID using 8 to 12 digits.',
    bn: 'বিকল্প খেলোয়াড়ের Free Fire UID ৮ থেকে ১২টি সংখ্যা দিয়ে লিখুন।',
  },
  SUBSTITUTE_UID_DUPLICATE: {
    en: 'The substitute UID must be different from every starting player UID.',
    bn: 'বিকল্প খেলোয়াড়ের UID মূল দলের সব UID থেকে আলাদা হতে হবে।',
  },
  SUBSTITUTE_UID_TAKEN: {
    en: 'This substitute UID is already used by another active registration.',
    bn: 'এই বিকল্প খেলোয়াড়ের UID অন্য একটি সক্রিয় নিবন্ধনে ব্যবহৃত হয়েছে।',
  },
  PAYMENT_METHOD_INVALID: {
    en: 'Choose bKash or Nagad as the payment method.',
    bn: 'পেমেন্ট পদ্ধতি হিসেবে bKash অথবা Nagad বেছে নিন।',
  },
  SENDER_PHONE_FORMAT: {
    en: 'Enter the sender’s Bangladesh number: 11 digits starting with 01.',
    bn: 'টাকা পাঠানো ব্যক্তির বাংলাদেশি নম্বর লিখুন: ০১ দিয়ে শুরু ১১টি সংখ্যা।',
  },
  TRANSACTION_ID_REQUIRED: {
    en: 'Enter the Transaction ID from your payment confirmation message.',
    bn: 'পেমেন্ট নিশ্চিতকরণ বার্তা থেকে লেনদেন নম্বর লিখুন।',
  },
  TRANSACTION_ID_LENGTH: {
    en: 'Transaction ID must be 6 to 20 letters or numbers.',
    bn: 'লেনদেন নম্বর ৬ থেকে ২০টি ইংরেজি অক্ষর বা সংখ্যার হতে হবে।',
  },
  TRANSACTION_ID_CHARACTERS: {
    en: 'Use only letters and numbers from the Transaction ID.',
    bn: 'লেনদেন নম্বরে শুধু ইংরেজি অক্ষর ও সংখ্যা ব্যবহার করুন।',
  },
  TRANSACTION_ID_TAKEN: {
    en: 'This Transaction ID was already submitted. Check the payment message.',
    bn: 'এই লেনদেন নম্বরটি আগে জমা হয়েছে। পেমেন্টের বার্তাটি যাচাই করুন।',
  },
  RULEBOOK_REQUIRED: {
    en: 'Read the Rulebook and check this box before submitting.',
    bn: 'জমা দেওয়ার আগে রুলবুক পড়ে এই ঘরে টিক দিন।',
  },
  AMOUNT_MISMATCH: {
    en: 'The entry fee changed. Review the current amount before submitting.',
    bn: 'প্রবেশ ফি পরিবর্তিত হয়েছে। জমা দেওয়ার আগে বর্তমান পরিমাণ যাচাই করুন।',
  },
  CHECK_FAILED: {
    en: 'We could not check registration availability. Check your connection and retry.',
    bn: 'নিবন্ধনের স্লট যাচাই করা যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।',
  },
  AVAILABILITY_UNAVAILABLE: {
    en: 'The tournament registration service is unavailable or its deployment needs attention. Please try again later or contact the organizer.',
    bn: 'নিবন্ধন সেবা বন্ধ বা সেটআপে সমস্যা আছে। পরে আবার চেষ্টা করুন অথবা আয়োজকের সঙ্গে যোগাযোগ করুন।',
  },
  AVAILABILITY_SETUP_REQUIRED: {
    en: 'Registration availability checks are not configured correctly. Please contact the organizer.',
    bn: 'নিবন্ধনের স্লট যাচাই সঠিকভাবে সেটআপ করা নেই। আয়োজকের সঙ্গে যোগাযোগ করুন।',
  },
  SUBMIT_RETRY: {
    en: 'We could not reach the registration service. Your entries are saved; check your connection and try again.',
    bn: 'নিবন্ধন সেবায় সংযোগ করা যায়নি। আপনার তথ্য সংরক্ষিত আছে; ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।',
  },
};

export function getRegistrationIssueMessage(code: RegistrationIssueCode, locale: Locale): string {
  return validationMessages[code][locale];
}

export function createRegistrationIssue(
  field: RegistrationField,
  code: RegistrationIssueCode,
  locale: Locale
): RegistrationIssue {
  return { field, code, message: getRegistrationIssueMessage(code, locale) };
}

export function isRegistrationIssueCode(value: string): value is RegistrationIssueCode {
  return Object.prototype.hasOwnProperty.call(validationMessages, value);
}

export function isRegistrationField(value: string): value is RegistrationField {
  return (
    value === 'mode' ||
    value === 'teamName' ||
    value === 'leaderName' ||
    value === 'leaderPhone' ||
    value === 'subName' ||
    value === 'subUid' ||
    value === 'paymentMethod' ||
    value === 'senderPhone' ||
    value === 'transactionId' ||
    value === 'rulebookAccepted' ||
    value === 'amount' ||
    /^players\.[0-3]\.(name|uid)$/.test(value)
  );
}

export function isRegistrationPhone(raw: string): boolean {
  return /^01[3-9]\d{8}$/.test(raw);
}

export function isRegistrationUid(raw: string): boolean {
  return /^\d{8,12}$/.test(raw);
}

export function isRegistrationTransactionId(raw: string): boolean {
  return /^[A-Za-z0-9]{6,20}$/.test(raw.trim());
}

export function normalizeRegistrationName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function playerCountForMode(mode: GameMode): number {
  return mode === 'SOLO' ? 1 : mode === 'DUO' ? 2 : 4;
}

export function validateTeamStep(
  data: RegistrationFormData,
  locale: Locale,
  config?: Pick<PublicTournamentConfig, 'registrationStatus' | 'enabledModes' | 'maxSlots' | 'registeredCounts'>
): RegistrationIssue[] {
  const issues: RegistrationIssue[] = [];
  const add = (field: RegistrationField, code: RegistrationIssueCode) => {
    issues.push(createRegistrationIssue(field, code, locale));
  };

  if (!['SOLO', 'DUO', 'SQUAD'].includes(data.mode)) add('mode', 'MODE_INVALID');
  else if (config?.registrationStatus !== undefined && config.registrationStatus !== 'OPEN') {
    add('mode', 'REGISTRATION_CLOSED');
  } else if (config && !config.enabledModes.includes(data.mode)) {
    add('mode', 'MODE_DISABLED');
  } else if (
    config &&
    config.maxSlots[data.mode] - config.registeredCounts[data.mode] <= 0
  ) {
    add('mode', 'MODE_FULL');
  }
  if (data.players.length < playerCountForMode(data.mode)) add('mode', 'PLAYER_COUNT');
  if (data.mode !== 'SOLO') {
    if (!data.teamName.trim()) add('teamName', 'TEAM_NAME_REQUIRED');
    else if (data.teamName.length < 2 || data.teamName.length > 40) add('teamName', 'TEAM_NAME_LENGTH');
    else if (data.teamName !== data.teamName.trim()) add('teamName', 'TEAM_NAME_SPACES');
  }

  const leaderName = data.leaderName.trim();
  if (!leaderName) add('leaderName', 'LEADER_NAME_REQUIRED');
  else if (leaderName.length < 2 || leaderName.length > 40) add('leaderName', 'LEADER_NAME_LENGTH');
  if (!isRegistrationPhone(data.leaderPhone)) add('leaderPhone', 'PHONE_FORMAT');

  const activePlayers = data.players.slice(0, playerCountForMode(data.mode));
  const seenNames = new Set<string>();
  const seenUids = new Set<string>();
  activePlayers.forEach((player, index) => {
    const name = player.name.trim();
    const nameField = `players.${index}.name` as const;
    const uidField = `players.${index}.uid` as const;
    if (!name) add(nameField, 'PLAYER_NAME_REQUIRED');
    else if (name.length < 2 || name.length > 40) add(nameField, 'PLAYER_NAME_LENGTH');
    else {
      const normalizedName = normalizeRegistrationName(name);
      if (seenNames.has(normalizedName)) add(nameField, 'PLAYER_NAME_DUPLICATE_TEAM');
      seenNames.add(normalizedName);
    }

    if (!isRegistrationUid(player.uid)) add(uidField, 'PLAYER_UID_FORMAT');
    else if (seenUids.has(player.uid)) add(uidField, 'PLAYER_UID_DUPLICATE');
    seenUids.add(player.uid);
  });

  const hasSubstitute = data.subName.trim() !== '' || data.subUid.trim() !== '';
  if (hasSubstitute) {
    if (!data.subName.trim() || !data.subUid.trim()) {
      add(data.subName.trim() ? 'subUid' : 'subName', 'SUBSTITUTE_PAIR_REQUIRED');
    } else {
      if (data.subName.trim().length < 2 || data.subName.trim().length > 40) {
        add('subName', 'SUBSTITUTE_NAME_LENGTH');
      }
      if (!isRegistrationUid(data.subUid)) add('subUid', 'SUBSTITUTE_UID_FORMAT');
      else if (seenUids.has(data.subUid)) add('subUid', 'SUBSTITUTE_UID_DUPLICATE');

      const normalizedSubName = normalizeRegistrationName(data.subName);
      if (seenNames.has(normalizedSubName)) add('subName', 'PLAYER_NAME_DUPLICATE_TEAM');
    }
  }

  return issues;
}

export function validatePaymentStep(data: RegistrationFormData, locale: Locale): RegistrationIssue[] {
  const issues: RegistrationIssue[] = [];
  const add = (field: RegistrationField, code: RegistrationIssueCode) => {
    issues.push(createRegistrationIssue(field, code, locale));
  };

  if (data.paymentMethod !== 'BKASH' && data.paymentMethod !== 'NAGAD') {
    add('paymentMethod', 'PAYMENT_METHOD_INVALID');
  }
  if (!isRegistrationPhone(data.senderPhone)) add('senderPhone', 'SENDER_PHONE_FORMAT');
  const transactionId = data.transactionId.trim();
  if (!transactionId) add('transactionId', 'TRANSACTION_ID_REQUIRED');
  else if (transactionId.length < 6 || transactionId.length > 20) {
    add('transactionId', 'TRANSACTION_ID_LENGTH');
  } else if (!isRegistrationTransactionId(data.transactionId)) {
    add('transactionId', 'TRANSACTION_ID_CHARACTERS');
  }
  if (!data.rulebookAccepted) add('rulebookAccepted', 'RULEBOOK_REQUIRED');

  return issues;
}

export function registrationStepForField(field: RegistrationField): 1 | 2 | 3 {
  if (
    field === 'senderPhone' ||
    field === 'transactionId' ||
    field === 'paymentMethod' ||
    field === 'rulebookAccepted' ||
    field === 'amount'
  ) {
    return 3;
  }
  return 1;
}
