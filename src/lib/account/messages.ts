import type { Locale } from '@/lib/i18n';

const copy: Record<string, [string, string]> = {
  'Account': ['Account', 'অ্যাকাউন্ট'],
  'Account settings': ['Account settings', 'অ্যাকাউন্ট সেটিংস'],
  'Add password': ['Add password', 'পাসওয়ার্ড যোগ করুন'],
  'All fields are optional except where marked.': ['All fields are optional except where marked.', 'চিহ্নিত ক্ষেত্রগুলো ছাড়া বাকি সব ঐচ্ছিক।'],
  'An account with this email already exists.': ['An account with this email already exists.', 'এই ইমেইল দিয়ে একটি অ্যাকাউন্ট আগে থেকেই আছে।'],
  'Approved': ['Approved', 'অনুমোদিত'],
  'Back to sign in': ['Back to sign in', 'সাইন ইন-এ ফিরে যান'],
  'Cancel': ['Cancel', 'বাতিল'],
  'Captain': ['Captain', 'দলনেতা'],
  'Change password': ['Change password', 'পাসওয়ার্ড পরিবর্তন করুন'],
  'Check each field as you type.': ['Check each field as you type.', 'টাইপ করার সময় প্রতিটি ঘর যাচাই করুন।'],
  'Check your tournament payment approval status.': ['Check your tournament payment approval status.', 'আপনার টুর্নামেন্ট পেমেন্ট অনুমোদনের অবস্থা দেখুন।'],
  'Credential search': ['Credential search', 'ক্রেডেনশিয়াল খুঁজুন'],
  'Search using your Team Code and registered phone number.': ['Search using your Team Code and registered phone number.', 'আপনার টিম কোড ও নিবন্ধিত ফোন নম্বর দিয়ে খুঁজুন।'],
  'Confirm password': ['Confirm password', 'পাসওয়ার্ড নিশ্চিত করুন'],
  'Continue with Google': ['Continue with Google', 'Google দিয়ে চালিয়ে যান'],
  'Create account': ['Create account', 'অ্যাকাউন্ট তৈরি করুন'],
  'Create team': ['Create team', 'দল তৈরি করুন'],
  'Current password': ['Current password', 'বর্তমান পাসওয়ার্ড'],
  'Dashboard': ['Dashboard', 'ড্যাশবোর্ড'],
  'Delete account': ['Delete account', 'অ্যাকাউন্ট মুছুন'],
  'Delete my account permanently': ['Delete my account permanently', 'স্থায়ীভাবে আমার অ্যাকাউন্ট মুছুন'],
  'Delete team': ['Delete team', 'দল মুছুন'],
  'Enter a new password for your account.': ['Enter a new password for your account.', 'আপনার অ্যাকাউন্টের জন্য নতুন পাসওয়ার্ড লিখুন।'],
  'Email': ['Email', 'ইমেইল'],
  'Email or password is incorrect.': ['Email or password is incorrect.', 'ইমেইল বা পাসওয়ার্ড সঠিক নয়।'],
  'Email address': ['Email address', 'ইমেইল ঠিকানা'],
  'Email is required.': ['Email is required.', 'ইমেইল দিতে হবে।'],
  'Email must be valid.': ['Enter a valid email address.', 'সঠিক ইমেইল ঠিকানা লিখুন।'],
  'Email and password': ['Email and password', 'ইমেইল ও পাসওয়ার্ড'],
  'Email is read-only.': ['Email cannot be changed here.', 'এখান থেকে ইমেইল পরিবর্তন করা যাবে না।'],
  'Free Fire IGN': ['Free Fire IGN', 'Free Fire IGN'],
  'Free Fire UID': ['Free Fire UID', 'Free Fire UID'],
  'Forgot password?': ['Forgot password?', 'পাসওয়ার্ড ভুলে গেছেন?'],
  'Full name': ['Full name', 'পুরো নাম'],
  'Google account': ['Google account', 'Google অ্যাকাউন্ট'],
  'Google': ['Google', 'Google'],
  'Google account linked': ['Google account linked', 'Google অ্যাকাউন্ট সংযুক্ত'],
  'Google account not linked': ['Google account not linked', 'Google অ্যাকাউন্ট সংযুক্ত নয়'],
  'Home': ['Home', 'হোম'],
  'In-game name and UID': ['In-game name and UID', 'গেমের নাম ও UID'],
  'Leader UID': ['Leader UID', 'দলনেতার UID'],
  'Leader kills': ['Leader kills', 'দলনেতার কিল'],
  'Leader: you': ['Leader: you', 'দলনেতা: আপনি'],
  'Loading...': ['Loading...', 'লোড হচ্ছে...'],
  'Unable to load account details. Please try again.': ['Unable to load account details. Please try again.', 'অ্যাকাউন্টের তথ্য লোড করা যায়নি। আবার চেষ্টা করুন।'],
  'Retry': ['Retry', 'আবার চেষ্টা করুন'],
  'Matches': ['Matches', 'মিলেছে'],
  'My Profile': ['My Profile', 'আমার প্রোফাইল'],
  'My Team': ['My Team', 'আমার দল'],
  'My Tournaments': ['My Tournaments', 'আমার টুর্নামেন্ট'],
  'Name': ['Name', 'নাম'],
  'Nagad / bKash phone': ['Nagad / bKash phone', 'নগদ / বিকাশ ফোন'],
  'New password': ['New password', 'নতুন পাসওয়ার্ড'],
  'Next match': ['Next match', 'পরবর্তী ম্যাচ'],
  'Not announced': ['Not announced', 'এখনো ঘোষণা করা হয়নি'],
  'No payment': ['No payment', 'পেমেন্ট নেই'],
  'No team created': ['No team created', 'কোনো দল তৈরি হয়নি'],
  'Not approved yet, under review': ['Not approved yet, under review', 'এখনও অনুমোদিত নয়, যাচাই চলছে'],
  'Not created': ['Not created', 'তৈরি হয়নি'],
  'Optional substitute': ['Optional substitute', 'ঐচ্ছিক বিকল্প খেলোয়াড়'],
  'OR': ['OR', 'অথবা'],
  'Password': ['Password', 'পাসওয়ার্ড'],
  'Reset password': ['Reset password', 'পাসওয়ার্ড রিসেট করুন'],
  'Password must be at least 8 characters.': ['Use at least 8 characters.', 'কমপক্ষে ৮টি অক্ষর ব্যবহার করুন।'],
  'Password is required.': ['Password is required.', 'পাসওয়ার্ড দিতে হবে।'],
  'Passwords do not match.': ['Passwords do not match.', 'পাসওয়ার্ড মিলছে না।'],
  'Payment': ['Payment', 'পেমেন্ট'],
  'Pending': ['Pending', 'অপেক্ষমাণ'],
  'Phone': ['Phone', 'ফোন'],
  'Player 2 name': ['Player 2 name', 'খেলোয়াড় ২-এর নাম'],
  'Player 2 UID': ['Player 2 UID', 'খেলোয়াড় ২-এর UID'],
  'Player 2 kills': ['Player 2 kills', 'খেলোয়াড় ২-এর কিল'],
  'Player 3 name': ['Player 3 name', 'খেলোয়াড় ৩-এর নাম'],
  'Player 3 UID': ['Player 3 UID', 'খেলোয়াড় ৩-এর UID'],
  'Player 3 kills': ['Player 3 kills', 'খেলোয়াড় ৩-এর কিল'],
  'Player 4 name': ['Player 4 name', 'খেলোয়াড় ৪-এর নাম'],
  'Player 4 UID': ['Player 4 UID', 'খেলোয়াড় ৪-এর UID'],
  'Player 4 kills': ['Player 4 kills', 'খেলোয়াড় ৪-এর কিল'],
  'Player 1 name': ['Player 1 name', 'খেলোয়াড় ১-এর নাম'],
  'Player 1 UID': ['Player 1 UID', 'খেলোয়াড় ১-এর UID'],
  'Player 1 kills': ['Player 1 kills', 'খেলোয়াড় ১-এর কিল'],
  'Kills are updated from published leaderboard results by managers.': [
    'Kills are updated from published leaderboard results by managers.',
    'প্রকাশিত লিডারবোর্ডের ফলাফল থেকে ম্যানেজাররা কিল আপডেট করেন।',
  ],
  "Only change a roster name to the player's current in-game name (IGN). If it does not match, organizers may not identify the player correctly on the team roster or leaderboard.": [
    "Only change a roster name to the player's current in-game name (IGN). If it does not match, organizers may not identify the player correctly on the team roster or leaderboard.",
    'রোস্টারের নাম শুধু খেলোয়াড়ের বর্তমান ইন-গেম নাম (IGN) অনুযায়ী পরিবর্তন করুন। নাম না মিললে আয়োজকরা টিম রোস্টার বা লিডারবোর্ডে খেলোয়াড়কে সঠিকভাবে শনাক্ত করতে নাও পারেন।',
  ],
  "Roster saved. Confirm each name matches the player's current in-game name.": [
    "Roster saved. Confirm each name matches the player's current in-game name.",
    'রোস্টার সংরক্ষিত হয়েছে। প্রতিটি নাম খেলোয়াড়ের বর্তমান ইন-গেম নামের সঙ্গে মিলিয়ে নিন।',
  ],
  'Player name must be 2 to 40 characters.': ['Player name must be 2 to 40 characters.', 'খেলোয়াড়ের নাম ২ থেকে ৪০ অক্ষরের হতে হবে।'],
  'Profile': ['Profile', 'প্রোফাইল'],
  'Registration History': ['Registration History', 'নিবন্ধনের ইতিহাস'],
  'Registered teams': ['Registered teams', 'নিবন্ধিত দল'],
  'Registration status': ['Registration status', 'নিবন্ধনের অবস্থা'],
  'Registrations': ['Registrations', 'নিবন্ধন'],
  'Rejected': ['Rejected', 'প্রত্যাখ্যাত'],
  'Reason': ['Reason', 'কারণ'],
  'Results': ['Results', 'ফলাফল'],
  'Save changes': ['Save changes', 'পরিবর্তন সংরক্ষণ করুন'],
  'Save team': ['Save team', 'দল সংরক্ষণ করুন'],
  'Save roster': ['Save roster', 'রোস্টার সংরক্ষণ করুন'],
  'Set password': ['Set password', 'পাসওয়ার্ড সেট করুন'],
  'Not set': ['Not set', 'সেট করা হয়নি'],
  'Signed out': ['Signed out', 'সাইন আউট হয়েছে'],
  'Settings': ['Settings', 'সেটিংস'],
  'Sign in': ['Sign In', 'সাইন ইন'],
  'Sign in with email': ['Sign in with email', 'ইমেইল দিয়ে সাইন ইন করুন'],
  'Sign in with Google': ['Sign in with Google', 'Google দিয়ে সাইন ইন করুন'],
  'Sign out': ['Sign Out', 'সাইন আউট'],
  'Sign out all other devices': ['Sign out all other devices', 'অন্য সব ডিভাইস থেকে সাইন আউট করুন'],
  'Sign up': ['Sign Up', 'সাইন আপ'],
  'Sign-in methods': ['Sign-in methods', 'সাইন-ইন পদ্ধতি'],
  'Signing in...': ['Signing in...', 'সাইন ইন হচ্ছে...'],
  'Signing up...': ['Creating account...', 'অ্যাকাউন্ট তৈরি হচ্ছে...'],
  'Slot number': ['Slot number', 'স্লট নম্বর'],
  'Slots': ['Slots', 'স্লট'],
  'Status': ['Status', 'অবস্থা'],
  'Substitute name': ['Substitute name', 'বিকল্প খেলোয়াড়ের নাম'],
  'Substitute UID': ['Substitute UID', 'বিকল্প খেলোয়াড়ের UID'],
  'Substitute kills': ['Substitute kills', 'বিকল্প খেলোয়াড়ের কিল'],
  'Team': ['Team', 'দল'],
  'Team name': ['Team name', 'দলের নাম'],
  'Team name must be at least 3 characters.': ['Team name must be at least 3 characters.', 'দলের নাম কমপক্ষে ৩ অক্ষরের হতে হবে।'],
  'This field is required.': ['This field is required.', 'এই ঘরটি পূরণ করতে হবে।'],
  'This email is already registered.': ['This email is already registered.', 'এই ইমেইলটি ইতিমধ্যে নিবন্ধিত।'],
  'This email is already registered. Sign in instead.': ['This email is already registered. Sign in instead.', 'এই ইমেইলটি ইতিমধ্যে নিবন্ধিত। পরিবর্তে সাইন ইন করুন।'],
  'This password reset link is invalid or expired.': ['This password reset link is invalid or expired.', 'পাসওয়ার্ড রিসেট লিংকটি অবৈধ বা মেয়াদোত্তীর্ণ।'],
  'This field must be 8 to 12 digits.': ['Enter 8 to 12 digits.', '৮ থেকে ১২টি সংখ্যা লিখুন।'],
  'This UID is already used in this team.': ['This UID is already used in this team.', 'এই UID দলটিতে ইতিমধ্যে ব্যবহৃত হয়েছে।'],
  'This device': ['This device', 'এই ডিভাইস'],
  'Tournaments': ['Tournaments', 'টুর্নামেন্ট'],
  'Type your full name to confirm': ['Type your full name to confirm', 'নিশ্চিত করতে আপনার পুরো নাম লিখুন'],
  'Unable to save. Please try again.': ['Unable to save. Please try again.', 'সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।'],
  'Unable to sign out. Please try again.': ['Unable to sign out. Please try again.', 'সাইন আউট করা যায়নি। আবার চেষ্টা করুন।'],
  'Verified': ['Verified', 'যাচাইকৃত'],
  'Waiting for payment approval': ['Waiting for payment approval', 'পেমেন্ট অনুমোদনের অপেক্ষায়'],
  'Welcome, {name}': ['Welcome, {name}', 'স্বাগতম, {name}'],
  'What name do you use in Free Fire?': ['What name do you use in Free Fire?', 'Free Fire-এ আপনি কোন নাম ব্যবহার করেন?'],
  'Your account was deleted': ['Your account was deleted', 'আপনার অ্যাকাউন্ট মুছে ফেলা হয়েছে'],
  'Your account was created.': ['Your account was created.', 'আপনার অ্যাকাউন্ট তৈরি হয়েছে।'],
  'Your profile was saved.': ['Your profile was saved.', 'আপনার প্রোফাইল সংরক্ষিত হয়েছে।'],
  'Your team was saved.': ['Your team was saved.', 'আপনার দল সংরক্ষিত হয়েছে।'],
  'Your team was deleted.': ['Your team was deleted.', 'আপনার দল মুছে ফেলা হয়েছে।'],
  'Your registration roster was updated.': ['Your registration roster was updated.', 'আপনার নিবন্ধিত রোস্টার হালনাগাদ হয়েছে।'],
  'Kills must be a whole number from 0 to 9999.': ['Kills must be a whole number from 0 to 9999.', 'কিলের সংখ্যা ০ থেকে ৯৯৯৯-এর মধ্যে পূর্ণসংখ্যা হতে হবে।'],
  'Your password was changed.': ['Your password was changed.', 'আপনার পাসওয়ার্ড পরিবর্তন হয়েছে।'],
  'Your current password is incorrect.': ['Your current password is incorrect.', 'আপনার বর্তমান পাসওয়ার্ড সঠিক নয়।'],
  'Password added': ['Password added', 'পাসওয়ার্ড যোগ হয়েছে'],
  'Other sessions were signed out.': ['Other sessions were signed out.', 'অন্য সেশনগুলো সাইন আউট হয়েছে।'],
  'If this email has an account, a reset link was sent.': ['If this email has an account, a reset link was sent.', 'এই ইমেইলে অ্যাকাউন্ট থাকলে, রিসেট লিংক পাঠানো হয়েছে।'],
  'No account yet?': ['No account yet?', 'এখনও অ্যাকাউন্ট নেই?'],
  'Already have an account?': ['Already have an account?', 'আগেই অ্যাকাউন্ট আছে?'],
  'An account is needed to continue.': ['An account is needed to continue.', 'চালিয়ে যেতে একটি অ্যাকাউন্টে সাইন ইন করুন।'],
  'Show password': ['Show password', 'পাসওয়ার্ড দেখান'],
  'Hide password': ['Hide password', 'পাসওয়ার্ড লুকান'],
  'Copy it exactly from the game.': ['Copy it exactly from the game.', 'গেম থেকে হুবহু কপি করুন।'],
  'Use a Bangladesh mobile number like 01XXXXXXXXX.': ['Use a Bangladesh mobile number like 01XXXXXXXXX.', '01XXXXXXXXX-এর মতো বাংলাদেশের মোবাইল নম্বর লিখুন।'],
  'Phone must use 01 followed by 9 digits.': ['Use 01 followed by 9 digits.', '০১-এর পরে ৯টি সংখ্যা লিখুন।'],
  'IGN must be at least 3 characters.': ['IGN must be at least 3 characters.', 'IGN কমপক্ষে ৩ অক্ষরের হতে হবে।'],
  'Full name is required.': ['Full name is required.', 'পুরো নাম দিতে হবে।'],
  'A player name is required.': ['Player name is required.', 'খেলোয়াড়ের নাম দিতে হবে।'],
  'Leader UID is required.': ['Leader UID is required.', 'দলনেতার UID দিতে হবে।'],
  'Google sign-in is not configured.': ['Google sign-in is not configured.', 'Google সাইন-ইন সেটআপ করা হয়নি।'],
  'Google sign-in failed. Please try again.': ['Google sign-in failed. Please try again.', 'Google সাইন-ইন ব্যর্থ হয়েছে। আবার চেষ্টা করুন।'],
  'Account status': ['Account status', 'অ্যাকাউন্টের অবস্থা'],
  'Profile status': ['Profile status', 'প্রোফাইলের অবস্থা'],
  'Team status': ['Team status', 'দলের অবস্থা'],
  'Payment status': ['Payment status', 'পেমেন্টের অবস্থা'],
  'Confirmed slots': ['Confirmed slots', 'নিশ্চিত স্লট'],
  'Active': ['Active', 'সক্রিয়'],
  'None': ['None', 'কোনোটিই নয়'],
  'Registration': ['Registration', 'নিবন্ধন'],
  'Mode': ['Mode', 'মোড'],
  'Tournament': ['Tournament', 'টুর্নামেন্ট'],
  'Registered for a tournament': ['Registered for a tournament', 'টুর্নামেন্টে নিবন্ধিত'],
  'Phone added': ['Phone added', 'ফোন যোগ হয়েছে'],
  'Profile fields completed': ['Profile fields completed', 'প্রোফাইলের তথ্য পূরণ হয়েছে'],
  'Profile completion': ['Profile completion', 'প্রোফাইল সম্পন্ন'],
  'Delete account warning': ['Your profile, teams and sign-in methods will be permanently deleted.', 'আপনার প্রোফাইল, দল ও সাইন-ইন পদ্ধতি স্থায়ীভাবে মুছে যাবে।'],
  'Tournament records, payments and results remain for fairness and will show as deleted account. Payments are not refunded.': ['Tournament records, payments and results remain for fairness and will show as “deleted account”. Payments are not refunded.', 'ন্যায্যতার জন্য টুর্নামেন্টের রেকর্ড, পেমেন্ট ও ফলাফল থাকবে এবং “মুছে ফেলা অ্যাকাউন্ট” হিসেবে দেখাবে। পেমেন্ট ফেরত দেওয়া হবে না।'],
  'Active registrations will remain on record:': ['Active registrations will remain on record:', 'সক্রিয় নিবন্ধনগুলো রেকর্ডে থাকবে:'],
  'does not match': ['does not match', 'মিলছে না'],
  'matches': ['matches', 'মিলেছে'],
  'Sign out?': ['Sign out?', 'সাইন আউট করবেন?'],
  'Are you sure you want to sign out?': ['Are you sure you want to sign out?', 'আপনি কি সাইন আউট করতে চান?'],
  'Delete this team?': ['Delete this team?', 'এই দলটি মুছবেন?'],
  'This action cannot be undone.': ['This action cannot be undone.', 'এই কাজটি ফিরিয়ে নেওয়া যাবে না।'],
  'No teams yet': ['No teams yet', 'এখনও কোনো দল নেই'],
  'No registrations yet': ['No registrations yet', 'এখনও কোনো নিবন্ধন নেই'],
  'No history yet': ['No history yet', 'এখনও কোনো ইতিহাস নেই'],
  'No results yet': ['No results yet', 'এখনও কোনো ফলাফল নেই'],
  'Your teams and tournament records will appear here after you register on the public registration page.': [
    'Your teams and tournament records will appear here after you register on the public registration page.',
    'সর্বসাধারণের নিবন্ধন পাতায় নিবন্ধন করার পর আপনার দল ও টুর্নামেন্টের তথ্য এখানে দেখা যাবে।',
  ],
  'Go to public registration': ['Go to public registration', 'সর্বসাধারণের নিবন্ধন পাতায় যান'],
  'Team created': ['Team created', 'দল তৈরি হয়েছে'],
  'Edit team': ['Edit team', 'দল সম্পাদনা করুন'],
  'Edit roster': ['Edit roster', 'রোস্টার সম্পাদনা করুন'],
  'Edit': ['Edit', 'সম্পাদনা'],
  'Save': ['Save', 'সংরক্ষণ'],
  'Delete': ['Delete', 'মুছুন'],
  'Account pages stay private to your sign-in.': ['Account pages stay private to your sign-in.', 'অ্যাকাউন্ট পেজগুলো আপনার সাইন-ইনের জন্য সীমাবদ্ধ।'],
  'Use your account to manage your tournament details.': ['Use your account to manage your tournament details.', 'টুর্নামেন্টের তথ্য পরিচালনা করতে আপনার অ্যাকাউন্ট ব্যবহার করুন।'],
  'email': ['email', 'ইমেইল'],
  'Active sessions': ['Active sessions', 'সক্রিয় সেশন'],
  'Total points': ['Total points', 'মোট পয়েন্ট'],
  'Player': ['Player', 'খেলোয়াড়'],
  'Kill': ['Kill', 'কিল'],
  'Kills': ['Kills', 'কিল'],
  'Account is verified': ['Account is verified', 'অ্যাকাউন্ট যাচাইকৃত'],
  'Signed in with {method}': ['Signed in with {method}', '{method} দিয়ে সাইন ইন করা হয়েছে'],
  'Waitlisted': ['Waitlisted', 'অপেক্ষমাণ তালিকায়'],
  'Completed': ['Completed', 'সম্পন্ন'],
  'Cancelled': ['Cancelled', 'বাতিল'],
};

