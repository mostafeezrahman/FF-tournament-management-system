/**
 * FREE FIRE COMMUNITY TOURNAMENT BACKEND (Google Apps Script)
 * Source of Truth: Bound Google Spreadsheet
 */

const SHEET_NAMES = {
  CONFIG: 'TOURNAMENT_CONFIG',
  REGISTRATIONS: 'TEAM_REGISTRATIONS',
  PAYMENTS: 'PAYMENT_RECORDS',
  ROOM: 'ROOM_CREDENTIALS',
  MANAGERS: 'MANAGER_ACCOUNTS',
  LOGS: 'MANAGER_LOGS',
  LB_ENTRIES: 'LB_Entries',
  LB_MATCHES: 'LB_Matches',
  LB_RESULTS: 'LB_Results',
  LB_SCORING: 'LB_Scoring',
  LB_HISTORY: 'LB_History',
  LB_DAYS: 'LB_Days',
  ACCOUNT_USERS: 'ACCOUNT_USERS',
  ACCOUNT_TEAMS: 'ACCOUNT_TEAMS',
  ACCOUNT_SESSIONS: 'ACCOUNT_SESSIONS',
  ACCOUNT_HISTORY: 'ACCOUNT_HISTORY',
  ACCOUNT_RESETS: 'ACCOUNT_RESETS',
  UID_CACHE: 'UID_VERIFY_CACHE',
  UID_USAGE: 'UID_API_USAGE',
};

const ACCOUNT_HEADERS = {
  ACCOUNT_USERS: [
    'user_id', 'email', 'full_name', 'phone', 'ign', 'uid', 'verified',
    'google_linked', 'password_hash', 'password_salt', 'created_at',
    'updated_at', 'deleted_at',
  ],
  ACCOUNT_TEAMS: ['team_id', 'user_id', 'team_json', 'created_at', 'updated_at', 'deleted_at'],
  ACCOUNT_SESSIONS: [
    'session_hash', 'session_id', 'user_id', 'device', 'location',
    'created_at', 'last_active_at', 'expires_at', 'revoked_at', 'provider',
  ],
  ACCOUNT_HISTORY: ['event_id', 'user_id', 'title', 'detail', 'created_at'],
  ACCOUNT_RESETS: ['token_hash', 'user_id', 'expires_at', 'used_at', 'created_at'],
};

const RULEBOOK_SHEETS = {
  SETTINGS: 'Rulebook_Settings',
  SECTIONS: 'Rulebook_Sections',
  BLOCKS: 'Rulebook_Blocks',
  META: 'Rulebook_Meta',
  HISTORY: 'Rulebook_History',
};
const RULEBOOK_HEADERS = {
  Rulebook_Settings: ['copy', 'key', 'valueJson', 'updatedAt', 'updatedBy'],
  Rulebook_Sections: ['copy', 'id', 'order', 'visible', 'titleEn', 'titleBn', 'updatedAt', 'updatedBy'],
  Rulebook_Blocks: ['copy', 'id', 'sectionId', 'order', 'type', 'dataJson', 'updatedAt', 'updatedBy'],
  Rulebook_Meta: ['version', 'lastPublishedAt', 'publishedBy'],
  Rulebook_History: ['version', 'publishedAt', 'publishedBy', 'snapshotJson'],
};

const LEADERBOARD_MODES = ['SOLO', 'DUO', 'SQUAD'];
const LEADERBOARD_MAPS = ['Bermuda', 'Purgatory', 'Kalahari', 'NeXTerra', 'Solara'];
const LEADERBOARD_PLAYER_COUNT = { SOLO: 1, DUO: 2, SQUAD: 4 };
const LEADERBOARD_DEFAULT_PLACEMENT_POINTS = [12, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0];
const LEADERBOARD_DEFAULT_TIEBREAKERS = ['KILLS', 'BOOYAH'];

const HEADERS = {
  [SHEET_NAMES.CONFIG]: ['key', 'value', 'updated_time', 'updated_by'],
  [SHEET_NAMES.UID_CACHE]: ['uid', 'ign', 'verified_at', 'expires_at'],
  [SHEET_NAMES.UID_USAGE]: ['day', 'used', 'successful', 'failed', 'cache_hits', 'blocked'],
  [SHEET_NAMES.REGISTRATIONS]: [
    'registration_id',
    'team_code_hash',
    'mode',
    'team_name',
    'leader_name',
    'leader_phone',
    'players_json',
    'sub_name',
    'sub_uid',
    'status',
    'created_time',
    'updated_time',
    'team_code',
    'account_user_id',
  ],
  [SHEET_NAMES.PAYMENTS]: [
    'payment_id',
    'registration_id',
    'method',
    'sender_phone',
    'transaction_id',
    'amount',
    'status',
    'submitted_time',
    'reviewed_time',
    'manager',
    'rejection_reason',
  ],
  [SHEET_NAMES.ROOM]: ['room_id', 'password', 'release_time', 'update_time', 'updater'],
  [SHEET_NAMES.MANAGERS]: [
    'manager_id',
    'email',
    'password_hash',
    'salt',
    'role',
    'active_flag',
    'created_time',
  ],
  [SHEET_NAMES.LOGS]: ['log_id', 'manager', 'action', 'target', 'details', 'timestamp'],
  [SHEET_NAMES.LB_ENTRIES]: [
    'entry_id',
    'mode',
    'registration_id',
    'entry_name',
    'players_json',
    'is_manual',
    'active',
    'created_time',
    'updated_time',
  ],
  [SHEET_NAMES.LB_MATCHES]: [
    'match_id',
    'mode',
    'match_number',
    'map_name',
    'status',
    'created_time',
    'updated_time',
    'updated_by',
    'day',
  ],
  [SHEET_NAMES.LB_RESULTS]: [
    'result_id',
    'match_id',
    'mode',
    'entry_id',
    'placement',
    'kills_json',
    'created_time',
    'updated_time',
  ],
  [SHEET_NAMES.LB_SCORING]: [
    'mode',
    'placement_points_json',
    'kill_point',
    'booyah_bonus',
    'penalty',
    'tiebreakers_json',
    'updated_time',
    'updated_by',
  ],
  [SHEET_NAMES.LB_HISTORY]: [
    'history_id',
    'mode',
    'entity_type',
    'entity_id',
    'action',
    'manager',
    'old_values_json',
    'new_values_json',
    'timestamp',
  ],
  [SHEET_NAMES.LB_DAYS]: [
    'mode',
    'day',
    'created_time',
    'updated_time',
    'updated_by',
  ],
};

function setupTournamentSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const now = new Date().toISOString();

  Object.keys(HEADERS).forEach((name) => {
    let sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
    }
    const headerRow = HEADERS[name];
    sheet.getRange(1, 1, 1, headerRow.length).setValues([headerRow]);
    sheet.getRange(1, 1, 1, headerRow.length).setFontWeight('bold').setBackground('#0b1021').setFontColor('#2dd4bf');
    sheet.setFrozenRows(1);
  });

  const cfgSheet = ss.getSheetByName(SHEET_NAMES.CONFIG);
  if (cfgSheet.getLastRow() < 2) {
    const defaults = [
      ['tournament_name', 'Baliadangi BOOYAH Cup R1', now, 'SYSTEM_INIT'],
      ['organizer_name', 'Bengal Esports Community', now, 'SYSTEM_INIT'],
      ['description', 'Community-run Free Fire Battle Royale & Clash Squad tournament. Fair play enforced.', now, 'SYSTEM_INIT'],
      ['registration_status', 'OPEN', now, 'SYSTEM_INIT'],
      ['tournament_start_iso', '2026-12-20T20:00:00+06:00', now, 'SYSTEM_INIT'],
      ['tournament_end_iso', '', now, 'SYSTEM_INIT'],
      ['tournament_start_event_id', 'bbc-match-start', now, 'SYSTEM_INIT'],
      ['timeline_events', JSON.stringify(defaultTimelineEvents_('2026-12-20T20:00:00+06:00')), now, 'SYSTEM_INIT'],
      ['enabled_modes', 'SOLO,DUO,SQUAD', now, 'SYSTEM_INIT'],
      ['entry_fee_solo', '100', now, 'SYSTEM_INIT'],
      ['entry_fee_duo', '200', now, 'SYSTEM_INIT'],
      ['entry_fee_squad', '400', now, 'SYSTEM_INIT'],
      ['max_slots_solo', '48', now, 'SYSTEM_INIT'],
      ['max_slots_duo', '24', now, 'SYSTEM_INIT'],
      ['max_slots_squad', '12', now, 'SYSTEM_INIT'],
      ['daily_registration_limit_solo', '24', now, 'SYSTEM_INIT'],
      ['daily_registration_limit_duo', '24', now, 'SYSTEM_INIT'],
      ['daily_registration_limit_squad', '24', now, 'SYSTEM_INIT'],
      ['prize_pool', '10,000 BDT', now, 'SYSTEM_INIT'],
      ['bkash_number', '', now, 'SYSTEM_INIT'],
      ['nagad_number', '', now, 'SYSTEM_INIT'],
      ['payment_instructions', 'Send Money (Personal) to the official number below. Put your Team Name in reference and save your TrxID.', now, 'SYSTEM_INIT'],
      ['rules_text', '1. Mobile devices only — emulators and triggers are strictly prohibited.\n2. Teaming, hacking, or stream sniping results in immediate disqualification.\n3. Join the custom room 10 minutes before match start.', now, 'SYSTEM_INIT'],
      ['contact_info', 'Discord / WhatsApp Support: Configure in Manager Dashboard', now, 'SYSTEM_INIT'],
      ['announcement', 'Welcome! Registration opens once payment numbers are verified by organizers.', now, 'SYSTEM_INIT'],
      ['hero_banner_url', '', now, 'SYSTEM_INIT'],
      ['event_logo_url', '', now, 'SYSTEM_INIT'],
    ];
    cfgSheet.getRange(2, 1, defaults.length, 4).setValues(defaults);
  } else {
    const values = cfgSheet.getRange(1, 1, cfgSheet.getLastRow(), 2).getValues();
    const existingKeys = {};
    for (let i = 1; i < values.length; i++) {
      existingKeys[String(values[i][0] || '').trim()] = true;
      if (String(values[i][0]).trim() === 'registration_status') {
        cfgSheet.getRange(i + 1, 2).setValue('OPEN');
        cfgSheet.getRange(i + 1, 3).setValue(now);
        cfgSheet.getRange(i + 1, 4).setValue('SYSTEM_INIT');
      }
    }
    const timelineDefaults = [
      ['tournament_start_event_id', 'bbc-match-start', now, 'SYSTEM_INIT'],
      ['timeline_events', JSON.stringify(defaultTimelineEvents_(getConfigMap_().tournament_start_iso || '2026-12-20T20:00:00+06:00')), now, 'SYSTEM_INIT'],
    ].filter((row) => !existingKeys[row[0]]);
    if (timelineDefaults.length) cfgSheet.getRange(cfgSheet.getLastRow() + 1, 1, timelineDefaults.length, 4).setValues(timelineDefaults);
  }

  const roomSheet = ss.getSheetByName(SHEET_NAMES.ROOM);
  if (roomSheet.getLastRow() < 2) {
    roomSheet.getRange(2, 1, 1, 5).setValues([['', '', '2026-12-20T19:45:00+06:00', now, 'SYSTEM_INIT']]);
  }

  seedLeaderboardDefaults_();
}

function setupAccountSheets() {
  ensureAccountSheets_();
  Logger.log('Player account sheets are ready.');
}

function authorizeAccountMail() {
  Logger.log('MailApp recipient quota: ' + MailApp.getRemainingDailyQuota());
}

function ensureAccountSheets_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(ACCOUNT_HEADERS).forEach(function (name) {
    let sheet = ss.getSheetByName(name);
    if (!sheet) sheet = ss.insertSheet(name);
    const headers = ACCOUNT_HEADERS[name];
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.setFrozenRows(1);
      return;
    }

    const current = sheet.getRange(1, 1, 1, headers.length).getValues()[0];
    if (current.every(function (value) { return !String(value || '').trim(); })) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.setFrozenRows(1);
      return;
    }
    if (current.some(function (value, index) { return String(value || '').trim() !== headers[index]; })) {
      throw userError_('Player account sheet headers are invalid. Run setupAccountSheets() and check the sheet before retrying.');
    }
  });
}

/**
 * Run this once from the Apps Script editor after deploying the leaderboard
 * update. It creates only the five new LB_* sheets and their defaults; it
 * never changes TOURNAMENT_CONFIG, registrations, payments, or room data.
 */
function setupLeaderboardSheets() {
  ensureLeaderboardSheets_();
  Logger.log('Leaderboard sheets are ready.');
}

/**
 * Creates default scoring, days, and matches once; scoring defaults are
 * repaired on later runs without recreating intentionally deleted days.
 */
function seedLeaderboardDefaults_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const scoringSheet = ss.getSheetByName(SHEET_NAMES.LB_SCORING);
  const matchesSheet = ss.getSheetByName(SHEET_NAMES.LB_MATCHES);
  const daysSheet = ss.getSheetByName(SHEET_NAMES.LB_DAYS);
  const now = new Date().toISOString();

  if (scoringSheet) {
    const scoringRows = scoringSheet.getDataRange().getValues();
    const existingModes = {};
    for (let i = 1; i < scoringRows.length; i++) {
      const mode = normalizeLeaderboardMode_(scoringRows[i][0]);
      if (mode) existingModes[mode] = true;
    }
    const rows = LEADERBOARD_MODES.filter(function (mode) {
      return !existingModes[mode];
    }).map(function (mode) {
      return [
        mode,
        JSON.stringify(LEADERBOARD_DEFAULT_PLACEMENT_POINTS),
        1,
        0,
        0,
        JSON.stringify(LEADERBOARD_DEFAULT_TIEBREAKERS),
        now,
        'SYSTEM_INIT',
      ];
    });
    if (rows.length) {
      const startRow = Math.max(2, scoringSheet.getLastRow() + 1);
      scoringSheet.getRange(startRow, 1, rows.length, 8).setValues(rows);
    }
  }

  if (daysSheet) {
    const dayRows = daysSheet.getDataRange().getValues();
    const initialized = dayRows.some(function (row, index) {
      return index > 0 && String(row[0] || '') === '__SYSTEM__';
    });

    if (!initialized) {
      const matchRows = matchesSheet ? matchesSheet.getDataRange().getValues() : [];
      const maxDayByMode = {};
      LEADERBOARD_MODES.forEach(function (mode) { maxDayByMode[mode] = 2; });
      for (let i = 1; i < matchRows.length; i++) {
        const mode = normalizeLeaderboardMode_(matchRows[i][1]);
        if (mode) {
          maxDayByMode[mode] = Math.max(
            maxDayByMode[mode],
            normalizeLeaderboardDay_(matchRows[i][8])
          );
        }
      }

      const existingDays = {};
      for (let i = 1; i < dayRows.length; i++) {
        const mode = normalizeLeaderboardMode_(dayRows[i][0]);
        if (mode) existingDays[mode + ':' + normalizeLeaderboardDay_(dayRows[i][1])] = true;
      }
      const initialDays = [];
      LEADERBOARD_MODES.forEach(function (mode) {
        for (let day = 1; day <= maxDayByMode[mode]; day++) {
          if (!existingDays[mode + ':' + day]) {
            initialDays.push([mode, day, now, now, 'SYSTEM_INIT']);
          }
        }
      });
      if (initialDays.length) {
        daysSheet.getRange(daysSheet.getLastRow() + 1, 1, initialDays.length, 5).setValues(initialDays);
      }
      daysSheet.appendRow(['__SYSTEM__', 0, now, now, 'SYSTEM_INIT']);

      if (matchesSheet) {
        const modesWithMatches = {};
        for (let i = 1; i < matchRows.length; i++) {
          const mode = normalizeLeaderboardMode_(matchRows[i][1]);
          if (mode) modesWithMatches[mode] = true;
        }
        const newRows = [];
        LEADERBOARD_MODES.forEach(function (mode) {
          if (!modesWithMatches[mode]) {
            newRows.push([
              'LBM-' + generateRandomHex_(5).toUpperCase(),
              mode,
              1,
              'Bermuda',
              'DRAFT',
              now,
              now,
              'SYSTEM_INIT',
              1,
            ]);
          }
        });
        if (newRows.length) {
          matchesSheet.getRange(matchesSheet.getLastRow() + 1, 1, newRows.length, 9).setValues(newRows);
        }
      }
    }
  }
}

/**
 * Migration / seed helper.
 * Run this once from the Apps Script editor after deploying the timeline update:
 *   Apps Script editor > select "seedTimelineEvents" > Run
 *
 * It is intentionally non-destructive: existing timeline events are never overwritten.
 * setupTournamentSheets() also creates the same two config rows when they are missing.
 */
function seedTimelineEvents() {
  const map = getConfigMap_();
  const existing = normalizeTimelineEvents_(map.timeline_events);
  if (existing.length > 0) {
    Logger.log('Timeline already contains ' + existing.length + ' event(s). Nothing was changed.');
    return;
  }

  const fallbackStart = map.tournament_start_iso || '2026-12-20T20:00:00+06:00';
  const events = defaultTimelineEvents_(fallbackStart);
  setConfigValue_('timeline_events', JSON.stringify(events), 'SEED_SCRIPT');
  if (!String(map.tournament_start_event_id || '').trim()) {
    setConfigValue_('tournament_start_event_id', 'bbc-match-start', 'SEED_SCRIPT');
  }
  if (!String(map.tournament_end_iso || '').trim()) {
    setConfigValue_('tournament_end_iso', '', 'SEED_SCRIPT');
  }
  Logger.log('Seeded ' + events.length + ' timeline events.');
}

function setConfigValue_(key, value, manager) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAMES.CONFIG);
  const rows = sheet.getDataRange().getValues();
  const now = new Date().toISOString();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]).trim() === key) {
      sheet.getRange(i + 1, 2, 1, 3).setValues([[value, now, manager || 'SYSTEM']]);
      return;
    }
  }
  sheet.appendRow([key, value, now, manager || 'SYSTEM']);
}

function createManagerAccount(email, plainPassword, role) {
  if (!email || !plainPassword || plainPassword.length < 10) {
    throw new Error('Provide a valid email and a password of at least 10 characters.');
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.MANAGERS);
  const rows = sheet.getDataRange().getValues();

  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][1]).trim().toLowerCase() === normalizedEmail) {
      throw new Error('Manager email already exists.');
    }
  }

  const salt = generateRandomHex_(32);
  const passwordHash = hashPassword_(plainPassword, salt);
  const managerId = 'MGR-' + generateRandomHex_(8).toUpperCase();
  const now = new Date().toISOString();

  sheet.appendRow([managerId, normalizedEmail, passwordHash, salt, role || 'ADMIN', 'TRUE', now]);
  appendLog_(normalizedEmail, 'CREATE_MANAGER', managerId, 'Created manager account via script');
  Logger.log('Created manager: ' + normalizedEmail + ' (' + managerId + ')');
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse_({ ok: false, error: 'Invalid request body.' });
    }

    const body = JSON.parse(e.postData.contents);
    const props = PropertiesService.getScriptProperties();
    const expectedSecret = props.getProperty('INTERNAL_API_SECRET');

    if (!expectedSecret) {
      Logger.log(
        'INTERNAL_API_SECRET is missing from Script Properties. Set it to the same value as APPS_SCRIPT_INTERNAL_SECRET.'
      );
      return jsonResponse_({ ok: false, error: 'Unauthorized gateway request.' });
    }

    if (!constantTimeEqual_(String(body.internalSecret || ''), expectedSecret)) {
      Logger.log(
        'Gateway secret mismatch for action "' +
          String(body.action || '(missing)') +
          '". Check APPS_SCRIPT_INTERNAL_SECRET against INTERNAL_API_SECRET.'
      );
      return jsonResponse_({ ok: false, error: 'Unauthorized gateway request.' });
    }

    const action = String(body.action || '');
    const payload = body.payload || {};
    const clientIp = String(body.clientIp || 'unknown');

    switch (action) {
      case 'public.getConfig':
        return jsonResponse_(handlePublicGetConfig_());
      case 'public.getNewsImage':
        return jsonResponse_(handlePublicGetNewsImage_(payload, clientIp));
      case 'public.getNewsPreviewImage':
        return jsonResponse_(handlePublicGetNewsPreviewImage_(payload, clientIp));
      case 'public.checkRegistration':
        return jsonResponse_(handlePublicCheckRegistration_(payload, clientIp));
      case 'public.checkRegistrationAvailability':
        return jsonResponse_(handlePublicCheckRegistrationAvailability_(payload, clientIp));
      case 'public.verifyUid':
        return jsonResponse_(handlePublicVerifyUid_(payload, clientIp));
      case 'public.storeUidVerification':
        uidCacheWrite_(String(payload.uid || '').trim(), String(payload.ign || '').trim());
        return jsonResponse_({ ok: true });
      case 'public.register':
        return jsonResponse_(handlePublicRegister_(payload, clientIp, body.sessionToken));
      case 'public.lookupStatus':
        return jsonResponse_(handlePublicLookupStatus_(payload, clientIp));
      case 'public.getRoom':
        return jsonResponse_(handlePublicGetRoom_(payload, clientIp));
      case 'public.getLeaderboard':
        return jsonResponse_(handlePublicGetLeaderboard_());
      case 'public.getRulebook':
        return jsonResponse_(handlePublicGetRulebook_());
      case 'manager.login':
        return jsonResponse_(handleManagerLogin_(payload, clientIp));
      case 'manager.logout':
        return jsonResponse_(handleManagerLogout_(body.sessionToken));
      case 'manager.getOverview':
        return jsonResponse_(handleManagerOverview_(body.sessionToken));
      case 'manager.decidePayment':
        return jsonResponse_(handleManagerDecidePayment_(body.sessionToken, payload));
      case 'manager.updateConfig':
        return jsonResponse_(handleManagerUpdateConfig_(body.sessionToken, payload));
      case 'manager.updateRoom':
        return jsonResponse_(handleManagerUpdateRoom_(body.sessionToken, payload));
      case 'manager.exportCsv':
        return jsonResponse_(handleManagerExportCsv_(body.sessionToken, payload));
      case 'manager.getLeaderboard':
        return jsonResponse_(handleManagerGetLeaderboard_(body.sessionToken));
      case 'manager.saveLeaderboardMatch':
        return jsonResponse_(handleManagerSaveLeaderboardMatch_(body.sessionToken, payload));
      case 'manager.setLeaderboardMatchStatus':
        return jsonResponse_(handleManagerSetLeaderboardMatchStatus_(body.sessionToken, payload));
      case 'manager.deleteLeaderboardMatch':
        return jsonResponse_(handleManagerDeleteLeaderboardMatch_(body.sessionToken, payload));
      case 'manager.addLeaderboardDay':
        return jsonResponse_(handleManagerAddLeaderboardDay_(body.sessionToken, payload));
      case 'manager.deleteLeaderboardDay':
        return jsonResponse_(handleManagerDeleteLeaderboardDay_(body.sessionToken, payload));
      case 'manager.saveLeaderboardScoring':
        return jsonResponse_(handleManagerSaveLeaderboardScoring_(body.sessionToken, payload));
      case 'manager.addLeaderboardEntry':
        return jsonResponse_(handleManagerAddLeaderboardEntry_(body.sessionToken, payload));
      case 'manager.removeLeaderboardEntry':
        return jsonResponse_(handleManagerRemoveLeaderboardEntry_(body.sessionToken, payload));
      case 'manager.getRulebook':
        return jsonResponse_(handleManagerGetRulebook_(body.sessionToken));
      case 'manager.saveRulebookSettings':
        return jsonResponse_(handleManagerRulebookAction_(body.sessionToken, 'saveSettings', payload));
      case 'manager.saveRulebookSection':
        return jsonResponse_(handleManagerRulebookAction_(body.sessionToken, 'saveSection', payload));
      case 'manager.addRulebookSection':
        return jsonResponse_(handleManagerRulebookAction_(body.sessionToken, 'addSection', payload));
      case 'manager.deleteRulebookSection':
        return jsonResponse_(handleManagerRulebookAction_(body.sessionToken, 'deleteSection', payload));
      case 'manager.reorderRulebookSection':
        return jsonResponse_(handleManagerRulebookAction_(body.sessionToken, 'reorderSection', payload));
      case 'manager.saveRulebookBlock':
        return jsonResponse_(handleManagerRulebookAction_(body.sessionToken, 'saveBlock', payload));
      case 'manager.addRulebookBlock':
        return jsonResponse_(handleManagerRulebookAction_(body.sessionToken, 'addBlock', payload));
      case 'manager.deleteRulebookBlock':
        return jsonResponse_(handleManagerRulebookAction_(body.sessionToken, 'deleteBlock', payload));
      case 'manager.reorderRulebookBlock':
        return jsonResponse_(handleManagerRulebookAction_(body.sessionToken, 'reorderBlock', payload));
      case 'manager.saveRulebookDraft':
        return jsonResponse_(handleManagerRulebookAction_(body.sessionToken, 'saveDraft', payload));
      case 'manager.publishRulebook':
        return jsonResponse_(handleManagerRulebookAction_(body.sessionToken, 'publish', payload));
      case 'manager.restoreRulebookVersion':
        return jsonResponse_(handleManagerRulebookAction_(body.sessionToken, 'restoreVersion', payload));
      case 'account.getCredentials':
        return jsonResponse_(handleAccountGetCredentials_(payload, clientIp));
      case 'account.checkAuthAttempt':
        return jsonResponse_(handleAccountCheckAuthAttempt_(payload, clientIp));
      case 'account.createEmailUser':
        return jsonResponse_(handleAccountCreateEmailUser_(payload, clientIp));
      case 'account.googleLogin':
        return jsonResponse_(handleAccountGoogleLogin_(payload, clientIp));
      case 'account.createSession':
        return jsonResponse_(handleAccountCreateSession_(payload, clientIp));
      case 'account.getSession':
        return jsonResponse_(handleAccountGetSession_(body.sessionToken));
      case 'account.signOut':
        return jsonResponse_(handleAccountSignOut_(body.sessionToken));
      case 'account.getProfile':
        return jsonResponse_(handleAccountGetProfile_(body.sessionToken));
      case 'account.saveProfile':
        return jsonResponse_(handleAccountSaveProfile_(body.sessionToken, payload));
      case 'account.listTeams':
        return jsonResponse_(handleAccountListTeams_(body.sessionToken));
      case 'account.saveTeam':
        return jsonResponse_(handleAccountSaveTeam_(body.sessionToken, payload));
      case 'account.deleteTeam':
        return jsonResponse_(handleAccountDeleteTeam_(body.sessionToken, payload));
      case 'account.listRegistrations':
        return jsonResponse_(handleAccountListRegistrations_(body.sessionToken));
      case 'account.updateRegistrationRoster':
        return jsonResponse_(handleAccountUpdateRegistrationRoster_(body.sessionToken, payload));
      case 'account.listHistory':
        return jsonResponse_(handleAccountListHistory_(body.sessionToken));
      case 'account.listSessions':
        return jsonResponse_(handleAccountListSessions_(body.sessionToken));
      case 'account.signOutOtherDevices':
        return jsonResponse_(handleAccountSignOutOtherDevices_(body.sessionToken));
      case 'account.updatePassword':
        return jsonResponse_(handleAccountUpdatePassword_(body.sessionToken, payload));
      case 'account.delete':
        return jsonResponse_(handleAccountDelete_(body.sessionToken, payload));
      case 'account.requestPasswordReset':
        return jsonResponse_(handleAccountRequestPasswordReset_(payload, clientIp));
      case 'account.resetPassword':
        return jsonResponse_(handleAccountResetPassword_(payload, clientIp));
      default:
        return jsonResponse_({ ok: false, error: 'Unknown action.' });
    }
  } catch (err) {
    if (err && err.isUserFacing) {
      return jsonResponse_({ ok: false, error: err.message });
    }
    Logger.log('Unhandled doPost error: ' + (err && err.stack ? err.stack : err));
    return jsonResponse_({ ok: false, error: 'Server error. Please try again or contact the organizer.' });
  }
}

function doGet() {
  return jsonResponse_({ ok: false, error: 'GET method not permitted. Use authenticated POST gateway.' });
}

function ensureAccountRegistrationColumn_(sheet) {
  const expectedColumn = 14;
  const current = String(sheet.getRange(1, expectedColumn).getValue() || '').trim();
  if (current !== 'account_user_id') {
    sheet.getRange(1, expectedColumn).setValue('account_user_id');
  }
}

function accountSheet_(name) {
  ensureAccountSheets_();
  return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
}

function accountUserRows_() {
  return accountSheet_(SHEET_NAMES.ACCOUNT_USERS).getDataRange().getValues();
}

function accountUserRowById_(userId) {
  const rows = accountUserRows_();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === String(userId) && !rows[i][12]) return { row: i + 1, values: rows[i] };
  }
  return null;
}

