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
};

const LEADERBOARD_MODES = ['SOLO', 'DUO', 'SQUAD'];
const LEADERBOARD_MAPS = ['Bermuda', 'Purgatory', 'Kalahari', 'NeXTerra', 'Solara'];
const LEADERBOARD_PLAYER_COUNT = { SOLO: 1, DUO: 2, SQUAD: 4 };
const LEADERBOARD_DEFAULT_PLACEMENT_POINTS = [12, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0];
const LEADERBOARD_DEFAULT_TIEBREAKERS = ['KILLS', 'BOOYAH'];

const HEADERS = {
  [SHEET_NAMES.CONFIG]: ['key', 'value', 'updated_time', 'updated_by'],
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
      case 'public.register':
        return jsonResponse_(handlePublicRegister_(payload, clientIp));
      case 'public.lookupStatus':
        return jsonResponse_(handlePublicLookupStatus_(payload, clientIp));
      case 'public.getRoom':
        return jsonResponse_(handlePublicGetRoom_(payload, clientIp));
      case 'public.getLeaderboard':
        return jsonResponse_(handlePublicGetLeaderboard_());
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

function handlePublicGetConfig_() {
  const cfg = getConfigMap_();
  const counts = getSlotCounts_();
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

function handlePublicRegister_(payload, clientIp) {
  checkRateLimit_('reg_' + clientIp, 10, 600);

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return { ok: false, error: 'Server is busy processing registrations. Please retry in a few seconds.' };
  }

  try {
    const cfg = getConfigMap_();
    if (String(cfg.registration_status || 'OPEN').trim().toUpperCase() !== 'OPEN') {
      return { ok: false, error: 'Registration is currently closed.' };
    }
    const mode = String(payload.mode || '').toUpperCase();
    const enabledModes = (cfg.enabled_modes || '').split(',').map((m) => m.trim().toUpperCase());
    if (!enabledModes.includes(mode)) {
      return { ok: false, error: 'Selected tournament mode is not enabled.' };
    }

    const teamName = sanitizeText_(payload.teamName, 40);
    const leaderName = sanitizeText_(payload.leaderName, 40);
    const leaderPhone = normalizeBdPhone_(payload.leaderPhone);
    const players = Array.isArray(payload.players) ? payload.players : [];
    const subName = sanitizeText_(payload.subName || '', 40);
    const subUid = sanitizeUid_(payload.subUid || '');
    const hasSubstitute = String(payload.subName == null ? '' : payload.subName).trim() !== '' ||
      String(payload.subUid == null ? '' : payload.subUid).trim() !== '';

    if (!leaderName || !leaderPhone) {
      return { ok: false, error: 'Valid leader name and Bangladesh phone number are required.' };
    }
    if ((mode === 'DUO' || mode === 'SQUAD') && !teamName) {
      return { ok: false, error: 'Team name is required for Duo and Squad.' };
    }

    const requiredPlayers = mode === 'SOLO' ? 1 : mode === 'DUO' ? 2 : 4;
    if (players.length !== requiredPlayers) {
      return { ok: false, error: mode + ' requires exactly ' + requiredPlayers + ' player(s).' };
    }

    const cleanPlayers = [];
    const uidSet = new Set();
    for (let i = 0; i < players.length; i++) {
      const pName = sanitizeText_(players[i].name, 40);
      const pUid = sanitizeUid_(players[i].uid);
      if (!pName || !pUid) {
        return { ok: false, error: 'All required players must have a valid IGN and Free Fire UID (8-12 digits).' };
      }
      if (uidSet.has(pUid)) {
        return { ok: false, error: 'Duplicate Free Fire UIDs within the same roster are not allowed.' };
      }
      uidSet.add(pUid);
      cleanPlayers.push({ name: pName, uid: pUid });
    }

    if (hasSubstitute) {
      if (subName.length < 2 || !subUid) {
        return { ok: false, error: 'If adding a substitute, provide both a valid name and 8-12 digit Free Fire UID.' };
      }
      if (!/^\d{8,12}$/.test(subUid)) {
        return { ok: false, error: 'Substitute Free Fire UID must be 8-12 digits.' };
      }
      if (uidSet.has(subUid)) {
        return { ok: false, error: 'Substitute UID cannot match a main roster UID.' };
      }
    }

    const method = String(payload.paymentMethod || '').toUpperCase();
    if (method !== 'BKASH' && method !== 'NAGAD') {
      return { ok: false, error: 'Only bKash or Nagad payments are accepted.' };
    }
    const senderPhone = normalizeBdPhone_(payload.senderPhone);
    const transactionId = sanitizeTrxId_(payload.transactionId);
    const expectedAmount = Number(cfg['entry_fee_' + mode.toLowerCase()] || 0);
    const submittedAmount = Number(payload.amount || 0);

    if (!senderPhone || !transactionId) {
      return { ok: false, error: 'Valid sender phone and Transaction ID are required.' };
    }
    if (submittedAmount !== expectedAmount) {
      return { ok: false, error: 'Submitted amount does not match the entry fee of ' + expectedAmount + ' BDT.' };
    }

    const counts = getSlotCounts_();
    const maxSlots = Number(cfg['max_slots_' + mode.toLowerCase()] || 0);
    if (counts[mode] >= maxSlots) {
      return { ok: false, error: mode + ' slots are full.' };
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const regSheet = ss.getSheetByName(SHEET_NAMES.REGISTRATIONS);
    const paySheet = ss.getSheetByName(SHEET_NAMES.PAYMENTS);

    const regRows = regSheet.getDataRange().getValues();
    if (hasActiveRegistration_(regRows, mode, leaderPhone)) {
      return { ok: false, error: 'This phone number already has an active registration in ' + mode + '.' };
    }

    const payRows = paySheet.getDataRange().getValues();
    for (let i = 1; i < payRows.length; i++) {
      if (String(payRows[i][4]).toUpperCase() === transactionId) {
        return { ok: false, error: 'This Transaction ID has already been submitted.' };
      }
    }

    const registrationId = 'REG-' + mode.slice(0, 2) + '-' + generateRandomHex_(6).toUpperCase();
    const paymentId = 'PAY-' + generateRandomHex_(8).toUpperCase();
    const rawTeamCode = generateTeamCode_();
    const teamCodeHash = sha256Hex_(rawTeamCode);
    const now = new Date().toISOString();

    const teamCodeColumn = HEADERS[SHEET_NAMES.REGISTRATIONS].length;
    const teamCodeHeader = regSheet.getRange(1, teamCodeColumn);
    if (String(teamCodeHeader.getValue()).trim() !== 'team_code') {
      teamCodeHeader.setValue('team_code');
    }

    setNextRowTextFormats_(regSheet, [2, 6, 9, 13]);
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
      for (let i = 1; i < entriesRows.length; i++) {
        if (
          String(entriesRows[i][1]).toUpperCase() === mode &&
          String(entriesRows[i][3]).trim().toLowerCase() === entryName.toLowerCase()
        ) {
          return { ok: false, error: 'An entry with this name already exists in ' + mode + '.' };
        }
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