export function accountText(locale: Locale, key: string, values: Record<string, string | number> = {}): string {
  let text = copy[key]?.[locale === 'bn' ? 1 : 0] ?? key;
  for (const [name, value] of Object.entries(values)) {
    text = text.replaceAll(`{${name}}`, String(value));
  }
  return text;
}

export function validateFullName(value: string): string {
  return value.trim() ? '' : 'Full name is required.';
}

export function validateEmail(value: string): string {
  if (!value.trim()) return 'Email is required.';
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? '' : 'Email must be valid.';
}

export function validatePassword(value: string): string {
  if (!value) return 'Password is required.';
  return value.length >= 8 ? '' : 'Password must be at least 8 characters.';
}

export function validatePhone(value: string): string {
  if (!value.trim()) return '';
  return /^01\d{9}$/.test(value.trim()) ? '' : 'Phone must use 01 followed by 9 digits.';
}

export function validateIgn(value: string): string {
  if (!value.trim()) return '';
  return value.trim().length >= 3 ? '' : 'IGN must be at least 3 characters.';
}

export function validateUid(value: string, required = false): string {
  if (!value.trim()) return required ? 'This field is required.' : '';
  return /^\d{8,12}$/.test(value.trim()) ? '' : 'This field must be 8 to 12 digits.';
}

export function validateTeamName(value: string): string {
  return value.trim().length >= 3 ? '' : 'Team name must be at least 3 characters.';
}

export function validatePlayerName(value: string, required = true): string {
  if (!value.trim() && required) return 'A player name is required.';
  return '';
}