function accountUserRowByEmail_(email) {
  const normalized = String(email || '').trim().toLowerCase();
  const rows = accountUserRows_();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][1] || '').trim().toLowerCase() === normalized && !rows[i][12]) {
      return { row: i + 1, values: rows[i] };
    }
  }
  return null;
}

function accountSessionRecord_(token, touch) {
  if (!token || !/^[a-f0-9]{64}$/i.test(String(token))) return null;
  const sheet = accountSheet_(SHEET_NAMES.ACCOUNT_SESSIONS);
  const rows = sheet.getDataRange().getValues();
  const tokenHash = sha256Hex_(String(token));
  const nowMs = Date.now();
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (String(row[0]) !== tokenHash || row[8]) continue;
    const expiresAt = Date.parse(String(row[7] || ''));
    if (!Number.isFinite(expiresAt) || expiresAt <= nowMs) {
      sheet.getRange(i + 1, 9).setValue(new Date().toISOString());
      return null;
    }
    const user = accountUserRowById_(String(row[2] || ''));
    if (!user) {
      sheet.getRange(i + 1, 9).setValue(new Date().toISOString());
      return null;
    }
    if (touch) sheet.getRange(i + 1, 7).setValue(new Date().toISOString());
    return {
      row: i + 1,
      sessionHash: tokenHash,
      sessionId: String(row[1]),
      userId: String(row[2]),
      device: String(row[3] || 'Unknown device'),
      location: String(row[4] || 'Unknown location'),
      provider: String(row[9] || 'Email'),
      user: user,
    };
  }
  return null;
}

function requireAccountSession_(token) {
  const session = accountSessionRecord_(token, true);
  if (!session) throw userError_('Your account session has expired. Please sign in again.');
  return session;
}

function accountPublicSession_(session) {
  return {
    userId: String(session.user.values[0]),
    email: String(session.user.values[1]),
    fullName: String(session.user.values[2]),
    provider: session.provider === 'Google' ? 'Google' : 'Email',
  };
}

function accountPublicProfile_(user, provider) {
  const row = user.values;
  return {
    fullName: String(row[2] || ''),
    email: String(row[1] || ''),
    phone: String(row[3] || ''),
    ign: String(row[4] || ''),
    uid: String(row[5] || ''),
    verified: String(row[6]).toUpperCase() === 'TRUE',
    signInMethod: provider === 'Google' ? 'Google' : 'Email',
    googleLinked: String(row[7]).toUpperCase() === 'TRUE',
    passwordSet: Boolean(row[8]),
  };
}

function accountAppendHistory_(userId, title, detail) {
  accountSheet_(SHEET_NAMES.ACCOUNT_HISTORY).appendRow([
    'EVT-' + generateRandomHex_(8),
    userId,
    accountSheetText_(title, 100),
    accountSheetText_(detail, 300),
    new Date().toISOString(),
  ]);
}

function accountSheetText_(value, maxLength) {
  const text = String(value || '').slice(0, maxLength);
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function accountValidatePasswordRecord_(payload) {
  const passwordHash = String(payload.passwordHash || '');
  const passwordSalt = String(payload.passwordSalt || '');
  if (!/^[a-f0-9]{64}$/i.test(passwordHash) || !/^[a-f0-9]{32,64}$/i.test(passwordSalt)) {
    throw userError_('Password security data is invalid.');
  }
  return { passwordHash: passwordHash.toLowerCase(), passwordSalt: passwordSalt.toLowerCase() };
}

function handleAccountCheckAuthAttempt_(payload, clientIp) {
  const type = String(payload.type || '');
  const limits = { login: 10, signup: 5 };
  if (!Object.prototype.hasOwnProperty.call(limits, type)) throw userError_('Authentication request is invalid.');
  checkRateLimit_('acct_gate_' + type + '_' + clientIp, limits[type], 600);
  return { ok: true };
}

function handleAccountGetCredentials_(payload, clientIp) {
  checkRateLimit_('acct_login_' + clientIp, 10, 600);
  const email = String(payload.email || '').trim().toLowerCase();
  const userId = String(payload.userId || '').trim();
  if (userId) {
    const user = accountUserRowById_(userId);
    if (!user) return { ok: true, data: null };
    return {
      ok: true,
      data: {
        userId: String(user.values[0]),
        email: String(user.values[1]),
        fullName: String(user.values[2]),
        passwordHash: String(user.values[8]),
        passwordSalt: String(user.values[9]),
      },
    };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: true, data: null };
  }
  const user = accountUserRowByEmail_(email);
  if (!user || !user.values[8]) return { ok: true, data: null };
  return {
    ok: true,
    data: {
      userId: String(user.values[0]),
      email: String(user.values[1]),
      fullName: String(user.values[2]),
      passwordHash: String(user.values[8]),
      passwordSalt: String(user.values[9]),
    },
  };
}

function handleAccountCreateEmailUser_(payload, clientIp) {
  checkRateLimit_('acct_signup_' + clientIp, 5, 600);
  const email = String(payload.email || '').trim().toLowerCase();
  const fullName = String(payload.fullName || '').trim().replace(/\s+/g, ' ');
  const userId = String(payload.userId || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw userError_('Enter a valid email address.');
  if (fullName.length < 2 || fullName.length > 60) throw userError_('Full name must be 2 to 60 characters.');
  if (!/^[a-zA-Z0-9_-]{12,80}$/.test(userId)) throw userError_('Account identifier is invalid.');
  const credentials = accountValidatePasswordRecord_(payload);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw userError_('Account service is busy. Please try again.');
  try {
    const existing = accountUserRowByEmail_(email);
    if (existing) return { ok: false, error: 'An account with this email already exists.' };
    const now = new Date().toISOString();
    accountSheet_(SHEET_NAMES.ACCOUNT_USERS).appendRow([
      userId, accountSheetText_(email, 254), accountSheetText_(fullName, 60), '', '', '', 'FALSE', 'FALSE',
      credentials.passwordHash, credentials.passwordSalt, now, now, '',
    ]);
    accountAppendHistory_(userId, 'Account created', 'Email and password');
    return { ok: true, data: { userId: userId, email: email, fullName: fullName } };
  } finally {
    lock.releaseLock();
  }
}

function handleAccountGoogleLogin_(payload, clientIp) {
  checkRateLimit_('acct_google_' + clientIp, 10, 600);
  const email = String(payload.email || '').trim().toLowerCase();
  const fullName = String(payload.fullName || '').trim().replace(/\s+/g, ' ');
  const proposedId = String(payload.userId || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || fullName.length < 2 || fullName.length > 60) {
    throw userError_('Google account details are invalid.');
  }
  if (!/^[a-zA-Z0-9_-]{12,80}$/.test(proposedId)) throw userError_('Account identifier is invalid.');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw userError_('Account service is busy. Please try again.');
  try {
    const sheet = accountSheet_(SHEET_NAMES.ACCOUNT_USERS);
    const existing = accountUserRowByEmail_(email);
    const now = new Date().toISOString();
    if (existing) {
      sheet.getRange(existing.row, 3).setValue(fullName);
      sheet.getRange(existing.row, 7, 1, 2).setValues([['TRUE', 'TRUE']]);
      sheet.getRange(existing.row, 12).setValue(now);
      return {
        ok: true,
        data: { userId: String(existing.values[0]), email: email, fullName: fullName },
      };
    }
    sheet.appendRow([
      proposedId, accountSheetText_(email, 254), accountSheetText_(fullName, 60), '', '', '', 'TRUE', 'TRUE', '', '', now, now, '',
    ]);
    accountAppendHistory_(proposedId, 'Account created', 'Google sign-in');
    return { ok: true, data: { userId: proposedId, email: email, fullName: fullName } };
  } finally {
    lock.releaseLock();
  }
}

function handleAccountCreateSession_(payload, clientIp) {
  checkRateLimit_('acct_session_' + clientIp, 15, 600);
  const userId = String(payload.userId || '');
  const tokenHash = String(payload.sessionHash || '').toLowerCase();
  const provider = String(payload.provider || '') === 'Google' ? 'Google' : 'Email';
  if (!/^[a-f0-9]{64}$/.test(tokenHash)) throw userError_('Account session is invalid.');
  const user = accountUserRowById_(userId);
  if (!user) throw userError_('Account could not be found.');
  const sessionId = 'SES-' + generateRandomHex_(12);
  const now = new Date();
  const expires = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
  const device = String(payload.device || 'Unknown device').replace(/[<>\r\n]/g, '').slice(0, 120);
  const location = String(payload.location || 'Unknown location').replace(/[<>\r\n]/g, '').slice(0, 80);
  accountSheet_(SHEET_NAMES.ACCOUNT_SESSIONS).appendRow([
    tokenHash, sessionId, userId, device, location, now.toISOString(),
    now.toISOString(), expires.toISOString(), '', provider,
  ]);
  accountAppendHistory_(userId, 'Signed in', provider + ' sign-in');
  return {
    ok: true,
    data: {
      userId: userId,
      email: String(user.values[1]),
      fullName: String(user.values[2]),
      provider: provider,
    },
  };
}

function handleAccountGetSession_(token) {
  const session = accountSessionRecord_(token, true);
  return { ok: true, data: { session: session ? accountPublicSession_(session) : null } };
}

function handleAccountSignOut_(token) {
  const session = accountSessionRecord_(token, false);
  if (session) accountSheet_(SHEET_NAMES.ACCOUNT_SESSIONS).getRange(session.row, 9).setValue(new Date().toISOString());
  return { ok: true };
}

function handleAccountGetProfile_(token) {
  const session = requireAccountSession_(token);
  return { ok: true, data: accountPublicProfile_(session.user, session.provider) };
}

function handleAccountSaveProfile_(token, payload) {
  const session = requireAccountSession_(token);
  const fullName = String(payload.fullName || '').trim().replace(/\s+/g, ' ');
  const phone = String(payload.phone || '').trim();
  const ign = String(payload.ign || '').trim();
  const uid = String(payload.uid || '').trim();
  if (fullName.length < 2 || fullName.length > 60) throw userError_('Full name must be 2 to 60 characters.');
  if (phone && !/^01\d{9}$/.test(phone)) throw userError_('Phone must use 01 followed by 9 digits.');
  if (ign && (ign.length < 3 || ign.length > 40)) throw userError_('IGN must be 3 to 40 characters.');
  if (uid && !/^\d{8,12}$/.test(uid)) throw userError_('UID must use 8 to 12 digits.');
  const sheet = accountSheet_(SHEET_NAMES.ACCOUNT_USERS);
  sheet.getRange(session.user.row, 3, 1, 4).setValues([
    [accountSheetText_(fullName, 60), accountSheetText_(phone, 20), accountSheetText_(ign, 40), accountSheetText_(uid, 12)],
  ]);
  sheet.getRange(session.user.row, 12).setValue(new Date().toISOString());
  accountAppendHistory_(session.userId, 'Profile updated', 'Account profile details were saved');
  const updated = accountUserRowById_(session.userId);
  return { ok: true, data: accountPublicProfile_(updated, session.provider) };
}

function handleAccountListTeams_(token) {
  const session = requireAccountSession_(token);
  const rows = accountSheet_(SHEET_NAMES.ACCOUNT_TEAMS).getDataRange().getValues();
  const teams = [];
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][1]) !== session.userId || rows[i][5]) continue;
    const team = safeJsonParse_(String(rows[i][2] || ''), null);
    if (team && typeof team === 'object') teams.push(team);
  }
  return { ok: true, data: teams };
}

function handleAccountSaveTeam_(token, payload) {
  const session = requireAccountSession_(token);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    return saveAccountTeam_(session, payload);
  } finally {
    lock.releaseLock();
  }
}

function saveAccountTeam_(session, payload) {
  const id = String(payload.id || ('TEAM-' + generateRandomHex_(12)));
  const name = String(payload.name || '').trim().replace(/\s+/g, ' ');
  const leaderName = String(session.user.values[2] || '').trim();
  const leaderUid = String(payload.leaderUid || '').trim();
  const players = Array.isArray(payload.players) ? payload.players : [];
  const substituteInput = payload.substitute && typeof payload.substitute === 'object'
    ? payload.substitute
    : null;
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(id)) throw userError_('Team identifier is invalid.');
  if (name.length < 3 || name.length > 40) throw userError_('Team name must be 3 to 40 characters.');
  if (leaderName.length < 2 || leaderName.length > 60 || !/^\d{8,12}$/.test(leaderUid)) {
    throw userError_('Leader details are invalid.');
  }
  const leaderKills = accountTeamKills_(payload.leaderKills);
  if (players.length !== 3) throw userError_('A team must contain exactly three additional players.');
  const cleanPlayers = players.map(function (player) {
    const playerName = String(player && player.name || '').trim().replace(/\s+/g, ' ');
    const playerUid = String(player && player.uid || '').trim();
    if (playerName.length < 2 || playerName.length > 40 || !/^\d{8,12}$/.test(playerUid)) {
      throw userError_('Every player needs a valid name and 8 to 12 digit UID.');
    }
    return { name: playerName, uid: playerUid, kills: accountTeamKills_(player && player.kills) };
  });
  let substitute = null;
  if (substituteInput) {
    const substituteName = String(substituteInput.name || '').trim().replace(/\s+/g, ' ');
    const substituteUid = String(substituteInput.uid || '').trim();
    if (substituteName.length < 2 || substituteName.length > 40 || !/^\d{8,12}$/.test(substituteUid)) {
      throw userError_('Substitute name and UID must both be valid.');
    }
    substitute = { name: substituteName, uid: substituteUid, kills: accountTeamKills_(substituteInput.kills) };
  }
  const uids = [leaderUid].concat(cleanPlayers.map(function (player) { return player.uid; }));
  if (substitute) uids.push(substitute.uid);
  if (new Set(uids).size !== uids.length) throw userError_('Each player must have a different UID.');
  const team = { id: id, name: name, leaderName: leaderName, leaderUid: leaderUid, leaderKills: leaderKills, players: cleanPlayers, substitute: substitute };
  const sheet = accountSheet_(SHEET_NAMES.ACCOUNT_TEAMS);
  const rows = sheet.getDataRange().getValues();
  let targetRow = 0;
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === id) {
      if (String(rows[i][1]) !== session.userId || rows[i][5]) throw userError_('The team could not be found.');
      targetRow = i + 1;
      break;
    }
  }
  const now = new Date().toISOString();
  if (targetRow) {
    sheet.getRange(targetRow, 3, 1, 3).setValues([[JSON.stringify(team), rows[targetRow - 1][3], now]]);
  } else {
    sheet.appendRow([id, session.userId, JSON.stringify(team), now, now, '']);
  }
  syncAccountTeamRosterToRegistrations_(session, team);
  accountAppendHistory_(session.userId, targetRow ? 'Team updated' : 'Team created', name);
  return { ok: true, data: team };
}

function syncAccountTeamRosterToRegistrations_(session, team) {
  const namesByUid = {};
  team.players.forEach(function (player) {
    namesByUid[player.uid] = player.name;
  });
  if (team.substitute) namesByUid[team.substitute.uid] = team.substitute.name;

  const profileUid = String(session.user.values[5] || '').trim();
  const profileIgn = String(session.user.values[4] || '').trim();
  if (profileUid && profileUid === team.leaderUid && profileIgn) {
    namesByUid[profileUid] = profileIgn;
  }
  if (!Object.keys(namesByUid).length) return;

  const registrationsSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAMES.REGISTRATIONS);
  ensureAccountRegistrationColumn_(registrationsSheet);
  const rows = registrationsSheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const currentPlayers = safeJsonParse_(String(row[6] || ''), null);
    if (!Array.isArray(currentPlayers)) continue;
    const ownerId = String(row[13] || '').trim();
    const mode = normalizeLeaderboardMode_(row[2]);
    const expectedPlayerCount = mode ? LEADERBOARD_PLAYER_COUNT[mode] : 0;
    const matchesLegacyAccountRoster =
      !ownerId &&
      profileUid &&
      profileUid === team.leaderUid &&
      expectedPlayerCount === currentPlayers.length &&
      currentPlayers.some(function (player) {
        return String(player && player.uid || '').trim() === profileUid;
      }) &&
      currentPlayers.every(function (player) {
        return Boolean(namesByUid[String(player && player.uid || '').trim()]);
      });
    if (ownerId !== session.userId && !matchesLegacyAccountRoster) continue;

    let playersChanged = false;
    const players = currentPlayers.map(function (player) {
      const uid = String(player && player.uid || '').trim();
      const nextName = namesByUid[uid];
      if (!nextName || nextName === String(player && player.name || '')) return player;
      playersChanged = true;
      return Object.assign({}, player, { name: nextName });
    });

    const substituteUid = String(row[8] || '').trim();
    const substituteName = namesByUid[substituteUid];
    const substituteChanged = Boolean(substituteName && substituteName !== String(row[7] || ''));
    if (!playersChanged && !substituteChanged) continue;

    const registrationId = String(row[0] || '').trim();
    if (playersChanged && registrationId && mode) {
      syncLeaderboardRegistrationRoster_(registrationId, mode, players);
    }

    registrationsSheet.getRange(i + 1, 7).setValue(JSON.stringify(players));
    if (substituteChanged) registrationsSheet.getRange(i + 1, 8).setValue(substituteName);
    registrationsSheet.getRange(i + 1, 12).setValue(new Date().toISOString());
  }
}

function accountTeamKills_(value) {
  if (value === undefined || value === null || value === '') return 0;
  if (typeof value !== 'number' && typeof value !== 'string') {
    throw userError_('Kills must be a whole number from 0 to 9999.');
  }
  if (typeof value === 'string' && !/^\d+$/.test(value.trim())) {
    throw userError_('Kills must be a whole number from 0 to 9999.');
  }
  const kills = Number(value);
  if (!Number.isInteger(kills) || kills < 0 || kills > 9999) {
    throw userError_('Kills must be a whole number from 0 to 9999.');
  }
  return kills;
}

function handleAccountDeleteTeam_(token, payload) {
  const session = requireAccountSession_(token);
  const id = String(payload.teamId || '');
  const sheet = accountSheet_(SHEET_NAMES.ACCOUNT_TEAMS);
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) !== id || String(rows[i][1]) !== session.userId || rows[i][5]) continue;
    const team = safeJsonParse_(String(rows[i][2] || ''), {});
    sheet.getRange(i + 1, 3, 1, 4).setValues([['', rows[i][3], rows[i][4], new Date().toISOString()]]);
    accountAppendHistory_(session.userId, 'Team deleted', String(team.name || ''));
    return { ok: true };
  }
  throw userError_('The team could not be found.');
}

function handleAccountListRegistrations_(token) {
  const session = requireAccountSession_(token);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const registrationSheet = ss.getSheetByName(SHEET_NAMES.REGISTRATIONS);
  const paymentSheet = ss.getSheetByName(SHEET_NAMES.PAYMENTS);
  ensureAccountRegistrationColumn_(registrationSheet);
  const registrations = registrationSheet.getDataRange().getValues();
  const payments = paymentSheet.getDataRange().getValues();
  const config = getConfigMap_();
  const tournamentName = String(config.tournament_name || 'Tournament');
  const now = Date.now();
  const nextMatch = normalizeTimelineEvents_(config.timeline_events)
    .filter(function (event) {
      return event.category === 'match' && event.isVisible &&
        Date.parse(event.startAt) > now &&
        !(event.statusMode === 'manual' && ['done', 'live', 'cancelled'].includes(event.manualStatus));
    })
    .sort(function (first, second) {
      return Date.parse(first.startAt) - Date.parse(second.startAt);
    })[0];
  const leaderboard = readLeaderboardData_(false).modes;
  const paymentsByRegistration = {};
  for (let i = 1; i < payments.length; i++) {
    paymentsByRegistration[String(payments[i][1])] = {
      status: String(payments[i][6] || 'NONE').toUpperCase(),
      rejectionReason: String(payments[i][10] || ''),
    };
  }
  const output = [];
  for (let i = 1; i < registrations.length; i++) {
    const row = registrations[i];
    if (String(row[13] || '') !== session.userId) continue;
    const payment = paymentsByRegistration[String(row[0])] || { status: 'NONE', rejectionReason: '' };
    const paymentStatus = payment.status;
    const status = String(row[9] || '').toUpperCase();
    const mode = String(row[2] || 'SOLO').toUpperCase();
    const parsedPlayers = safeJsonParse_(String(row[6] || ''), []);
    const players = Array.isArray(parsedPlayers) ? parsedPlayers.map(function (player) {
      return {
        name: String(player && player.name || ''),
        uid: String(player && player.uid || ''),
      };
    }) : [];
    const actualKills = accountRegistrationKills_(leaderboard[mode], String(row[0]), players.length);
    players.forEach(function (player, index) {
      player.kills = actualKills[index] || 0;
    });
    const substituteName = String(row[7] || '');
    const substituteUid = String(row[8] || '');
    output.push({
      id: String(row[0]),
      tournament: tournamentName,
      mode: mode,
      team: String(row[3] || ''),
      leaderName: String(row[4] || ''),
      players: players,
      substitute: substituteName || substituteUid
        ? { name: substituteName, uid: substituteUid }
        : null,
      registrationStatus: status === 'REJECTED' ? 'CANCELLED' : 'ACTIVE',
      paymentStatus: ['APPROVED', 'PENDING', 'REJECTED'].includes(paymentStatus) ? paymentStatus : 'NONE',
      rejectionReason: paymentStatus === 'REJECTED' ? payment.rejectionReason : '',
      nextMatch: nextMatch ? nextMatch.startAt : '',
      totalPoints: accountRegistrationPoints_(leaderboard[mode], String(row[0])),
    });
  }
  return { ok: true, data: output };
}

function handleAccountUpdateRegistrationRoster_(token, payload) {
  const session = requireAccountSession_(token);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    return updateAccountRegistrationRoster_(session, payload);
  } finally {
    lock.releaseLock();
  }
}

function updateAccountRegistrationRoster_(session, payload) {
  const registrationId = String(payload.registrationId || '').trim();
  const requestedPlayers = Array.isArray(payload.players) ? payload.players : null;
  if (!registrationId || !requestedPlayers) throw userError_('Registration roster details are invalid.');

  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAMES.REGISTRATIONS);
  ensureAccountRegistrationColumn_(sheet);
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (String(row[0]) !== registrationId) continue;
    if (String(row[13] || '') !== session.userId) throw userError_('The registration could not be found.');

    const currentPlayers = safeJsonParse_(String(row[6] || ''), null);
    if (!Array.isArray(currentPlayers) || currentPlayers.length !== requestedPlayers.length) {
      throw userError_('The registration roster cannot change its player count.');
    }

    const players = requestedPlayers.map(function (player, index) {
      const current = currentPlayers[index];
      const uid = String(player && player.uid || '').trim();
      if (!current || uid !== String(current.uid || '').trim()) {
        throw userError_('Player UIDs cannot be changed here.');
      }
      const name = sanitizeText_(player && player.name, 40);
      if (name.length < 2) throw userError_('Player names must be 2 to 40 characters.');
      return { name: name, uid: uid };
    });

    const mode = normalizeLeaderboardMode_(row[2]);
    const leaderboard = readLeaderboardData_(false).modes;
    const actualKills = mode
      ? accountRegistrationKills_(leaderboard[mode], registrationId, players.length)
      : [];
    syncLeaderboardRegistrationRoster_(registrationId, mode, players);
    sheet.getRange(i + 1, 7).setValue(JSON.stringify(players));
    sheet.getRange(i + 1, 12).setValue(new Date().toISOString());
    accountAppendHistory_(session.userId, 'Registration roster updated', String(row[3] || registrationId));
    return {
      ok: true,
      data: {
        id: registrationId,
        players: players.map(function (player, index) {
          return { name: player.name, uid: player.uid, kills: actualKills[index] || 0 };
        }),
      },
    };
  }
  throw userError_('The registration could not be found.');
}

function syncLeaderboardRegistrationRoster_(registrationId, mode, players) {
  if (!mode) return;
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAMES.LB_ENTRIES);
  if (!sheet) return;

  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (
      String(rows[i][1]).toUpperCase() !== mode ||
      String(rows[i][2]) !== registrationId
    ) continue;

    const required = LEADERBOARD_PLAYER_COUNT[mode];
    const names = players.slice(0, required).map(function (player) { return player.name; });
    const currentNames = safeJsonParse_(String(rows[i][4] || ''), null);
    if (
      names.length !== required ||
      !Array.isArray(currentNames) ||
      currentNames.length !== required
    ) {
      throw userError_('The linked leaderboard roster does not match this registration.');
    }

    if (JSON.stringify(names) !== JSON.stringify(currentNames)) {
      sheet.getRange(i + 1, 5).setValue(JSON.stringify(names));
      sheet.getRange(i + 1, 9).setValue(new Date().toISOString());
    }
    return;
  }
}

function accountRegistrationKills_(modeData, registrationId, playerCount) {
  const totals = Array.from({ length: playerCount }, function () { return 0; });
  if (!modeData || !Array.isArray(modeData.entries)) return totals;

  const entry = modeData.entries.find(function (item) {
    return String(item.registrationId) === registrationId;
  });
  if (!entry) return totals;

  const publishedMatchIds = {};
  (Array.isArray(modeData.matches) ? modeData.matches : []).forEach(function (match) {
    if (String(match.status).toUpperCase() === 'PUBLISHED') {
      publishedMatchIds[String(match.matchId)] = true;
    }
  });
  (Array.isArray(modeData.results) ? modeData.results : []).forEach(function (result) {
    if (
      String(result.entryId) !== String(entry.entryId) ||
      !publishedMatchIds[String(result.matchId)]
    ) return;
    const kills = Array.isArray(result.kills) ? result.kills : [];
    totals.forEach(function (_, index) {
      totals[index] += Math.max(0, Math.floor(Number(kills[index]) || 0));
    });
  });
  return totals;
}

function accountRegistrationPoints_(modeData, registrationId) {
  if (!modeData) return 0;
  const entry = modeData.entries.find(function (item) {
    return String(item.registrationId) === registrationId;
  });
  if (!entry) return 0;
  const scoring = modeData.scoring;
  let total = 0;
  modeData.results.forEach(function (result) {
    if (String(result.entryId) !== String(entry.entryId)) return;
    const kills = Array.isArray(result.kills) ? result.kills.reduce(function (sum, value) {
      return sum + Math.max(0, Math.floor(Number(value) || 0));
    }, 0) : 0;
    const placementIndex = Math.max(0, Number(result.placement) - 1);
    const placementPoints = Number(scoring.placementPoints[placementIndex]) || 0;
    const bonus = Number(result.placement) === 1 ? Number(scoring.booyahBonus) || 0 : 0;
    total += placementPoints + kills * (Number(scoring.killPoint) || 0) +
      bonus - (Number(scoring.penalty) || 0);
  });
  return Math.round(total * 100) / 100;
}

function handleAccountListHistory_(token) {
  const session = requireAccountSession_(token);
  const rows = accountSheet_(SHEET_NAMES.ACCOUNT_HISTORY).getDataRange().getValues();
  const output = [];
  for (let i = rows.length - 1; i > 0 && output.length < 100; i--) {
    if (String(rows[i][1]) !== session.userId) continue;
    output.push({
      id: String(rows[i][0]),
      title: String(rows[i][2] || ''),
      detail: String(rows[i][3] || ''),
      date: String(rows[i][4] || ''),
    });
  }
  return { ok: true, data: output };
}

function accountDeviceSessions_(userId, currentHash) {
  const rows = accountSheet_(SHEET_NAMES.ACCOUNT_SESSIONS).getDataRange().getValues();
  const output = [];
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (String(row[2]) !== userId || row[8]) continue;
    const expiry = Date.parse(String(row[7] || ''));
    if (!Number.isFinite(expiry) || expiry <= Date.now()) continue;
    output.push({
      id: String(row[1]),
      device: String(row[3] || 'Unknown device'),
      location: String(row[4] || 'Unknown location'),
      lastActive: String(row[6] || ''),
      current: String(row[0]) === currentHash,
    });
  }
  return output.sort(function (a, b) { return b.lastActive.localeCompare(a.lastActive); });
}

function handleAccountListSessions_(token) {
  const session = requireAccountSession_(token);
  return { ok: true, data: accountDeviceSessions_(session.userId, session.sessionHash) };
}

function handleAccountSignOutOtherDevices_(token) {
  const session = requireAccountSession_(token);
  const sheet = accountSheet_(SHEET_NAMES.ACCOUNT_SESSIONS);
  const rows = sheet.getDataRange().getValues();
  const now = new Date().toISOString();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][2]) === session.userId && String(rows[i][0]) !== session.sessionHash && !rows[i][8]) {
      sheet.getRange(i + 1, 9).setValue(now);
    }
  }
  return { ok: true, data: accountDeviceSessions_(session.userId, session.sessionHash) };
}

function handleAccountUpdatePassword_(token, payload) {
  const credentials = accountValidatePasswordRecord_(payload);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw userError_('Account service is busy. Please try again.');
  try {
    const session = requireAccountSession_(token);
    const sheet = accountSheet_(SHEET_NAMES.ACCOUNT_USERS);
    sheet.getRange(session.user.row, 9, 1, 2).setValues([[credentials.passwordHash, credentials.passwordSalt]]);
    sheet.getRange(session.user.row, 12).setValue(new Date().toISOString());
    const sessions = accountSheet_(SHEET_NAMES.ACCOUNT_SESSIONS);
    const rows = sessions.getDataRange().getValues();
    const now = new Date().toISOString();
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][2]) === session.userId && String(rows[i][0]) !== session.sessionHash && !rows[i][8]) {
        sessions.getRange(i + 1, 9).setValue(now);
      }
    }
    accountAppendHistory_(session.userId, 'Password changed', 'Password credential updated');
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function handleAccountDelete_(token, payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw userError_('Account service is busy. Please try again.');
  try {
    const session = requireAccountSession_(token);
    const typedName = String(payload.typedName || '').trim().toLowerCase();
    if (typedName !== String(session.user.values[2] || '').trim().toLowerCase()) {
      throw userError_('The confirmation name does not match.');
    }
    const now = new Date().toISOString();
    const users = accountSheet_(SHEET_NAMES.ACCOUNT_USERS);
    users.getRange(session.user.row, 2, 1, 11).setValues([[
      'deleted+' + session.userId + '@deleted.invalid', 'Deleted account',
      '', '', '', 'FALSE', 'FALSE', '', '', session.user.values[10], now,
    ]]);
    users.getRange(session.user.row, 13).setValue(now);
    const teams = accountSheet_(SHEET_NAMES.ACCOUNT_TEAMS);
    const teamRows = teams.getDataRange().getValues();
    for (let i = teamRows.length - 1; i > 0; i--) {
      if (String(teamRows[i][1]) === session.userId) teams.deleteRow(i + 1);
    }
    const history = accountSheet_(SHEET_NAMES.ACCOUNT_HISTORY);
    const historyRows = history.getDataRange().getValues();
    for (let i = historyRows.length - 1; i > 0; i--) {
      if (String(historyRows[i][1]) === session.userId) history.deleteRow(i + 1);
    }
    const sessions = accountSheet_(SHEET_NAMES.ACCOUNT_SESSIONS);
    const sessionRows = sessions.getDataRange().getValues();
    for (let i = 1; i < sessionRows.length; i++) {
      if (String(sessionRows[i][2]) === session.userId && !sessionRows[i][8]) {
        sessions.getRange(i + 1, 9).setValue(now);
      }
    }
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function handleAccountRequestPasswordReset_(payload, clientIp) {
  checkRateLimit_('acct_reset_request_' + clientIp, 5, 600);
  const email = String(payload.email || '').trim().toLowerCase();
  const tokenHash = String(payload.tokenHash || '').toLowerCase();
  const resetUrl = String(payload.resetUrl || '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^[a-f0-9]{64}$/.test(tokenHash)) {
    throw userError_('Password reset request is invalid.');
  }
  if (!/^https:\/\/[^/?#]+\/reset-password\?token=[a-f0-9]{64}$/i.test(resetUrl)) {
    throw userError_('Password reset link is invalid.');
  }
  const user = accountUserRowByEmail_(email);
  if (!user) return { ok: true };
  const resetSheet = accountSheet_(SHEET_NAMES.ACCOUNT_RESETS);
  const resetRows = resetSheet.getDataRange().getValues();
  const nowMs = Date.now();
  for (let i = 1; i < resetRows.length; i++) {
    if (String(resetRows[i][1]) === String(user.values[0]) && !resetRows[i][3]) {
      const created = Date.parse(String(resetRows[i][4] || ''));
      if (Number.isFinite(created) && nowMs - created < 60 * 1000) return { ok: true };
      resetSheet.getRange(i + 1, 4).setValue(new Date().toISOString());
    }
  }
  const now = new Date();
  const expires = new Date(now.getTime() + 30 * 60 * 1000);
  resetSheet.appendRow([tokenHash, String(user.values[0]), expires.toISOString(), '', now.toISOString()]);
  try {
    MailApp.sendEmail({
      to: email,
      subject: 'Reset your Baliadangi BOOYAH account password',
      body: 'Use this one-time link within 30 minutes to reset your password:\n\n' + resetUrl +
        '\n\nIf you did not request this, you can ignore this email.',
      name: 'Baliadangi BOOYAH Community',
    });
  } catch (error) {
    Logger.log('Account password reset email failed for an account: ' + String(error));
    throw userError_('Password reset email could not be sent. Please contact the organizer.');
  }
  return { ok: true };
}

function handleAccountResetPassword_(payload, clientIp) {
  checkRateLimit_('acct_reset_complete_' + clientIp, 10, 600);
  const tokenHash = String(payload.tokenHash || '').toLowerCase();
  const credentials = accountValidatePasswordRecord_(payload);
  if (!/^[a-f0-9]{64}$/.test(tokenHash)) throw userError_('Password reset link is invalid or expired.');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw userError_('Account service is busy. Please try again.');
  try {
    const sheet = accountSheet_(SHEET_NAMES.ACCOUNT_RESETS);
    const rows = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]) !== tokenHash || rows[i][3]) continue;
      const expiry = Date.parse(String(rows[i][2] || ''));
      if (!Number.isFinite(expiry) || expiry <= Date.now()) break;
      const user = accountUserRowById_(String(rows[i][1]));
      if (!user) break;
      const now = new Date().toISOString();
      accountSheet_(SHEET_NAMES.ACCOUNT_USERS).getRange(user.row, 9, 1, 2).setValues([
        [credentials.passwordHash, credentials.passwordSalt],
      ]);
      accountSheet_(SHEET_NAMES.ACCOUNT_USERS).getRange(user.row, 12).setValue(now);
      sheet.getRange(i + 1, 4).setValue(now);
      const sessions = accountSheet_(SHEET_NAMES.ACCOUNT_SESSIONS);
      const sessionRows = sessions.getDataRange().getValues();
      for (let j = 1; j < sessionRows.length; j++) {
        if (String(sessionRows[j][2]) === String(rows[i][1]) && !sessionRows[j][8]) {
          sessions.getRange(j + 1, 9).setValue(now);
        }
      }
      accountAppendHistory_(String(rows[i][1]), 'Password reset', 'Password updated using a reset link');
      return { ok: true };
    }
    throw userError_('Password reset link is invalid or expired.');
  } finally {
    lock.releaseLock();
  }
}

function handlePublicGetConfig_() {
  const cfg = getConfigMap_();
  const counts = getSlotCounts_();
  const dailyRegistrations = {};
  ['SOLO', 'DUO', 'SQUAD'].forEach(function(mode) {
    const key = 'daily_registration_limit_' + mode.toLowerCase();
    const limit = positiveWholeNumber_(cfg[key]);
    const count = getDailyRegistrationCount_(mode);
    dailyRegistrations[mode] = {
      limit: limit,
      count: count,
      reached: limit > 0 && count >= limit,
    };
  });
  const dailyRegistrationReopenAt = nextDhakaMidnightIso_();
  const registrationStatus = String(cfg.registration_status || 'OPEN').trim().toUpperCase();
  const safeRegistrationStatus = ['OPEN', 'CLOSED', 'SETUP'].includes(registrationStatus)
    ? registrationStatus
    : 'SETUP';

  return {
    ok: true,
    data: {
      tournamentName: cfg.tournament_name || 'Baliadangi BOOYAH Cup R1',
      organizerName: cfg.organizer_name || '',
      description: cfg.description || '',
      registrationStatus: safeRegistrationStatus,
      tournamentStartIso: getTimelineTournamentStart_(cfg),
      tournamentEndIso: cfg.tournament_end_iso || '',
      timelineEvents: normalizeTimelineEvents_(cfg.timeline_events).filter((event) => event.isVisible).sort((a, b) => a.sortOrder - b.sortOrder),
      enabledModes: (cfg.enabled_modes || '')
        .split(',')
        .map((m) => m.trim().toUpperCase())
        .filter(Boolean),
      fees: {
        SOLO: Number(cfg.entry_fee_solo || 0),
        DUO: Number(cfg.entry_fee_duo || 0),
        SQUAD: Number(cfg.entry_fee_squad || 0),
      },
      maxSlots: {
        SOLO: Number(cfg.max_slots_solo || 0),
        DUO: Number(cfg.max_slots_duo || 0),
        SQUAD: Number(cfg.max_slots_squad || 0),
      },
      registeredCounts: counts,
      dailyRegistrations: dailyRegistrations,
      dailyRegistrationReopenAt: dailyRegistrationReopenAt,
      serverTime: new Date().toISOString(),
      prizePool: cfg.prize_pool || '',
      bkashNumber: cfg.bkash_number || '',
      nagadNumber: cfg.nagad_number || '',
      paymentInstructions: cfg.payment_instructions || '',
      paymentInstructionsBn: cfg.payment_instructions_bn || '',
      rulesText: cfg.rules_text || '',
      rulesTextBn: cfg.rules_text_bn || '',
      contactInfo: cfg.contact_info || '',
      announcement: cfg.announcement || '',
      announcementBn: cfg.announcement_bn || '',
      newsTickerText: cfg.news_ticker_text || '',
      newsTickerTextBn: cfg.news_ticker_text_bn || '',
      newsPosts: getVisibleNewsPosts_(cfg.news_posts),
      heroBannerUrl: cfg.hero_banner_url || '',
      eventLogoUrl: cfg.event_logo_url || '',
    },
  };
}

function handlePublicCheckRegistration_(payload, clientIp) {
  checkRateLimit_('reg_check_' + clientIp, 20, 600);

  const mode = String(payload.mode || '').trim().toUpperCase();
  const leaderPhone = normalizeBdPhone_(payload.leaderPhone);
  if (!['SOLO', 'DUO', 'SQUAD'].includes(mode)) {
    return { ok: false, error: 'Select a valid tournament mode.' };
  }
  if (!leaderPhone) {
    return { ok: false, error: 'Enter a valid Bangladesh captain phone number.' };
  }

  const cfg = getConfigMap_();
  if (String(cfg.registration_status || 'OPEN').trim().toUpperCase() !== 'OPEN') {
    return { ok: false, error: 'Registration is currently closed.' };
  }
  const enabledModes = (cfg.enabled_modes || '').split(',').map((item) => item.trim().toUpperCase());
  if (!enabledModes.includes(mode)) {
    return { ok: false, error: 'Selected tournament mode is not enabled.' };
  }

  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAMES.REGISTRATIONS);
  const rows = sheet.getDataRange().getValues();
  return {
    ok: true,
    data: { alreadyRegistered: hasActiveRegistration_(rows, mode, leaderPhone) },
  };
}

function hasActiveRegistration_(rows, mode, leaderPhone) {
  for (let i = 1; i < rows.length; i++) {
    if (
      String(rows[i][2] || '').trim().toUpperCase() === mode &&
      normalizeBdPhone_(rows[i][5]) === leaderPhone &&
      String(rows[i][9] || '').trim().toUpperCase() !== 'REJECTED'
    ) {
      return true;
    }
  }
  return false;
}

function uidApiDay_() {
  return Utilities.formatDate(new Date(), 'UTC', 'yyyy-MM-dd');
}

function uidUsageRow_(sheet, day) {
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0] || '') === day) return { row: i + 1, values: rows[i] };
  }
  sheet.appendRow([day, 0, 0, 0, 0, 0]);
  return { row: sheet.getLastRow(), values: [day, 0, 0, 0, 0, 0] };
}

function getUidApiStats_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAMES.UID_USAGE);
  const usage = uidUsageRow_(sheet, uidApiDay_());
  return {
    dailyLimit: 45,
    used: Number(usage.values[1] || 0),
    remaining: Math.max(0, 45 - Number(usage.values[1] || 0)),
    successful: Number(usage.values[2] || 0),
    failed: Number(usage.values[3] || 0),
    cacheHits: Number(usage.values[4] || 0),
    blocked: Number(usage.values[5] || 0),
  };
}

function uidUpdateUsage_(sheet, day, column, amount) {
  const usage = uidUsageRow_(sheet, day);
  sheet.getRange(usage.row, column).setValue(Number(usage.values[column - 1] || 0) + amount);
}

function uidCacheLookup_(uid) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.UID_CACHE);
  const rows = sheet.getDataRange().getValues();
  const now = new Date().getTime();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0] || '') !== uid) continue;
    const expires = new Date(rows[i][3]).getTime();
    if (expires > now && String(rows[i][1] || '').trim()) {
      return { ign: String(rows[i][1]).trim(), expiresAt: rows[i][3] };
    }
  }
  return null;
}

function uidCacheWrite_(uid, ign) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAMES.UID_CACHE);
  const rows = sheet.getDataRange().getValues();
  const now = new Date();
  const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0] || '') === uid) {
      sheet.getRange(i + 1, 2, 1, 3).setValues([[ign, now.toISOString(), expires.toISOString()]]);
      return;
    }
  }
  sheet.appendRow([uid, ign, now.toISOString(), expires.toISOString()]);
}

function uidExtractNickname_(value) {
  if (!value || typeof value !== 'object') return '';
  const keys = ['nickname', 'nickName', 'nick', 'name', 'username', 'userName', 'ign', 'IGN'];
  for (let i = 0; i < keys.length; i++) {
    if (typeof value[keys[i]] === 'string' && value[keys[i]].trim()) return value[keys[i]].trim();
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const found = uidExtractNickname_(value[i]);
      if (found) return found;
    }
  } else {
    for (const key in value) {
      const found = uidExtractNickname_(value[key]);
      if (found) return found;
    }
  }
  return '';
}

function handlePublicVerifyUid_(payload, clientIp) {
  const uid = String(payload.uid || '').trim();
  if (!/^\d{8,12}$/.test(uid)) {
    return { ok: false, code: 'INVALID_UID', error: 'Enter a valid 8 to 12 digit Free Fire UID.' };
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cacheSheet = ss.getSheetByName(SHEET_NAMES.UID_CACHE);
  const usageSheet = ss.getSheetByName(SHEET_NAMES.UID_USAGE);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, code: 'SERVER_BUSY', error: 'Verification is busy. Please retry.' };

  try {
    const cached = uidCacheLookup_(uid);
    if (cached) {
      uidUpdateUsage_(usageSheet, uidApiDay_(), 5, 1);
      return { ok: true, data: { uid: uid, ign: cached.ign, source: 'cache' } };
    }

    const day = uidApiDay_();
    const usage = uidUsageRow_(usageSheet, day);
    const used = Number(usage.values[1] || 0);
    if (used >= 45) {
      uidUpdateUsage_(usageSheet, day, 6, 1);
      return { ok: false, code: 'QUOTA_EXHAUSTED', error: 'Daily UID verification API quota exhausted.' };
    }

    const properties = PropertiesService.getScriptProperties();
    const apiKey = String(payload.volseverApiKey || properties.getProperty('VOLSEVER_API_KEY') || '').trim();
    if (!apiKey) {
      return { ok: false, code: 'API_NOT_CONFIGURED', error: 'UID verification is not configured.' };
    }

    // Reserve the provider-billed request before network access. Quota is UTC-based unless the provider policy is configured differently.
    uidUpdateUsage_(usageSheet, day, 2, 1);
    const apiUrl = String(payload.volseverApiUrl || properties.getProperty('VOLSEVER_API_URL') || 'https://gate.volsever.com/proxy/api/game/free-fire-global').trim();
    const authMode = String(payload.volseverApiAuthMode || properties.getProperty('VOLSEVER_API_AUTH_MODE') || 'X_API_KEY').trim().toUpperCase();
    const url = apiUrl.indexOf('/v2/game/id/check') >= 0 ? apiUrl : apiUrl + '?id=' + encodeURIComponent(uid);
    let response;
    try {
      if (apiUrl.indexOf('/v2/game/id/check') >= 0) {
        const headers = { 'Content-Type': 'application/json' };
        headers[authMode === 'BEARER' ? 'Authorization' : 'X-API-Key'] =
          authMode === 'BEARER' ? 'Bearer ' + apiKey : apiKey;
        response = UrlFetchApp.fetch(url, {
          method: 'post',
          headers: headers,
          payload: JSON.stringify({ game: 'free-fire', user_id: uid }),
          muteHttpExceptions: true,
        });
      } else {
        response = UrlFetchApp.fetch(url, {
          headers: authMode === 'BEARER' ? { Authorization: 'Bearer ' + apiKey } : { 'X-API-Key': apiKey },
          muteHttpExceptions: true,
        });
      }
    } catch (error) {
      uidUpdateUsage_(usageSheet, day, 4, 1);
      return { ok: false, code: 'API_UNAVAILABLE', error: 'UID verification is temporarily unavailable.' };
    }

    const status = response.getResponseCode();
    let parsed = null;
    try { parsed = JSON.parse(response.getContentText()); } catch (error) { parsed = null; }
    if (status < 200 || status >= 300) {
      uidUpdateUsage_(usageSheet, day, 4, 1);
      const notFound = status === 404 ||
        (parsed && (parsed.status === false || parsed.code === 404 || /not found/i.test(parsed.message || '')));
      return {
        ok: false,
        code: notFound ? 'PLAYER_NOT_FOUND' : status === 429 ? 'PROVIDER_RATE_LIMIT' : status === 401 || status === 403 ? 'API_AUTH_FAILED' : 'API_UNAVAILABLE',
        error: status === 429 ? 'API request limit reached. Please try again later.' : notFound ? 'Player not found.' : 'UID verification provider request failed.',
      };
    }
    if (parsed && (parsed.status === false || parsed.code === 404)) {
      uidUpdateUsage_(usageSheet, day, 4, 1);
      return { ok: false, code: 'PLAYER_NOT_FOUND', error: 'Player not found.' };
    }
    const ign = parsed && parsed.data && typeof parsed.data.username === 'string'
      ? parsed.data.username.trim()
      : parsed && parsed.data && typeof parsed.data.nickname === 'string'
        ? parsed.data.nickname.trim()
        : parsed && typeof parsed.username === 'string'
          ? parsed.username.trim()
          : uidExtractNickname_(parsed);
    if (!ign) {
      uidUpdateUsage_(usageSheet, day, 4, 1);
      return { ok: false, code: 'PLAYER_NOT_FOUND', error: 'No player name was returned for this UID.' };
    }

    uidCacheWrite_(uid, ign);
    uidUpdateUsage_(usageSheet, day, 3, 1);
    return { ok: true, data: { uid: uid, ign: ign, source: 'provider' } };
  } finally {
    lock.releaseLock();
  }
}

function handlePublicCheckRegistrationAvailability_(payload, clientIp) {
  checkRateLimit_('reg_availability_' + clientIp, 60, 600);

  const mode = String(payload.mode || '').trim().toUpperCase();
  const field = String(payload.field || '');
  const value = String(payload.value || '');
  if (!['SOLO', 'DUO', 'SQUAD'].includes(mode)) {
    return registrationFailure_('mode', 'MODE_INVALID', 'Choose Solo, Duo, or Squad to continue.');
  }

  const cfg = getConfigMap_();
  if (String(cfg.registration_status || 'OPEN').trim().toUpperCase() !== 'OPEN') {
    return registrationFailure_('mode', 'REGISTRATION_CLOSED', 'Registration is closed.');
  }
  const enabledModes = (cfg.enabled_modes || '').split(',').map((item) => item.trim().toUpperCase());
  if (!enabledModes.includes(mode)) {
    return registrationFailure_('mode', 'MODE_DISABLED', 'This mode is not open for registration.');
  }

  const counts = getSlotCounts_();
  const maxSlots = Number(cfg['max_slots_' + mode.toLowerCase()] || 0);
  if (counts[mode] >= maxSlots) {
    return registrationFailure_('mode', 'MODE_FULL', 'This mode is full.');
  }

  const rows = SpreadsheetApp.getActiveSpreadsheet()
    .getSheetByName(SHEET_NAMES.REGISTRATIONS)
    .getDataRange()
    .getValues();
  let issue = null;
  if (field === 'mode') {
    return { ok: true, data: { available: true } };
  } else if (field === 'leaderPhone') {
    const phone = String(value || '');
    if (!/^01[3-9]\d{8}$/.test(phone)) {
      return registrationFailure_('leaderPhone', 'PHONE_FORMAT', 'Enter 11 digits starting with 01.');
    }
    if (hasActiveRegistration_(rows, mode, phone)) {
      issue = registrationFailure_(
        'leaderPhone',
        'PHONE_ALREADY_REGISTERED',
        'This phone already has an active registration in this mode.'
      );
    }
  } else if (field === 'teamName') {
    if (mode === 'SOLO') return { ok: true, data: { available: true } };
    if (hasTeamName_(rows, value)) {
      issue = registrationFailure_(
        'teamName',
        'TEAM_NAME_TAKEN',
        'This team name is already registered.'
      );
    }
  } else if (field === 'subName' || /^players\.\d+\.name$/.test(field)) {
    if (hasPlayerName_(rows, value)) {
      issue = registrationFailure_(
        field,
        'PLAYER_NAME_TAKEN',
        'This in-game name is already registered by another team.'
      );
    }
  } else if (field === 'subUid' || /^players\.\d+\.uid$/.test(field)) {
    if (!/^\d{8,12}$/.test(value)) {
      return registrationFailure_(
        field,
        field === 'subUid' ? 'SUBSTITUTE_UID_FORMAT' : 'PLAYER_UID_FORMAT',
        'Free Fire UID must use 8 to 12 digits.'
      );
    }
    if (hasPlayerUid_(rows, value)) {
      issue = registrationFailure_(
        field,
        field === 'subUid' ? 'SUBSTITUTE_UID_TAKEN' : 'PLAYER_UID_TAKEN',
        'This Free Fire UID is already used by another active registration.'
      );
    }
  } else {
    return registrationFailure_('mode', 'MODE_INVALID', 'Choose a valid registration field.');
  }

  return issue || { ok: true, data: { available: true } };
}

function normalizeRegistrationName_(value) {
  return String(value || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function hasTeamName_(rows, value) {
  const normalized = normalizeRegistrationName_(value);
  if (!normalized) return false;
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][9] || '').trim().toUpperCase() === 'REJECTED') continue;
    if (normalizeRegistrationName_(rows[i][3]) === normalized) return true;
  }
  return false;
}

function hasPlayerName_(rows, value) {
  const normalized = normalizeRegistrationName_(value);
  if (!normalized) return false;
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][9] || '').trim().toUpperCase() === 'REJECTED') continue;
    let players = [];
    try {
      players = JSON.parse(String(rows[i][6] || '[]'));
    } catch (error) {
      Logger.log('Could not parse stored registration roster at row ' + (i + 1) + '.');
    }
    for (let j = 0; j < players.length; j++) {
      if (normalizeRegistrationName_(players[j] && players[j].name) === normalized) return true;
    }
    if (normalizeRegistrationName_(rows[i][7]) === normalized) return true;
  }
  return false;
}

function hasPlayerUid_(rows, value) {
  const normalized = String(value || '').trim();
  if (!normalized) return false;
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][9] || '').trim().toUpperCase() === 'REJECTED') continue;
    let players = [];
    try {
      players = JSON.parse(String(rows[i][6] || '[]'));
      if (!Array.isArray(players)) players = [];
    } catch (error) {
      Logger.log('Could not parse stored registration roster at row ' + (i + 1) + '.');
    }
    for (let j = 0; j < players.length; j++) {
      if (String(players[j] && players[j].uid || '').trim() === normalized) return true;
    }
    if (String(rows[i][8] || '').trim() === normalized) return true;
  }
  return false;
}

function registrationFailure_(field, code, message) {
  return {
    ok: false,
    error: message,
    errors: [{ field: field, code: code, message: message }],
  };
}

function registrationFailures_(issues) {
  return {
    ok: false,
    error: issues[0].message,
    errors: issues,
  };
}

function handlePublicRegister_(payload, clientIp, accountToken) {
  const accountSession = accountToken ? accountSessionRecord_(accountToken, true) : null;
  if (!accountSession) {
    return { ok: false, code: 'AUTH_REQUIRED', error: 'An account is needed to continue.' };
  }
  checkRateLimit_('reg_' + clientIp, 10, 600);

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return { ok: false, error: 'Server is busy processing registrations. Please retry in a few seconds.' };
  }

  try {
    const cfg = getConfigMap_();
    if (String(cfg.registration_status || 'OPEN').trim().toUpperCase() !== 'OPEN') {
      return registrationFailure_('mode', 'REGISTRATION_CLOSED', 'Registration is closed.');
    }
    const mode = String(payload.mode || '').toUpperCase();
    if (!['SOLO', 'DUO', 'SQUAD'].includes(mode)) {
      return registrationFailure_('mode', 'MODE_INVALID', 'Choose Solo, Duo, or Squad to continue.');
    }
    const enabledModes = (cfg.enabled_modes || '').split(',').map((m) => m.trim().toUpperCase());
    if (!enabledModes.includes(mode)) {
      return registrationFailure_('mode', 'MODE_DISABLED', 'This mode is not open for registration.');
    }

    const teamName = String(payload.teamName || '');
    const leaderName = String(payload.leaderName || '');
    const leaderPhone = String(payload.leaderPhone || '');
    const players = Array.isArray(payload.players) ? payload.players : [];
    const subName = String(payload.subName || '');
    const subUid = String(payload.subUid || '');
    const hasSubstitute = String(payload.subName == null ? '' : payload.subName).trim() !== '' ||
      String(payload.subUid == null ? '' : payload.subUid).trim() !== '';

    if (!leaderName.trim()) {
      return registrationFailure_('leaderName', 'LEADER_NAME_REQUIRED', "Enter the captain's real name.");
    }
    if (leaderName.trim().length < 2 || leaderName.trim().length > 40) {
      return registrationFailure_('leaderName', 'LEADER_NAME_LENGTH', 'Captain name must be 2 to 40 characters.');
    }
    if (!/^01[3-9]\d{8}$/.test(leaderPhone)) {
      return registrationFailure_('leaderPhone', 'PHONE_FORMAT', 'Enter 11 digits starting with 01.');
    }
    if ((mode === 'DUO' || mode === 'SQUAD') && !teamName.trim()) {
      return registrationFailure_('teamName', 'TEAM_NAME_REQUIRED', 'Enter a team name, 2 to 40 characters.');
    }
    if (mode !== 'SOLO' && (teamName.length < 2 || teamName.length > 40)) {
      return registrationFailure_('teamName', 'TEAM_NAME_LENGTH', 'Team name must be 2 to 40 characters.');
    }
    if (mode !== 'SOLO' && teamName !== teamName.trim()) {
      return registrationFailure_('teamName', 'TEAM_NAME_SPACES', 'Remove spaces from the beginning and end of the team name.');
    }
    if (payload.rulebookAccepted !== true) {
      return registrationFailure_('rulebookAccepted', 'RULEBOOK_REQUIRED', 'Read the Rulebook and check this box before submitting.');
    }

    const requiredPlayers = mode === 'SOLO' ? 1 : mode === 'DUO' ? 2 : 4;
    if (players.length !== requiredPlayers) {
      return registrationFailure_('mode', 'PLAYER_COUNT', mode + ' requires exactly ' + requiredPlayers + ' players.');
    }

    const cleanPlayers = [];
    const uidSet = new Set();
    const nameSet = new Set();
    for (let i = 0; i < players.length; i++) {
      const pName = String(players[i].name || '');
      const pUid = String(players[i].uid || '');
      const nameField = 'players.' + i + '.name';
      const uidField = 'players.' + i + '.uid';
      if (!pName.trim()) {
        return registrationFailure_(nameField, 'PLAYER_NAME_REQUIRED', 'Enter the exact in-game name.');
      }
      if (pName.trim().length < 2 || pName.trim().length > 40) {
        return registrationFailure_(nameField, 'PLAYER_NAME_LENGTH', 'In-game name must be 2 to 40 characters.');
      }
      if (!/^\d{8,12}$/.test(pUid)) {
        return registrationFailure_(uidField, 'PLAYER_UID_FORMAT', 'Free Fire UID must use 8 to 12 digits.');
      }
      if (uidSet.has(pUid)) {
        return registrationFailure_(uidField, 'PLAYER_UID_DUPLICATE', 'Each player must have a different Free Fire UID.');
      }
      const normalizedName = normalizeRegistrationName_(pName);
      if (nameSet.has(normalizedName)) {
        return registrationFailure_(nameField, 'PLAYER_NAME_DUPLICATE_TEAM', 'Each player on your team needs a different in-game name.');
      }
      nameSet.add(normalizedName);
      uidSet.add(pUid);
      cleanPlayers.push({ name: pName, uid: pUid });
    }

    if (hasSubstitute) {
      if (!subName.trim() || !subUid) {
        return registrationFailure_(
          subName.trim() ? 'subUid' : 'subName',
          'SUBSTITUTE_PAIR_REQUIRED',
          'Enter both the substitute name and UID, or leave both blank.'
        );
      }
      if (!/^\d{8,12}$/.test(subUid)) {
        return registrationFailure_('subUid', 'SUBSTITUTE_UID_FORMAT', 'Substitute UID must use 8 to 12 digits.');
      }
      if (uidSet.has(subUid)) {
        return registrationFailure_('subUid', 'SUBSTITUTE_UID_DUPLICATE', 'Substitute UID must differ from each starting player UID.');
      }
      if (subName.trim().length < 2 || subName.trim().length > 40) {
        return registrationFailure_('subName', 'SUBSTITUTE_NAME_LENGTH', 'Substitute name must be 2 to 40 characters.');
      }
      if (nameSet.has(normalizeRegistrationName_(subName))) {
        return registrationFailure_('subName', 'PLAYER_NAME_DUPLICATE_TEAM', 'Each player on your team needs a different in-game name.');
      }
    }

    const method = String(payload.paymentMethod || '').toUpperCase();
    if (method !== 'BKASH' && method !== 'NAGAD') {
      return registrationFailure_('paymentMethod', 'PAYMENT_METHOD_INVALID', 'Choose bKash or Nagad as the payment method.');
    }
    const senderPhone = String(payload.senderPhone || '');
    const rawTransactionId = String(payload.transactionId || '').trim();
    const transactionId = sanitizeTrxId_(rawTransactionId);
    const expectedAmount = Number(cfg['entry_fee_' + mode.toLowerCase()] || 0);
    const submittedAmount = Number(payload.amount || 0);

    if (!/^01[3-9]\d{8}$/.test(senderPhone)) {
      return registrationFailure_('senderPhone', 'SENDER_PHONE_FORMAT', 'Enter 11 digits starting with 01.');
    }
    if (!rawTransactionId) {
      return registrationFailure_('transactionId', 'TRANSACTION_ID_REQUIRED', 'Enter the Transaction ID from your payment message.');
    }
    if (rawTransactionId.length < 6 || rawTransactionId.length > 20) {
      return registrationFailure_('transactionId', 'TRANSACTION_ID_LENGTH', 'Transaction ID must be 6 to 20 letters or numbers.');
    }
    if (!/^[A-Za-z0-9]+$/.test(rawTransactionId)) {
      return registrationFailure_('transactionId', 'TRANSACTION_ID_CHARACTERS', 'Use only letters and numbers from the Transaction ID.');
    }
    if (submittedAmount !== expectedAmount) {
      return registrationFailure_('amount', 'AMOUNT_MISMATCH', 'The entry fee changed. Review the current amount before submitting.');
    }

    const counts = getSlotCounts_();
    const maxSlots = Number(cfg['max_slots_' + mode.toLowerCase()] || 0);
    if (counts[mode] >= maxSlots) {
      return registrationFailure_('mode', 'MODE_FULL', 'This mode is full.');
    }

    const dailyRegistrationLimit = positiveWholeNumber_(cfg['daily_registration_limit_' + mode.toLowerCase()]);
    const dailyRegistrationCount = getDailyRegistrationCount_(mode);
    if (dailyRegistrationLimit > 0 && dailyRegistrationCount >= dailyRegistrationLimit) {
      const reopenAt = nextDhakaMidnightIso_();
      return {
        ok: false,
        code: 'DAILY_LIMIT_REACHED',
        error: 'The daily squad registration limit has been reached.',
        reopenAt: reopenAt,
        errors: [{
          field: 'mode',
          code: 'DAILY_LIMIT_REACHED',
          message: 'The daily squad registration limit has been reached. Registration reopens at the next Dhaka midnight.',
        }],
      };
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const regSheet = ss.getSheetByName(SHEET_NAMES.REGISTRATIONS);
    const paySheet = ss.getSheetByName(SHEET_NAMES.PAYMENTS);

    const regRows = regSheet.getDataRange().getValues();
    const conflicts = [];
    if (mode !== 'SOLO' && hasTeamName_(regRows, teamName)) {
      conflicts.push({
        field: 'teamName',
        code: 'TEAM_NAME_TAKEN',
        message: 'This team name is already registered.',
      });
    }
    for (let i = 0; i < cleanPlayers.length; i++) {
      if (hasPlayerName_(regRows, cleanPlayers[i].name)) {
        conflicts.push({
          field: 'players.' + i + '.name',
          code: 'PLAYER_NAME_TAKEN',
          message: 'This in-game name is already registered by another team.',
        });
      }
      if (hasPlayerUid_(regRows, cleanPlayers[i].uid)) {
        conflicts.push({
          field: 'players.' + i + '.uid',
          code: 'PLAYER_UID_TAKEN',
          message: 'This Free Fire UID is already used by another active registration.',
        });
      }
    }
    if (hasSubstitute && hasPlayerName_(regRows, subName)) {
      conflicts.push({
        field: 'subName',
        code: 'PLAYER_NAME_TAKEN',
        message: 'This in-game name is already registered by another team.',
      });
    }
    if (hasSubstitute && hasPlayerUid_(regRows, subUid)) {
      conflicts.push({
        field: 'subUid',
        code: 'SUBSTITUTE_UID_TAKEN',
        message: 'This Free Fire UID is already used by another active registration.',
      });
    }
    if (hasActiveRegistration_(regRows, mode, leaderPhone)) {
      conflicts.push({
        field: 'leaderPhone',
        code: 'PHONE_ALREADY_REGISTERED',
        message: 'This phone already has an active registration in this mode.',
      });
    }

    const payRows = paySheet.getDataRange().getValues();
    for (let i = 1; i < payRows.length; i++) {
      if (String(payRows[i][4]).toUpperCase() === transactionId) {
        conflicts.push({
          field: 'transactionId',
          code: 'TRANSACTION_ID_TAKEN',
          message: 'This Transaction ID was already submitted.',
        });
        break;
      }
    }
    if (conflicts.length) return registrationFailures_(conflicts);

    for (let i = 0; i < cleanPlayers.length; i++) {
      const verified = uidCacheLookup_(cleanPlayers[i].uid);
      if (!verified ||
          normalizeRegistrationName_(verified.ign) !== normalizeRegistrationName_(cleanPlayers[i].name)) {
        return registrationFailure_(
          'players.' + i + '.uid',
          'UID_IGN_MISMATCH',
          'Verify this UID and use the automatically retrieved IGN.'
        );
      }
    }
    if (hasSubstitute) {
      const verified = uidCacheLookup_(subUid);
      if (!verified || normalizeRegistrationName_(verified.ign) !== normalizeRegistrationName_(subName)) {
        return registrationFailure_('subUid', 'UID_IGN_MISMATCH', 'Verify the substitute UID and use the automatically retrieved IGN.');
      }
    }

    const registrationId = 'REG-' + mode.slice(0, 2) + '-' + generateRandomHex_(6).toUpperCase();
    const paymentId = 'PAY-' + generateRandomHex_(8).toUpperCase();
    const rawTeamCode = generateTeamCode_();
    const teamCodeHash = sha256Hex_(rawTeamCode);
    const now = new Date().toISOString();
    ensureAccountRegistrationColumn_(regSheet);

    const teamCodeColumn = HEADERS[SHEET_NAMES.REGISTRATIONS].length - 1;
    const teamCodeHeader = regSheet.getRange(1, teamCodeColumn);
    if (String(teamCodeHeader.getValue()).trim() !== 'team_code') {
      teamCodeHeader.setValue('team_code');
    }

    setNextRowTextFormats_(regSheet, [2, 4, 5, 6, 7, 8, 9, 13, 14]);
    regSheet.appendRow([
      registrationId,
      teamCodeHash,
      mode,
      mode === 'SOLO' ? cleanPlayers[0].name : teamName,
      leaderName,
      leaderPhone,
      JSON.stringify(cleanPlayers),
      subName,
      subUid,
      'PENDING',
      now,
      now,
      rawTeamCode,
      accountSession ? accountSession.userId : '',
    ]);

    setNextRowTextFormats_(paySheet, [4, 5]);
    paySheet.appendRow([
      paymentId,
      registrationId,
      method,
      senderPhone,
      transactionId,
      expectedAmount,
      'PENDING',
      now,
      '',
      '',
      '',
    ]);

    return {
      ok: true,
      data: {
        registrationId: registrationId,
        paymentId: paymentId,
        teamCode: rawTeamCode,
        mode: mode,
        teamName: mode === 'SOLO' ? cleanPlayers[0].name : teamName,
        paymentStatus: 'PENDING',
        amount: expectedAmount,
      },
    };
  } finally {
    lock.releaseLock();
  }
}

function handlePublicLookupStatus_(payload, clientIp) {
  checkRateLimit_('lookup_' + clientIp, 12, 300);

  const match = verifyTeamCredentials_(payload.teamCode, payload.leaderPhone);
  if (!match) {
    return { ok: false, error: 'No matching registration found for the provided Team Code and phone number.' };
  }

  const cfg = getConfigMap_();
  const roomMeta = getRoomRow_();
  const nowMs = Date.now();
  const releaseMs = roomMeta.releaseTime ? Date.parse(roomMeta.releaseTime) : NaN;
  const isApproved = match.payment.status === 'APPROVED';
  const isReleased = !isNaN(releaseMs) && nowMs >= releaseMs;

  return {
    ok: true,
    data: {
      registrationId: match.reg.registrationId,
      mode: match.reg.mode,
      teamName: match.reg.teamName,
      leaderName: match.reg.leaderName,
      leaderPhone: match.reg.leaderPhone,
      players: match.reg.players,
      subName: match.reg.subName,
      subUid: match.reg.subUid,
      createdTime: match.reg.createdTime,
      payment: {
        paymentId: match.payment.paymentId,
        method: match.payment.method,
        senderPhone: match.payment.senderPhone,
        transactionId: match.payment.transactionId,
        amount: match.payment.amount,
        status: match.payment.status,
        rejectionReason: match.payment.rejectionReason,
      },
      roomState: {
        canReveal: isApproved && isReleased,
        releaseTime: roomMeta.releaseTime,
        tournamentName: cfg.tournament_name || '',
      },
    },
  };
}

function handlePublicGetRoom_(payload, clientIp) {
  checkRateLimit_('room_' + clientIp, 15, 300);

  const match = verifyTeamCredentials_(payload.teamCode, payload.leaderPhone);
  if (!match) {
    return { ok: false, error: 'Invalid Team Code or phone number.' };
  }

  if (match.payment.status !== 'APPROVED') {
    return { ok: false, error: 'Room credentials are restricted to APPROVED teams only.' };
  }

  const roomMeta = getRoomRow_();
  const releaseMs = roomMeta.releaseTime ? Date.parse(roomMeta.releaseTime) : NaN;
  if (isNaN(releaseMs) || Date.now() < releaseMs) {
    return { ok: false, error: 'Room credentials have not been released yet.' };
  }

  if (!roomMeta.roomId || !roomMeta.password) {
    return { ok: false, error: 'Organizers have not posted the room ID and password yet. Check back shortly.' };
  }

  return {
    ok: true,
    data: {
      roomId: roomMeta.roomId,
      password: roomMeta.password,
      releaseTime: roomMeta.releaseTime,
    },
  };
}

function handleManagerLogin_(payload, clientIp) {
  checkRateLimit_('mgr_login_' + clientIp, 8, 600);

  const email = String(payload.email || '').trim().toLowerCase();
  const password = String(payload.password || '');
  if (!email || !password) {
    return { ok: false, error: 'Email and password are required.' };
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.MANAGERS);
  const rows = sheet.getDataRange().getValues();

  for (let i = 1; i < rows.length; i++) {
    const rowEmail = String(rows[i][1]).trim().toLowerCase();
    const storedHash = String(rows[i][2]);
    const salt = String(rows[i][3]);
    const role = String(rows[i][4]);
    const active = String(rows[i][5]).toUpperCase() === 'TRUE';

    if (rowEmail === email) {
      if (!active) {
        return { ok: false, error: 'Manager account is disabled.' };
      }
      const computedHash = hashPassword_(password, salt);
      if (constantTimeEqual_(computedHash, storedHash)) {
        const token = generateRandomHex_(48);
        const sessionObj = {
          managerId: rows[i][0],
          email: rowEmail,
          role: role,
          expiresAt: Date.now() + 4 * 60 * 60 * 1000,
        };
        CacheService.getScriptCache().put('SESSION_' + token, JSON.stringify(sessionObj), 14400);
        appendLog_(rowEmail, 'LOGIN', rows[i][0], 'Manager signed in');
        return {
          ok: true,
          data: {
            sessionToken: token,
            email: rowEmail,
            role: role,
            expiresAt: sessionObj.expiresAt,
          },
        };
      }
    }
  }

  return { ok: false, error: 'Invalid manager credentials.' };
}

function handleManagerLogout_(sessionToken) {
  if (sessionToken) {
    CacheService.getScriptCache().remove('SESSION_' + sessionToken);
  }
  return { ok: true };
}

function handleManagerOverview_(sessionToken) {
  const session = requireManagerSession_(sessionToken);
  const cfg = getConfigMap_();
  const room = getRoomRow_();
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const regRows = ss.getSheetByName(SHEET_NAMES.REGISTRATIONS).getDataRange().getValues();
  const payRows = ss.getSheetByName(SHEET_NAMES.PAYMENTS).getDataRange().getValues();
  const logRows = ss.getSheetByName(SHEET_NAMES.LOGS).getDataRange().getValues();

  const paymentsByReg = {};
  for (let i = 1; i < payRows.length; i++) {
    paymentsByReg[payRows[i][1]] = {
      paymentId: payRows[i][0],
      registrationId: payRows[i][1],
      method: payRows[i][2],
      senderPhone: normalizeBdPhone_(payRows[i][3]) || String(payRows[i][3] ?? ''),
      transactionId: payRows[i][4],
      amount: payRows[i][5],
      status: payRows[i][6],
      submittedTime: payRows[i][7],
      reviewedTime: payRows[i][8],
      manager: payRows[i][9],
      rejectionReason: payRows[i][10],
    };
  }

  const teams = [];
  for (let i = 1; i < regRows.length; i++) {
    const regId = regRows[i][0];
    teams.push({
      registrationId: regId,
      mode: regRows[i][2],
      teamName: regRows[i][3],
      leaderName: regRows[i][4],
      leaderPhone: normalizeBdPhone_(regRows[i][5]) || String(regRows[i][5] ?? ''),
      players: safeJsonParse_(regRows[i][6], []),
      subName: regRows[i][7],
      subUid: regRows[i][8],
      status: regRows[i][9],
      createdTime: regRows[i][10],
      teamCode: String(regRows[i][12] ?? ''),
      payment: paymentsByReg[regId] || null,
    });
  }

  const logs = [];
  for (let i = Math.max(1, logRows.length - 40); i < logRows.length; i++) {
    logs.push({
      logId: logRows[i][0],
      manager: logRows[i][1],
      action: logRows[i][2],
      target: logRows[i][3],
      details: logRows[i][4],
      timestamp: logRows[i][5],
    });
  }

  return {
    ok: true,
    data: {
      manager: { email: session.email, role: session.role },
      config: cfg,
      room: room,
      slotCounts: getSlotCounts_(),
      dailyRegistrationCounts: {
        SOLO: getDailyRegistrationCount_('SOLO'),
        DUO: getDailyRegistrationCount_('DUO'),
        SQUAD: getDailyRegistrationCount_('SQUAD'),
      },
      uidApiStats: getUidApiStats_(),
      teams: teams.reverse(),
      logs: logs.reverse(),
    },
  };
}

function handleManagerDecidePayment_(sessionToken, payload) {
  const session = requireManagerSession_(sessionToken);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    const paymentId = String(payload.paymentId || '');
    const decision = String(payload.decision || '').toUpperCase();
    const rejectionReason = sanitizeText_(payload.rejectionReason || '', 200);

    if (decision !== 'APPROVED' && decision !== 'REJECTED') {
      return { ok: false, error: 'Decision must be APPROVED or REJECTED.' };
    }
    if (decision === 'REJECTED' && !rejectionReason) {
      return { ok: false, error: 'A rejection reason is required.' };
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const paySheet = ss.getSheetByName(SHEET_NAMES.PAYMENTS);
    const regSheet = ss.getSheetByName(SHEET_NAMES.REGISTRATIONS);
    const payRows = paySheet.getDataRange().getValues();
    const regRows = regSheet.getDataRange().getValues();

    let targetPayRow = -1;
    let regId = '';
    for (let i = 1; i < payRows.length; i++) {
      if (payRows[i][0] === paymentId) {
        targetPayRow = i + 1;
        regId = payRows[i][1];
        break;
      }
    }

    if (targetPayRow === -1) {
      return { ok: false, error: 'Payment record not found.' };
    }

    const now = new Date().toISOString();
    paySheet.getRange(targetPayRow, 7, 1, 5).setValues([
      [decision, payRows[targetPayRow - 1][7], now, session.email, decision === 'REJECTED' ? rejectionReason : ''],
    ]);

    for (let j = 1; j < regRows.length; j++) {
      if (regRows[j][0] === regId) {
        regSheet.getRange(j + 1, 10).setValue(decision);
        regSheet.getRange(j + 1, 12).setValue(now);
        break;
      }
    }

    appendLog_(
      session.email,
      'PAYMENT_' + decision,
      paymentId,
      'Reg: ' + regId + (rejectionReason ? ' | Reason: ' + rejectionReason : '')
    );

    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function handleManagerUpdateConfig_(sessionToken, payload) {
  const session = requireManagerSession_(sessionToken);
  const allowedKeys = [
    'tournament_name',
    'organizer_name',
    'description',
    'registration_status',
    'tournament_start_iso',
    'tournament_end_iso',
    'tournament_start_event_id',
    'timeline_events',
    'enabled_modes',
    'entry_fee_solo',
    'entry_fee_duo',
    'entry_fee_squad',
    'max_slots_solo',
    'max_slots_duo',
    'max_slots_squad',
    'daily_registration_limit_solo',
    'daily_registration_limit_duo',
    'daily_registration_limit_squad',
    'prize_pool',
    'bkash_number',
    'nagad_number',
    'payment_instructions',
    'payment_instructions_bn',
    'rules_text',
    'rules_text_bn',
    'contact_info',
    'announcement',
    'announcement_bn',
    'news_posts',
    'news_ticker_text',
    'news_ticker_text_bn',
    'hero_banner_url',
    'event_logo_url',
  ];

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.CONFIG);
  const rows = sheet.getDataRange().getValues();
  const now = new Date().toISOString();
  const updates = payload.updates || {};

  ['daily_registration_limit_solo', 'daily_registration_limit_duo', 'daily_registration_limit_squad'].forEach(function(key) {
    if (Object.prototype.hasOwnProperty.call(updates, key)) {
      const limit = positiveWholeNumber_(updates[key]);
      if (limit <= 0) throw userError_('Each Daily Registration Limit must be a positive whole number.');
      updates[key] = String(limit);
    }
  });

  if (Object.prototype.hasOwnProperty.call(updates, 'registration_status')) {
    const status = String(updates.registration_status || '').trim().toUpperCase();
    if (!['OPEN', 'CLOSED'].includes(status)) {
      throw userError_('Registration status must be OPEN or CLOSED.');
    }
    updates.registration_status = status;
  }

  ['tournament_start_iso', 'tournament_end_iso'].forEach((key) => {
    if (Object.prototype.hasOwnProperty.call(updates, key)) {
      const value = String(updates[key] || '').trim();
      if (value && isNaN(Date.parse(value))) throw userError_('Tournament dates must be valid date and time values.');
    }
  });
  if (Object.prototype.hasOwnProperty.call(updates, 'timeline_events')) {
    updates.timeline_events = JSON.stringify(normalizeTimelineEvents_(updates.timeline_events, true));
    if (updates.timeline_events.length > 45000) throw userError_('Timeline is too large. Remove events or shorten descriptions.');
  }
  const startValue = String(updates.tournament_start_iso || '').trim();
  const endValue = String(updates.tournament_end_iso || '').trim();
  if (startValue && endValue && Date.parse(endValue) < Date.parse(startValue)) {
    throw userError_('Tournament ending date must be after the starting date.');
  }

  const rowMap = {};
  for (let i = 1; i < rows.length; i++) {
    rowMap[rows[i][0]] = i + 1;
  }

  let updatedCount = 0;
  allowedKeys.forEach((key) => {
    if (Object.prototype.hasOwnProperty.call(updates, key)) {
      let val = String(updates[key] ?? '').trim();
      if (key === 'news_posts') {
        val = JSON.stringify(normalizeNewsPosts_(val));
        if (val.length > 45000) throw userError_('News feed is too large. Reduce the number of posts or shorten links.');
      }
      if ((key === 'news_ticker_text' || key === 'news_ticker_text_bn') && val.length > 280) {
        throw userError_('Ticker message must be 280 characters or fewer.');
      }
    const isWalletNumber = key === 'bkash_number' || key === 'nagad_number';
    if (isWalletNumber) val = normalizeWalletNumber_(val);
      if ((key === 'hero_banner_url' || key === 'event_logo_url') && val !== '') {
        if (!val.startsWith('https://') && !val.startsWith('/images/')) {
          throw userError_('Image URLs must use HTTPS or a local /images/ path.');
        }
      }
      if (rowMap[key]) {
        if (isWalletNumber) sheet.getRange(rowMap[key], 2).setNumberFormat('@');
        sheet.getRange(rowMap[key], 2, 1, 3).setValues([[val, now, session.email]]);
      } else {
        const newRow = sheet.getLastRow() + 1;
        if (isWalletNumber) sheet.getRange(newRow, 2).setNumberFormat('@');
        sheet.getRange(newRow, 1, 1, 4).setValues([[key, val, now, session.email]]);
      }
      updatedCount++;
    }
  });

  appendLog_(session.email, 'UPDATE_CONFIG', 'TOURNAMENT_CONFIG', 'Updated ' + updatedCount + ' setting(s)');
  return { ok: true };
}

function handleManagerUpdateRoom_(sessionToken, payload) {
  const session = requireManagerSession_(sessionToken);
  const roomId = sanitizeText_(payload.roomId || '', 40);
  const password = sanitizeText_(payload.password || '', 40);
  const releaseTime = String(payload.releaseTime || '').trim();

  if (!releaseTime || isNaN(Date.parse(releaseTime))) {
    return { ok: false, error: 'Valid ISO release timestamp is required.' };
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.ROOM);
  const now = new Date().toISOString();

  sheet.getRange(2, 1, 1, 2).setNumberFormat('@');
  sheet.getRange(2, 1, 1, 5).setValues([[roomId, password, releaseTime, now, session.email]]);
  appendLog_(session.email, 'UPDATE_ROOM', 'ROOM_CREDENTIALS', 'Updated room credentials / release time');
  return { ok: true };
}

function handleManagerExportCsv_(sessionToken, payload) {
  const session = requireManagerSession_(sessionToken);
  const modeFilter = String(payload.mode || 'ALL').toUpperCase();
  const statusFilter = String(payload.status || 'ALL').toUpperCase();

  const overview = handleManagerOverview_(sessionToken);
  const filtered = overview.data.teams.filter((t) => {
    const modeOk = modeFilter === 'ALL' || t.mode === modeFilter;
    const payStatus = t.payment ? t.payment.status : 'NONE';
    const statusOk = statusFilter === 'ALL' || payStatus === statusFilter;
    return modeOk && statusOk;
  });

  const csvHeader = [
    'Registration ID',
    'Mode',
    'Team Name',
    'Leader Name',
    'Leader Phone',
    'Players (IGN:UID)',
    'Sub (IGN:UID)',
    'Payment Method',
    'Sender Phone',
    'Transaction ID',
    'Amount',
    'Status',
    'Created Time',
  ];

  const lines = [csvHeader.map(escapeCsv_).join(',')];
  filtered.forEach((t) => {
    const pStr = (t.players || []).map((p) => p.name + ':' + p.uid).join(' | ');
    const sStr = t.subName ? t.subName + ':' + t.subUid : '';
    const row = [
      t.registrationId,
      t.mode,
      t.teamName,
      t.leaderName,
      t.leaderPhone,
      pStr,
      sStr,
      t.payment ? t.payment.method : '',
      t.payment ? t.payment.senderPhone : '',
      t.payment ? t.payment.transactionId : '',
      t.payment ? t.payment.amount : '',
      t.payment ? t.payment.status : t.status,
      t.createdTime,
    ];
    lines.push(row.map(escapeCsv_).join(','));
  });

  appendLog_(session.email, 'EXPORT_CSV', 'TEAM_REGISTRATIONS', 'Exported ' + filtered.length + ' rows');
  return { ok: true, data: { csv: lines.join('\n'), count: filtered.length } };
}

/* ---------------------------------------------------------------------------
 * LEADERBOARD MANAGEMENT
 * New sheets only. Existing tournament tables are read, never modified here.
 * ------------------------------------------------------------------------- */

function handlePublicGetLeaderboard_() {
  const cfg = getConfigMap_();
  const data = readLeaderboardData_(false);
  return {
    ok: true,
    data: {
      tournamentName: cfg.tournament_name || 'Baliadangi BOOYAH Cup R1',
      organizerName: cfg.organizer_name || 'Baliadangi BOOYAH Community',
      modes: data.modes,
    },
  };
}

function handleManagerGetLeaderboard_(sessionToken) {
  const session = requireManagerSession_(sessionToken);
  ensureLeaderboardSheets_();
  return { ok: true, data: buildManagerLeaderboardPayload_(session) };
}

function handleManagerSaveLeaderboardMatch_(sessionToken, payload) {
  const session = requireManagerSession_(sessionToken);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    ensureLeaderboardSheets_();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const matchesSheet = ss.getSheetByName(SHEET_NAMES.LB_MATCHES);
    const rows = matchesSheet.getDataRange().getValues();
    const now = new Date().toISOString();
    const requestedMatchId = String(payload.matchId || '').trim();
    let matchRowIndex = -1;
    let mode = '';
    let oldMatch = null;

    if (requestedMatchId) {
      for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][0]) === requestedMatchId) {
          matchRowIndex = i + 1;
          oldMatch = leaderboardMatchFromRow_(rows[i]);
          mode = oldMatch.mode;
          break;
        }
      }
      if (matchRowIndex === -1) return { ok: false, error: 'Match not found.' };
    } else {
      mode = normalizeLeaderboardMode_(payload.mode);
      if (!mode) return { ok: false, error: 'Select a valid mode before creating a match.' };
    }

    const mapName = normalizeLeaderboardMap_(payload.mapName);
    if (!mapName) return { ok: false, error: 'Select a valid map from the allowed list.' };

    const requestedDay =
      payload.day === undefined || payload.day === null || payload.day === ''
        ? null
        : normalizeLeaderboardDay_(payload.day);
    const matchDay = requestedDay || (oldMatch ? normalizeLeaderboardDay_(oldMatch.day) : 1);
    if (readLeaderboardDaysByMode_()[mode].indexOf(matchDay) === -1) {
      return { ok: false, error: 'Add the tournament day before creating or moving a match.' };
    }

    let cleanedResults = null;
    if (Array.isArray(payload.results)) {
      try {
        cleanedResults = normalizeLeaderboardResultInputs_(mode, payload.results);
      } catch (err) {
        if (err && err.isUserFacing) return { ok: false, error: err.message };
        throw err;
      }
    }

    if (cleanedResults) {
      const placementCount = cleanedResults.length;
      const seenPlacements = {};
      cleanedResults.forEach(function (result) {
        if (result.placement > placementCount) {
          throw userError_('Placement must be between 1 and ' + placementCount + ' for this match.');
        }
        seenPlacements[result.placement] = true;
      });
      const preservingPublished = oldMatch && oldMatch.status === 'PUBLISHED';
      if (preservingPublished && placementCount === 0) {
        throw userError_('A published match must keep at least one result. Unpublish it before removing every entry.');
      }
      const requestedStatus = String(payload.status || '').trim().toUpperCase();
      if (preservingPublished || requestedStatus === 'PUBLISHED') {
        if (Object.keys(seenPlacements).length !== placementCount) {
          throw userError_('Each placement must be unique before a match can be published.');
        }
      }
    }

    let matchId = requestedMatchId;
    if (matchRowIndex === -1) {
      matchId = 'LBM-' + generateRandomHex_(5).toUpperCase();
      let maxNumber = 0;
      for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][1]).toUpperCase() === mode) {
          maxNumber = Math.max(maxNumber, Number(rows[i][2]) || 0);
        }
      }
      matchesSheet.appendRow([matchId, mode, maxNumber + 1, mapName, 'DRAFT', now, now, session.email, matchDay]);
    } else {
      matchesSheet.getRange(matchRowIndex, 4, 1, 6).setValues([[
        mapName,
        rows[matchRowIndex - 1][4],
        rows[matchRowIndex - 1][5],
        now,
        session.email,
        matchDay,
      ]]);
    }

    let resultsWrite = { oldResults: [], newResults: [], changed: false };
    if (cleanedResults) {
      resultsWrite = writeLeaderboardResults_(matchId, mode, cleanedResults, now);
    }

    const matchChanged =
      Boolean(oldMatch) &&
      (oldMatch.mapName !== mapName || normalizeLeaderboardDay_(oldMatch.day) !== matchDay);
    if (oldMatch && oldMatch.status === 'PUBLISHED' && (matchChanged || resultsWrite.changed)) {
      const oldValues = { match: oldMatch, results: resultsWrite.oldResults };
      const newValues = {
        match: leaderboardMatchFromRow_(
          matchesSheet.getDataRange().getValues().filter(function (row, index) {
            return index > 0 && String(row[0]) === matchId;
          })[0]
        ),
        results: resultsWrite.newResults,
      };
      appendLeaderboardHistory_(
        session,
        mode,
        'MATCH',
        matchId,
        'UPDATE_PUBLISHED_MATCH',
        oldValues,
        newValues
      );
    }

    const leaderboard = buildManagerLeaderboardPayload_(session);
    const match = leaderboard.modes[mode].matches.find((item) => item.matchId === matchId) || null;
    return {
      ok: true,
      data: {
        leaderboard: leaderboard,
        match: match,
        message: oldMatch && oldMatch.status === 'PUBLISHED'
          ? 'Published match updated. A version record was saved.'
          : 'Match saved.',
      },
    };
  } finally {
    lock.releaseLock();
  }
}

function handleManagerSetLeaderboardMatchStatus_(sessionToken, payload) {
  const session = requireManagerSession_(sessionToken);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    ensureLeaderboardSheets_();
    const matchId = String(payload.matchId || '').trim();
    const status = String(payload.status || '').trim().toUpperCase();
    if (!matchId) return { ok: false, error: 'Match is required.' };
    if (status !== 'PUBLISHED' && status !== 'DRAFT') {
      return { ok: false, error: 'Match status must be PUBLISHED or DRAFT.' };
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const matchesSheet = ss.getSheetByName(SHEET_NAMES.LB_MATCHES);
    const rows = matchesSheet.getDataRange().getValues();
    let matchRowIndex = -1;
    let oldMatch = null;

    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]) === matchId) {
        matchRowIndex = i + 1;
        oldMatch = leaderboardMatchFromRow_(rows[i]);
        break;
      }
    }
    if (!oldMatch) return { ok: false, error: 'Match not found.' };

    if (status === 'PUBLISHED') {
      const resultRows = ss.getSheetByName(SHEET_NAMES.LB_RESULTS).getDataRange().getValues();
      let resultCount = 0;
      for (let i = 1; i < resultRows.length; i++) {
        if (String(resultRows[i][1]) === matchId) resultCount++;
      }
      if (resultCount === 0) {
        return { ok: false, error: 'Add at least one entry result before publishing this match.' };
      }
      const seenPlacements = {};
      for (let i = 1; i < resultRows.length; i++) {
        if (String(resultRows[i][1]) !== matchId) continue;
        const placement = Number(resultRows[i][4]);
        if (!Number.isInteger(placement) || placement < 1 || placement > resultCount) {
          return { ok: false, error: 'Every placement must be between 1 and ' + resultCount + ' before publishing.' };
        }
        if (seenPlacements[placement]) {
          return { ok: false, error: 'Each placement must be unique before publishing this match.' };
        }
        seenPlacements[placement] = true;
      }
    }

    if (oldMatch.status === status) {
      return {
        ok: true,
        data: {
          leaderboard: buildManagerLeaderboardPayload_(session),
          message: status === 'PUBLISHED' ? 'Match is already published.' : 'Match is already a draft.',
        },
      };
    }

    matchesSheet.getRange(matchRowIndex, 5, 1, 4).setValues([[status, rows[matchRowIndex - 1][5], new Date().toISOString(), session.email]]);
    const newMatch = leaderboardMatchFromRow_(
      matchesSheet.getDataRange().getValues().filter(function (row, index) {
        return index > 0 && String(row[0]) === matchId;
      })[0]
    );
    appendLeaderboardHistory_(
      session,
      oldMatch.mode,
      'MATCH',
      matchId,
      status === 'PUBLISHED' ? 'PUBLISH_MATCH' : 'UNPUBLISH_MATCH',
      { match: oldMatch },
      { match: newMatch }
    );

    return {
      ok: true,
      data: {
        leaderboard: buildManagerLeaderboardPayload_(session),
        match: newMatch,
        message: status === 'PUBLISHED' ? 'Match published to the public leaderboard.' : 'Match unpublished and hidden from visitors.',
      },
    };
  } finally {
    lock.releaseLock();
  }
}

function handleManagerDeleteLeaderboardMatch_(sessionToken, payload) {
  const session = requireManagerSession_(sessionToken);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    ensureLeaderboardSheets_();
    const matchId = String(payload.matchId || '').trim();
    if (!matchId) return { ok: false, error: 'Match is required.' };

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const matchesSheet = ss.getSheetByName(SHEET_NAMES.LB_MATCHES);
    const resultsSheet = ss.getSheetByName(SHEET_NAMES.LB_RESULTS);
    const matchRows = matchesSheet.getDataRange().getValues();
    let targetMatch = null;

    for (let i = 1; i < matchRows.length; i++) {
      if (String(matchRows[i][0]) === matchId) {
        targetMatch = leaderboardMatchFromRow_(matchRows[i]);
      }
    }
    if (!targetMatch) return { ok: false, error: 'Match not found.' };

    let modeMatchCount = 0;
    for (let i = 1; i < matchRows.length; i++) {
      if (String(matchRows[i][1]).toUpperCase() === targetMatch.mode) modeMatchCount++;
    }
    if (modeMatchCount <= 1) {
      return { ok: false, error: 'A mode must keep at least one match. Create another match before deleting this one.' };
    }

    const resultRows = resultsSheet.getDataRange().getValues();
    const oldResults = [];
    for (let i = 1; i < resultRows.length; i++) {
      if (String(resultRows[i][1]) === matchId) oldResults.push(leaderboardResultFromRow_(resultRows[i]));
    }

    const remainingOthers = [];
    const remainingMode = [];
    for (let i = 1; i < matchRows.length; i++) {
      const row = matchRows[i];
      if (String(row[0]) === matchId) continue;
      if (String(row[1]).toUpperCase() === targetMatch.mode) {
        remainingMode.push(row);
      } else {
        remainingOthers.push(row);
      }
    }
    remainingMode.sort(function (a, b) { return Number(a[2]) - Number(b[2]); });
    const renumbered = remainingMode.map(function (row, index) {
      return [
        row[0],
        row[1],
        index + 1,
        row[3],
        row[4],
        row[5],
        row[6],
        row[7],
        normalizeLeaderboardDay_(row[8]),
      ];
    });
    writeSheetRows_(matchesSheet, remainingOthers.concat(renumbered), HEADERS[SHEET_NAMES.LB_MATCHES].length);

    const keptResults = [];
    for (let i = 1; i < resultRows.length; i++) {
      if (String(resultRows[i][1]) !== matchId) keptResults.push(resultRows[i]);
    }
    writeSheetRows_(resultsSheet, keptResults, HEADERS[SHEET_NAMES.LB_RESULTS].length);

    if (targetMatch.status === 'PUBLISHED') {
      appendLeaderboardHistory_(
        session,
        targetMatch.mode,
        'MATCH',
        matchId,
        'DELETE_PUBLISHED_MATCH',
        { match: targetMatch, results: oldResults },
        {}
      );
    }

    return {
      ok: true,
      data: {
        leaderboard: buildManagerLeaderboardPayload_(session),
        message: 'Match deleted. Remaining matches were renumbered.',
      },
    };
  } finally {
    lock.releaseLock();
  }
}

function handleManagerAddLeaderboardDay_(sessionToken, payload) {
  const session = requireManagerSession_(sessionToken);
  const mode = normalizeLeaderboardMode_(payload.mode);
  if (!mode) return { ok: false, error: 'Choose a valid game mode.' };

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureLeaderboardSheets_();
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAMES.LB_DAYS);
    const daysByMode = readLeaderboardDaysByMode_();
    const currentDays = daysByMode[mode];
    const nextDay = currentDays.length ? currentDays[currentDays.length - 1] + 1 : 1;
    if (nextDay > 99) return { ok: false, error: 'A mode cannot have more than 99 days.' };

    const now = new Date().toISOString();
    sheet.appendRow([mode, nextDay, now, now, session.email]);
    return {
      ok: true,
      data: {
        leaderboard: buildManagerLeaderboardPayload_(session),
        message: 'Day ' + nextDay + ' added.',
      },
    };
  } finally {
    lock.releaseLock();
  }
}

function handleManagerDeleteLeaderboardDay_(sessionToken, payload) {
  const session = requireManagerSession_(sessionToken);
  const mode = normalizeLeaderboardMode_(payload.mode);
  const day = Number(payload.day);
  if (!mode) return { ok: false, error: 'Choose a valid game mode.' };
  if (!Number.isInteger(day) || day < 1 || day > 99) {
    return { ok: false, error: 'Choose a valid tournament day.' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureLeaderboardSheets_();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const daysSheet = ss.getSheetByName(SHEET_NAMES.LB_DAYS);
    const matchesSheet = ss.getSheetByName(SHEET_NAMES.LB_MATCHES);
    const resultsSheet = ss.getSheetByName(SHEET_NAMES.LB_RESULTS);
    const dayRows = daysSheet.getDataRange().getValues();
    const dayExists = dayRows.some(function (row, index) {
      return index > 0 &&
        normalizeLeaderboardMode_(row[0]) === mode &&
        normalizeLeaderboardDay_(row[1]) === day;
    });
    if (!dayExists) return { ok: false, error: 'Day ' + day + ' does not exist.' };

    const matchRows = matchesSheet.getDataRange().getValues();
    const resultRows = resultsSheet.getDataRange().getValues();
    const deletedMatchIds = {};
    const deletedMatches = [];
    for (let i = 1; i < matchRows.length; i++) {
      const rowMode = normalizeLeaderboardMode_(matchRows[i][1]);
      const rowDay = normalizeLeaderboardDay_(matchRows[i][8]);
      if (rowMode === mode && rowDay === day) {
        const match = leaderboardMatchFromRow_(matchRows[i]);
        deletedMatchIds[match.matchId] = true;
        deletedMatches.push(match);
      }
    }

    const resultsByMatch = {};
    for (let i = 1; i < resultRows.length; i++) {
      const matchId = String(resultRows[i][1] || '');
      if (deletedMatchIds[matchId]) {
        if (!resultsByMatch[matchId]) resultsByMatch[matchId] = [];
        resultsByMatch[matchId].push(leaderboardResultFromRow_(resultRows[i]));
      }
    }

    const keptMatches = [];
    const modeMatches = [];
    for (let i = 1; i < matchRows.length; i++) {
      const row = matchRows[i];
      const rowMode = normalizeLeaderboardMode_(row[1]);
      if (rowMode === mode && normalizeLeaderboardDay_(row[8]) === day) continue;
      if (rowMode === mode) {
        const nextRow = row.slice(0, 9);
        if (normalizeLeaderboardDay_(nextRow[8]) > day) {
          nextRow[8] = normalizeLeaderboardDay_(nextRow[8]) - 1;
          nextRow[6] = new Date().toISOString();
          nextRow[7] = session.email;
        }
        modeMatches.push(nextRow);
      } else {
        keptMatches.push(row);
      }
    }
    modeMatches.sort(function (a, b) { return Number(a[2]) - Number(b[2]); });
    modeMatches.forEach(function (row, index) { row[2] = index + 1; });
    writeSheetRows_(
      matchesSheet,
      keptMatches.concat(modeMatches),
      HEADERS[SHEET_NAMES.LB_MATCHES].length
    );

    const keptResults = [];
    for (let i = 1; i < resultRows.length; i++) {
      if (!deletedMatchIds[String(resultRows[i][1] || '')]) keptResults.push(resultRows[i]);
    }
    writeSheetRows_(
      resultsSheet,
      keptResults,
      HEADERS[SHEET_NAMES.LB_RESULTS].length
    );

    const now = new Date().toISOString();
    const keptDays = [];
    for (let i = 1; i < dayRows.length; i++) {
      const row = dayRows[i];
      if (String(row[0] || '') === '__SYSTEM__') {
        keptDays.push(row);
        continue;
      }
      const rowMode = normalizeLeaderboardMode_(row[0]);
      if (rowMode !== mode) {
        keptDays.push(row);
        continue;
      }
      const rowDay = normalizeLeaderboardDay_(row[1]);
      if (rowDay === day) continue;
      if (rowDay > day) {
        keptDays.push([rowMode, rowDay - 1, row[2], now, session.email]);
      } else {
        keptDays.push(row);
      }
    }
    keptDays.sort(function (a, b) {
      const aMode = normalizeLeaderboardMode_(a[0]);
      const bMode = normalizeLeaderboardMode_(b[0]);
      if (!aMode || !bMode) return aMode ? -1 : bMode ? 1 : 0;
      if (aMode !== bMode) return LEADERBOARD_MODES.indexOf(aMode) - LEADERBOARD_MODES.indexOf(bMode);
      return Number(a[1]) - Number(b[1]);
    });
    writeSheetRows_(daysSheet, keptDays, HEADERS[SHEET_NAMES.LB_DAYS].length);

    deletedMatches.forEach(function (match) {
      if (match.status === 'PUBLISHED') {
        appendLeaderboardHistory_(
          session,
          mode,
          'MATCH',
          match.matchId,
          'DELETE_PUBLISHED_MATCH',
          { match: match, results: resultsByMatch[match.matchId] || [] },
          {}
        );
      }
    });
    appendLeaderboardHistory_(
      session,
      mode,
      'DAY',
      'DAY-' + day,
      'DELETE_DAY',
      { day: day, deletedMatchIds: Object.keys(deletedMatchIds) },
      {}
    );

    return {
      ok: true,
      data: {
        leaderboard: buildManagerLeaderboardPayload_(session),
        message: 'Day ' + day + ' and its matches were deleted. Later days were renumbered.',
      },
    };
  } finally {
    lock.releaseLock();
  }
}

function handleManagerSaveLeaderboardScoring_(sessionToken, payload) {
  const session = requireManagerSession_(sessionToken);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    ensureLeaderboardSheets_();
    const mode = normalizeLeaderboardMode_(payload.mode);
    if (!mode) return { ok: false, error: 'Select a valid mode before saving scoring.' };

    const placementPoints = normalizeLeaderboardPlacementPoints_(payload.placementPoints);
    if (!placementPoints) {
      return { ok: false, error: 'Placement points must be a list of non-negative numbers (1 to 64 places).' };
    }
    const killPoint = Number(payload.killPoint);
    const booyahBonus = Number(payload.booyahBonus);
    const penalty = Number(payload.penalty);
    if (!Number.isFinite(killPoint) || killPoint < 0 || killPoint > 1000) {
      return { ok: false, error: 'Kill point must be a number between 0 and 1000.' };
    }
    if (!Number.isFinite(booyahBonus) || booyahBonus < 0 || booyahBonus > 10000 || !Number.isFinite(penalty) || penalty < 0 || penalty > 10000) {
      return { ok: false, error: 'BOOYAH bonus and penalty must be non-negative numbers.' };
    }
    const tiebreakers = normalizeLeaderboardTiebreakers_(payload.tiebreakers);
    if (!tiebreakers) return { ok: false, error: 'Choose valid tie-break rules.' };

    const now = new Date().toISOString();
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAMES.LB_SCORING);
    const rows = sheet.getDataRange().getValues();
    let rowIndex = -1;
    let oldScoring = buildDefaultLeaderboardScoring_(mode);

    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]).toUpperCase() === mode) {
        rowIndex = i + 1;
        oldScoring = leaderboardScoringFromRow_(rows[i]);
        break;
      }
    }

    const nextScoring = {
      mode: mode,
      placementPoints: placementPoints,
      killPoint: Math.round(killPoint * 100) / 100,
      booyahBonus: Math.round(booyahBonus * 100) / 100,
      penalty: Math.round(penalty * 100) / 100,
      tiebreakers: tiebreakers,
      updatedTime: now,
      updatedBy: session.email,
    };

    const oldSignature = JSON.stringify([
      oldScoring.placementPoints, oldScoring.killPoint, oldScoring.booyahBonus,
      oldScoring.penalty, oldScoring.tiebreakers,
    ]);
    const newSignature = JSON.stringify([
      nextScoring.placementPoints, nextScoring.killPoint, nextScoring.booyahBonus,
      nextScoring.penalty, nextScoring.tiebreakers,
    ]);
    if (oldSignature === newSignature) {
      return {
        ok: true,
        data: { leaderboard: buildManagerLeaderboardPayload_(session), message: 'Scoring is already up to date.' },
      };
    }

    const row = [
      mode,
      JSON.stringify(nextScoring.placementPoints),
      nextScoring.killPoint,
      nextScoring.booyahBonus,
      nextScoring.penalty,
      JSON.stringify(nextScoring.tiebreakers),
      now,
      session.email,
    ];
    if (rowIndex === -1) {
      sheet.appendRow(row);
    } else {
      sheet.getRange(rowIndex, 1, 1, row.length).setValues([row]);
    }

    appendLeaderboardHistory_(
      session,
      mode,
      'SCORING',
      mode,
      'UPDATE_SCORING',
      { scoring: oldScoring },
      { scoring: nextScoring }
    );

    return {
      ok: true,
      data: {
        leaderboard: buildManagerLeaderboardPayload_(session),
        message: 'Scoring rules saved. Standings recalculated.',
      },
    };
  } finally {
    lock.releaseLock();
  }
}

function handleManagerAddLeaderboardEntry_(sessionToken, payload) {
  const session = requireManagerSession_(sessionToken);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    ensureLeaderboardSheets_();
    const mode = normalizeLeaderboardMode_(payload.mode);
    if (!mode) return { ok: false, error: 'Select a valid mode before adding an entry.' };

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const entriesSheet = ss.getSheetByName(SHEET_NAMES.LB_ENTRIES);
    const entriesRows = entriesSheet.getDataRange().getValues();
    const now = new Date().toISOString();
    const registrationId = String(payload.registrationId || '').trim();
    let entryName = '';
    let players = [];
    let isManual = false;

    if (registrationId) {
      for (let i = 1; i < entriesRows.length; i++) {
        if (String(entriesRows[i][2]) === registrationId) {
          return { ok: false, error: 'This team is already in the leaderboard entry list.' };
        }
      }
      const team = findApprovedLeaderboardTeam_(mode, registrationId);
      if (!team) {
        return { ok: false, error: 'Only approved teams from the selected mode can be added.' };
      }
      entryName = team.entryName;
      players = team.players.slice(0, LEADERBOARD_PLAYER_COUNT[mode]);
      if (players.length !== LEADERBOARD_PLAYER_COUNT[mode]) {
        return { ok: false, error: 'This team does not have the required number of starting players.' };
      }
    } else {
      isManual = true;
      entryName = sanitizeText_(payload.name, 60);
      if (entryName.length < 2) {
        return { ok: false, error: 'Manual entry name must be at least 2 characters.' };
      }
      const required = LEADERBOARD_PLAYER_COUNT[mode];
      if (Array.isArray(payload.players) && payload.players.length > 0) {
        if (payload.players.length !== required) {
          return { ok: false, error: mode + ' requires exactly ' + required + ' player name(s).' };
        }
        players = payload.players.map(function (name) { return sanitizeText_(name, 40); });
        if (players.some(function (name) { return !name; })) {
          return { ok: false, error: 'Every player needs a name.' };
        }
      } else {
        players = required === 1
          ? [entryName]
          : Array.from({ length: required }, function (_, index) { return entryName + ' ' + (index + 1); });
      }
    }

    for (let i = 1; i < entriesRows.length; i++) {
      if (
        String(entriesRows[i][1]).toUpperCase() === mode &&
        String(entriesRows[i][3]).trim().toLowerCase() === entryName.trim().toLowerCase()
      ) {
        return { ok: false, error: 'An entry with this name already exists in ' + mode + '.' };
      }
    }

    const entryId = 'LBE-' + generateRandomHex_(5).toUpperCase();
    entriesSheet.appendRow([
      entryId, mode, registrationId, entryName, JSON.stringify(players),
      isManual ? 'TRUE' : 'FALSE', 'TRUE', now, now,
    ]);
    const entry = {
      entryId: entryId,
      mode: mode,
      registrationId: registrationId,
      entryName: entryName,
      players: players,
      isManual: isManual,
      active: true,
      createdTime: now,
      updatedTime: now,
    };

    return {
      ok: true,
      data: {
        leaderboard: buildManagerLeaderboardPayload_(session),
        entry: entry,
        message: 'Entry added to ' + mode + '.',
      },
    };
  } finally {
    lock.releaseLock();
  }
}

function handleManagerRemoveLeaderboardEntry_(sessionToken, payload) {
  const session = requireManagerSession_(sessionToken);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    ensureLeaderboardSheets_();
    const entryId = String(payload.entryId || '').trim();
    if (!entryId) return { ok: false, error: 'Entry is required.' };

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const entriesSheet = ss.getSheetByName(SHEET_NAMES.LB_ENTRIES);
    const entriesRows = entriesSheet.getDataRange().getValues();
    let targetEntry = null;
    const keptEntries = [];

    for (let i = 1; i < entriesRows.length; i++) {
      if (String(entriesRows[i][0]) === entryId) {
        targetEntry = leaderboardEntryFromRow_(entriesRows[i]);
      } else {
        keptEntries.push(entriesRows[i]);
      }
    }
    if (!targetEntry) return { ok: false, error: 'Entry not found.' };

    const resultRows = ss.getSheetByName(SHEET_NAMES.LB_RESULTS).getDataRange().getValues();
    for (let i = 1; i < resultRows.length; i++) {
      if (String(resultRows[i][3]) === entryId) {
        return { ok: false, error: 'Remove this entry from its match results before deleting it from the roster.' };
      }
    }

    writeSheetRows_(entriesSheet, keptEntries, HEADERS[SHEET_NAMES.LB_ENTRIES].length);
    return {
      ok: true,
      data: {
        leaderboard: buildManagerLeaderboardPayload_(session),
        message: 'Entry removed from the ' + targetEntry.mode + ' roster.',
      },
    };
  } finally {
    lock.releaseLock();
  }
}

/* ------------------------------ helpers ---------------------------------- */

function ensureLeaderboardSheets_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const names = [
    SHEET_NAMES.LB_ENTRIES,
    SHEET_NAMES.LB_MATCHES,
    SHEET_NAMES.LB_RESULTS,
    SHEET_NAMES.LB_SCORING,
    SHEET_NAMES.LB_HISTORY,
    SHEET_NAMES.LB_DAYS,
  ];
  names.forEach(function (name) {
    let sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
    }
    const headers = HEADERS[name];
    const headerRange = sheet.getRange(1, 1, 1, headers.length);
    const existing = headerRange.getValues()[0];
    if (existing.join('') === '') {
      headerRange.setValues([headers]);
      headerRange.setFontWeight('bold');
      sheet.setFrozenRows(1);
    } else if (
      name === SHEET_NAMES.LB_MATCHES &&
      String(existing[headers.length - 1] || '').toLowerCase() !== 'day'
    ) {
      // Migrate existing LB_Matches sheets: append the day column and default
      // every existing match to Day 1 without touching the other columns.
      headerRange.setValues([headers]);
      const lastRow = sheet.getLastRow();
      if (lastRow > 1) {
        const dayRange = sheet.getRange(2, headers.length, lastRow - 1, 1);
        const dayValues = dayRange.getValues().map(function (row) {
          return [normalizeLeaderboardDay_(row[0])];
        });
        dayRange.setValues(dayValues);
      }
    }
  });
  seedLeaderboardDefaults_();
}

function readLeaderboardData_(includeDrafts) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const modes = {};
  LEADERBOARD_MODES.forEach(function (mode) {
    modes[mode] = {
      mode: mode,
      entries: [],
      matches: [],
      results: [],
      scoring: buildDefaultLeaderboardScoring_(mode),
    };
  });

  const scoringSheet = ss.getSheetByName(SHEET_NAMES.LB_SCORING);
  if (scoringSheet) {
    const rows = scoringSheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      const mode = normalizeLeaderboardMode_(rows[i][0]);
      if (mode) modes[mode].scoring = leaderboardScoringFromRow_(rows[i]);
    }
  }

  const entriesSheet = ss.getSheetByName(SHEET_NAMES.LB_ENTRIES);
  if (entriesSheet) {
    const rows = entriesSheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      const mode = normalizeLeaderboardMode_(rows[i][1]);
      if (mode) modes[mode].entries.push(leaderboardEntryFromRow_(rows[i]));
    }
  }

  const visibleMatchIds = {};
  const matchesSheet = ss.getSheetByName(SHEET_NAMES.LB_MATCHES);
  if (matchesSheet) {
    const rows = matchesSheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      const mode = normalizeLeaderboardMode_(rows[i][1]);
      if (!mode) continue;
      const match = leaderboardMatchFromRow_(rows[i]);
      if (!includeDrafts && match.status !== 'PUBLISHED') continue;
      modes[mode].matches.push(match);
      visibleMatchIds[match.matchId] = true;
    }
  }

  const resultsSheet = ss.getSheetByName(SHEET_NAMES.LB_RESULTS);
  if (resultsSheet) {
    const rows = resultsSheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      const mode = normalizeLeaderboardMode_(rows[i][2]);
      const matchId = String(rows[i][1]);
      if (!mode || !visibleMatchIds[matchId]) continue;
      modes[mode].results.push(leaderboardResultFromRow_(rows[i]));
    }
  }

  return { modes: modes };
}

function buildManagerLeaderboardPayload_(session) {
  const cfg = getConfigMap_();
  const data = readLeaderboardData_(true);
  return {
    manager: { email: session.email, role: session.role },
    tournamentName: cfg.tournament_name || 'Baliadangi BOOYAH Cup R1',
    organizerName: cfg.organizer_name || 'Baliadangi BOOYAH Community',
    modes: data.modes,
    daysByMode: readLeaderboardDaysByMode_(),
    availableTeams: getAvailableLeaderboardTeams_(data.modes),
    history: readLeaderboardHistory_(),
  };
}

function readLeaderboardDaysByMode_() {
  const daysByMode = { SOLO: [], DUO: [], SQUAD: [] };
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAMES.LB_DAYS);
  if (!sheet) return daysByMode;

  const seen = {};
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    const mode = normalizeLeaderboardMode_(rows[i][0]);
    if (!mode) continue;
    const day = normalizeLeaderboardDay_(rows[i][1]);
    if (!seen[mode + ':' + day]) {
      daysByMode[mode].push(day);
      seen[mode + ':' + day] = true;
    }
  }
  LEADERBOARD_MODES.forEach(function (mode) {
    daysByMode[mode].sort(function (a, b) { return a - b; });
  });
  return daysByMode;
}

function getApprovedLeaderboardTeams_() {
  const teams = { SOLO: [], DUO: [], SQUAD: [] };
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const regSheet = ss.getSheetByName(SHEET_NAMES.REGISTRATIONS);
  const paySheet = ss.getSheetByName(SHEET_NAMES.PAYMENTS);
  if (!regSheet || !paySheet) return teams;

  const regRows = regSheet.getDataRange().getValues();
  const payRows = paySheet.getDataRange().getValues();
  const approvedPayments = {};
  for (let i = 1; i < payRows.length; i++) {
    if (String(payRows[i][6]).toUpperCase() === 'APPROVED') {
      approvedPayments[String(payRows[i][1])] = true;
    }
  }

  for (let i = 1; i < regRows.length; i++) {
    const mode = normalizeLeaderboardMode_(regRows[i][2]);
    if (!mode) continue;
    const registrationId = String(regRows[i][0]);
    if (String(regRows[i][9]).toUpperCase() !== 'APPROVED' || !approvedPayments[registrationId]) continue;

    const parsedPlayers = safeJsonParse_(regRows[i][6], []);
    const players = Array.isArray(parsedPlayers)
      ? parsedPlayers.map(function (player) { return sanitizeText_(player && player.name, 40); }).filter(Boolean)
      : [];
    const required = LEADERBOARD_PLAYER_COUNT[mode];
    if (players.length < required) continue;

    teams[mode].push({
      registrationId: registrationId,
      entryName: sanitizeText_(regRows[i][3], 60) || players[0],
      players: players.slice(0, required),
      leaderName: sanitizeText_(regRows[i][4], 40),
    });
  }
  return teams;
}

function getAvailableLeaderboardTeams_(modeData) {
  const approved = getApprovedLeaderboardTeams_();
  const available = { SOLO: [], DUO: [], SQUAD: [] };
  LEADERBOARD_MODES.forEach(function (mode) {
    const existing = {};
    modeData[mode].entries.forEach(function (entry) {
      if (entry.registrationId) existing[entry.registrationId] = true;
    });
    available[mode] = approved[mode].filter(function (team) {
      return !existing[team.registrationId];
    });
  });
  return available;
}

function findApprovedLeaderboardTeam_(mode, registrationId) {
  const teams = getApprovedLeaderboardTeams_();
  for (let i = 0; i < teams[mode].length; i++) {
    if (teams[mode][i].registrationId === registrationId) return teams[mode][i];
  }
  return null;
}

function readLeaderboardHistory_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAMES.LB_HISTORY);
  if (!sheet) return [];
  const rows = sheet.getDataRange().getValues();
  const history = [];
  for (let i = Math.max(1, rows.length - 60); i < rows.length; i++) {
    const mode = normalizeLeaderboardMode_(rows[i][1]);
    if (!mode) continue;
    history.push({
      historyId: String(rows[i][0] || ''),
      mode: mode,
      entityType: String(rows[i][2] || ''),
      entityId: String(rows[i][3] || ''),
      action: String(rows[i][4] || ''),
      manager: String(rows[i][5] || ''),
      oldValues: String(rows[i][6] || '{}'),
      newValues: String(rows[i][7] || '{}'),
      timestamp: String(rows[i][8] || ''),
    });
  }
  return history.reverse();
}

function normalizeLeaderboardMode_(value) {
  const mode = String(value || '').trim().toUpperCase();
  return LEADERBOARD_MODES.indexOf(mode) !== -1 ? mode : '';
}

function normalizeLeaderboardMap_(value) {
  const wanted = String(value || '').trim().toLowerCase();
  for (let i = 0; i < LEADERBOARD_MAPS.length; i++) {
    if (LEADERBOARD_MAPS[i].toLowerCase() === wanted) return LEADERBOARD_MAPS[i];
  }
  return '';
}

function normalizeLeaderboardDay_(value) {
  const day = Math.floor(Number(value) || 1);
  if (day < 1) return 1;
  return day > 99 ? 99 : day;
}

function normalizeLeaderboardPlacementPoints_(raw) {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 64) return null;
  const points = [];
  for (let i = 0; i < raw.length; i++) {
    const value = Number(raw[i]);
    if (!Number.isFinite(value) || value < 0 || value > 10000) return null;
    points.push(Math.round(value * 100) / 100);
  }
  return points;
}

function normalizeLeaderboardTiebreakers_(raw) {
  let values = raw;
  if (typeof raw === 'string') {
    try { values = JSON.parse(raw); } catch (err) { return null; }
  }
  if (!Array.isArray(values)) values = LEADERBOARD_DEFAULT_TIEBREAKERS;
  const result = [];
  values.forEach(function (value) {
    const key = String(value || '').trim().toUpperCase();
    // Total points are always the primary sort, so POINTS is not a tie-break rule.
    if ((key === 'KILLS' || key === 'BOOYAH') && result.indexOf(key) === -1) {
      result.push(key);
    }
  });
  LEADERBOARD_DEFAULT_TIEBREAKERS.forEach(function (key) {
    if (result.indexOf(key) === -1) result.push(key);
  });
  return result;
}

function normalizeLeaderboardResultInputs_(mode, rawResults) {
  if (!Array.isArray(rawResults)) throw userError_('Results must be a list.');
  if (rawResults.length > 100) throw userError_('A match cannot contain more than 100 result rows.');

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const entriesSheet = ss.getSheetByName(SHEET_NAMES.LB_ENTRIES);
  const entryRows = entriesSheet ? entriesSheet.getDataRange().getValues() : [];
  const entryMap = {};
  for (let i = 1; i < entryRows.length; i++) {
    if (normalizeLeaderboardMode_(entryRows[i][1]) === mode) {
      entryMap[String(entryRows[i][0])] = true;
    }
  }

  const seen = {};
  return rawResults.map(function (item) {
    if (!item || typeof item !== 'object') throw userError_('Each result row must be an object.');
    const entryId = String(item.entryId || '').trim();
    if (!entryId || !entryMap[entryId]) throw userError_('One of the selected entries is not in the ' + mode + ' roster.');
    if (seen[entryId]) throw userError_('The same entry cannot appear twice in one match.');
    seen[entryId] = true;

    const placement = Number(item.placement);
    if (!Number.isInteger(placement) || placement < 1 || placement > 100) {
      throw userError_('Placement must be a whole number between 1 and 100.');
    }

    const required = LEADERBOARD_PLAYER_COUNT[mode];
    if (!Array.isArray(item.kills) || item.kills.length !== required) {
      throw userError_(mode + ' requires exactly ' + required + ' kill value(s) per entry.');
    }
    const kills = item.kills.map(function (value) {
      const killsValue = Number(value);
      if (!Number.isInteger(killsValue) || killsValue < 0 || killsValue > 999) {
        throw userError_('Kills must be whole numbers between 0 and 999.');
      }
      return killsValue;
    });

    return { entryId: entryId, placement: placement, kills: kills };
  });
}

function writeLeaderboardResults_(matchId, mode, cleanedResults, now) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAMES.LB_RESULTS);
  const rows = sheet.getDataRange().getValues();
  const oldResults = [];
  const oldByEntry = {};
  const keptRows = [];
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][1]) === matchId) {
      const result = leaderboardResultFromRow_(rows[i]);
      oldResults.push(result);
      oldByEntry[result.entryId] = result;
    } else {
      keptRows.push(rows[i]);
    }
  }

  const newRows = cleanedResults.map(function (result) {
    const old = oldByEntry[result.entryId];
    return [
      old ? old.resultId : 'LBR-' + generateRandomHex_(5).toUpperCase(),
      matchId,
      mode,
      result.entryId,
      result.placement,
      JSON.stringify(result.kills),
      old ? old.createdTime : now,
      now,
    ];
  });

  const signature = function (items) {
    return JSON.stringify(
      items
        .map(function (item) { return [item.entryId, item.placement, item.kills]; })
        .sort(function (a, b) { return String(a[0]).localeCompare(String(b[0])); })
    );
  };
  const changed = signature(oldResults) !== signature(cleanedResults);

  writeSheetRows_(sheet, keptRows.concat(newRows), HEADERS[SHEET_NAMES.LB_RESULTS].length);

  const newResults = cleanedResults.map(function (result) {
    const old = oldByEntry[result.entryId];
    return {
      resultId: old ? old.resultId : '',
      matchId: matchId,
      mode: mode,
      entryId: result.entryId,
      placement: result.placement,
      kills: result.kills,
      createdTime: old ? old.createdTime : now,
      updatedTime: now,
    };
  });
  return { oldResults: oldResults, newResults: newResults, changed: changed };
}

function writeSheetRows_(sheet, rows, width) {
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, width).clearContent();
  }
  if (rows.length) {
    sheet.getRange(2, 1, rows.length, width).setValues(rows);
  }
}

function appendLeaderboardHistory_(session, mode, entityType, entityId, action, oldValues, newValues) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAMES.LB_HISTORY);
  if (!sheet) return;
  let oldJson = JSON.stringify(oldValues || {});
  let newJson = JSON.stringify(newValues || {});
  if (oldJson.length > 45000) oldJson = oldJson.slice(0, 45000);
  if (newJson.length > 45000) newJson = newJson.slice(0, 45000);
  sheet.appendRow([
    'LBH-' + generateRandomHex_(6).toUpperCase(),
    mode,
    entityType,
    entityId,
    action,
    session.email,
    oldJson,
    newJson,
    new Date().toISOString(),
  ]);
}

function buildDefaultLeaderboardScoring_(mode) {
  return {
    mode: mode,
    placementPoints: LEADERBOARD_DEFAULT_PLACEMENT_POINTS.slice(),
    killPoint: 1,
    booyahBonus: 0,
    penalty: 0,
    tiebreakers: LEADERBOARD_DEFAULT_TIEBREAKERS.slice(),
    updatedTime: '',
    updatedBy: '',
  };
}

function leaderboardScoringFromRow_(row) {
  const mode = normalizeLeaderboardMode_(row[0]) || 'SOLO';
  const fallback = buildDefaultLeaderboardScoring_(mode);
  let placementPoints = fallback.placementPoints;
  try {
    const parsed = JSON.parse(String(row[1] || '[]'));
    if (Array.isArray(parsed) && parsed.length) {
      placementPoints = parsed.map(function (value) {
        const number = Number(value);
        return Number.isFinite(number) && number >= 0 ? number : 0;
      });
    }
  } catch (err) { /* use defaults */ }
  const tiebreakers = normalizeLeaderboardTiebreakers_(row[5]);
  return {
    mode: mode,
    placementPoints: placementPoints,
    killPoint: Number.isFinite(Number(row[2])) ? Number(row[2]) : 1,
    booyahBonus: Number.isFinite(Number(row[3])) ? Number(row[3]) : 0,
    penalty: Number.isFinite(Number(row[4])) ? Number(row[4]) : 0,
    tiebreakers: tiebreakers || fallback.tiebreakers,
    updatedTime: String(row[6] || ''),
    updatedBy: String(row[7] || ''),
  };
}

function leaderboardEntryFromRow_(row) {
  const parsed = safeJsonParse_(row[4], []);
  return {
    entryId: String(row[0] || ''),
    mode: normalizeLeaderboardMode_(row[1]) || 'SOLO',
    registrationId: String(row[2] || ''),
    entryName: String(row[3] || ''),
    players: Array.isArray(parsed) ? parsed.map(function (name) { return String(name || ''); }) : [],
    isManual: String(row[5]).toUpperCase() === 'TRUE',
    active: String(row[6]).toUpperCase() === 'TRUE',
    createdTime: String(row[7] || ''),
    updatedTime: String(row[8] || ''),
  };
}

function leaderboardMatchFromRow_(row) {
  if (!row) return null;
  return {
    matchId: String(row[0] || ''),
    mode: normalizeLeaderboardMode_(row[1]) || 'SOLO',
    matchNumber: Number(row[2]) || 1,
    mapName: normalizeLeaderboardMap_(row[3]) || 'Bermuda',
    status: String(row[4]).toUpperCase() === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT',
    createdTime: String(row[5] || ''),
    updatedTime: String(row[6] || ''),
    updatedBy: String(row[7] || ''),
    day: normalizeLeaderboardDay_(row[8]),
  };
}

function leaderboardResultFromRow_(row) {
  const parsed = safeJsonParse_(row[5], []);
  return {
    resultId: String(row[0] || ''),
    matchId: String(row[1] || ''),
    mode: normalizeLeaderboardMode_(row[2]) || 'SOLO',
    entryId: String(row[3] || ''),
    placement: Number(row[4]) || 0,
    kills: Array.isArray(parsed) ? parsed.map(function (value) { return Number(value) || 0; }) : [],
    createdTime: String(row[6] || ''),
    updatedTime: String(row[7] || ''),
  };
}

function verifyTeamCredentials_(rawCode, rawPhone) {
  const code = normalizeTeamCode_(rawCode);
  const phone = normalizeBdPhone_(rawPhone);
  if (!code || !phone) return null;

  const targetHash = sha256Hex_(code);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const regRows = ss.getSheetByName(SHEET_NAMES.REGISTRATIONS).getDataRange().getValues();
  const payRows = ss.getSheetByName(SHEET_NAMES.PAYMENTS).getDataRange().getValues();

  let matchedReg = null;
  for (let i = 1; i < regRows.length; i++) {
    const storedPhone = normalizeBdPhone_(regRows[i][5]);
    if (constantTimeEqual_(String(regRows[i][1]).trim().toLowerCase(), targetHash) && storedPhone === phone) {
      matchedReg = {
        registrationId: regRows[i][0],
        mode: regRows[i][2],
        teamName: regRows[i][3],
        leaderName: regRows[i][4],
        leaderPhone: phone,
        players: safeJsonParse_(regRows[i][6], []),
        subName: regRows[i][7],
        subUid: regRows[i][8],
        status: regRows[i][9],
        createdTime: regRows[i][10],
      };
      break;
    }
  }

  if (!matchedReg) return null;

  let matchedPay = {
    status: 'PENDING',
    paymentId: '',
    method: '',
    senderPhone: '',
    transactionId: '',
    amount: 0,
    rejectionReason: '',
  };
  for (let j = 1; j < payRows.length; j++) {
    if (payRows[j][1] === matchedReg.registrationId) {
      matchedPay = {
        paymentId: payRows[j][0],
        method: payRows[j][2],
        senderPhone: normalizeBdPhone_(payRows[j][3]) || String(payRows[j][3] ?? ''),
        transactionId: payRows[j][4],
        amount: payRows[j][5],
        status: payRows[j][6],
        rejectionReason: payRows[j][10],
      };
      break;
    }
  }

  return { reg: matchedReg, payment: matchedPay };
}

function requireManagerSession_(token) {
  if (!token) throw userError_('Authentication required.');
  const raw = CacheService.getScriptCache().get('SESSION_' + token);
  if (!raw) throw userError_('Session expired or invalid. Please log in again.');
  const session = JSON.parse(raw);
  if (Date.now() > session.expiresAt) {
    CacheService.getScriptCache().remove('SESSION_' + token);
    throw userError_('Session expired.');
  }
  return session;
}

function userError_(message) {
  const err = new Error(message);
  err.isUserFacing = true;
  return err;
}

function getConfigMap_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const rows = ss.getSheetByName(SHEET_NAMES.CONFIG).getDataRange().getValues();
  const map = {};
  for (let i = 1; i < rows.length; i++) {
    if (rows[i][0]) map[String(rows[i][0]).trim()] = String(rows[i][1] ?? '');
  }
  map.bkash_number = normalizeWalletNumber_(map.bkash_number || '');
  map.nagad_number = normalizeWalletNumber_(map.nagad_number || '');
  if (!map.daily_registration_limit_solo) map.daily_registration_limit_solo = '24';
  if (!map.daily_registration_limit_duo) map.daily_registration_limit_duo = '24';
  if (!map.daily_registration_limit_squad) map.daily_registration_limit_squad = '24';
  return map;
}

function defaultTimelineEvents_(matchStartIso) {
  let matchMs = Date.parse(matchStartIso || '');
  if (isNaN(matchMs)) matchMs = Date.now() + 7 * 24 * 60 * 60 * 1000;
  const now = new Date().toISOString();
  const defaults = [
    ['Registration Opens', 'Team registration becomes available.', -14 * 24, 'registration'],
    ['Registration Closes', 'Complete your team registration before this deadline.', -24, 'registration'],
    ['Payment Verification Deadline', 'Submit your payment details for organizer verification.', -12, 'payment'],
    ['Team Roster and Sub Player Lock', 'Finalize your roster and substitute player.', -6, 'team'],
    ['Room ID & Password Release', 'Approved teams can check their room credentials.', -0.25, 'team'],
    ['Check-in / Join Room Before Match', 'Join the room and complete check-in.', -1 / 6, 'match'],
    ['Match Day: Tournament Starts', 'The tournament battle begins.', 0, 'match'],
    ['Final Match: Tournament Ends', 'The final match concludes.', 2, 'match'],
    ['Results & Winners Announced', 'Final standings and winners are published.', 3, 'results'],
    ['Prize Payout', 'Tournament prizes are paid to the winners.', 24, 'results'],
  ];
  return defaults.map((item, index) => ({
    id: index === 6 ? 'bbc-match-start' : `bbc-timeline-${index + 1}`,
    title: item[0], description: item[1],
    startAt: new Date(matchMs + Number(item[2]) * 60 * 60 * 1000 + 6 * 60 * 60 * 1000).toISOString().replace(/\.\d{3}Z$/, '+06:00'),
    endAt: '', category: item[3], statusMode: 'auto', manualStatus: 'upcoming',
    isVisible: true, sortOrder: index + 1, createdAt: now, updatedAt: now,
  }));
}

function normalizeTimelineEvents_(raw, strict) {
  let events;
  try { events = Array.isArray(raw) ? raw : JSON.parse(String(raw || '[]')); }
  catch (e) { if (strict) throw userError_('Timeline events must be valid JSON.'); return []; }
  if (!Array.isArray(events) || events.length > 100) {
    if (strict) throw userError_('Timeline supports up to 100 events.');
    return [];
  }
  const categories = ['registration', 'payment', 'team', 'match', 'results', 'other'];
  const statuses = ['done', 'live', 'upcoming', 'cancelled'];
  const now = new Date().toISOString();
  const normalized = [];
  events.forEach((event, index) => {
    const invalid = (message) => { if (strict) throw userError_(message); };
    if (!event || typeof event !== 'object') { invalid('Each timeline event must be an object.'); return; }
    const title = sanitizeText_(event.title, 100);
    const startAt = String(event.startAt || '').trim();
    const endAt = String(event.endAt || '').trim();
    if (!title) { invalid('Every timeline event needs a title.'); return; }
    if (!startAt || !Number.isFinite(Date.parse(startAt))) { invalid('Every timeline event needs a valid start date and time.'); return; }
    if (endAt && (!Number.isFinite(Date.parse(endAt)) || Date.parse(endAt) <= Date.parse(startAt))) {
      invalid('An event end time must be after its start time.'); return;
    }
    const category = String(event.category || 'other').toLowerCase();
    const statusMode = String(event.statusMode || 'auto').toLowerCase();
    const manualStatus = String(event.manualStatus || 'upcoming').toLowerCase();
    if (!categories.includes(category) || !['auto', 'manual'].includes(statusMode) || !statuses.includes(manualStatus)) {
      invalid('Timeline category or status is invalid.'); return;
    }
    const toDhakaIso = (value) => new Date(Date.parse(value) + 6 * 60 * 60 * 1000).toISOString().replace(/\.\d{3}Z$/, '+06:00');
    normalized.push({
      id: sanitizeText_(event.id, 64) || Utilities.getUuid(), title,
      description: sanitizeText_(event.description, 180),
      startAt: toDhakaIso(startAt), endAt: endAt ? toDhakaIso(endAt) : '', category,
      statusMode, manualStatus, isVisible: event.isVisible !== false,
      sortOrder: Number.isFinite(Number(event.sortOrder)) ? Number(event.sortOrder) : index + 1,
      createdAt: String(event.createdAt || now), updatedAt: now,
    });
  });
  return normalized;
}

function getTimelineTournamentStart_(cfg) {
  const selectedId = String(cfg.tournament_start_event_id || '');
  const selected = normalizeTimelineEvents_(cfg.timeline_events).find((event) => event.id === selectedId);
  return selected ? selected.startAt : (cfg.tournament_start_iso || '');
}

function normalizeNewsPosts_(raw) {
  let posts;
  try { posts = JSON.parse(String(raw || '[]')); } catch (e) { throw userError_('News posts must be valid JSON.'); }
  if (!Array.isArray(posts) || posts.length > 100) throw userError_('News feed supports up to 100 posts.');
  const categories = ['Announcement', 'Result', 'Live'];
  return posts.map((post) => {
    if (!post || typeof post !== 'object') throw userError_('Each news post must be an object.');
    const url = String(post.url || '').trim();
    if (url.length > 2048) throw userError_('Post URLs cannot exceed 2048 characters.');
    if (!/^https?:\/\//i.test(url)) throw userError_('Post URLs must start with http:// or https://.');
    if (!/^https?:\/\/[a-z0-9.-]+(?::\d+)?(?:[/?#]|$)/i.test(url)) throw userError_('Enter a valid HTTP or HTTPS post URL.');
    const title = sanitizeText_(post.title, 120);
    if (!title) throw userError_('Every post needs a headline.');
    const image = String(post.image || '').trim();
    if (image.length > 2048) throw userError_('Automatically detected preview image URL cannot exceed 2048 characters.');
    if (image && !/^https:\/\//i.test(image) && !/^\/images\/[a-z0-9_./-]+$/i.test(image)) throw userError_('Preview image URL must use HTTPS or a local /images/ path.');
    ['publishAt', 'expireAt'].forEach((key) => { if (post[key] && !Number.isFinite(Date.parse(post[key]))) throw userError_('Post dates must be valid date/time values.'); });
    const createdAt = String(post.createdAt || '');
    return {
      id: sanitizeText_(post.id, 64) || Utilities.getUuid(),
      title,
      titleBn: sanitizeText_(post.titleBn, 120),
      description: sanitizeText_(post.description, 140),
      descriptionBn: sanitizeText_(post.descriptionBn, 140),
      url,
      image,
      category: categories.includes(post.category) ? post.category : 'Announcement',
      pinned: post.pinned === true,
      isNew: post.isNew === true,
      hidden: post.hidden === true,
      publishAt: String(post.publishAt || ''),
      expireAt: String(post.expireAt || ''),
      createdAt: Number.isFinite(Date.parse(createdAt)) ? createdAt : new Date().toISOString(),
    };
  });
}

function getVisibleNewsPosts_(raw) {
  const now = Date.now();
  try {
    return normalizeNewsPosts_(raw || '[]').filter((post) =>
      !post.hidden && (!post.publishAt || Date.parse(post.publishAt) <= now) && (!post.expireAt || Date.parse(post.expireAt) > now)
    );
  } catch (e) {
    Logger.log('Could not parse news_posts config: ' + e);
    return [];
  }
}

function isAllowedNewsImageUrl_(rawUrl, sourcePage) {
  const match = String(rawUrl || '').trim().match(/^https:\/\/([^/?#]+)(?:[/?#]|$)/i);
  if (!match || match[1].includes('@')) return false;
  const authority = match[1].toLowerCase();
  if (authority.includes(':') && !authority.endsWith(':443')) return false;
  const host = authority.replace(/:443$/, '').replace(/\.$/, '');
  const allowedImageDomains = ['fbcdn.net', 'fbsbx.com', 'facebook.com', 'cdninstagram.com', 'ytimg.com', 'googleusercontent.com'];
  const isAllowedImageHost = allowedImageDomains.some((domain) => host === domain || host.endsWith('.' + domain));
  if (sourcePage) return /(^|\.)facebook\.com$|(^|\.)fb\.com$/i.test(host);
  return isAllowedImageHost;
}

function removeUrlQueryParameter_(rawUrl, parameterName) {
  const match = String(rawUrl || '').match(/^([^?#]*)(?:\?([^#]*))?(#.*)?$/);
  if (!match) return String(rawUrl || '');
  const parameters = (match[2] || '').split('&').filter(function (parameter) {
    if (!parameter) return false;
    const rawName = parameter.split('=')[0];
    try { return decodeURIComponent(rawName.replace(/\+/g, ' ')).toLowerCase() !== parameterName.toLowerCase(); }
    catch (e) { return rawName.toLowerCase() !== parameterName.toLowerCase(); }
  });
  return match[1] + (parameters.length ? '?' + parameters.join('&') : '') + (match[3] || '');
}

function findFacebookOgImage_(sourceUrl) {
  let source = String(sourceUrl || '').trim();
  if (!isAllowedNewsImageUrl_(source, true)) return '';
  source = removeUrlQueryParameter_(source, 'app');
  const response = UrlFetchApp.fetch(source, {
    method: 'get',
    followRedirects: true,
    muteHttpExceptions: true,
    headers: {
      'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
      Accept: 'text/html',
    },
  });
  if (response.getResponseCode() < 200 || response.getResponseCode() >= 300) return '';
  const html = response.getContentText().slice(0, 1500000);
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  const candidates = [];
  for (let i = 0; i < tags.length; i++) {
    const tag = tags[i];
    const property = tag.match(/\b(?:property|name)\s*=\s*(["'])(.*?)\1/i);
    if (!property || !['og:image', 'og:image:secure_url', 'twitter:image'].includes(property[2].toLowerCase())) continue;
    const content = tag.match(/\bcontent\s*=\s*(["'])(.*?)\1/i);
    if (!content) continue;
    try {
      const imageUrl = content[2].replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").trim();
      if (isAllowedNewsImageUrl_(imageUrl, false)) candidates.push(imageUrl);
    } catch (e) { /* Try the next Open Graph image tag. */ }
  }
  candidates.sort(function (a, b) {
    const priority = function (value) {
      const host = value.match(/^https:\/\/([^/?#]+)/i);
      const hostname = host ? host[1].toLowerCase() : '';
      return /(^|\.)fbcdn\.net(?::443)?$/.test(hostname) ? 0 : /(^|\.)fbsbx\.com(?::443)?$/.test(hostname) ? 2 : 1;
    };
    return priority(a) - priority(b);
  });
  return candidates[0] || '';
}

function fetchNewsImageData_(rawImageUrl, previewDepth) {
  previewDepth = Number(previewDepth || 0);
  if (!isAllowedNewsImageUrl_(rawImageUrl, false)) return null;
  let imageUrl = String(rawImageUrl);
  const isFacebookLookaside = /^https:\/\/lookaside\.fbsbx\.com\/lookaside\/crawler\/media(?:[/?#]|$)/i.test(imageUrl);
  if (isFacebookLookaside && /[?&]media_id=/.test(imageUrl) && !/[?&]get_thumbnail=/.test(imageUrl)) {
    imageUrl += (imageUrl.includes('?') ? '&' : '?') + 'get_thumbnail=1';
  }
  const response = UrlFetchApp.fetch(imageUrl, {
    method: 'get',
    followRedirects: true,
    muteHttpExceptions: true,
    headers: {
      'User-Agent': isFacebookLookaside ? 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)' : 'Mozilla/5.0 (compatible; BBCNewsImage/1.0)',
      Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      ...(isFacebookLookaside ? { Referer: 'https://www.facebook.com/' } : {}),
    },
  });
  if (response.getResponseCode() < 200 || response.getResponseCode() >= 300) return null;
  const mimeType = String(response.getHeaders()['Content-Type'] || response.getBlob().getContentType() || '').split(';')[0].toLowerCase();
  if (!/^image\/(avif|gif|jpeg|png|webp)$/.test(mimeType)) {
    if (isFacebookLookaside && previewDepth < 1 && mimeType.indexOf('text/html') === 0) {
      const html = response.getContentText().slice(0, 1500000);
      const tags = html.match(/<meta\b[^>]*>/gi) || [];
      const candidates = [];
      for (let i = 0; i < tags.length; i++) {
        const tag = tags[i];
        const property = tag.match(/\b(?:property|name)\s*=\s*(["'])(.*?)\1/i);
        if (!property || !['og:image', 'og:image:secure_url', 'twitter:image'].includes(property[2].toLowerCase())) continue;
        const content = tag.match(/\bcontent\s*=\s*(["'])(.*?)\1/i);
        if (!content) continue;
        const candidate = content[2].replace(/&amp;/g, '&').trim();
        if (candidate !== imageUrl && isAllowedNewsImageUrl_(candidate, false)) candidates.push(candidate);
      }
      candidates.sort(function (a, b) {
        const score = function (value) { return /(^|\.)fbcdn\.net\//i.test(value) ? 0 : 1; };
        return score(a) - score(b);
      });
      if (candidates.length) return fetchNewsImageData_(candidates[0], previewDepth + 1);
    }
    return null;
  }
  const bytes = response.getContent();
  if (!bytes || bytes.length > 4 * 1024 * 1024) return null;
  return { mimeType: mimeType, base64: Utilities.base64Encode(bytes) };
}

function handlePublicGetNewsImage_(payload, clientIp) {
  checkRateLimit_('news_img_' + clientIp, 60, 60);
  const postId = sanitizeText_(payload.postId, 64);
  if (!postId) return { ok: false, error: 'News post not found.' };
  const cfg = getConfigMap_();
  const post = getVisibleNewsPosts_(cfg.news_posts).find((item) => item.id === postId);
  if (!post) return { ok: false, error: 'News post is not publicly available.' };

  let image = fetchNewsImageData_(post.image);
  if (!image) image = fetchNewsImageData_(post.url);
  if (!image) {
    const refreshedUrl = findFacebookOgImage_(post.url);
    if (refreshedUrl) image = fetchNewsImageData_(refreshedUrl);
  }
  if (!image) return { ok: false, error: 'Facebook did not provide a readable public image.' };
  return { ok: true, data: image };
}

function handlePublicGetNewsPreviewImage_(payload, clientIp) {
  checkRateLimit_('news_preview_img_' + clientIp, 30, 60);
  const imageUrl = String(payload.imageUrl || '').trim();
  const sourceUrl = String(payload.sourceUrl || '').trim();
  if (imageUrl.length > 4096 || sourceUrl.length > 2048) return { ok: false, error: 'Preview URL is too long.' };
  if (imageUrl && !isAllowedNewsImageUrl_(imageUrl, false)) return { ok: false, error: 'Preview image URL is not allowed.' };
  if (sourceUrl && !isAllowedNewsImageUrl_(sourceUrl, true)) return { ok: false, error: 'Facebook post URL is not allowed.' };

  let image = imageUrl ? fetchNewsImageData_(imageUrl) : null;
  if (!image && sourceUrl) {
    const refreshedUrl = findFacebookOgImage_(sourceUrl);
    if (refreshedUrl) image = fetchNewsImageData_(refreshedUrl);
  }
  if (!image) return { ok: false, error: 'Facebook did not provide a readable public image.' };
  return { ok: true, data: image };
}

function normalizeWalletNumber_(value) {
  const number = String(value ?? '').trim();
  const digits = number.replace(/[^\d]/g, '');
  if (/^8801[3-9]\d{8}$/.test(digits)) return '0' + digits.slice(3);
  return /^1[3-9]\d{8}$/.test(digits) ? '0' + digits : number;
}

function getSlotCounts_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const rows = ss.getSheetByName(SHEET_NAMES.REGISTRATIONS).getDataRange().getValues();
  const counts = { SOLO: 0, DUO: 0, SQUAD: 0 };
  for (let i = 1; i < rows.length; i++) {
    const mode = String(rows[i][2]).toUpperCase();
    const status = String(rows[i][9]).toUpperCase();
    if (status !== 'REJECTED' && Object.prototype.hasOwnProperty.call(counts, mode)) {
      counts[mode]++;
    }
  }
  return counts;
}

function positiveWholeNumber_(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : 0;
}

function dhakaDateKey_(value) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (isNaN(date.getTime())) return '';
  return Utilities.formatDate(date, 'Asia/Dhaka', 'yyyy-MM-dd');
}

function getDailyRegistrationCount_(mode) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const rows = ss.getSheetByName(SHEET_NAMES.REGISTRATIONS).getDataRange().getValues();
  const today = dhakaDateKey_(new Date());
  let count = 0;
  for (let i = 1; i < rows.length; i++) {
    const rowMode = String(rows[i][2] || '').trim().toUpperCase();
    const status = String(rows[i][9] || '').trim().toUpperCase();
    if (rowMode === mode && status !== 'REJECTED' && dhakaDateKey_(rows[i][10]) === today) count++;
  }
  return count;
}

function nextDhakaMidnightIso_() {
  const todayKey = dhakaDateKey_(new Date());
  const dateParts = String(todayKey).split('-').map(function(part) { return Number(part); });
  const nextDhakaMidnightUtcMs =
    Date.UTC(dateParts[0], dateParts[1] - 1, dateParts[2] + 1, 0, 0, 0) -
    (6 * 60 * 60 * 1000);
  return new Date(nextDhakaMidnightUtcMs).toISOString();
}

function getRoomRow_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const rows = ss.getSheetByName(SHEET_NAMES.ROOM).getDataRange().getValues();
  if (rows.length < 2) return { roomId: '', password: '', releaseTime: '' };
  return {
    roomId: String(rows[1][0] || ''),
    password: String(rows[1][1] || ''),
    releaseTime: String(rows[1][2] || ''),
    updateTime: String(rows[1][3] || ''),
    updater: String(rows[1][4] || ''),
  };
}

function appendLog_(manager, action, target, details) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.LOGS);
  const logId = 'LOG-' + generateRandomHex_(6).toUpperCase();
  sheet.appendRow([logId, manager, action, target, details, new Date().toISOString()]);
}

function checkRateLimit_(bucketKey, maxHits, windowSeconds) {
  const cache = CacheService.getScriptCache();
  const current = Number(cache.get(bucketKey) || '0');
  if (current >= maxHits) {
    throw userError_('Too many requests. Please wait a few minutes and try again.');
  }
  cache.put(bucketKey, String(current + 1), windowSeconds);
}

function normalizeBdPhone_(input) {
  const digits = String(input || '').replace(/[^\d]/g, '');
  if (/^01[3-9]\d{8}$/.test(digits)) return digits;
  if (/^8801[3-9]\d{8}$/.test(digits)) return '0' + digits.slice(3);
  if (/^1[3-9]\d{8}$/.test(digits)) return '0' + digits;
  return '';
}

function fixLeadingZeroPhoneNumbers() {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let updated = 0;
    updated += normalizePhoneColumnToText_(ss.getSheetByName(SHEET_NAMES.REGISTRATIONS), 6);
    updated += normalizePhoneColumnToText_(ss.getSheetByName(SHEET_NAMES.PAYMENTS), 4);

    const configSheet = ss.getSheetByName(SHEET_NAMES.CONFIG);
    const configRows = configSheet.getDataRange().getValues();
    for (let i = 1; i < configRows.length; i++) {
      if (configRows[i][0] === 'bkash_number' || configRows[i][0] === 'nagad_number') {
        if (normalizePhoneCellToText_(configSheet.getRange(i + 1, 2))) updated++;
      }
    }

    Logger.log('Restored and formatted ' + updated + ' phone number cell(s) as text.');
  } finally {
    lock.releaseLock();
  }
}

function normalizePhoneColumnToText_(sheet, column) {
  if (!sheet) throw new Error('Required phone-number sheet was not found.');
  let updated = 0;
  for (let row = 2; row <= sheet.getLastRow(); row++) {
    if (normalizePhoneCellToText_(sheet.getRange(row, column))) updated++;
  }
  return updated;
}

function normalizePhoneCellToText_(cell) {
  const value = cell.getValue();
  const phone = normalizeBdPhone_(value);
  if (!phone) return false;
  if (String(value) === phone && cell.getNumberFormat() === '@') return false;

  cell.setNumberFormat('@');
  cell.setValue(phone);
  return true;
}

function setNextRowTextFormats_(sheet, columns) {
  const nextRow = sheet.getLastRow() + 1;
  columns.forEach((column) => sheet.getRange(nextRow, column).setNumberFormat('@'));
}

function normalizeTeamCode_(input) {
  const compact = String(input || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!/^FF[A-HJ-NP-Z2-9]{8}$/.test(compact)) return '';
  return 'FF-' + compact.slice(2, 6) + '-' + compact.slice(6);
}

function sanitizeUid_(input) {
  const digits = String(input || '').replace(/[^\d]/g, '');
  return /^\d{8,12}$/.test(digits) ? digits : '';
}

function sanitizeTrxId_(input) {
  const clean = String(input || '').trim().toUpperCase();
  return /^[A-Z0-9]{6,20}$/.test(clean) ? clean : '';
}

function sanitizeText_(input, maxLen) {
  return String(input || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/^[=+\-@]+/, '')
    .trim()
    .slice(0, maxLen);
}

function generateRandomHex_(byteLen) {
  const chars = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < byteLen * 2; i++) {
    const uuidNibbles = Utilities.getUuid().replace(/-/g, '');
    const idx = (Math.floor(Math.random() * 16) ^ parseInt(uuidNibbles[i % 32], 16)) & 15;
    out += chars[idx];
  }
  return out;
}

function generateTeamCode_() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'FF-';
  for (let i = 0; i < 8; i++) {
    if (i === 4) code += '-';
    const uuidByte = parseInt(Utilities.getUuid().replace(/-/g, '').slice(i * 2, i * 2 + 2), 16);
    const idx = (Math.floor(Math.random() * alphabet.length) + uuidByte) % alphabet.length;
    code += alphabet[idx];
  }
  return code;
}

function sha256Hex_(value) {
  const raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8);
  return raw.map((b) => ('0' + ((b < 0 ? b + 256 : b).toString(16))).slice(-2)).join('');
}

function hashPassword_(plainPassword, salt) {
  let acc = salt + ':' + plainPassword;
  for (let i = 0; i < 1500; i++) {
    acc = sha256Hex_(acc + ':' + salt);
  }
  return acc;
}

function constantTimeEqual_(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function escapeCsv_(val) {
  const str = String(val ?? '').replace(/"/g, '""');
  return '"' + str + '"';
}

function safeJsonParse_(str, fallback) {
  try {
    return JSON.parse(str);
  } catch (e) {
    return fallback;
  }
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function setupRulebookSheets() {
  ensureRulebookSheets_();
  initializeRulebookDefaults_();
  Logger.log('Rulebook sheets and supplied bilingual defaults are ready. The initial published copy is version 1.');
}

function initializeRulebookDefaults_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheetsReady = Object.keys(RULEBOOK_HEADERS).every(function (name) {
    return Boolean(ss.getSheetByName(name));
  });
  if (sheetsReady) {
    const meta = readRulebookMeta_();
    if (meta.version > 0 || readRulebookCopy_('PUBLISHED').sections.length) return;
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    ensureRulebookSheets_();
    const draft = readRulebookCopy_('DRAFT');
    const published = readRulebookCopy_('PUBLISHED');
    const meta = readRulebookMeta_();
    if (published.sections.length || meta.version > 0) return;
    if (draft.sections.length) {
      publishInitialRulebookDefaults();
    } else {
      importRulebookSeed();
    }
  } finally {
    lock.releaseLock();
  }
}

function ensureRulebookSheets_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(RULEBOOK_HEADERS).forEach(function (name) {
    let sheet = ss.getSheetByName(name);
    if (!sheet) sheet = ss.insertSheet(name);
    const headers = RULEBOOK_HEADERS[name];
    const current = sheet.getRange(1, 1, 1, headers.length).getValues()[0];
    if (current.every(function (value) { return String(value || '') === ''; })) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.getRange(1, 1, 1, headers.length)
        .setFontWeight('bold')
        .setBackground('#0b1021')
        .setFontColor('#ff6b7a');
      sheet.setFrozenRows(1);
    } else if (headers.some(function (value, index) { return current[index] !== value; })) {
      throw userError_('Rulebook sheet headers do not match the expected schema in ' + name + '.');
    }
  });

  const settingsSheet = ss.getSheetByName(RULEBOOK_SHEETS.SETTINGS);
  if (settingsSheet.getLastRow() < 2) {
    const now = new Date().toISOString();
    const defaults = defaultRulebookSettings_();
    const rows = [];
    ['DRAFT', 'PUBLISHED'].forEach(function (copy) {
      Object.keys(defaults).forEach(function (key) {
        rows.push([copy, key, JSON.stringify(defaults[key]), now, 'SYSTEM_INIT']);
      });
    });
    settingsSheet.getRange(2, 1, rows.length, RULEBOOK_HEADERS.Rulebook_Settings.length).setValues(rows);
  }

  const metaSheet = ss.getSheetByName(RULEBOOK_SHEETS.META);
  if (metaSheet.getLastRow() < 2) metaSheet.getRange(2, 1, 1, 3).setValues([[0, '', '']]);
}

function defaultRulebookSettings_() {
  return {
    heroTagline: { en: 'Official tournament rules', bn: 'অফিশিয়াল টুর্নামেন্টের নিয়মাবলি' },
    heroTitle: { en: 'Baliadangi BOOYAH Cup R1 — Official Rulebook', bn: 'বালিয়াডাঙ্গী বুয়াহ কাপ R1 — অফিসিয়াল রুলবুক' },
    contentsLabel: { en: 'Contents', bn: 'সূচিপত্র' },
    downloadPdfLabel: { en: 'Download PDF', bn: 'PDF ডাউনলোড' },
    footerNote: { en: '', bn: '' },
    pdfPrintHint: {
      en: 'Downloads directly in your selected language.',
      bn: 'আপনার নির্বাচিত ভাষায় সরাসরি ডাউনলোড হবে।',
    },
  };
}

function rulebookText_(value, maxLength, fieldName) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw userError_(fieldName + ' must include English and Bengali text.');
  }
  const en = String(value.en == null ? '' : value.en);
  const bn = String(value.bn == null ? '' : value.bn);
  if (en.length > maxLength || bn.length > maxLength) {
    throw userError_(fieldName + ' exceeds the ' + maxLength + ' character limit per language.');
  }
  return { en: en, bn: bn };
}

function validateRulebookTable_(table) {
  if (!table || !Array.isArray(table.headers) || table.headers.length < 1 || table.headers.length > 12) {
    throw userError_('Rulebook tables must contain between 1 and 12 columns.');
  }
  if (!Array.isArray(table.rows) || table.rows.length > 60) {
    throw userError_('Rulebook tables may contain up to 60 rows.');
  }
  const alignments = Array.isArray(table.alignments) ? table.alignments : [];
  const validAlignments = ['left', 'center', 'right'];
  const headers = table.headers.map(function (header, index) {
    return rulebookText_(header, 300, 'Table header ' + (index + 1));
  });
  const rows = table.rows.map(function (row, rowIndex) {
    if (!row || !Array.isArray(row.cells) || row.cells.length !== headers.length) {
      throw userError_('Every table row must have exactly ' + headers.length + ' cells.');
    }
    return {
      cells: row.cells.map(function (cell, columnIndex) {
        const severity = cell && cell.severity ? String(cell.severity) : '';
        if (severity && ['yellow', 'orange', 'red'].indexOf(severity) === -1) {
          throw userError_('Table severity must be yellow, orange, or red.');
        }
        return {
          text: rulebookText_(cell && cell.text, 2000, 'Table cell ' + (rowIndex + 1) + ':' + (columnIndex + 1)),
          ...(severity ? { severity: severity } : {}),
        };
      }),
    };
  });
  return {
    headers: headers,
    alignments: headers.map(function (_header, index) {
      return validAlignments.indexOf(alignments[index]) >= 0 ? alignments[index] : 'left';
    }),
    rows: rows,
  };
}

function validateRulebookDraft_(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw userError_('Rulebook draft must be an object.');
  const settingsInput = input.settings || {};
  const defaults = defaultRulebookSettings_();
  const settings = {};
  Object.keys(defaults).forEach(function (key) {
    settings[key] = rulebookText_(settingsInput[key], 2000, 'Page setting ' + key);
  });
  if (!Array.isArray(input.sections) || input.sections.length > 60) {
    throw userError_('Rulebook supports up to 60 sections.');
  }
  const ids = {};
  const allBlockIds = {};
  let totalBlocks = 0;
  const allowedTypes = ['paragraph', 'list', 'callout', 'formula', 'table', 'linkedScoring'];
  const sections = input.sections.map(function (section, sectionIndex) {
    if (!section || typeof section !== 'object') throw userError_('Each rulebook section must be an object.');
    const id = String(section.id || '').trim();
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(id) || ids[id]) throw userError_('Every section needs a unique, valid ID.');
    ids[id] = true;
    if (!Array.isArray(section.blocks)) throw userError_('Section blocks must be a list.');
    totalBlocks += section.blocks.length;
    if (totalBlocks > 1000) throw userError_('Rulebook supports up to 1000 blocks.');
    const blocks = section.blocks.map(function (block, blockIndex) {
      if (!block || typeof block !== 'object' || allowedTypes.indexOf(block.type) === -1) {
        throw userError_('A Rulebook block has an unsupported type.');
      }
      const blockId = String(block.id || '').trim();
      if (!/^[a-zA-Z0-9_-]{1,64}$/.test(blockId) || allBlockIds[blockId]) {
        throw userError_('Every block needs a unique, valid ID.');
      }
      allBlockIds[blockId] = true;
      const data = block.data || {};
      let cleanData;
      if (block.type === 'paragraph' || block.type === 'formula') {
        cleanData = { text: rulebookText_(data.text, 12000, 'Block text') };
      } else if (block.type === 'list') {
        if (!Array.isArray(data.items) || data.items.length > 100) throw userError_('Lists may contain up to 100 items.');
        cleanData = {
          style: data.style === 'numbered' ? 'numbered' : 'bullet',
          items: data.items.map(function (item, index) { return rulebookText_(item, 4000, 'List item ' + (index + 1)); }),
        };
      } else if (block.type === 'callout') {
        const variant = ['important', 'info', 'warning'].indexOf(data.variant) >= 0 ? data.variant : '';
        if (!variant) throw userError_('Callout variant must be important, info, or warning.');
        cleanData = {
          variant: variant,
          ...(data.title ? { title: rulebookText_(data.title, 300, 'Callout title') } : {}),
          text: rulebookText_(data.text, 12000, 'Callout text'),
        };
      } else {
        cleanData = {
          linked: block.type === 'linkedScoring' && data.linked === true,
          table: validateRulebookTable_(data.table),
        };
      }
      if (JSON.stringify(cleanData).length > 450000) throw userError_('A Rulebook block exceeds the maximum size.');
      return {
        id: blockId,
        sectionId: id,
        order: Number.isFinite(Number(block.order)) ? Math.max(0, Math.floor(Number(block.order))) : blockIndex,
        type: block.type,
        data: cleanData,
      };
    }).sort(function (a, b) { return a.order - b.order; });
    return {
      id: id,
      order: Number.isFinite(Number(section.order)) ? Math.max(0, Math.floor(Number(section.order))) : sectionIndex,
      visible: section.visible !== false,
      title: rulebookText_(section.title, 240, 'Section title'),
      blocks: blocks,
    };
  }).sort(function (a, b) { return a.order - b.order; });

  const result = { settings: settings, sections: sections };
  if (JSON.stringify(result).length > 700000) throw userError_('The entire Rulebook draft exceeds the maximum size.');
  return result;
}

function splitRulebookJson_(value) {
  const chunks = [];
  for (let index = 0; index < value.length; index += 45000) chunks.push(value.substring(index, index + 45000));
  return chunks.length ? chunks : [''];
}

function replaceRulebookRows_(sheet, rows, width) {
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) sheet.getRange(2, 1, lastRow - 1, width).clearContent();
  if (rows.length) sheet.getRange(2, 1, rows.length, width).setValues(rows);
}

function preserveOtherRulebookCopy_(sheet, copy) {
  const rows = sheet.getDataRange().getValues();
  return rows.slice(1).filter(function (row) { return String(row[0]) !== copy; });
}

function readRulebookCopy_(copy) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const settingRows = ss.getSheetByName(RULEBOOK_SHEETS.SETTINGS).getDataRange().getValues();
  const settings = defaultRulebookSettings_();
  for (let i = 1; i < settingRows.length; i++) {
    if (String(settingRows[i][0]) === copy && Object.prototype.hasOwnProperty.call(settings, String(settingRows[i][1]))) {
      settings[String(settingRows[i][1])] = JSON.parse(String(settingRows[i][2] || '{}'));
    }
  }

  const sectionRows = ss.getSheetByName(RULEBOOK_SHEETS.SECTIONS).getDataRange().getValues();
  const sections = [];
  const sectionMap = {};
  for (let i = 1; i < sectionRows.length; i++) {
    if (String(sectionRows[i][0]) !== copy) continue;
    const section = {
      id: String(sectionRows[i][1]),
      order: Number(sectionRows[i][2]) || 0,
      visible: String(sectionRows[i][3]).toLowerCase() !== 'false',
      title: { en: String(sectionRows[i][4] || ''), bn: String(sectionRows[i][5] || '') },
      blocks: [],
    };
    sectionMap[section.id] = section;
    sections.push(section);
  }

  const blockRows = ss.getSheetByName(RULEBOOK_SHEETS.BLOCKS).getDataRange().getValues();
  const blockParts = {};
  for (let i = 1; i < blockRows.length; i++) {
    if (String(blockRows[i][0]) !== copy) continue;
    const id = String(blockRows[i][1]);
    if (!blockParts[id]) blockParts[id] = { sectionId: String(blockRows[i][2]), order: Number(blockRows[i][3]) || 0, type: String(blockRows[i][4]), json: '' };
    blockParts[id].json += String(blockRows[i][5] || '');
  }
  Object.keys(blockParts).forEach(function (id) {
    const part = blockParts[id];
    const section = sectionMap[part.sectionId];
    if (!section) throw userError_('Rulebook block ' + id + ' refers to a missing section.');
    section.blocks.push({
      id: id,
      sectionId: part.sectionId,
      order: part.order,
      type: part.type,
      data: JSON.parse(part.json || '{}'),
    });
  });
  return validateRulebookDraft_({ settings: settings, sections: sections });
}

function writeRulebookCopy_(copy, draft, actor) {
  const safeDraft = validateRulebookDraft_(draft);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const now = new Date().toISOString();
  const settingsRows = Object.keys(safeDraft.settings).map(function (key) {
    return [copy, key, JSON.stringify(safeDraft.settings[key]), now, actor];
  });
  const sectionRows = [];
  const blockRows = [];
  safeDraft.sections.forEach(function (section) {
    sectionRows.push([copy, section.id, section.order, section.visible, section.title.en, section.title.bn, now, actor]);
    section.blocks.forEach(function (block) {
      splitRulebookJson_(JSON.stringify(block.data)).forEach(function (chunk) {
        blockRows.push([copy, block.id, section.id, block.order, block.type, chunk, now, actor]);
      });
    });
  });
  const settingsSheet = ss.getSheetByName(RULEBOOK_SHEETS.SETTINGS);
  const sectionsSheet = ss.getSheetByName(RULEBOOK_SHEETS.SECTIONS);
  const blocksSheet = ss.getSheetByName(RULEBOOK_SHEETS.BLOCKS);
  replaceRulebookRows_(settingsSheet, preserveOtherRulebookCopy_(settingsSheet, copy).concat(settingsRows), RULEBOOK_HEADERS.Rulebook_Settings.length);
  replaceRulebookRows_(sectionsSheet, preserveOtherRulebookCopy_(sectionsSheet, copy).concat(sectionRows), RULEBOOK_HEADERS.Rulebook_Sections.length);
  replaceRulebookRows_(blocksSheet, preserveOtherRulebookCopy_(blocksSheet, copy).concat(blockRows), RULEBOOK_HEADERS.Rulebook_Blocks.length);
  return safeDraft;
}

function readRulebookMeta_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(RULEBOOK_SHEETS.META);
  const row = sheet.getLastRow() > 1 ? sheet.getRange(2, 1, 1, 3).getValues()[0] : [0, '', ''];
  return { version: Number(row[0]) || 0, lastPublishedAt: String(row[1] || ''), publishedBy: String(row[2] || '') };
}

function writeRulebookMeta_(meta) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(RULEBOOK_SHEETS.META);
  sheet.getRange(2, 1, 1, 3).setValues([[meta.version, meta.lastPublishedAt, meta.publishedBy]]);
}

function readRulebookHistory_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(RULEBOOK_SHEETS.HISTORY);
  const rows = sheet.getDataRange().getValues();
  const entries = {};
  for (let i = 1; i < rows.length; i++) {
    const version = Number(rows[i][0]);
    if (!version) continue;
    const key = String(version);
    if (!entries[key]) entries[key] = { version: version, publishedAt: String(rows[i][1]), publishedBy: String(rows[i][2]), json: '' };
    entries[key].json += String(rows[i][3] || '');
  }
  return Object.keys(entries).map(function (key) {
    const entry = entries[key];
    return {
      version: entry.version,
      publishedAt: entry.publishedAt,
      publishedBy: entry.publishedBy,
      snapshot: validateRulebookDraft_(JSON.parse(entry.json)),
    };
  }).sort(function (a, b) { return b.version - a.version; });
}

function appendRulebookHistory_(version, publishedAt, publishedBy, draft) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(RULEBOOK_SHEETS.HISTORY);
  const json = JSON.stringify(draft);
  if (json.length > 700000) throw userError_('The published snapshot exceeds the maximum size.');
  const rows = splitRulebookJson_(json).map(function (chunk) {
    return [version, publishedAt, publishedBy, chunk];
  });
  sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, RULEBOOK_HEADERS.Rulebook_History.length).setValues(rows);
}

function publishInitialRulebookDefaults() {
  ensureRulebookSheets_();
  const meta = readRulebookMeta_();
  const published = readRulebookCopy_('PUBLISHED');
  if (meta.version > 0 || published.sections.length) {
    throw userError_('The Rulebook already has published content. This initializer only runs before the first publication.');
  }

  const draft = validateRulebookDraft_(readRulebookCopy_('DRAFT'));
  if (!draft.sections.length || !draft.sections.some(function (section) { return section.visible; })) {
    throw userError_('Import or create at least one visible Rulebook section before publishing the initial defaults.');
  }

  const publishedAt = new Date().toISOString();
  const initialPublishedCopy = writeRulebookCopy_('PUBLISHED', draft, 'SEED_IMPORT');
  appendRulebookHistory_(1, publishedAt, 'SEED_IMPORT', initialPublishedCopy);
  writeRulebookMeta_({ version: 1, lastPublishedAt: publishedAt, publishedBy: 'SEED_IMPORT' });
  Logger.log('Published the initial Rulebook defaults as version 1.');
}

function readRulebookScoring_() {
  const scoring = {};
  LEADERBOARD_MODES.forEach(function (mode) {
    const fallback = buildDefaultLeaderboardScoring_(mode);
    scoring[mode] = {
      placementPoints: fallback.placementPoints,
      killPoint: fallback.killPoint,
      booyahBonus: fallback.booyahBonus,
      penalty: fallback.penalty,
    };
  });
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAMES.LB_SCORING);
  if (!sheet) return scoring;
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    const mode = normalizeLeaderboardMode_(rows[i][0]);
    if (!mode) continue;
    const parsed = leaderboardScoringFromRow_(rows[i]);
    scoring[mode] = {
      placementPoints: parsed.placementPoints,
      killPoint: parsed.killPoint,
      booyahBonus: parsed.booyahBonus,
      penalty: parsed.penalty,
    };
  }
  return scoring;
}

function rulebookPayload_(draft, history) {
  const meta = readRulebookMeta_();
  return {
    draft: draft,
    history: (history || []).map(function (entry) {
      return { version: entry.version, publishedAt: entry.publishedAt, publishedBy: entry.publishedBy };
    }),
    version: meta.version,
    lastPublishedAt: meta.lastPublishedAt,
    scoring: readRulebookScoring_(),
  };
}

function handlePublicGetRulebook_() {
  initializeRulebookDefaults_();
  const document = readRulebookCopy_('PUBLISHED');
  const meta = readRulebookMeta_();
  return {
    ok: true,
    data: {
      document: document,
      version: meta.version,
      lastPublishedAt: meta.lastPublishedAt,
      scoring: readRulebookScoring_(),
    },
  };
}

function handleManagerGetRulebook_(sessionToken) {
  const session = requireManagerSession_(sessionToken);
  initializeRulebookDefaults_();
  const draft = readRulebookCopy_('DRAFT');
  return { ok: true, data: rulebookPayload_(draft, readRulebookHistory_()), manager: { email: session.email, role: session.role } };
}

function emptyRulebookBlock_(sectionId, type) {
  const text = { en: '', bn: '' };
  const table = { headers: [{ en: 'Column', bn: 'কলাম' }], alignments: ['left'], rows: [{ cells: [{ text: text }] }] };
  let data;
  if (type === 'list') data = { style: 'bullet', items: [{ en: '', bn: '' }] };
  else if (type === 'callout') data = { variant: 'info', text: text };
  else if (type === 'table' || type === 'linkedScoring') data = { linked: type === 'linkedScoring', table: table };
  else data = { text: text };
  return { id: Utilities.getUuid().replace(/-/g, ''), sectionId: sectionId, order: 0, type: type, data: data };
}

function reorderRulebookItems_(items, id, order) {
  const currentIndex = items.findIndex(function (item) { return item.id === id; });
  const targetIndex = Number(order);
  if (currentIndex < 0 || !Number.isInteger(targetIndex) || targetIndex < 0 || targetIndex >= items.length) {
    throw userError_('The selected Rulebook item could not be reordered.');
  }
  const moved = items.splice(currentIndex, 1)[0];
  items.splice(targetIndex, 0, moved);
  items.forEach(function (item, index) { item.order = index; });
}

function handleManagerRulebookAction_(sessionToken, operation, payload) {
  const session = requireManagerSession_(sessionToken);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureRulebookSheets_();
    let draft = readRulebookCopy_('DRAFT');
    if (operation === 'saveSettings') {
      draft.settings = payload.settings;
    } else if (operation === 'saveSection') {
      const next = payload.section;
      if (!next || !next.id) throw userError_('A section is required.');
      const existing = draft.sections.find(function (item) { return item.id === next.id; });
      if (existing) {
        existing.title = next.title;
        existing.visible = next.visible !== false;
        existing.order = next.order;
      } else {
        draft.sections.push({ id: next.id, order: next.order, visible: next.visible !== false, title: next.title, blocks: [] });
      }
    } else if (operation === 'addSection') {
      draft.sections.push({
        id: Utilities.getUuid().replace(/-/g, ''),
        order: draft.sections.length,
        visible: true,
        title: { en: 'New section', bn: 'নতুন বিভাগ' },
        blocks: [],
      });
    } else if (operation === 'deleteSection') {
      const before = draft.sections.length;
      draft.sections = draft.sections.filter(function (section) { return section.id !== String(payload.id || ''); });
      if (draft.sections.length === before) throw userError_('The selected Rulebook section was not found.');
    } else if (operation === 'reorderSection') {
      reorderRulebookItems_(draft.sections, String(payload.id || ''), payload.order);
    } else if (operation === 'saveBlock') {
      const nextBlock = payload.block;
      if (!nextBlock) throw userError_('A Rulebook block is required.');
      const section = draft.sections.find(function (item) { return item.id === nextBlock.sectionId; });
      if (!section) throw userError_('The selected Rulebook section does not exist.');
      const index = section.blocks.findIndex(function (item) { return item.id === nextBlock.id; });
      if (index >= 0) section.blocks[index] = nextBlock;
      else section.blocks.push(nextBlock);
    } else if (operation === 'addBlock') {
      const section = draft.sections.find(function (item) { return item.id === String(payload.sectionId || ''); });
      if (!section) throw userError_('Select a section before adding a block.');
      const block = payload.block || emptyRulebookBlock_(section.id, String(payload.type || 'paragraph'));
      block.sectionId = section.id;
      block.order = section.blocks.length;
      section.blocks.push(block);
    } else if (operation === 'deleteBlock') {
      const section = draft.sections.find(function (item) { return item.id === String(payload.sectionId || ''); });
      if (!section) throw userError_('The selected Rulebook section does not exist.');
      const before = section.blocks.length;
      section.blocks = section.blocks.filter(function (block) { return block.id !== String(payload.id || ''); });
      if (section.blocks.length === before) throw userError_('The selected Rulebook block was not found.');
    } else if (operation === 'reorderBlock') {
      const section = draft.sections.find(function (item) { return item.id === String(payload.sectionId || ''); });
      if (!section) throw userError_('The selected Rulebook section does not exist.');
      reorderRulebookItems_(section.blocks, String(payload.id || ''), payload.order);
    } else if (operation === 'saveDraft') {
      draft = payload.draft;
    } else if (operation === 'restoreVersion') {
      const version = Number(payload.version);
      const historyEntry = readRulebookHistory_().find(function (entry) { return entry.version === version; });
      if (!historyEntry) throw userError_('That Rulebook version was not found.');
      draft = historyEntry.snapshot;
    } else if (operation === 'publish' && payload.draft) {
      draft = payload.draft;
    } else if (operation !== 'publish') {
      throw userError_('Unsupported Rulebook operation.');
    }

    draft = validateRulebookDraft_(draft);
    writeRulebookCopy_('DRAFT', draft, session.email);
    if (operation === 'publish') {
      if (!draft.sections.some(function (section) { return section.visible; })) {
        throw userError_('Publish at least one visible section.');
      }
      writeRulebookCopy_('PUBLISHED', draft, session.email);
      const publishedAt = new Date().toISOString();
      const meta = readRulebookMeta_();
      meta.version += 1;
      meta.lastPublishedAt = publishedAt;
      meta.publishedBy = session.email;
      appendRulebookHistory_(meta.version, publishedAt, session.email, draft);
      writeRulebookMeta_(meta);
    }
    return { ok: true, data: rulebookPayload_(draft, readRulebookHistory_()) };
  } finally {
    lock.releaseLock();
  }
}

function seedText_(en, bn) {
  return { en: en, bn: bn };
}

function seedCell_(en, bn, severity) {
  return { text: seedText_(en, bn), ...(severity ? { severity: severity } : {}) };
}

function seedBlock_(id, sectionId, order, type, data) {
  return { id: id, sectionId: sectionId, order: order, type: type, data: data };
}

function seedSection_(id, order, titleEn, titleBn, blocks) {
  return {
    id: id,
    order: order,
    visible: true,
    title: seedText_(titleEn, titleBn),
    blocks: blocks,
  };
}

function importRulebookSeed() {
  ensureRulebookSheets_();
  if (readRulebookCopy_('DRAFT').sections.length) {
    throw userError_('The Rulebook draft already contains sections. Seed import only runs on an empty draft.');
  }
  const publishedCopy = readRulebookCopy_('PUBLISHED');
  const publishedMeta = readRulebookMeta_();
  if (publishedCopy.sections.length || publishedMeta.version > 0) {
    throw userError_('A Rulebook has already been published. Seed import only runs before the first publication.');
  }
  const draft = {
    settings: {
      heroTagline: seedText_(
        'Baliadangi BOOYAH Community (BBC) · Free Fire Custom Room Tournament',
        'বালিয়াডাঙ্গী বুয়াহ কমিউনিটি (BBC) · ফ্রি ফায়ার কাস্টম রুম টুর্নামেন্ট'
      ),
      heroTitle: seedText_(
        'Baliadangi BOOYAH Cup R1 — Official Rulebook',
        'বালিয়াডাঙ্গী বুয়াহ কাপ R1 — অফিসিয়াল রুলবুক'
      ),
      contentsLabel: seedText_('Contents', 'সূচিপত্র'),
      downloadPdfLabel: seedText_('Download PDF', 'PDF ডাউনলোড'),
      footerNote: seedText_(
        'Both language versions carry the same rules. If they differ, the organizers’ decision is final.',
        'ইংরেজি ও বাংলা—দুই অংশেই একই নিয়ম রয়েছে। কোনো অমিল হলে আয়োজকদের সিদ্ধান্তই চূড়ান্ত।'
      ),
      pdfPrintHint: seedText_(
        'Downloads directly in your selected language.',
        'আপনার নির্বাচিত ভাষায় সরাসরি ডাউনলোড হবে।'
      ),
    },
    sections: [
      seedSection_('about', 0, 'About the Tournament', 'টুর্নামেন্ট সম্পর্কে', [
        seedBlock_('about-overview', 'about', 0, 'paragraph', {
          text: seedText_(
            'The Baliadangi BOOYAH Cup R1 is an online Free Fire tournament played in custom rooms and run by Baliadangi BOOYAH Community. By registering, every team and player agrees to follow this rulebook.',
            'বালিয়াডাঙ্গী বুয়াহ কাপ R1 একটি অনলাইন ফ্রি ফায়ার টুর্নামেন্ট। এটি কাস্টম রুমে খেলা হয় এবং বালিয়াডাঙ্গী বুয়াহ কমিউনিটি আয়োজন করে। রেজিস্ট্রেশন করার মানে হলো প্রতিটি টিম ও প্লেয়ার এই রুলবুকের নিয়ম মানতে রাজি।'
          ),
        }),
        seedBlock_('about-authority', 'about', 1, 'callout', {
          variant: 'important',
          text: seedText_(
            'This rulebook has two parts: Part 1 is English, Part 2 is বাংলা (Bangla). Both parts carry the same rules. If the two ever differ, the organizers’ decision is final.',
            'এই রুলবুকের ইংরেজি ও বাংলা অংশে একই নিয়ম আছে। দুই অংশে কোনো অমিল থাকলে আয়োজকদের সিদ্ধান্তই চূড়ান্ত।'
          ),
        }),
      ]),
      seedSection_('modes-slots', 1, 'Game Modes and Slots', 'গেম মোড ও স্লট', [
        seedBlock_('modes-table', 'modes-slots', 0, 'table', {
          table: {
            headers: [seedText_('Mode', 'মোড'), seedText_('Players per entry', 'প্রতি এন্ট্রিতে প্লেয়ার'), seedText_('Maximum entries', 'সর্বোচ্চ এন্ট্রি')],
            alignments: ['left', 'center', 'center'],
            rows: [
              { cells: [seedCell_('Solo', 'সোলো'), seedCell_('1', '১'), seedCell_('52', '৫২')] },
              { cells: [seedCell_('Duo', 'ডুও'), seedCell_('2', '২'), seedCell_('24', '২৪')] },
              { cells: [seedCell_('Squad', 'স্কোয়াড'), seedCell_('4', '৪'), seedCell_('12', '১২')] },
            ],
          },
        }),
        seedBlock_('modes-rules', 'modes-slots', 1, 'list', {
          style: 'bullet',
          items: [
            seedText_('Each mode has its own matches, scoring and leaderboard. Points never carry over from one mode to another.', 'প্রতিটি মোডের ম্যাচ, স্কোর ও লিডারবোর্ড আলাদা। এক মোডের পয়েন্ট অন্য মোডে যোগ হয় না।'),
            seedText_('The tournament may run over several days, with several matches each day. Every day has its own point table, and there is also an overall table.', 'টুর্নামেন্ট কয়েক দিন ধরে চলতে পারে, আর প্রতিদিন একাধিক ম্যাচ হতে পারে। প্রতিটি দিনের আলাদা পয়েন্ট টেবিল থাকে, আর একটি ওভারঅল টেবিলও থাকে।'),
            seedText_('Slots are filled in the order of verified payment. When a mode is full, registration for it closes.', 'পেমেন্ট যাচাই হওয়ার ক্রম অনুযায়ী স্লট ভরে। কোনো মোডের স্লট পূর্ণ হয়ে গেলে সেই মোডের রেজিস্ট্রেশন বন্ধ হয়ে যায়।'),
          ],
        }),
      ]),
      seedSection_('registration-payment', 2, 'Registration and Payment', 'রেজিস্ট্রেশন ও পেমেন্ট', [
        seedBlock_('registration-steps', 'registration-payment', 0, 'list', {
          style: 'numbered',
          items: [
            seedText_('Register on the official website only.', 'শুধু অফিসিয়াল ওয়েবসাইট থেকে রেজিস্ট্রেশন করুন।'),
            seedText_('Pay the entry fee shown on the registration page (currently 200 BDT plus a 20 BDT service fee) by bKash or Nagad, and submit the correct transaction details.', 'রেজিস্ট্রেশন পেজে দেখানো এন্ট্রি ফি (এখন ২০০ টাকা এবং ২০ টাকা সার্ভিস ফি) বিকাশ বা নগদে পাঠান এবং সঠিক ট্রানজ্যাকশনের তথ্য দিন।'),
            seedText_('A slot is confirmed only after the organizers verify the payment. Fake or wrong payment details lead to disqualification.', 'আয়োজকরা পেমেন্ট যাচাই করার পরই আপনার স্লট নিশ্চিত হয়। ভুয়া বা ভুল পেমেন্টের তথ্য দিলে ডিসকোয়ালিফাই করা হবে।'),
            seedText_('The prize pool is shown on the website (currently 3,000 BDT). The organizers announce how it is shared before the first match.', 'প্রাইজ পুল ওয়েবসাইটে দেখানো থাকে (এখন ৩,০০০ টাকা)। প্রথম ম্যাচের আগে আয়োজকরা জানিয়ে দেবেন কীভাবে ভাগ হবে।'),
            seedText_('Entry fees are not refundable after the payment is verified, unless the organizers cancel the tournament.', 'পেমেন্ট যাচাই হয়ে গেলে এন্ট্রি ফি ফেরত দেওয়া হয় না। তবে আয়োজকরা টুর্নামেন্ট বাতিল করলে ফেরত পাবেন।'),
          ],
        }),
      ]),
      seedSection_('players-names', 3, 'Players and In-Game Names', 'প্লেয়ার ও ইন-গেম নাম', [
        seedBlock_('player-rules', 'players-names', 0, 'list', {
          style: 'bullet',
          items: [
            seedText_('Every player must register their exact in-game name. Copy it from the game, with all symbols, capital letters and spaces.', 'প্রতিটি প্লেয়ারকে তার হুবহু ইন-গেম নাম দিয়ে রেজিস্টার করতে হবে। গেম থেকে কপি করুন, সব চিহ্ন, বড় হাতের অক্ষর ও স্পেসসহ।'),
            seedText_('The result screen of Free Fire does not show team names. Teams are recognized by their players’ in-game names, so a wrong name can cost you your kills.', 'ফ্রি ফায়ারের রেজাল্ট স্ক্রিনে টিমের নাম দেখায় না। প্লেয়ারদের ইন-গেম নাম দেখে টিম চেনা হয়, তাই নাম ভুল হলে আপনার কিল হারিয়ে যেতে পারে।'),
            seedText_('Names are locked when the tournament starts. Changing your in-game name after that is not allowed unless the organizers approve it first.', 'টুর্নামেন্ট শুরু হলে নাম লক হয়ে যায়। এরপর আয়োজকদের আগে থেকে অনুমতি ছাড়া ইন-গেম নাম বদলানো যাবে না।'),
            seedText_('One account belongs to one player. Playing for someone else, or letting someone play on your account, is not allowed.', 'একটি অ্যাকাউন্ট একজনেরই। অন্যের হয়ে খেলা, বা নিজের অ্যাকাউন্টে অন্যকে খেলতে দেওয়া চলবে না।'),
            seedText_('Only registered players may play. Substitutes must be registered before the tournament starts.', 'শুধু রেজিস্টার করা প্লেয়াররাই খেলতে পারবে। বদলি প্লেয়ার টুর্নামেন্ট শুরুর আগেই রেজিস্টার করতে হবে।'),
            seedText_('Players must use the Free Fire version and device allowed by the organizers. Emulator use is allowed only if the organizers say so.', 'আয়োজকরা যে ফ্রি ফায়ার ভার্সন ও ডিভাইস অনুমতি দেবেন, সেটাই ব্যবহার করতে হবে। এমুলেটর শুধু তখনই চলবে যখন আয়োজকরা বলবেন।'),
          ],
        }),
      ]),
      seedSection_('match-day', 4, 'Match Day', 'ম্যাচের দিন', [
        seedBlock_('match-rules', 'match-day', 0, 'list', {
          style: 'bullet',
          items: [
            seedText_('The match schedule, the number of matches each day and the maps are announced on the website and in the community group.', 'ম্যাচের সময়সূচি, প্রতিদিন কয়টি ম্যাচ হবে এবং কোন ম্যাপে খেলা হবে, তা ওয়েবসাইট ও কমিউনিটি গ্রুপে জানানো হয়।'),
            seedText_('Maps used in the tournament are Bermuda, Purgatory, Kalahari, NeXTerra and Solara. The map of each match is shown on the leaderboard page.', 'টুর্নামেন্টের ম্যাপগুলো হলো বারমুডা (Bermuda), পারগেটরি (Purgatory), কালাহারি (Kalahari), নেক্সটেরা (NeXTerra) ও সোলারা (Solara)। প্রতিটি ম্যাচের ম্যাপ লিডারবোর্ড পেজে দেখানো থাকে।'),
            seedText_('Room ID and password are shared shortly before each match. Do not share them with anyone.', 'রুম আইডি ও পাসওয়ার্ড প্রতিটি ম্যাচের একটু আগে দেওয়া হয়। এগুলো কাউকে দেবেন না।'),
            seedText_('Join the room before the countdown ends. A player or team who joins late may lose the slot for that match.', 'কাউন্টডাউন শেষ হওয়ার আগেই রুমে জয়েন করুন। দেরিতে জয়েন করলে সেই ম্যাচের স্লট হারাতে পারেন।'),
            seedText_('If your connection drops, the match is not replayed and your result stays as it is.', 'আপনার ইন্টারনেট সংযোগ কেটে গেলে ম্যাচ আবার খেলানো হয় না, আপনার ফলাফল যেমন আছে তেমনই থাকবে।'),
            seedText_('Follow every instruction of the organizers and the observer during the match.', 'ম্যাচ চলাকালীন আয়োজক ও অবজারভারের সব নির্দেশ মেনে চলুন।'),
          ],
        }),
      ]),
      seedSection_('scoring', 5, 'Scoring', 'স্কোরিং', [
        seedBlock_('scoring-formula', 'scoring', 0, 'formula', {
          text: seedText_(
            'Total points of a team in a match = Placement points + Kill points + Bonus points − Penalty points',
            'ম্যাচে একটি টিমের মোট পয়েন্ট = প্লেসমেন্ট পয়েন্ট + কিল পয়েন্ট + বোনাস পয়েন্ট − পেনাল্টি পয়েন্ট'
          ),
        }),
        seedBlock_('scoring-kill-points', 'scoring', 1, 'list', {
          style: 'bullet',
          items: [
            seedText_('Every kill (elimination) is worth 1 point in every mode.', 'প্রতিটি মোডে প্রতিটি কিল (এলিমিনেশন) ১ পয়েন্ট।'),
            seedText_('Solo and Duo start with the same placement points as Squad. Organizers may change any mode’s points; current points are shown on the leaderboard.', 'সোলো ও ডুও-র প্লেসমেন্ট পয়েন্ট শুরুতে স্কোয়াডের মতোই। আয়োজকরা যেকোনো মোডের পয়েন্ট বদলাতে পারেন, আর বর্তমান পয়েন্ট লিডারবোর্ডে দেখানো থাকে।'),
            seedText_('Solo scores each player’s own kills; Duo adds both players’ kills; Squad adds all four players’ kills. A player with no kills has 0.', 'সোলোতে প্লেয়ার নিজের কিল পায়। ডুওতে দুইজনের কিল যোগ হয়, স্কোয়াডে চারজনের কিল যোগ হয়। কোনো প্লেয়ার কাউকে না মারলে তার কিল ০।'),
            seedText_('Bonus points, if any, are announced before the match.', 'বোনাস পয়েন্ট থাকলে ম্যাচের আগে জানানো হয়।'),
          ],
        }),
        seedBlock_('scoring-linked-config', 'scoring', 2, 'linkedScoring', {
          linked: true,
          table: {
            headers: [seedText_('Mode', 'মোড'), seedText_('Placement points by place', 'স্থান অনুযায়ী প্লেসমেন্ট পয়েন্ট'), seedText_('Kill point', 'কিল পয়েন্ট')],
            alignments: ['left', 'left', 'center'],
            rows: [
              { cells: [seedCell_('Solo', 'সোলো'), seedCell_('1st: 12, 2nd: 9, 3rd: 8, 4th: 7, 5th: 6, 6th: 5, 7th: 4, 8th: 3, 9th: 2, 10th: 1, 11th–12th: 0', '১ম: ১২, ২য়: ৯, ৩য়: ৮, ৪র্থ: ৭, ৫ম: ৬, ৬ষ্ঠ: ৫, ৭ম: ৪, ৮ম: ৩, ৯ম: ২, ১০ম: ১, ১১–১২তম: ০'), seedCell_('1', '১')] },
              { cells: [seedCell_('Duo', 'ডুও'), seedCell_('1st: 12, 2nd: 9, 3rd: 8, 4th: 7, 5th: 6, 6th: 5, 7th: 4, 8th: 3, 9th: 2, 10th: 1, 11th–12th: 0', '১ম: ১২, ২য়: ৯, ৩য়: ৮, ৪র্থ: ৭, ৫ম: ৬, ৬ষ্ঠ: ৫, ৭ম: ৪, ৮ম: ৩, ৯ম: ২, ১০ম: ১, ১১–১২তম: ০'), seedCell_('1', '১')] },
              { cells: [seedCell_('Squad', 'স্কোয়াড'), seedCell_('1st: 12, 2nd: 9, 3rd: 8, 4th: 7, 5th: 6, 6th: 5, 7th: 4, 8th: 3, 9th: 2, 10th: 1, 11th–12th: 0', '১ম: ১২, ২য়: ৯, ৩য়: ৮, ৪র্থ: ৭, ৫ম: ৬, ৬ষ্ঠ: ৫, ৭ম: ৪, ৮ম: ৩, ৯ম: ২, ১০ম: ১, ১১–১২তম: ০'), seedCell_('1', '১')] },
            ],
          },
        }),
        seedBlock_('scoring-ties', 'scoring', 3, 'paragraph', {
          text: seedText_(
            'Tie-break order: 1) higher total points, 2) higher total kills, 3) more BOOYAHs (1st places). If teams are still equal, the organizers decide. Each day’s table counts only published matches from that day; the overall table adds all days together.',
            'টাই হলে ক্রম: ১) বেশি মোট পয়েন্ট, ২) বেশি মোট কিল, ৩) বেশি বুয়াহ (১ম স্থান)। তারপরও সমান থাকলে আয়োজকরা সিদ্ধান্ত নেবেন। প্রতিটি দিনের টেবিলে শুধু সেই দিনের প্রকাশিত ম্যাচগুলো গোনা হয়। ওভারঅল টেবিলে সব দিনের পয়েন্ট যোগ হয়।'
          ),
        }),
      ]),
      seedSection_('results', 6, 'Results and Verification', 'ফলাফল ও যাচাই', [
        seedBlock_('result-steps', 'results', 0, 'list', {
          style: 'numbered',
          items: [
            seedText_('After each match the organizers take the in-game result screen as proof.', 'প্রতিটি ম্যাচের পর আয়োজকরা ইন-গেম রেজাল্ট স্ক্রিন প্রমাণ হিসেবে নেন।'),
            seedText_('Results are checked by the organizers and published only after verification, so a result may appear a little after the match.', 'আয়োজকরা ফলাফল যাচাই করার পরই তা প্রকাশ করেন, তাই ম্যাচের একটু পরে ফলাফল আসতে পারে।'),
            seedText_('Keep your own screenshots or recording of the result screen. They help if there is a dispute.', 'রেজাল্ট স্ক্রিনের নিজের স্ক্রিনশট বা রেকর্ডিং রাখুন। কোনো বিতর্ক হলে কাজে লাগবে।'),
            seedText_('If a result was published wrongly, the organizers can correct it. The old version is kept in the history.', 'কোনো ফলাফল ভুল প্রকাশ হলে আয়োজকরা সংশোধন করতে পারেন। আগের ভার্সন ইতিহাসে রাখা হয়।'),
          ],
        }),
      ]),
      seedSection_('penalties', 7, 'Penalties', 'পেনাল্টি', [
        seedBlock_('penalty-intro', 'penalties', 0, 'paragraph', {
          text: seedText_(
            'A penalty is a deduction of points, or removal from the tournament, when a team or player breaks the rules. Penalty points are subtracted from the team’s match total, which cannot go below 0.',
            'পেনাল্টি মানে নিয়ম ভাঙলে পয়েন্ট কেটে নেওয়া বা টুর্নামেন্ট থেকে বাদ দেওয়া। পেনাল্টির পয়েন্ট ওই ম্যাচের টিমের মোট পয়েন্ট থেকে বাদ যায়; এক ম্যাচে টিমের পয়েন্ট ০-র নিচে নামে না।'
          ),
        }),
        seedBlock_('penalties-table', 'penalties', 1, 'table', {
          table: {
            headers: [seedText_('Offence', 'অপরাধ'), seedText_('Penalty', 'শাস্তি')],
            alignments: ['left', 'left'],
            rows: [
              { cells: [seedCell_('Joining the room late', 'দেরিতে রুমে জয়েন করা'), seedCell_('Warning first time, then −2 points per match', 'প্রথমবার সতর্কতা, এরপর প্রতি ম্যাচে −২ পয়েন্ট', 'yellow')] },
              { cells: [seedCell_('Playing with an unregistered player or wrong in-game name', 'রেজিস্টার না করা প্লেয়ার দিয়ে খেলা বা ভুল ইন-গেম নাম'), seedCell_('−5 points and that player’s kills are removed. A second time: disqualification', '−৫ পয়েন্ট এবং ওই প্লেয়ারের কিল বাদ। দ্বিতীয়বার হলে ডিসকোয়ালিফাই', 'orange')] },
              { cells: [seedCell_('Teaming with another team or intentionally helping one', 'অন্য টিমের সাথে টিমিং বা ইচ্ছে করে অন্য টিমকে সাহায্য করা'), seedCell_('−10 points per match and teaming kills removed. Serious or repeated: disqualification', 'প্রতি ম্যাচে −১০ পয়েন্ট এবং টিমিং থেকে পাওয়া কিল বাদ। গুরুতর বা বারবার হলে ডিসকোয়ালিফাই', 'red')] },
              { cells: [seedCell_('Abusing a game bug or glitch', 'গেমের বাগ বা গ্লিচের অপব্যবহার'), seedCell_('−5 points up to disqualification, depending on severity', 'গুরুত্ব অনুযায়ী −৫ পয়েন্ট থেকে ডিসকোয়ালিফাই পর্যন্ত', 'orange')] },
              { cells: [seedCell_('Abusive language, threats or harassment', 'গালিগালাজ, হুমকি বা হয়রানি'), seedCell_('Warning, then −3 points, then −5 points, then disqualification', 'সতর্কতা, তারপর −৩ পয়েন্ট, তারপর −৫ পয়েন্ট, তারপর ডিসকোয়ালিফাই', 'orange')] },
              { cells: [seedCell_('Not following organizer or observer instructions', 'আয়োজক বা অবজারভারের নির্দেশ না মানা'), seedCell_('−3 points', '−৩ পয়েন্ট', 'yellow')] },
              { cells: [seedCell_('Sharing the Room ID or password with outsiders', 'রুম আইডি বা পাসওয়ার্ড বাইরের কারো সাথে শেয়ার করা'), seedCell_('Disqualification', 'ডিসকোয়ালিফাই', 'red')] },
              { cells: [seedCell_('False information (fake payment, name or proof)', 'ভুয়া তথ্য (ভুয়া পেমেন্ট, নাম বা প্রমাণ)'), seedCell_('Disqualification, no refund', 'ডিসকোয়ালিফাই, কোনো ফেরত নয়', 'red')] },
              { cells: [seedCell_('Hacks, cheats, mods, macros or unfair third-party tools', 'হ্যাক, চিট, মড, ম্যাক্রো বা অন্যায্য থার্ড-পার্টি টুল'), seedCell_('Immediate disqualification, no refund, and a ban from future BBC events', 'সঙ্গে সঙ্গে ডিসকোয়ালিফাই, কোনো ফেরত নয়, এবং ভবিষ্যতের BBC ইভেন্ট থেকে নিষিদ্ধ', 'red')] },
            ],
          },
        }),
        seedBlock_('penalty-notes', 'penalties', 2, 'list', {
          style: 'bullet',
          items: [
            seedText_('Penalties are announced on the leaderboard with a short reason.', 'পেনাল্টি সংক্ষিপ্ত কারণসহ লিডারবোর্ডে জানানো হয়।'),
            seedText_('Organizers may give a stricter or lighter penalty if the case is unusual.', 'ঘটনা অস্বাভাবিক হলে আয়োজকরা কড়া বা হালকা শাস্তি দিতে পারেন।'),
          ],
        }),
      ]),
      seedSection_('fair-play', 8, 'Fair Play', 'ন্যায্য খেলা', [
        seedBlock_('fair-play-rules', 'fair-play', 0, 'list', {
          style: 'bullet',
          items: [
            seedText_('Play honestly and respect every player, the observers and the organizers.', 'সততার সাথে খেলুন এবং সব প্লেয়ার, অবজারভার ও আয়োজককে সম্মান করুন।'),
            seedText_('No cheating, teaming, sharing room details, or toxic behavior in chat or voice.', 'চিটিং, টিমিং, রুমের তথ্য শেয়ার করা, আর চ্যাট বা ভয়েসে খারাপ আচরণ করা যাবে না।'),
            seedText_('Organizers can remove any player or team who harms the fairness or spirit of the tournament.', 'যে প্লেয়ার বা টিম টুর্নামেন্টের ন্যায্যতা বা সম্মানহানি করে, আয়োজকরা তাদের সরিয়ে দিতে পারেন।'),
          ],
        }),
      ]),
      seedSection_('disputes', 9, 'Disputes', 'অভিযোগ', [
        seedBlock_('dispute-rules', 'disputes', 0, 'list', {
          style: 'bullet',
          items: [
            seedText_('If you disagree with a result or penalty, tell organizers in the official support channel on the website within 30 minutes after publication. Send your screenshot or recording.', 'কোনো ফলাফল বা পেনাল্টি নিয়ে আপত্তি থাকলে, ফলাফল প্রকাশের ৩০ মিনিটের মধ্যে ওয়েবসাইটের অফিসিয়াল সাপোর্টে আয়োজকদের জানান। সাথে আপনার স্ক্রিনশট বা রেকর্ডিং দিন।'),
            seedText_('Late complaints may not be accepted.', 'দেরিতে করা অভিযোগ গ্রহণ নাও করা হতে পারে।'),
            seedText_('The decision of the organizers is final.', 'আয়োজকদের সিদ্ধান্তই চূড়ান্ত।'),
          ],
        }),
      ]),
      seedSection_('prizes', 10, 'Prizes', 'পুরস্কার', [
        seedBlock_('prize-rules', 'prizes', 0, 'list', {
          style: 'bullet',
          items: [
            seedText_('Prizes are paid only after results are verified, and only to the registered winner by bKash or Nagad.', 'ফলাফল যাচাইয়ের পরই পুরস্কার দেওয়া হয়, এবং শুধু রেজিস্টার করা বিজয়ীকে বিকাশ বা নগদে পাঠানো হয়।'),
            seedText_('Winners must give a correct payment number. A wrong number is the winner’s responsibility.', 'বিজয়ীকে সঠিক পেমেন্ট নম্বর দিতে হবে। ভুল নম্বর দিলে তার দায় বিজয়ীর।'),
            seedText_('A disqualified team loses its right to any prize.', 'ডিসকোয়ালিফাই হওয়া টিম কোনো পুরস্কার পাবে না।'),
          ],
        }),
      ]),
      seedSection_('rule-changes', 11, 'Changes to the Rules', 'নিয়মে পরিবর্তন', [
        seedBlock_('rule-change-note', 'rule-changes', 0, 'paragraph', {
          text: seedText_(
            'Organizers may change the schedule or rules if needed. Any change is announced on the website and in the community group before it takes effect.',
            'প্রয়োজন হলে আয়োজকরা সময়সূচি বা নিয়ম বদলাতে পারেন। কোনো পরিবর্তন কার্যকর হওয়ার আগে ওয়েবসাইট ও কমিউনিটি গ্রুপে জানানো হবে।'
          ),
        }),
      ]),
    ],
  };

  writeRulebookCopy_('DRAFT', draft, 'SEED_IMPORT');
  publishInitialRulebookDefaults();
  Logger.log('Imported the bilingual Rulebook into DRAFT and PUBLISHED as version 1. Organizers can edit the draft and publish future changes from Control Room.');
}
