import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './supabase_config.js';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const root = document.getElementById('game-container');
const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const loungePlaylist = [
  'assets/audio/lounge-music.mp3',
  'assets/audio/lounge-music2.mp3',
  'assets/audio/lounge-music4.mp3',
  'assets/audio/lounge-music5.mp3',
  'assets/audio/lounge-music6.mp3',
  'assets/audio/lounge-music7.mp3',
  'assets/audio/lounge-music8.mp3',
  'assets/audio/lounge-music9.mp3',
  'assets/audio/lounge-music10.mp3',
  'assets/audio/lounge-music12.mp3',
  'assets/audio/lounge-music13.mp3',
  'assets/audio/lounge-music14.mp3',
  'assets/audio/lounge-music15.mp3',
];

const christmasPlaylist = [
  'assets/audio/christmas (1).mp3',
  'assets/audio/christmas (2).mp3',
  'assets/audio/christmas (3).mp3',
  'assets/audio/christmas (4).mp3',
  'assets/audio/christmas (5).mp3',
  'assets/audio/christmas (6).mp3',
  'assets/audio/christmas (7).mp3',
  'assets/audio/christmas (8).mp3',
  'assets/audio/christmas (9).mp3',
];

// 11 = December, 0 = January (based on the user's local device clock)
const currentMonth = new Date().getMonth();
const isHolidaySeason = currentMonth === 11 || currentMonth === 0;
const playlist = isHolidaySeason ? christmasPlaylist : loungePlaylist;

const hotPlaylist = [
  'assets/audio/hot-streak1.mp3',
  'assets/audio/hot-streak2.mp3',
  'assets/audio/hot-streak3.mp3',
];

const gamblerTrack = 'assets/audio/The Gambler.mp3';
const loserTrack = 'assets/audio/Im A Loser (Remastered 2009).mp3';
const championTrack = 'assets/audio/We Are The Champions (Remastered 2011).mp3';
const diesIraeTrack = 'assets/audio/dies-irae.mp3';
const lacrimosaTrack = 'assets/audio/lacrimosa.mp3';

const EGG_COOLDOWN_MS = 45 * 60 * 1000;
const HOT_COOLDOWN_MS = 120 * 60 * 1000;
const LOSER_COOLDOWN_MS = 180 * 60 * 1000;
let TARGET_VOL = 0.35;
let shuffledQueue = [];
let currentLoungeTrack = null;
let playingSpecialTrack = false;
let hotStreakQueue = [];

function nextShuffledLoungeTrack() {
  if (shuffledQueue.length === 0) {
    shuffledQueue = [...playlist];
    for (let i = shuffledQueue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffledQueue[i], shuffledQueue[j]] = [shuffledQueue[j], shuffledQueue[i]];
    }
    if (shuffledQueue.length > 1 && shuffledQueue[0] === currentLoungeTrack) {
      shuffledQueue.push(shuffledQueue.shift());
    }
  }
  currentLoungeTrack = shuffledQueue.shift();
  return currentLoungeTrack;
}

const deckA = new Audio(nextShuffledLoungeTrack());
const deckB = new Audio();
deckA.volume = TARGET_VOL;
deckB.volume = 0;
deckA.preload = 'auto';
deckB.preload = 'auto';
let activeDeck = deckA;
let fadeTimer = null;

const music = {
  get paused() { return activeDeck.paused; },
  play() { return activeDeck.play(); },
  pause() {
    clearInterval(fadeTimer);
    deckA.pause();
    deckB.pause();
  },
};

function crossfadeTo(src, isSpecial = false) {
  if (!settings.music) return;
  const outgoing = activeDeck;
  const incoming = activeDeck === deckA ? deckB : deckA;
  activeDeck = incoming;
  playingSpecialTrack = isSpecial;

  clearInterval(fadeTimer);
  incoming.src = src;
  incoming.volume = 0;
  incoming.load();

  incoming.play().then(() => {
    const steps = 20;
    const stepMs = 75;
    let step = 0;
    const startOutVol = outgoing.volume;

    fadeTimer = setInterval(() => {
      step++;
      const ratio = Math.min(1, step / steps);
      incoming.volume = Number((TARGET_VOL * ratio).toFixed(3));
      outgoing.volume = Number((startOutVol * (1 - ratio)).toFixed(3));
      if (step >= steps) {
        clearInterval(fadeTimer);
        outgoing.pause();
        outgoing.volume = 0;
      }
    }, stepMs);
  }).catch(() => {
    activeDeck = outgoing;
    window.addEventListener('pointerdown', ensureMusicPlaying, { once: true });
    window.addEventListener('keydown', ensureMusicPlaying, { once: true });
  });
}

function canTriggerEgg(key, cooldownMs = EGG_COOLDOWN_MS) {
  const last = Number(localStorage.getItem('egg_cd_' + key) || 0);
  return Date.now() - last >= cooldownMs;
}

function playSpecialTrack(src, cooldownKey, cooldownMs = EGG_COOLDOWN_MS) {
  if (!settings.music) return;
  if (cooldownKey) localStorage.setItem('egg_cd_' + cooldownKey, String(Date.now()));
  hotStreakQueue = [];
  crossfadeTo(src, true);
}

function startHotPlaylist() {
  if (!settings.music || hotPlaylist.length === 0) return;
  localStorage.setItem('egg_cd_hotstreak', String(Date.now()));
  hotStreakQueue = hotPlaylist.slice(1);
  crossfadeTo(hotPlaylist[0], true);
}

function handleTrackEnded() {
  if (hotStreakQueue.length > 0) {
    const nextHot = hotStreakQueue.shift();
    crossfadeTo(nextHot, true);
    return;
  }
  if (!playingSpecialTrack && Math.random() < 0.01 && canTriggerEgg('gambler')) {
    playSpecialTrack(gamblerTrack, 'gambler');
  } else {
    crossfadeTo(nextShuffledLoungeTrack(), false);
  }
}

function check1v1LossStreakEasterEgg() {
  if (!profile) return;
  const completed1v1 = allChallenges
    .filter(c => c.status === 'completed' && (c.challenger_tag === profile.tag || c.opponent_tag === profile.tag))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  if (completed1v1.length < 3) return;
  const lastThree = completed1v1.slice(0, 3);
  const lostThreeStraight = lastThree.every(c =>
    c.winner_tag && c.winner_tag !== 'TIE' && c.winner_tag !== profile.tag
  );

  if (lostThreeStraight && Math.random() < 0.25) {
    const pool = [];
    if (canTriggerEgg('gambler', 90 * 60 * 1000)) pool.push({ src: gamblerTrack, key: 'gambler' });
    if (canTriggerEgg('loser', LOSER_COOLDOWN_MS)) pool.push({ src: loserTrack, key: 'loser' });
    if (pool.length > 0) {
      const pick = pool[Math.floor(Math.random() * pool.length)];
      playSpecialTrack(pick.src, pick.key);
    }
  }
}

[deckA, deckB].forEach(deck => {
  deck.addEventListener('ended', () => { if (deck === activeDeck) handleTrackEnded(); });
  deck.addEventListener('error', () => { if (deck === activeDeck && settings.music) setTimeout(handleTrackEnded, 500); });
});

function checkEasterEggTriggers(finalScore, isMoon, recentScores) {
  // 1. Tragic Cold Stretch -> Dies Irae or Lacrimosa
  // Standard: 3 straight under 27, 2 straight under 22, or <= 16
  // Moon: 3 straight over 15, 2 straight over 20, or >= 30
  {
    const lastTwo = recentScores.slice(-2);
    const lastThree = recentScores.slice(-3);
    const isTragic = isMoon
      ? (finalScore >= 30
        || (lastTwo.length === 2 && lastTwo.every(s => s > 20))
        || (lastThree.length === 3 && lastThree.every(s => s > 15)))
      : (finalScore <= 16
        || (lastTwo.length === 2 && lastTwo.every(s => s < 22))
        || (lastThree.length === 3 && lastThree.every(s => s < 27)));

    if (isTragic) {
      const tragicTracks = [];
      if (canTriggerEgg('dies_irae', 30 * 60 * 1000)) tragicTracks.push({ src: diesIraeTrack, key: 'dies_irae' });
      if (canTriggerEgg('lacrimosa', 30 * 60 * 1000)) tragicTracks.push({ src: lacrimosaTrack, key: 'lacrimosa' });
      if (tragicTracks.length > 0) {
        const pick = tragicTracks[Math.floor(Math.random() * tragicTracks.length)];
        playSpecialTrack(pick.src, pick.key);
        return;
      }
    }
  }

  // 2. Massive Single-Game Win ("We Are the Champions"): Shoot the Moon (<= 8) OR 60+ pts in Standard (2-hr cooldown)
  const bigWin = isMoon ? finalScore <= 8 : finalScore >= 60;
  if (bigWin && canTriggerEgg('champion', 120 * 60 * 1000)) {
    playSpecialTrack(championTrack, 'champion');
    return;
  }

  // 3. 7-Hand Hot Streak Playlist: Average >= 38 over past 7 hands (2-hr cooldown)
  if (!isMoon && recentScores.length >= 7 && hotStreakQueue.length === 0 && canTriggerEgg('hotstreak', HOT_COOLDOWN_MS)) {
    const lastSeven = recentScores.slice(-7);
    const avg7 = lastSeven.reduce((sum, v) => sum + v, 0) / 7;
    if (avg7 >= 38) {
      startHotPlaylist();
      return;
    }
  }

  // 4. 8-Game Cold Slump ("The Gambler" or "I'm a Loser"): Average < 28 over last 8 games
  if (recentScores.length >= 8) {
    const lastEight = recentScores.slice(-8);
    const avg8 = lastEight.reduce((sum, v) => sum + v, 0) / 8;
    const inSlump = isMoon ? avg8 > 20 : avg8 < 28;

    if (inSlump) {
      const availableSlumpTracks = [];
      if (canTriggerEgg('gambler', 90 * 60 * 1000)) availableSlumpTracks.push({ src: gamblerTrack, key: 'gambler' });
      if (canTriggerEgg('loser', LOSER_COOLDOWN_MS)) availableSlumpTracks.push({ src: loserTrack, key: 'loser' });

      if (availableSlumpTracks.length > 0) {
        const pick = availableSlumpTracks[Math.floor(Math.random() * availableSlumpTracks.length)];
        playSpecialTrack(pick.src, pick.key);
      }
    }
  }
}

const snap = new Audio('assets/audio/card-snap.mp3');
snap.volume = 0.15;
const load = (k, d) => JSON.parse(localStorage.getItem(k) ?? 'null') ?? d;
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const COIN = `<svg class="coin-svg" viewBox="0 0 20 20" aria-hidden="true"><defs><radialGradient id="cg" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="#fef9c3"/><stop offset="45%" stop-color="#f3d27a"/><stop offset="85%" stop-color="#b88928"/><stop offset="100%" stop-color="#855d12"/></radialGradient></defs><circle cx="10" cy="10" r="9" fill="url(#cg)" stroke="#fef08a" stroke-width="1"/><circle cx="10" cy="10" r="6.2" fill="none" stroke="#92400e" stroke-opacity=".45" stroke-width="1"/><path d="M10 6.2v7.6" stroke="#78350f" stroke-opacity=".65" stroke-width="1.6" stroke-linecap="round"/></svg>`;
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let settings = {
  music: true,
  musicVolume: 0.35,
  sfx: true,
  quick: false,
  speed: 0.55,
  why: false,
  autofill: true,
  comboColors: true,
  hiddenCrib: true,
  freePlayMeter: true,
  showCeiling: false,
  showCardOdds: true,
  ...load('cotd_settings', {}),
};
TARGET_VOL = Number(settings.musicVolume ?? 0.35);
deckA.volume = TARGET_VOL;
let profile = load('cotd_profile', null);
let game = load('cotd_game', null);
let allGames = [];
let profiles = [];
let champions = [];
let livePot = 10;
let deviceId = localStorage.getItem('cotd_device_id');
let dailyStarting = false;
let allChallenges = [];
let active1v1Id = null;

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function logSupabaseError(action, error) {
  if (error) console.error(`[Supabase] ${action} failed:`, error);
}

function getLocalFriends(tag) {
  if (!tag) return [];
  const stored = load(`cotd_friends_${String(tag).toUpperCase()}`, []);
  return Array.isArray(stored) ? stored.map(t => String(t).toUpperCase()) : [];
}

function mapProfile(row) {
  const tag = String(row.tag || '').toUpperCase();
  const dbFriends = Array.isArray(row.friends) ? row.friends.map(t => String(t).toUpperCase()) : [];
  const localFriends = getLocalFriends(tag);
  const merged = Array.from(new Set([...dbFriends, ...localFriends]));
  return {
    tag: row.tag,
    initials: row.initials,
    tagNumber: Number(row.tag_number ?? 0),
    pin: row.pin,
    deviceId: row.device_id,
    coins: Number(row.coins ?? 100),
    friends: merged,
    createdAt: row.created_at,
  };
}

function getMyFriends() {
  if (!profile) return [];
  const list = Array.isArray(profile.friends) ? profile.friends : getLocalFriends(profile.tag);
  return Array.from(new Set(list.map(t => String(t).toUpperCase())));
}

async function toggleFriend(targetTag) {
  if (!profile) return;
  const clean = String(targetTag || '').trim().toUpperCase();
  if (!clean || clean === profile.tag) return;
  const current = getMyFriends();
  const exists = current.includes(clean);
  const next = exists ? current.filter(t => t !== clean) : [...current, clean];
  profile.friends = next;
  save(`cotd_friends_${profile.tag}`, next);
  save('cotd_profile', profile);
  const { error } = await supabase.from('profiles').update({ friends: next }).eq('tag', profile.tag);
  logSupabaseError('update friends list', error);
}

function mapGame(row) {
  return {
    id: row.id,
    playerTag: row.player_tag,
    mode: row.mode,
    isMoonShot: Boolean(row.is_moon_shot),
    score: Number(row.score ?? 0),
    coinsDelta: Number(row.coins_delta ?? 0),
    potPayout: Number(row.pot_payout ?? 0),
    dateKey: row.date_key ?? String(row.created_at ?? '').slice(0, 10),
    boardSnapshot: row.board_snapshot,
    createdAt: row.created_at,
  };
}

const GLOBAL_POT_KEY = 'global';

async function fetchPersistentPotRow() {
  // Prefer the persistent 'global' row; if not created yet, seed it from the most recent pot row or 10
  let { data: row, error } = await supabase.from('daily_pots').select('*').eq('date_key', GLOBAL_POT_KEY).maybeSingle();
  logSupabaseError('load persistent pot', error);

  if (!row && !error) {
    const latest = await supabase.from('daily_pots').select('pot_amount').order('updated_at', { ascending: false }).limit(1).maybeSingle();
    const startingAmount = Number(latest.data?.pot_amount ?? 10);
    const created = await supabase.from('daily_pots').insert({ date_key: GLOBAL_POT_KEY, pot_amount: startingAmount, settled: false }).select('*').single();
    logSupabaseError('create persistent pot', created.error);
    row = created.data;
    if (!row && created.error?.code === '23505') {
      const retry = await supabase.from('daily_pots').select('*').eq('date_key', GLOBAL_POT_KEY).single();
      row = retry.data;
    }
  }
  return row;
}

async function refreshCloudData() {
  const [gamesRes, profilesRes, potRow, championsRes, challengesRes] = await Promise.all([
    supabase.from('games').select('*').order('created_at', { ascending: false }),
    supabase.from('profiles').select('*').order('tag'),
    fetchPersistentPotRow(),
    supabase.from('daily_champions').select('*').order('date_key', { ascending: false }),
    supabase.from('challenges_1v1').select('*').order('created_at', { ascending: false }),
  ]);
  logSupabaseError('load games', gamesRes.error);
  logSupabaseError('load profiles', profilesRes.error);
  logSupabaseError('load daily champions', championsRes.error);
  logSupabaseError('load 1v1 challenges', challengesRes.error);
  if (gamesRes.data) allGames = gamesRes.data.map(mapGame);
  if (profilesRes.data) profiles = profilesRes.data.map(mapProfile);
  if (potRow) livePot = Number(potRow.pot_amount ?? 10);
  if (championsRes.data) champions = championsRes.data;
  if (challengesRes.data) {
    allChallenges = challengesRes.data;
    await expireStale1v1Challenges();
  }
  renderHud();
}

async function settlePastDailyPots() {
  if (!profile) return;
  const today = todayKey();

  const { data: pastGames, error } = await supabase
    .from('games')
    .select('*')
    .eq('mode', 'daily')
    .eq('is_moon_shot', false)
    .lt('date_key', today)
    .gte('score', 51)
    .eq('pot_payout', 0);

  if (error || !pastGames || pastGames.length === 0) return;

  const byDate = {};
  for (const g of pastGames) {
    (byDate[g.date_key] ??= []).push(g);
  }

  for (const [dKey, winners] of Object.entries(byDate)) {
    const { data: existingChamp } = await supabase
      .from('daily_champions')
      .select('id')
      .eq('date_key', dKey)
      .maybeSingle();
    if (existingChamp) continue;

    const potRow = await fetchPersistentPotRow();
    const currentPot = Number(potRow?.pot_amount ?? 10);
    const pot1Pool = Math.floor(currentPot * 0.40);
    const pot2Pool = Math.floor(currentPot * 0.60);

    const tier1 = winners.filter(g => g.score >= 51 && g.score <= 55);
    const tier2 = winners.filter(g => g.score >= 56);

    const pay1 = tier1.length ? Math.max(6, Math.floor(pot1Pool / tier1.length)) : 0;
    const pay2 = tier2.length ? Math.max(6, Math.floor(pot2Pool / tier2.length)) : 0;

    let totalPaid = 0;

    for (const w of tier1) {
      const { data: claimed } = await supabase
        .from('games')
        .update({ pot_payout: pay1, coins_delta: Number(w.coins_delta || 0) + pay1 })
        .eq('id', w.id)
        .eq('pot_payout', 0)
        .select('*');
      if (claimed?.length) {
        totalPaid += pay1;
        if (w.player_tag === profile.tag) {
          await changeCoins(pay1);
        } else {
          const { data: pRow } = await supabase.from('profiles').select('coins').eq('tag', w.player_tag).maybeSingle();
          if (pRow) await supabase.from('profiles').update({ coins: Number(pRow.coins) + pay1 }).eq('tag', w.player_tag);
        }
      }
    }

    for (const w of tier2) {
      const { data: claimed } = await supabase
        .from('games')
        .update({ pot_payout: pay2, coins_delta: Number(w.coins_delta || 0) + pay2 })
        .eq('id', w.id)
        .eq('pot_payout', 0)
        .select('*');
      if (claimed?.length) {
        totalPaid += pay2;
        if (w.player_tag === profile.tag) {
          await changeCoins(pay2);
        } else {
          const { data: pRow } = await supabase.from('profiles').select('coins').eq('tag', w.player_tag).maybeSingle();
          if (pRow) await supabase.from('profiles').update({ coins: Number(pRow.coins) + pay2 }).eq('tag', w.player_tag);
        }
      }
    }

    if (totalPaid > 0) {
      await adjustDailyPot(-totalPaid);
    }

    const topWinner = [...winners].sort((a, b) => b.score - a.score)[0];
    if (topWinner) {
      await supabase.from('daily_champions').insert({
        date_key: dKey,
        player_tag: topWinner.player_tag,
        winning_score: topWinner.score,
        board_snapshot: topWinner.board_snapshot,
      });
    }
  }
}

async function expireStale1v1Challenges() {
  if (!profile) return;
  const today = todayKey();
  let changed = false;

  for (const c of allChallenges) {
    if (c.status === 'completed' || c.status === 'expired') continue;
    if (!c.date_key || c.date_key >= today) continue;

    const stake = Number(c.stake || 2);
    const oScores = Array.isArray(c.opponent_scores) ? c.opponent_scores : [];

    const { error } = await supabase
      .from('challenges_1v1')
      .update({ status: 'expired', winner_tag: 'EXPIRED', coins_won: 0 })
      .eq('id', c.id)
      .neq('status', 'expired');

    if (!error) {
      changed = true;
      if (c.challenger_tag === profile.tag) {
        await changeCoins(stake);
      } else {
        const cProf = profiles.find(p => p.tag === c.challenger_tag);
        if (cProf) await supabase.from('profiles').update({ coins: Number(cProf.coins) + stake }).eq('tag', c.challenger_tag);
      }
      if (c.status === 'active' || oScores.length > 0) {
        if (c.opponent_tag === profile.tag) {
          await changeCoins(stake);
        } else {
          const oProf = profiles.find(p => p.tag === c.opponent_tag);
          if (oProf) await supabase.from('profiles').update({ coins: Number(oProf.coins) + stake }).eq('tag', c.opponent_tag);
        }
      }
    }
  }

  if (changed) {
    const { data } = await supabase.from('challenges_1v1').select('*').order('created_at', { ascending: false });
    if (data) allChallenges = data;
  }
}
const SABOTAGE_ROUNDS = {
  1: { pool: 4, burn: 2, reveal: 1, chooseReveal: 1, randomReveal: 0 },
  2: { pool: 6, burn: 4, reveal: 2, chooseReveal: 1, randomReveal: 1 },
  3: { pool: 8, burn: 6, reveal: 3, chooseReveal: 2, randomReveal: 1 },
};

function isSabotageMatch(c) {
  return c?.scoring_rule === 'sabotage_4';
}

function defaultSabotageState(matchMeta = null) {
  return {
    cBurned: [],
    oBurned: [],
    cKnown: [],
    oKnown: [],
    cSavedLast: [],
    oSavedLast: [],
    cPending: null,
    oPending: null,
    resolvedRounds: [],
    matchMeta: matchMeta || null,
  };
}

function getMatchMeta1v1(c) {
  return c?.sabotage_state?.matchMeta || null;
}

function randomSeedString1v1() {
  const arr = new Uint32Array(3);
  crypto.getRandomValues(arr);
  return `m1v1-${arr[0].toString(36)}-${arr[1].toString(36)}-${arr[2].toString(36)}`;
}

function evaluateSeedMetric1v1(seedStr, isMoonFloor = false, excludedCards = []) {
  const deck = makeDeck(seedStr, excludedCards);
  if (deck.length < 21) return null;
  const grid = deck.slice(0, 16);
  const crib = deck.slice(16, 20);
  const cut = deck[20];
  if (isMoonFloor) {
    const fl = computeMinGridFloor(grid, crib, cut, true);
    return fl ? fl.minScore : null;
  }
  const cl = computeMaxGridCeiling(grid, crib, cut, true);
  return cl ? cl.maxScore : null;
}

function generateFair1v1MatchMeta(isMoonBattle = false, isSabotage = false) {
  const isMoonFloor = Boolean(isMoonBattle) && !isSabotage;
  const candidates = [];

  // Strictly match each hand by exact max ceiling (guarantees identical bracket too)
  const byCeiling = {};
  const usablePairs = [];
  let attempts = 0;
  while (usablePairs.length < 4 && attempts < 240) {
    attempts++;
    const seed = randomSeedString1v1();
    const val = evaluateSeedMetric1v1(seed, isMoonFloor, []);
    if (typeof val !== 'number') continue;
    const cand = { seed, val, bracket: getCeilingBracket(val) };
    if (!byCeiling[val]) byCeiling[val] = [];
    byCeiling[val].push(cand);
    if (byCeiling[val].length >= 2) {
      const a = byCeiling[val].pop();
      const b = byCeiling[val].pop();
      usablePairs.push([a, b]);
    }
  }

  // Only fall back to exact bracket pairing if 4 exact-ceiling pairs weren't found
  if (usablePairs.length < 4) {
    const leftovers = Object.values(byCeiling).flat();
    const byBracket = {};
    for (const cand of leftovers) {
      (byBracket[cand.bracket] ??= []).push(cand);
    }
    for (const list of Object.values(byBracket)) {
      while (list.length >= 2 && usablePairs.length < 4) {
        usablePairs.push([list.pop(), list.pop()]);
      }
    }
  }

  if (usablePairs.length < 4) return null;

  const chosen = usablePairs.slice(0, 4);
  const cSet = chosen.map(p => p[0]);
  const oSet = chosen.map(p => p[1]);
  return {
    equalTarget: cSet.reduce((s, x) => s + x.val, 0),
    metricType: isMoonFloor ? 'min' : 'max',
    cSeeds: cSet.map(x => x.seed),
    oSeeds: oSet.map(x => x.seed),
    cCeilings: cSet.map(x => x.val),
    oCeilings: oSet.map(x => x.val),
    cBrackets: cSet.map(x => x.bracket),
    oBrackets: oSet.map(x => x.bracket),
    cActuals: [],
    oActuals: [],
  };

  const mean1 = candidates.reduce((s, x) => s + x.val, 0) / candidates.length;
  const var1 = candidates.reduce((s, x) => s + (x.val - mean1) ** 2, 0) / candidates.length;
  const mu4 = mean1 * 4;
  const sigma4 = Math.max(2, Math.sqrt(var1 * 4));

  // Box-Muller Gaussian bell curve around 4-hand mean
  const u1 = Math.max(1e-6, Math.random());
  const u2 = Math.random();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  const bellTarget = Math.round(mu4 + Math.max(-1.6, Math.min(1.6, z)) * sigma4);

  // Build all pairs of distinct candidate indices
  const pairs = [];
  for (let i = 0; i < candidates.length; i++) {
    for (let j = i + 1; j < candidates.length; j++) {
      pairs.push({ i, j, sum: candidates[i].val + candidates[j].val });
    }
  }

  // Group disjoint 4-tuples by exact 4-hand sum
  const byTotal = new Map();
  for (let a = 0; a < pairs.length; a++) {
    const p1 = pairs[a];
    for (let b = a + 1; b < pairs.length; b++) {
      const p2 = pairs[b];
      if (p1.i === p2.i || p1.i === p2.j || p1.j === p2.i || p1.j === p2.j) continue;
      const totalSum = p1.sum + p2.sum;
      const list = byTotal.get(totalSum);
      const quad = [p1.i, p1.j, p2.i, p2.j];
      if (!list) byTotal.set(totalSum, [quad]);
      else if (list.length < 18) list.push(quad);
    }
  }

  // Find a total closest to bellTarget that has two completely disjoint sets of 4 hands
  const totalsSorted = [...byTotal.keys()].sort((a, b) => Math.abs(a - bellTarget) - Math.abs(b - bellTarget));
  for (const tot of totalsSorted) {
    const quads = byTotal.get(tot);
    for (let x = 0; x < quads.length; x++) {
      const qA = quads[x];
      const setA = new Set(qA);
      for (let y = x + 1; y < quads.length; y++) {
        const qB = quads[y];
        if (!qB.some(idx => setA.has(idx))) {
          return {
            equalTarget: tot,
            metricType: isMoonFloor ? 'min' : 'max',
            cSeeds: qA.map(idx => candidates[idx].seed),
            oSeeds: qB.map(idx => candidates[idx].seed),
            cCeilings: qA.map(idx => candidates[idx].val),
            oCeilings: qB.map(idx => candidates[idx].val),
            cActuals: [],
            oActuals: [],
          };
        }
      }
    }
  }
  return null;
}

function sumAllHands1v1(entries) {
  return (Array.isArray(entries) ? entries : [])
    .slice(0, 4)
    .map(item => (typeof item === 'object' && item !== null ? Number(item.score) : Number(item)))
    .filter(Number.isFinite)
    .reduce((sum, x) => sum + x, 0);
}

function resolveSabotageRound(state, roundNum) {
  const cfg = SABOTAGE_ROUNDS[roundNum];
  if (!cfg || !state.cPending || !state.oPending) return state;

  const applyAttack = (attack, victimShield, existingBurned, existingKnown) => {
    const shieldSet = new Set((victimShield || []).map(cardKey));
    const burnedSet = new Set((existingBurned || []).map(cardKey));
    const knownSet = new Set((existingKnown || []).map(cardKey));

    const saved = [];
    const actualBurned = [];
    for (const c of (attack.burn || [])) {
      const k = cardKey(c);
      if (shieldSet.has(k)) {
        saved.push(c);
      } else if (!burnedSet.has(k)) {
        burnedSet.add(k);
        actualBurned.push(c);
      }
    }

    const chosenSet = new Set((attack.chosenReveal || []).map(cardKey));
    const revealedThisTurn = [];
    const unchosenActual = [];

    for (const c of actualBurned) {
      if (chosenSet.has(cardKey(c))) revealedThisTurn.push(c);
      else unchosenActual.push(c);
    }

    const neededRandom = Math.max(0, Math.min(actualBurned.length - revealedThisTurn.length, cfg.randomReveal));
    const pool = [...unchosenActual];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    for (let i = 0; i < neededRandom && pool.length > 0; i++) {
      revealedThisTurn.push(pool.shift());
    }

    const nextBurned = [...(existingBurned || []), ...actualBurned];
    const nextKnown = [...(existingKnown || [])];
    for (const c of revealedThisTurn) {
      if (!knownSet.has(cardKey(c))) {
        knownSet.add(cardKey(c));
        nextKnown.push(c);
      }
    }

    return { nextBurned, nextKnown, saved };
  };

  const oppRes = applyAttack(state.cPending, state.oPending.shield, state.oBurned, state.oKnown);
  const chalRes = applyAttack(state.oPending, state.cPending.shield, state.cBurned, state.cKnown);

  const prevResolved = Array.isArray(state.resolvedRounds) ? state.resolvedRounds : [];
  return {
    ...state,
    cBurned: chalRes.nextBurned,
    oBurned: oppRes.nextBurned,
    cKnown: chalRes.nextKnown,
    oKnown: oppRes.nextKnown,
    cSavedLast: chalRes.saved,
    oSavedLast: oppRes.saved,
    cPending: null,
    oPending: null,
    resolvedRounds: prevResolved.includes(roundNum) ? prevResolved : [...prevResolved, roundNum],
  };
}

function top3Total1v1(entries, isMoonBattle = false) {
  return sumAllHands1v1(entries);
}

function get1v1TierCoins(score, isMoon = false) {
  const s = Number(score);
  if (isMoon) {
    if (s <= 5)  return 10;
    if (s <= 10) return 5;
    if (s <= 14) return 1;
    if (s <= 20) return 0;
    if (s <= 25) return -1;
    if (s <= 30) return -2;
    return -5;
  }
  if (s >= 51) return 10;
  if (s >= 46) return 5;
  if (s >= 41) return 1;
  if (s >= 31) return 0;
  if (s >= 26) return -1;
  if (s >= 20) return -2;
  return -5;
}

function settle1v1TierMatch(pAScores = [], pBScores = [], isMoon = false) {
  const getVal = item => (typeof item === 'object' && item !== null ? Number(item.actualScore ?? item.score) : Number(item));
  let netA = 0;
  let aTotal = 0;
  let bTotal = 0;
  const rounds = [];
  for (let i = 0; i < Math.min(pAScores.length, pBScores.length); i++) {
    const aScore = getVal(pAScores[i]);
    const bScore = getVal(pBScores[i]);
    aTotal += aScore;
    bTotal += bScore;
    const aCoins = get1v1TierCoins(aScore, isMoon);
    const bCoins = get1v1TierCoins(bScore, isMoon);
    const diff = aCoins - bCoins;
    netA += diff;
    rounds.push({ round: i + 1, aScore, bScore, aCoins, bCoins, diff });
  }
  // Clamp to 0 if the player with the better total score would lose coins due to a Bounty Tier swing
  const aWonScore = isMoon ? aTotal < bTotal : aTotal > bTotal;
  const bWonScore = isMoon ? bTotal < aTotal : bTotal > aTotal;
  if ((aWonScore && netA < 0) || (bWonScore && netA > 0)) {
    netA = 0;
  }
  return { netA, netB: -netA, rounds };
}

function getCeilingBracket(maxScore) {
  if (maxScore <= 30) return '20-30';
  if (maxScore <= 35) return '31-35';
  if (maxScore <= 40) return '36-40';
  if (maxScore <= 45) return '41-45';
  if (maxScore <= 50) return '46-50';
  if (maxScore <= 56) return '51-56';
  return '57+';
}

function score1v1Series(entries, isMoonBattle = false) {
  const normalized = (Array.isArray(entries) ? entries : []).slice(0, 4).map(item =>
    typeof item === 'object' && item !== null
      ? { val: Number(item.score), missedMoon: Boolean(item.moonGambleMissed) }
      : { val: Number(item), missedMoon: false }
  );
  if (!normalized.length) return 0;
  const rawTotal = normalized.reduce((sum, x) => sum + x.val, 0);
  const missedCount = isMoonBattle ? 0 : normalized.filter(x => x.missedMoon).length;
  return rawTotal - missedCount * 2;
}
async function refreshLivePot() {
  const row = await fetchPersistentPotRow();
  if (row) {
    livePot = Number(row.pot_amount ?? 10);
    renderHud();
  }
}

async function getOrCreateAndIncrementPot() {
  const row = await fetchPersistentPotRow();
  if (!row) return false;
  const nextAmount = Number(row.pot_amount ?? 10) + 1;
  const updated = await supabase.from('daily_pots').update({ pot_amount: nextAmount, updated_at: new Date().toISOString() }).eq('date_key', GLOBAL_POT_KEY).select('*').single();
  logSupabaseError('increment persistent pot', updated.error);
  if (updated.data) livePot = Number(updated.data.pot_amount);
  renderHud();
  return !updated.error;
}

async function changeCoins(delta) {
  if (!profile || !delta) return;
  const nextCoins = Number(profile.coins) + delta;
  const { data, error } = await supabase.from('profiles').update({ coins: nextCoins }).eq('tag', profile.tag).select('coins').maybeSingle();
  logSupabaseError('update profile Coins', error);
  profile.coins = data ? Number(data.coins) : nextCoins;
  save('cotd_profile', profile);
  renderHud();
}

async function adjustDailyPot(delta) {
  if (!delta) return;
  const row = await fetchPersistentPotRow();
  if (!row) return;
  const amount = Math.max(0, Number(row.pot_amount ?? 0) + delta);
  const { data, error } = await supabase.from('daily_pots').update({ pot_amount: amount, updated_at: new Date().toISOString() }).eq('date_key', GLOBAL_POT_KEY).select('pot_amount').single();
  logSupabaseError('adjust persistent pot', error);
  if (data) {
    livePot = Number(data.pot_amount);
    renderHud();
  }
}

async function findProfileForDevice() {
  const cached = load('cotd_profile', null);
  if (cached?.tag) {
    const { data: byTag, error: tagErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('tag', cached.tag)
      .maybeSingle();
    logSupabaseError('find cached profile by tag', tagErr);
    if (byTag) {
      profile = mapProfile(byTag);
      save('cotd_profile', profile);
      return;
    }
  }

  const { data: rows, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('device_id', deviceId)
    .order('created_at', { ascending: false })
    .limit(1);
  logSupabaseError('find profile by device_id', error);
  if (rows && rows.length > 0) {
    profile = mapProfile(rows[0]);
    save('cotd_profile', profile);
    if (game?.playerTag && game.playerTag !== profile.tag) {
      game = null;
      save('cotd_game', null);
    }
  }
}

function makeDeviceId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return `device-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function rng(seed) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const cardKey = c => `${c.r}-${c.s}`;
const formatCardText = c => `${RANKS[c.r - 1]}${SUITS[c.s]}`;

function makeDeck(seedStr, excludedCards = []) {
  let h = 7;
  for (const c of seedStr) h = Math.imul(h ^ c.charCodeAt(0), 2654435761);
  const rand = seedStr ? rng(h) : Math.random;
  const blocked = new Set((excludedCards || []).map(cardKey));
  const deck = [];
  for (let s = 0; s < 4; s++) {
    for (let r = 1; r <= 13; r++) {
      if (!blocked.has(`${r}-${s}`)) deck.push({ r, s });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function scoreHand(hand, cut, isCrib) {
  const cards = cut ? [...hand, cut] : [...hand];
  const n = cards.length;
  const combos = [];
  const val = c => Math.min(c.r, 10);
  for (let m = 1; m < 1 << n; m++) {
    const idx = [...Array(n).keys()].filter(i => m & (1 << i));
    if (idx.length > 1 && idx.reduce((a, i) => a + val(cards[i]), 0) === 15) combos.push({ pts: 2, label: '15 for 2', idx, kind: '15' });
  }
  const groups = {};
  cards.forEach((c, i) => (groups[c.r] ??= []).push(i));
  for (const g of Object.values(groups)) {
    if (g.length === 2) combos.push({ pts: 2, label: 'Pair for 2', idx: g, kind: 'pair' });
    if (g.length === 3) combos.push({ pts: 6, label: 'Trips for 6', idx: g, kind: 'pair' });
    if (g.length === 4) combos.push({ pts: 12, label: 'Quads for 12', idx: g, kind: 'pair' });
  }
  for (let len = n; len >= 3; len--) {
    const runCombos = [];
    for (let m = 1; m < 1 << n; m++) {
      const idx = [...Array(n).keys()].filter(i => m & (1 << i));
      if (idx.length !== len) continue;
      const rs = idx.map(i => cards[i].r).sort((a, b) => a - b);
      if (rs.every((r, k) => k === 0 || r === rs[k - 1] + 1)) {
        runCombos.push({ pts: len, label: `Run of ${len}`, idx });
      }
    }
    if (runCombos.length > 0) {
      const runKind = runCombos.length >= 4 ? 'ddrun' : (runCombos.length >= 2 ? 'drun' : 'run');
      runCombos.forEach(rc => combos.push({ ...rc, kind: runKind }));
      break;
    }
  }
  if (hand.length === 4 && hand.every(c => c.s === hand[0].s)) {
    const five = cut && cut.s === hand[0].s;
    if (five) combos.push({ pts: 5, label: 'Flush for 5', idx: [0, 1, 2, 3, 4], kind: 'flush' });
    else if (!isCrib) combos.push({ pts: 4, label: 'Flush for 4', idx: [0, 1, 2, 3], kind: 'flush' });
  }
  if (cut) hand.forEach((c, i) => {
    if (c.r === 11 && c.s === cut.s) combos.push({ pts: 1, label: 'His Nobs for 1', idx: [i], kind: 'nobs' });
  });
  return combos;
}
const total = combos => combos.reduce((a, c) => a + c.pts, 0);

function payout(score, moon) {
  if (moon) return score <= 10 ? 10 : -5;
  if (score <= 10) return 10;
  if (score <= 20) return -5;
  if (score <= 25) return -2;
  if (score <= 30) return -1;
  if (score <= 40) return 0;
  if (score <= 45) return 1;
  if (score <= 50) return 5;
  return 0;
}

function cardHTML(c, back) {
  if (back) return '<div class="card back"></div>';
  const red = c.s === 1 || c.s === 2;
  return `<div class="card ${red ? 'red' : 'blk'}"><span class="r">${RANKS[c.r - 1]}</span><span class="s">${SUITS[c.s]}</span></div>`;
}

function el(html) {
  const d = document.createElement('div');
  d.innerHTML = html;
  return d.firstElementChild;
}

function render() {
  if (!profile) return renderSignup();
  root.innerHTML = `
    <header><button class="btn small" id="home">⌂</button><h1>Crib of the Day</h1>
    <span><button class="btn small" id="help">?</button> <button class="btn small" id="set">⚙</button></span></header>
    <div class="hud" id="hud"></div><div id="main"></div>`;
  root.querySelector('#home').onclick = () => {
    if (!game || game.done || game.mode === '1v1') {
      game = null;
      save('cotd_game', null);
      render();
    }
  };
  root.querySelector('#help').onclick = showRules;
  root.querySelector('#set').onclick = showSettings;
  renderHud();
  if (game) renderBoard(); else renderHome();
}
function hasPlayedDailyToday() {
  if (!profile) return false;
  const localKey = `cotd_daily_${profile.tag}`;
  return localStorage.getItem(localKey) === todayKey()
    || localStorage.getItem('cotd_daily') === todayKey()
    || allGames.some(g => g.playerTag === profile.tag && g.dateKey === todayKey() && (g.mode === 'daily' || (g.isMoonShot && g.coinsDelta !== 0)));
}

async function switchProfileByPin(rawPin) {
  const cleanPin = String(rawPin || '').trim();
  if (!/^\d{4}$/.test(cleanPin)) {
    return { ok: false, msg: 'Enter a valid 4-digit PIN.' };
  }
  const { data: matches, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('pin', Number(cleanPin))
    .limit(2);

  if (error) {
    logSupabaseError('lookup profile by pin', error);
    return { ok: false, msg: 'Could not check PIN. Try again.' };
  }
  if (!matches || matches.length === 0) {
    return { ok: false, msg: 'No player found with that 4-digit PIN.' };
  }

  const found = matches[0];
  await supabase.from('profiles').update({ device_id: deviceId }).eq('tag', found.tag);

  profile = mapProfile({ ...found, device_id: deviceId });
  save('cotd_profile', profile);
  game = null;
  save('cotd_game', null);
  await refreshCloudData();
  render();
  return { ok: true };
}

function showSwitchUserModal() {
  if (!profile) return;
  const m = modal(`<h3>Switch Player Profile</h3>
    <p style="font-size:12px; opacity:.85; margin:4px 0 10px;">
      Signed in as <b>${escapeHTML(profile.tag)}</b> (Your PIN: <b>${escapeHTML(profile.pin ?? '----')}</b>).<br>
      Enter another player's 4-digit PIN below to switch accounts:
    </p>
    <div class="row" style="gap:8px; margin:8px 0;">
      <input type="text" id="switch-pin-input" inputmode="numeric" maxlength="4" placeholder="4-digit PIN" style="flex:1; text-align:center; letter-spacing:4px; font-size:20px;">
      <button class="btn gold-btn" id="switch-pin-btn" type="button">Switch</button>
    </div>
    <p class="error-text" id="switch-pin-err" style="margin:4px 0;"></p>`);

  const pinInput = m.querySelector('#switch-pin-input');
  const pinBtn = m.querySelector('#switch-pin-btn');
  const pinErr = m.querySelector('#switch-pin-err');

  pinInput.addEventListener('input', e => {
    e.target.value = e.target.value.replace(/[^0-9]/g, '').slice(0, 4);
  });

  const submitPin = async () => {
    const val = pinInput.value.trim();
    if (val === String(profile.pin)) {
      pinErr.textContent = 'You are already signed into this profile.';
      return;
    }
    pinBtn.disabled = true;
    pinBtn.textContent = 'Switching…';
    const res = await switchProfileByPin(val);
    if (res.ok) {
      m.remove();
    } else {
      pinErr.textContent = res.msg;
      pinBtn.disabled = false;
      pinBtn.textContent = 'Switch';
    }
  };

  pinBtn.onclick = submitPin;
  pinInput.addEventListener('keydown', e => { if (e.key === 'Enter') submitPin(); });
  setTimeout(() => pinInput.focus(), 50);
}

function renderHud() {
  const hud = root.querySelector('#hud');
  if (!hud || !profile) return;
  const showPot = !game || game.mode === 'daily';
  hud.innerHTML = `<button type="button" class="pill" id="hud-tag-btn" title="Tap to switch player with 4-digit PIN" style="cursor:pointer; font-weight:700;">${escapeHTML(profile.tag)} ⇄</button><span class="pill">${COIN} ${Number(profile.coins)} Coins</span>` +
    (showPot ? `<span class="pill">Daily Pot: ${livePot} Coins</span>` : '') +
    (game?.mode === 'daily' && !game.done && Number.isInteger(game.predictedScore) ? `<span class="pill prediction-pill">Prediction: ${game.predictedScore} pts</span>` : '');
  const tagBtn = hud.querySelector('#hud-tag-btn');
  if (tagBtn) tagBtn.onclick = showSwitchUserModal;
}

function renderSignup() {
  root.innerHTML = `<header><h1>Crib of the Day</h1></header><div class="felt">
    <h3>Create Tag or Sign In</h3>
    <p>Enter <b>3 letters (A–Z)</b> to create a new Player Tag, or enter your <b>4-digit PIN</b> to load an existing profile.</p>
    <input type="text" id="ini" maxlength="4" autocomplete="off" placeholder="ACE or 1234" aria-label="Three-letter initials or 4-digit PIN">
    <button class="btn" id="go">Continue</button>
    <p id="signup-error" class="error-text"></p>
  </div>`;

  root.querySelector('#ini').addEventListener('input', e => {
    const raw = e.target.value.toUpperCase();
    if (/^\d/.test(raw)) {
      e.target.value = raw.replace(/[^0-9]/g, '').slice(0, 4);
    } else {
      e.target.value = raw.replace(/[^A-Z]/g, '').slice(0, 3);
    }
  });

  root.querySelector('#go').onclick = async () => {
    const btn = root.querySelector('#go');
    const errorBox = root.querySelector('#signup-error');
    const val = root.querySelector('#ini').value.trim().toUpperCase();

    if (/^\d{4}$/.test(val)) {
      btn.disabled = true;
      btn.textContent = 'Signing in…';
      const res = await switchProfileByPin(val);
      if (!res.ok) {
        errorBox.textContent = res.msg;
        btn.disabled = false;
        btn.textContent = 'Continue';
      }
      return;
    }

    if (!/^[A-Z]{3}$/.test(val)) {
      errorBox.textContent = 'Enter 3 letters (e.g. ACE) or a 4-digit PIN.';
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Creating…';
    const existing = await supabase.from('profiles').select('*').eq('device_id', deviceId).maybeSingle();
    logSupabaseError('check device profile before creation', existing.error);
    if (existing.data) {
      profile = mapProfile(existing.data);
      save('cotd_profile', profile);
      await refreshCloudData();
      render();
      return;
    }
    const highest = await supabase.from('profiles').select('tag_number').eq('initials', val).order('tag_number', { ascending: false }).limit(1).maybeSingle();
    logSupabaseError('find highest profile tag number', highest.error);
    const tagNumber = Number(highest.data?.tag_number ?? 0) + 1;
    const pin = Math.floor(1000 + Math.random() * 9000);
    const created = await supabase.from('profiles').insert({ tag: `${val}#${tagNumber}`, initials: val, tag_number: tagNumber, pin, device_id: deviceId, coins: 100 }).select('*').single();
    logSupabaseError('create player profile', created.error);
    if (!created.data) {
      errorBox.textContent = 'Could not create your tag. Please try again.';
      btn.disabled = false;
      btn.textContent = 'Continue';
      return;
    }
    profile = mapProfile(created.data);
    save('cotd_profile', profile);
    await refreshCloudData();
    render();
    showOnboardingTutorial();
  };
}

function showOnboardingTutorial() {
  let step = 0;

  const pages = [
    {
      badge: 'STEP 1 OF 3 · THE MOST IMPORTANT RULE',
      title: 'You Score Vertically!',
      body: `
        <p style="font-size:14px; line-height:1.5; margin:8px 0;">
          You place cards into the grid <b>row-by-row</b> (left to right), but <b>every hand is scored VERTICALLY down each column!</b>
        </p>
        <ul style="margin:8px 0; padding-left:18px; line-height:1.5;">
          <li><b>4 Vertical Hands:</b> Columns 1, 2, 3, and 4 each become a 4-card Cribbage hand stacked top-to-bottom.</li>
          <li><b>The Crib (Column 5):</b> Every 4 cards you place, the next card goes face-down into the 5th column on the right.</li>
          <li><b>The Cut Card:</b> Once all 16 grid slots are filled, the Cut Card flips and counts as the <b>5th card for every vertical column</b> (including the Crib).</li>
        </ul>
      `,
    },
    {
      badge: 'STEP 2 OF 3 · POINT VALUES',
      title: 'Cribbage Scoring',
      body: `
        <ul style="margin:8px 0; padding-left:18px; line-height:1.55;">
          <li><b>15s:</b> Any combination of cards adding up to 15 = <b>2 pts</b> (Face cards = 10, Ace = 1)</li>
          <li><b>Pairs:</b> Pair = <b>2 pts</b> · Three of a kind = <b>6 pts</b> · Four of a kind = <b>12 pts</b></li>
          <li><b>Runs:</b> 3 or more consecutive ranks = <b>1 pt per card</b> (double runs count all combinations)</li>
          <li><b>Flush:</b> All 4 cards in a vertical hand matching suit = <b>4 pts</b> (<b>5 pts</b> if the Cut matches too). The Crib needs all 5 cards = <b>5 pts</b></li>
          <li><b>Nobs &amp; Heels:</b> Jack matching the Cut suit = <b>+1 pt</b> · Cut Card is a Jack = <b>+2 pts to the Crib</b></li>
        </ul>
      `,
    },
    {
      badge: 'STEP 3 OF 3 · MODES, COINS & SETTINGS',
      title: 'Ways to Play & Settings',
      body: `
        <ul style="margin:8px 0; padding-left:18px; line-height:1.55;">
          <li><b>Crib of the Day (1 Coin):</b> Play your daily ranked hand! Call your exact score beforehand for <b>+5 bonus Coins</b>, and score 41+ (or ≤10 in <i>Shoot the Moon</i>) to win Coins!</li>
          <li><b>⚔️ 1v1 Arena (2 Coins):</b> Challenge another player to a <b>Best 3 of 4 hands</b> match and win Coins equal to your average score lead.</li>
          <li><b>Free Play:</b> Unlimited practice hands anytime for 0 Coins.</li>
          <li><b>Settings &amp; Rules (⚙ / ?):</b> Tap the gear icon in the top-right corner anytime to toggle music, sound effects, Quick Play, scoring explanations, or animation speed—and tap <b>?</b> to revisit the rules.</li>
        </ul>
      `,
    },
];

  const m = el(`<div class="overlay">
    <div class="modal" style="text-align:left;">
      <button class="modal-x" id="close-tut-top" type="button" aria-label="Close">✕</button>
      <div class="eyebrow" id="tut-badge"></div>
      <h2 id="tut-title" style="margin:6px 0 8px; color:#f3d27a; font-size:22px;"></h2>
      <div id="tut-body" style="min-height:195px;"></div>
      <div class="row" style="margin-top:14px; gap:8px;">
        <button class="btn" id="tut-prev" type="button" style="flex:1;">← Back</button>
        <button class="btn gold-btn" id="tut-next" type="button" style="flex:1.6;">Next →</button>
      </div>
    </div>
  </div>`);

  const badgeEl = m.querySelector('#tut-badge');
  const titleEl = m.querySelector('#tut-title');
  const bodyEl = m.querySelector('#tut-body');
  const prevBtn = m.querySelector('#tut-prev');
  const nextBtn = m.querySelector('#tut-next');

  const closeTutorial = () => m.remove();

  const renderStep = () => {
    const p = pages[step];
    badgeEl.textContent = p.badge;
    titleEl.textContent = p.title;
    bodyEl.innerHTML = p.body;
    prevBtn.style.visibility = step === 0 ? 'hidden' : 'visible';
    nextBtn.textContent = step === pages.length - 1 ? "Got It, Let's Play!" : 'Next →';
  };

  prevBtn.onclick = () => {
    if (step > 0) {
      step--;
      renderStep();
    }
  };

  nextBtn.onclick = () => {
    if (step < pages.length - 1) {
      step++;
      renderStep();
    } else {
      closeTutorial();
    }
  };

  m.querySelector('#close-tut-top').onclick = closeTutorial;
  m.addEventListener('click', e => { if (e.target === m) closeTutorial(); });

  renderStep();
  document.body.appendChild(m);
}

function renderHome() {
  const alreadyPlayed = hasPlayedDailyToday();
  const main = root.querySelector('#main');

  const myTodayMatches = allChallenges.filter(c =>
    c.date_key === todayKey() &&
    c.status !== 'expired' &&
    (String(c.opponent_tag).toUpperCase() === profile.tag || String(c.challenger_tag).toUpperCase() === profile.tag)
  );
  const activeToday = myTodayMatches.filter(c => c.status !== 'completed');
  const completedToday = myTodayMatches.filter(c => c.status === 'completed');

  const pendingCount = activeToday.filter(c => {
    const isChallenger = String(c.challenger_tag).toUpperCase() === profile.tag;
    const myScores = Array.isArray(isChallenger ? c.challenger_scores : c.opponent_scores)
      ? (isChallenger ? c.challenger_scores : c.opponent_scores)
      : [];
    return myScores.length < 4;
  }).length;

const inboxHTML = activeToday.map(c => {
    const isChallenger = String(c.challenger_tag).toUpperCase() === profile.tag;
    const rival = isChallenger ? c.opponent_tag : c.challenger_tag;
    const myScores = Array.isArray(isChallenger ? c.challenger_scores : c.opponent_scores)
      ? (isChallenger ? c.challenger_scores : c.opponent_scores)
      : [];
    const theirScores = Array.isArray(isChallenger ? c.opponent_scores : c.challenger_scores)
      ? (isChallenger ? c.opponent_scores : c.challenger_scores)
      : [];
    const stake = Number(c.stake || 2);
    const isSab = isSabotageMatch(c);
    const isMoon1v1 = Boolean(c.is_moon_battle);
    const sab = c.sabotage_state || defaultSabotageState();
    const myPending = isChallenger ? sab.cPending : sab.oPending;
    const theirPending = isChallenger ? sab.oPending : sab.cPending;

    const resolvedRounds = Array.isArray(sab.resolvedRounds) ? sab.resolvedRounds : [];
    const roundResolved = resolvedRounds.includes(myScores.length);
    const needsMyDraft = isSab && myScores.length >= 1 && myScores.length <= 3 && !myPending && !roundResolved;
    const waitingOnRivalDraft = isSab && !needsMyDraft && !roundResolved && myScores.length >= 1 && myScores.length < 4 && (
      Boolean(myPending) || Boolean(theirPending) || (myScores.length > theirScores.length)
    );

const myDone = myScores.length >= 4 || waitingOnRivalDraft;
    const myDisplayScore = sumAllHands1v1(myScores);
    const theirDisplayScore = sumAllHands1v1(theirScores);
    const needsAccept = !isChallenger && c.status === 'pending' && myScores.length === 0;

    let actionLabel;
    if (myScores.length >= 4) actionLabel = `Waiting (${theirScores.length}/4)`;
    else if (needsMyDraft) actionLabel = `🔥 Sabotage Round ${myScores.length}`;
    else if (waitingOnRivalDraft) actionLabel = `Waiting on Rival…`;
    else if (needsAccept) actionLabel = `Accept & Play (${stake}${COIN})`;
    else actionLabel = `Play Hand ${myScores.length + 1}/4`;

    const modeBadge = isSab ? '🔥 Sabotage' : (isMoon1v1 ? '🌙 Moon' : '⚔️ Regular');
    const scoreHeader = '4-HAND TOTAL';

    return `<div class="row" style="padding:8px; border:1px solid rgba(243,210,122,.4); border-radius:8px; background:rgba(0,0,0,.25); margin:6px 0; gap:8px;">
      <div style="font-size:12px; flex:1;">
        <b>vs ${escapeHTML(rival)}</b> · ${modeBadge} · ${stake}${COIN}<br>
        <span style="opacity:.85;">Hands: You ${myScores.length}/4 · Them ${theirScores.length}/4</span>
      </div>
      <div style="text-align:right; font-size:12px; padding:4px 8px; border-radius:6px; background:rgba(243,210,122,.12); border:1px solid rgba(243,210,122,.35);">
        <div style="font-size:10px; opacity:.8;">${scoreHeader}</div>
        <b>You ${myDisplayScore}</b> vs <b>${theirDisplayScore}</b>
      </div>
      <button class="btn small gold-btn" data-play-1v1="${escapeHTML(c.id)}" ${myDone ? 'disabled' : ''}>${actionLabel}</button>
    </div>`;
  }).join('') || '<p style="font-size:12px; opacity:.8; margin:4px 0;">No active 1v1 matches right now.</p>';

  const completedTodayHTML = completedToday.map(c => {
    const isChallenger = String(c.challenger_tag).toUpperCase() === profile.tag;
    const rival = isChallenger ? c.opponent_tag : c.challenger_tag;
    const myScores = Array.isArray(isChallenger ? c.challenger_scores : c.opponent_scores)
      ? (isChallenger ? c.challenger_scores : c.opponent_scores)
      : [];
    const theirScores = Array.isArray(isChallenger ? c.opponent_scores : c.challenger_scores)
      ? (isChallenger ? c.opponent_scores : c.challenger_scores)
      : [];
    const isSab = isSabotageMatch(c);
    const isMoon1v1 = Boolean(c.is_moon_battle);
    const myTop3 = sumAllHands1v1(myScores);
    const theirTop3 = sumAllHands1v1(theirScores);
    const margin = Number(c.coins_won || 0);
    const won = c.winner_tag === profile.tag;
    const tie = c.winner_tag === 'TIE';
    const outcomeText = tie
      ? `TIE (2${COIN} returned)`
      : (won ? `WON by ${margin} (+${margin}${COIN})` : `LOST by ${margin} (−${margin}${COIN})`);
    const badgeColor = tie ? '#f3d27a' : (won ? '#7ee787' : '#ff8b8b');

    return `<div class="row" style="padding:8px; border:1px solid rgba(255,255,255,.22); border-radius:8px; background:rgba(0,0,0,.3); margin:6px 0; gap:8px;">
      <div style="font-size:12px; flex:1;">
        <b>vs ${escapeHTML(rival)}</b> · ${isSab ? '🔥 Sabotage' : (isMoon1v1 ? '🌙 Moon' : '⚔️ Regular')}<br>
        <span style="color:${badgeColor}; font-weight:700;">${outcomeText}</span>
      </div>
      <div style="text-align:right; font-size:12px; padding:4px 8px; border-radius:6px; background:rgba(255,255,255,.08);">
        <div style="font-size:10px; opacity:.8;">FINAL 4-HAND</div>
        <b>You ${myTop3}</b> vs <b>${theirTop3}</b>
      </div>
      <button class="btn small" data-recap-1v1="${escapeHTML(c.id)}" style="padding:4px 8px; font-size:11px;">📊 Recap</button>
    </div>`;
  }).join('') || '<p style="font-size:12px; opacity:.75; margin:4px 0;">No completed 1v1 matches yet today.</p>';

  main.innerHTML = `<div class="felt">
    <button class="btn" id="daily" style="width:100%" ${alreadyPlayed ? 'disabled' : ''}>Crib of the Day ${alreadyPlayed ? '(done today)' : '· 1 Coin'}</button>
    <div id="daily-setup" style="display:none; margin-top:10px; padding:12px; border:1px solid #f3d27a; border-radius:10px; background:rgba(0,0,0,.35);">
      <div class="eyebrow">CRIB OF THE DAY · 1 COIN ENTRY</div>
      <p style="margin:4px 0 8px;">Predict your final score (0–120). Exact match wins +5 bonus Coins!</p>
      <div class="row" style="margin:6px 0;">
        <input id="prediction-input" type="number" min="0" max="120" step="1" value="35" style="flex:1; font-size:18px; text-align:center;">
        <button class="btn gold-btn" id="lock-daily" type="button" style="flex:1.4;">Lock In &amp; Deal</button>
      </div>
      <p class="error-text" id="prediction-error" style="margin:4px 0 0;"></p>
    </div>

    <div class="row">
      <button class="btn" id="free" style="flex:1">Free Play</button>
      <button class="btn" id="toggle-1v1" style="flex:1">⚔️ 1v1 Arena${pendingCount ? ` (${pendingCount})` : ''}</button>
    </div>
    <div class="row">
      <button class="btn" id="my-stats-btn" style="flex:1">📊 My Stats</button>
      <button class="btn" id="friends-btn" style="flex:1">⭐ Friends</button>
      <button class="btn" id="lb" style="flex:1">🏆 Leaderboards</button>
    </div>

    <div id="hub-1v1" style="display:${pendingCount ? 'block' : 'none'}; margin-top:8px; padding:12px; border:1px solid #f3d27a; border-radius:10px; background:rgba(0,0,0,.35);">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <div class="eyebrow">1V1 ARENA · 2 COIN PAY-IN</div>
        <button class="btn small" id="toggle-sabotage-help" type="button" style="font-size:11px; padding:3px 8px;">🔥 How Sabotage Works</button>
      </div>
      <div id="sabotage-help-bar" style="display:none; margin:8px 0; padding:10px; border-radius:8px; border:1px solid rgba(255,107,107,.45); background:rgba(20,8,8,.55); font-size:12px; line-height:1.45;">
        <div style="font-weight:700; color:#f3d27a; margin-bottom:4px;">🔥 Sabotage 1v1 Rules (4-Hand Cumulative · No Moon)</div>
        <ul style="margin:0; padding-left:16px;">
          <li><b>1. Play 4 Hands:</b> Highest <b>4-hand total</b> wins (payout = <code>⌊lead ÷ 4⌋</code> Coins). Shoot the Moon is disabled.</li>
          <li><b>2. Secret Shield (After Hands 1–3):</b> Pick <b>1 Row (5 cards, incl. Crib)</b> or <b>1 Column (4 cards)</b> on your finished board. If your rival tries to burn those cards, the burn fizzles!</li>
          <li><b>3. Escalating Burn &amp; Fog of War:</b>
            <br>• After Hand 1: Burn <b>2 of 4</b> rival cards → pick <b>1</b> to show (1 hidden).
            <br>• After Hand 2: Burn <b>4 of 6</b> rival cards → pick <b>1</b> to show + <b>1 random</b> leaks (2 hidden).
            <br>• After Hand 3: Burn <b>6 of 8</b> rival cards → pick <b>2</b> to show + <b>1 random</b> leaks (3 hidden).
          </li>
          <li><b>4. Permanent Deck Rot &amp; Graveyard Key:</b> Unshielded burned cards stay gone for the rest of the match. In your Graveyard: <b>Pink</b> = burned Red suits (♥/♦), <b>Blue</b> = burned Black suits (♠/♣), <b>🔥?</b> = hidden burned cards, and <b>Green</b> = saved by your Shield.</li>
      </ul>
      </div>
      <p style="margin:4px 0 8px; font-size:12px;">Challenge each rival up to once in <b>Regular</b>, <b>Moon</b>, and <b>Sabotage</b> per day (2${COIN} each). Matches reset at midnight—unfinished games forfeit with a full 2-Coin refund.</p>
      <div class="friends-bar" id="home-friends-bar">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span style="font-size:11px; font-weight:800; color:#f3d27a; letter-spacing:.4px;">⭐ YOUR FRIENDS (TAP TO CHALLENGE)</span>
          <span style="font-size:11px; opacity:.75;">${getMyFriends().length} saved</span>
        </div>
        <div class="friend-pill-row" id="home-friends-pills">
        ${getMyFriends().length
          ? getMyFriends().map(f => `<span class="friend-chip" data-pick-friend="${escapeHTML(f)}">⭐ ${escapeHTML(f)} <b data-unfriend="${escapeHTML(f)}" title="Unfriend ${escapeHTML(f)}" style="margin-left:4px; padding:0 4px; border-radius:999px; background:rgba(0,0,0,.25); color:#ff8b8b;">✕</b></span>`).join('')
          : '<span style="font-size:11px; opacity:.75;">Search a player below and tap + Friend to pin them here.</span>'}
      </div>
        <div id="home-friend-actions" style="margin-top:6px;"></div>
      </div>
      <div class="compare-search-row">
        <input type="search" id="home-1v1-search" placeholder="Tag (ACE#1) or Initials (ACE)" autocomplete="off">
        <button class="btn small" id="home-1v1-find" type="button">Find</button>
      </div>
      <div id="home-1v1-matches" style="margin-top:6px;"></div>
      <p class="error-text" id="home-1v1-msg" style="margin:4px 0;"></p>
      <h4 style="margin:10px 0 4px; color:#f3d27a; font-size:13px;">Active Matches &amp; Inbox</h4>
      ${inboxHTML}
      <h4 style="margin:12px 0 4px; color:#f3d27a; font-size:13px;">Completed Today (Resets at Midnight)</h4>
      ${completedTodayHTML}
    </div>

    <label class="row">Auto-Fill Row 1 <input type="checkbox" id="af" ${settings.autofill ? 'checked' : ''}></label>
    <label class="row">Shoot the Moon (≤10 pts) <input type="checkbox" id="moon"></label></div>`;

  main.querySelector('#af').onchange = e => { settings.autofill = e.target.checked; save('cotd_settings', settings); };
  const moonBox = main.querySelector('#moon');
  const dailySetup = main.querySelector('#daily-setup');
  const predInput = main.querySelector('#prediction-input');
  const lockBtn = main.querySelector('#lock-daily');
  const errorBox = main.querySelector('#prediction-error');

  main.querySelector('#free').onclick = () => startGame('free', moonBox.checked, null);
  main.querySelector('#my-stats-btn').onclick = showStatsModal;
  main.querySelector('#lb').onclick = showLeaderboardsModal;
  main.querySelector('#friends-btn').onclick = showFriendsModal;

 const hub1v1 = main.querySelector('#hub-1v1');
  main.querySelector('#toggle-1v1').onclick = async () => {
    const opening = hub1v1.style.display !== 'block';
    hub1v1.style.display = opening ? 'block' : 'none';
    if (opening) {
      await refreshCloudData();
      renderHome();
      const reopened = root.querySelector('#hub-1v1');
      if (reopened) reopened.style.display = 'block';
    }
  };

  const sabHelpBar = main.querySelector('#sabotage-help-bar');
  main.querySelector('#toggle-sabotage-help').onclick = () => {
    sabHelpBar.style.display = sabHelpBar.style.display === 'block' ? 'none' : 'block';
  };

const search1v1 = main.querySelector('#home-1v1-search');
  const matches1v1 = main.querySelector('#home-1v1-matches');
  const msg1v1 = main.querySelector('#home-1v1-msg');
  const friendActions = main.querySelector('#home-friend-actions');

  const getTodayMatchesForRule = (rival, ruleKey) => allChallenges.filter(c => {
    if (c.date_key !== todayKey() || c.status === 'expired') return false;
    const samePair = (c.challenger_tag === profile.tag && c.opponent_tag === rival)
      || (c.challenger_tag === rival && c.opponent_tag === profile.tag);
    if (!samePair) return false;
    const cRule = c.scoring_rule || (c.is_moon_battle ? 'moon_best_3_of_4' : 'best_3_of_4');
    return cRule === ruleKey;
  });

  const getNext1v1Tier = (rival, ruleKey) => {
    const matches = getTodayMatchesForRule(rival, ruleKey);
    const hasActive = matches.some(c => c.status !== 'completed');
    if (hasActive) return { blocked: true, label: 'Active' };
    if (matches.length === 0) return { blocked: false, stake: 2, badge: `2${COIN}` };
    const usedDoubleOrNothing = matches.some(c => Number(c.stake) === 4);
    if (!usedDoubleOrNothing) {
      return { blocked: false, stake: 4, isDouble: true, badge: `Double or Nothing (4${COIN})` }; } return { blocked: false, stake: 0, isFreeRematch: true, badge: `Free (0${COIN})` };
  };

  const renderRivalChallengeCard = (tag, showRemoveFriend = false) => {
    const reg = getNext1v1Tier(tag, 'best_3_of_4');
    const moon = getNext1v1Tier(tag, 'moon_best_3_of_4');
    const sab = getNext1v1Tier(tag, 'sabotage_4');
    const isFriend = getMyFriends().includes(tag);

    const renderModeBtns = (tier, type, icon, name) => {
      if (tier.blocked) {
        return `<button class="btn small" disabled>${icon}${name} (In Progress)</button>`;
      }
      if (tier.isDouble) {
        return `<button class="btn small gold-btn" data-send-rival="${escapeHTML(tag)}" data-send-type="${type}" data-send-stake="4">${icon} ${name}: Double or Nothing (4${COIN})</button>
                <button class="btn small" data-send-rival="${escapeHTML(tag)}" data-send-type="${type}" data-send-stake="0">${icon}${name}: Free</button>`;
      }
      return `<button class="btn small ${tier.stake > 0 ? 'gold-btn' : ''}" data-send-rival="${escapeHTML(tag)}" data-send-type="${type}" data-send-stake="${tier.stake}">${icon} ${name} (${tier.badge})</button>`;
    };

    return `<div class="row" style="padding:6px 8px; margin:4px 0; border-radius:8px; background:rgba(255,255,255,.06); gap:6px; flex-wrap:wrap;">
      <div style="display:flex; align-items:center; gap:6px;">
        <b style="font-size:13px;">${escapeHTML(tag)}</b>
        <button type="button" class="btn small" data-toggle-friend="${escapeHTML(tag)}" style="padding:2px 6px; font-size:11px;">${showRemoveFriend ? '✕ Remove' : (isFriend ? '★ Friend' : '+ Friend')}</button>
      </div>
      <div style="display:flex; gap:5px; flex-wrap:wrap;">
        ${renderModeBtns(reg, 'regular', '⚔️', 'Regular')}
        ${renderModeBtns(moon, 'moon', '🌙', 'Moon')}
        ${renderModeBtns(sab, 'sabotage', '🔥', 'Sabotage')}
      </div>
    </div>`;
  };
  const bindChallengeContainer = container => {
    container.querySelectorAll('[data-toggle-friend]').forEach(btn => btn.onclick = async () => {
      const tag = btn.getAttribute('data-toggle-friend');
      await toggleFriend(tag);
      renderHome();
      const reopened = root.querySelector('#hub-1v1');
      if (reopened) reopened.style.display = 'block';
    });

    container.querySelectorAll('[data-send-rival]').forEach(btn => btn.onclick = async () => {
      const rival = btn.getAttribute('data-send-rival');
      const sendType = btn.getAttribute('data-send-type');
      const stake = Number(btn.getAttribute('data-send-stake') ?? 2);
      const isMoonBattle = sendType === 'moon';
      const isSabotage = sendType === 'sabotage';
      const ruleKey = isSabotage ? 'sabotage_4' : (isMoonBattle ? 'moon_best_3_of_4' : 'best_3_of_4');

      const existingActive = getTodayMatchesForRule(rival, ruleKey).some(c => c.status !== 'completed');
      if (existingActive) { msg1v1.textContent = `Finish your active match with ${rival} first.`; return; }
      if (stake > 0 && Number(profile.coins) < stake) { msg1v1.textContent = `You need at least ${stake} Coins to send this challenge.`; return; }

     btn.disabled = true;
      const prevText = btn.textContent;
      btn.textContent = 'Dealing Fair Seeds…';
      await new Promise(r => setTimeout(r, 15));
      const matchMeta = generateFair1v1MatchMeta(isMoonBattle, isSabotage);
      btn.textContent = 'Sending…';
      const { data: created, error } = await supabase.from('challenges_1v1').insert({
        challenger_tag: profile.tag,
        opponent_tag: rival,
        date_key: todayKey(),
        stake,
        is_moon_battle: isMoonBattle,
        scoring_rule: ruleKey,
        status: 'pending',
        challenger_scores: [],
        opponent_scores: [],
        sabotage_state: defaultSabotageState(matchMeta),
      }).select('*').single();
      if (error || !created) {
        logSupabaseError('create 1v1 challenge', error);
        msg1v1.textContent = `Could not send challenge: ${error?.message || 'Error creating match.'}`;
        btn.disabled = false;
        btn.textContent = prevText;
        return;
      }
      if (stake > 0) await changeCoins(-stake);
      allChallenges = [created, ...allChallenges];
      active1v1Id = created.id;
      startGame('1v1', isMoonBattle, null, isMoonBattle, isSabotage);
    });
  };

  main.querySelectorAll('[data-unfriend]').forEach(xBtn => xBtn.onclick = async e => {
    e.stopPropagation();
    const fTag = xBtn.getAttribute('data-unfriend');
    await toggleFriend(fTag);
    renderHome();
    const reopened = root.querySelector('#hub-1v1');
    if (reopened) reopened.style.display = 'block';
  });

  let selectedHomeFriend = null;
  main.querySelectorAll('[data-pick-friend]').forEach(chip => chip.onclick = () => {
    const fTag = chip.getAttribute('data-pick-friend');
    selectedHomeFriend = selectedHomeFriend === fTag ? null : fTag;
    main.querySelectorAll('[data-pick-friend]').forEach(c => c.classList.toggle('active', c.getAttribute('data-pick-friend') === selectedHomeFriend));
    if (!selectedHomeFriend) {
      friendActions.innerHTML = '';
    } else {
      friendActions.innerHTML = renderRivalChallengeCard(selectedHomeFriend, true);
      bindChallengeContainer(friendActions);
    }
  });

  main.querySelector('#home-1v1-find').onclick = async () => {
    const term = search1v1.value.trim().toUpperCase();
    msg1v1.textContent = '';
    if (!term) { msg1v1.textContent = 'Enter a Player Tag or 3 initials.'; return; }
    let q;
    if (/^[A-Z]{3}#[0-9]+$/.test(term)) q = supabase.from('profiles').select('tag').ilike('tag', term).limit(8);
    else if (/^[A-Z]{3}$/.test(term)) q = supabase.from('profiles').select('tag').ilike('initials', term).order('tag_number').limit(12);
    else { msg1v1.textContent = 'Format: ACE#1 or ACE'; return; }
    const { data } = await q;
    const list = (data ?? []).filter(p => p.tag !== profile.tag);
    if (!list.length) { matches1v1.innerHTML = '<p style="font-size:12px;">No matching players found.</p>'; return; }
    matches1v1.innerHTML = list.map(p => renderRivalChallengeCard(p.tag, false)).join('');
    bindChallengeContainer(matches1v1);
  };

  main.querySelectorAll('[data-play-1v1]').forEach(btn => btn.onclick = async () => {
  const cid = btn.getAttribute('data-play-1v1');
    btn.disabled = true;
    const prevLabel = btn.textContent;
    btn.textContent = 'Loading…';

    const { data: ch, error: fetchErr } = await supabase
      .from('challenges_1v1')
      .select('*')
      .eq('id', cid)
      .maybeSingle();

    if (fetchErr || !ch) {
      logSupabaseError('fetch 1v1 match by id', fetchErr);
      msg1v1.textContent = fetchErr ? `Error: ${fetchErr.message}` : 'Match no longer exists—refreshing…';
      await refreshCloudData();
      renderHome();
      return;
    }

    const stake = Number(ch.stake ?? 2);
    const isChallenger = String(ch.challenger_tag).toUpperCase() === profile.tag;
    const myScores = Array.isArray(isChallenger ? ch.challenger_scores : ch.opponent_scores)
      ? (isChallenger ? ch.challenger_scores : ch.opponent_scores)
      : [];
    const theirScores = Array.isArray(isChallenger ? ch.opponent_scores : ch.challenger_scores)
      ? (isChallenger ? ch.opponent_scores : ch.challenger_scores)
      : [];
    if (myScores.length >= 4) {
      await refreshCloudData();
      renderHome();
      return;
    }

    if (!isChallenger && ch.status === 'pending' && myScores.length === 0) {
      if (Number(profile.coins) < stake) {
        msg1v1.textContent = `Need ${stake} Coins to accept.`;
        btn.disabled = false;
        btn.textContent = prevLabel;
        return;
      }
      btn.textContent = 'Joining…';
      const { error } = await supabase.from('challenges_1v1').update({ status: 'active' }).eq('id', ch.id);
      if (error) {
        logSupabaseError('accept 1v1 challenge', error);
        msg1v1.textContent = `Could not join match: ${error.message}`;
        btn.disabled = false;
        btn.textContent = prevLabel;
        return;
      }
      await changeCoins(-stake);
    }

    active1v1Id = ch.id;
    const isSab = isSabotageMatch(ch);
    if (isSab) {
      const sab = ch.sabotage_state || defaultSabotageState();
      const resolvedRounds = Array.isArray(sab.resolvedRounds) ? sab.resolvedRounds : [];
      const roundResolved = resolvedRounds.includes(myScores.length);
      const myPending = isChallenger ? sab.cPending : sab.oPending;
      if (myScores.length >= 1 && myScores.length <= 3 && !myPending && !roundResolved) {
        openSabotageResumedDraft(ch);
        return;
      }
    }
    startGame('1v1', Boolean(ch.is_moon_battle), null, Boolean(ch.is_moon_battle), isSab);
  });

  main.querySelectorAll('[data-recap-1v1]').forEach(btn => btn.onclick = async () => {
    const cid = btn.getAttribute('data-recap-1v1');
    const { data: fresh } = await supabase.from('challenges_1v1').select('*').eq('id', cid).maybeSingle();
    if (fresh) show1v1MatchRecapModal(fresh);
  });

  main.querySelector('#daily').onclick = () => {
    if (hasPlayedDailyToday()) { renderHome(); return; }
    const isOpen = dailySetup.style.display === 'block';
    dailySetup.style.display = isOpen ? 'none' : 'block';
    if (!isOpen) predInput.focus();
  };

  lockBtn.onclick = async () => {
    if (hasPlayedDailyToday() || dailyStarting) return;
    const raw = predInput.value.trim();
    const predictedScore = Number(raw);
    if (!/^\d+$/.test(raw) || !Number.isInteger(predictedScore) || predictedScore < 0 || predictedScore > 120) {
      errorBox.textContent = 'Enter a whole number from 0 to 120.';
      return;
    }

    dailyStarting = true;
    lockBtn.disabled = true;
    lockBtn.textContent = 'Dealing…';

    const cloudOk = await getOrCreateAndIncrementPot();
    if (!cloudOk) {
      errorBox.textContent = 'Could not update the Pot. Try again.';
      dailyStarting = false;
      lockBtn.disabled = false;
      lockBtn.textContent = 'Lock In & Deal';
      return;
    }

    await changeCoins(-1);
    localStorage.setItem(`cotd_daily_${profile.tag}`, todayKey());
    localStorage.setItem('cotd_daily', todayKey());
    dailyStarting = false;
    startGame('daily', moonBox.checked, predictedScore);
  };
}

async function startGame(mode, moon, predictedScore, isMoonBattle = false, isSabotage = false) {
  let excluded = [];
  let sabotageKnown = [];
  let seedStr = '';
  let origCeiling = null;

  if (mode === '1v1' && active1v1Id) {
    const { data: fresh } = await supabase.from('challenges_1v1').select('*').eq('id', active1v1Id).maybeSingle();
    if (fresh) {
      allChallenges = allChallenges.map(x => String(x.id) === String(fresh.id) ? fresh : x);
      const isC = String(fresh.challenger_tag).toUpperCase() === profile.tag;
      const myS = Array.isArray(isC ? fresh.challenger_scores : fresh.opponent_scores)
        ? (isC ? fresh.challenger_scores : fresh.opponent_scores) : [];
      const theirS = Array.isArray(isC ? fresh.opponent_scores : fresh.challenger_scores)
        ? (isC ? fresh.opponent_scores : fresh.challenger_scores) : [];
      const handIdx = myS.length;

      const meta = getMatchMeta1v1(fresh);
      if (meta) {
        const seedList = isC ? meta.cSeeds : meta.oSeeds;
        const ceilList = isC ? meta.cCeilings : meta.oCeilings;
        if (Array.isArray(seedList) && seedList[handIdx]) seedStr = seedList[handIdx];
        if (Array.isArray(ceilList) && typeof ceilList[handIdx] === 'number') origCeiling = ceilList[handIdx];
      }

      if (isSabotage || isSabotageMatch(fresh)) {
        isSabotage = true;
        const sab = fresh.sabotage_state || defaultSabotageState();
        const resolvedRounds = Array.isArray(sab.resolvedRounds) ? sab.resolvedRounds : [];
        const roundResolved = resolvedRounds.includes(myS.length);
        const myPend = isC ? sab.cPending : sab.oPending;
        const theirPend = isC ? sab.oPending : sab.cPending;
        if (myS.length >= 1 && myS.length <= 3 && !myPend && !roundResolved) {
          openSabotageResumedDraft(fresh);
          return;
        }
        if (myS.length >= 1 && myS.length < 4 && !roundResolved && (myPend || theirPend || myS.length > theirS.length)) {
          game = null;
          save('cotd_game', null);
          render();
          return;
        }
        excluded = isC ? (sab.cBurned || []) : (sab.oBurned || []);
        sabotageKnown = isC ? (sab.cKnown || []) : (sab.oKnown || []);
      }
    }
  }
  const deck = makeDeck(seedStr, excluded);
  const forceMoon = mode === '1v1' && Boolean(isMoonBattle);
  const disableMoon = mode === '1v1' && Boolean(isSabotage);
  game = {
    playerTag: profile.tag,
    mode,
    challengeId: mode === '1v1' ? active1v1Id : null,
    isMoonBattle: forceMoon,
    isSabotage1v1: disableMoon,
    sabotageBurned: disableMoon ? excluded : [],
    sabotageKnown: disableMoon ? sabotageKnown : [],
    moon: disableMoon ? false : (forceMoon ? true : Boolean(moon)),
    predictedScore: mode === 'daily' ? Number(predictedScore) : null,
    origCeiling,
    deck,
    grid: Array(16).fill(null),
    crib: [],
    cut: null,
    done: false,
    finishing: false,
    recordSaved: false,
    scores: [0, 0, 0, 0, 0],
  };
  if (settings.autofill) {
    for (let i = 0; i < 4; i++) game.grid[i] = game.deck.shift();
    game.crib.push(game.deck.shift());
  }
  save('cotd_game', game);
  render();
}

function placed() { return game.grid.filter(Boolean).length; }

function getLive1v1BoxHTML() {
  if (!game || game.mode !== '1v1') return '';
  const chId = game.challengeId || active1v1Id;
  const ch = allChallenges.find(x => String(x.id) === String(chId));
  const isSab = Boolean(isSabotageMatch(ch) || game.isSabotage1v1);
  const isMoon1v1 = Boolean(ch?.is_moon_battle ?? game.isMoonBattle);
  const isChallenger = ch ? String(ch.challenger_tag).toUpperCase() === profile.tag : true;
  const rival = ch ? (isChallenger ? ch.opponent_tag : ch.challenger_tag) : 'Rival';
  const prevMy = ch && Array.isArray(isChallenger ? ch.challenger_scores : ch.opponent_scores)
    ? (isChallenger ? ch.challenger_scores : ch.opponent_scores)
    : [];
  const theirScores = ch && Array.isArray(isChallenger ? ch.opponent_scores : ch.challenger_scores)
    ? (isChallenger ? ch.opponent_scores : ch.challenger_scores)
    : [];

  const currentHandTotal = game.scores.reduce((a, b) => a + b, 0);
  let currentEntry = currentHandTotal;
  if (game.done) {
    if (isMoon1v1 && currentHandTotal <= 10) currentEntry = currentHandTotal - 10;
    else if (!isMoon1v1 && game.moon && currentHandTotal <= 10) currentEntry = 55;
    else if (!isMoon1v1 && !game.moon && currentHandTotal >= 56) currentEntry = currentHandTotal + 10;
  }

  const mySeries = game.done && game.recordSaved ? prevMy : [...prevMy, currentEntry];
  const myScore = isSab ? sumAllHands1v1(mySeries) : top3Total1v1(mySeries, isMoon1v1);
  const theirScore = isSab ? sumAllHands1v1(theirScores) : top3Total1v1(theirScores, isMoon1v1);
  const handNum = Math.min(4, (game.done && game.recordSaved ? prevMy.length : prevMy.length + 1));

  let graveyardHTML = '';
  if (isSab) {
    const sab = ch?.sabotage_state || defaultSabotageState();
    const myBurned = isChallenger ? (sab.cBurned || []) : (sab.oBurned || []);
    const myKnown = isChallenger ? (sab.cKnown || []) : (sab.oKnown || []);
    const mySaved = isChallenger ? (sab.cSavedLast || []) : (sab.oSavedLast || []);
    const hiddenCount = Math.max(0, myBurned.length - myKnown.length);

    const knownChips = myKnown.map(c => {
      const isRed = c.s === 1 || c.s === 2;
      return `<span class="grave-chip ${isRed ? 'red' : 'blk'}">${formatCardText(c)}</span>`;
    }).join('');

    const hiddenChips = Array.from({ length: hiddenCount }, () =>
      `<span class="grave-chip hidden" title="Burned card hidden in fog of war">🔥?</span>`
    ).join('');

    const chipsContent = (knownChips || hiddenChips)
      ? `${knownChips}${hiddenChips}`
      : `<span style="opacity:.7; font-size:12px;">No cards burned from your deck yet</span>`;

    const savedNote = mySaved.length
      ? `<div class="grave-shield-note">🛡️ Shield blocked last turn: ${mySaved.map(c => `<span class="grave-chip shield ${c.s === 1 || c.s === 2 ? 'red' : 'blk'}">${formatCardText(c)}</span>`).join('')}</div>`
      : '';

    graveyardHTML = `<div class="graveyard-box">
      <div class="graveyard-head">
        <span>🔥 GRAVEYARD</span>
        <span class="grave-deck-pill">${52 - myBurned.length}/52 LEFT</span>
      </div>
      <div class="grave-chips">${chipsContent}</div>
      ${savedNote}
    </div>`;
  }

  const getEntryVal = item => (typeof item === 'object' && item !== null ? Number(item.actualScore ?? item.score) : Number(item));
  const stake = Number(ch?.stake ?? (isSab || isMoon1v1 ? 4 : 2));
  const thisHandTier = get1v1TierCoins(currentHandTotal, isMoon1v1);
  const thisHandTierStr = thisHandTier > 0 ? `+${thisHandTier}` : String(thisHandTier);
  const thisHandColor = thisHandTier > 0 ? '#7ee787' : (thisHandTier < 0 ? '#ff8fa3' : '#cbd5e1');

  // Sum only positive tier bonuses you have earned so far (completed hands + current hand)
  const myTierTotal = mySeries.reduce(
  (sum, s) => sum + get1v1TierCoins(getEntryVal(s), isMoon1v1),
  0
);
const theirTierTotal = theirScores.reduce(
  (sum, s) => sum + get1v1TierCoins(getEntryVal(s), isMoon1v1),
  0
);

// Net coins so far (no Math.max clamping)
const netCoinsSoFar = myTierTotal - theirTierTotal;
const coinStr = netCoinsSoFar > 0 ? `+${netCoinsSoFar}` : String(netCoinsSoFar);
const coinColor = netCoinsSoFar > 0 ? '#7ee787' : (netCoinsSoFar < 0 ? '#ff8fa3' : '#cbd5e1');

const coinStatusHTML = `<span style="color:${coinColor}; font-weight:800;">${coinStr}${COIN}</span>`;

  const isDoubleOrNothing = Boolean(
    ch?.is_double_or_nothing || ch?.double_or_nothing || ch?.isDoubleOrNothing || stake >= 4
  );
  const donBadge = isDoubleOrNothing
    ? ` <span style="display:inline-block; padding:1px 6px; margin-left:4px; border-radius:999px; background:#f59e0b; color:#1c1917; font-size:10px; font-weight:900; letter-spacing:0.3px;">⚡ DOUBLE OR NOTHING</span>`
    : '';
  const boxBorder = isDoubleOrNothing ? '1.5px solid #f59e0b' : '1px solid #f3d27a';
  const boxBg = isDoubleOrNothing ? 'rgba(245,158,11,.14)' : 'rgba(0,0,0,.35)';
  const boxShadow = isDoubleOrNothing ? '0 0 10px rgba(245,158,11,.25)' : 'none';

  const helpBtn = isSab
    ? `<button type="button" onclick="document.getElementById('help').click()" style="width:18px; height:18px; padding:0; min-height:0; border-radius:999px; border:1px solid #f3d27a; background:rgba(0,0,0,.4); color:#f3d27a; font-size:11px; font-weight:800; line-height:1; cursor:pointer; vertical-align:middle; margin-left:3px;">?</button>`
    : '';
  const modeLabel = isSab ? `🔥 Sabotage${helpBtn}` : (isMoon1v1 ? '🌙 Moon' : '⚔️ 1v1');
  const donPill = isDoubleOrNothing
    ? `<span style="padding:1px 5px; border-radius:999px; background:#f59e0b; color:#1c1917; font-size:9px; font-weight:900;">2×</span>`
    : '';
  const scoreLabel = isDoubleOrNothing ? 'POT 2×' : 'POT';

  return `<div id="live-1v1-box" style="margin:4px 0 6px; padding:6px 8px; border:${boxBorder}; border-radius:8px; background:${boxBg}; box-shadow:${boxShadow}; font-size:11.5px; line-height:1.25;">
    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
      <div style="min-width:0;">
        <div style="display:flex; align-items:center; gap:4px; flex-wrap:wrap;">
          <b>${modeLabel} vs ${escapeHTML(rival)}</b>${donPill}<span style="opacity:.8;">· H${handNum}/4</span>
        </div>
        <div style="opacity:.9; margin-top:2px;">Hand: <b>${currentHandTotal}</b> (<b style="color:${thisHandColor};">${thisHandTierStr}${COIN}</b>) · Pts: <b>${myScore}–${theirScore}</b></div>
      </div>
      <div style="text-align:right; flex-shrink:0; padding-left:6px; border-left:1px solid rgba(255,255,255,.15);">
        <div style="font-size:9px; opacity:.85; color:${isDoubleOrNothing ? '#fbbf24' : 'inherit'}; font-weight:800;">${scoreLabel}</div>
        <div style="font-size:13px;">${coinStatusHTML}</div>
      </div>
    </div>
    ${graveyardHTML}
  </div>`;
}

function getSabotageDamageReportHTML() {
  if (!game || game.mode !== '1v1' || game.dismissedDamageReport) return '';
  const chId = game.challengeId || active1v1Id;
  const ch = allChallenges.find(x => String(x.id) === String(chId));
  if (!ch || !isSabotageMatch(ch)) return '';
  const isChallenger = String(ch.challenger_tag).toUpperCase() === profile.tag;
  const myScores = Array.isArray(isChallenger ? ch.challenger_scores : ch.opponent_scores)
    ? (isChallenger ? ch.challenger_scores : ch.opponent_scores) : [];
  const roundCompleted = myScores.length;
  if (roundCompleted < 1 || roundCompleted > 3) return '';

  const sab = ch.sabotage_state || defaultSabotageState();
  const myBurned = isChallenger ? (sab.cBurned || []) : (sab.oBurned || []);
  const myKnown = isChallenger ? (sab.cKnown || []) : (sab.oKnown || []);
  const mySaved = isChallenger ? (sab.cSavedLast || []) : (sab.oSavedLast || []);
  const cfg = SABOTAGE_ROUNDS[roundCompleted];
  const hiddenTotal = Math.max(0, myBurned.length - myKnown.length);

  return `<div class="damage-report-banner" id="sab-damage-report">
    <div class="damage-report-head">
      <span>🔥 ROUND ${roundCompleted} SABOTAGE REPORT</span>
      <button type="button" class="btn small" id="dismiss-damage-report" style="padding:1px 7px; font-size:11px;">✕</button>
    </div>
    <div>
      Rival launched <b>${cfg.burn}</b> burns: <b>${myBurned.length}</b> total cards permanently gone from your deck
      (${myKnown.length} exposed, <b>${hiddenTotal}</b> hidden in fog of war).
    </div>
    <div style="margin-top:3px; color:${mySaved.length ? '#7ee787' : '#ffbe76'};">
      ${mySaved.length
        ? `🛡️ <b>Your Shield blocked ${mySaved.length}:</b> ${mySaved.map(formatCardText).join(', ')} stayed in your deck!`
        : '🛡️ Your Secret Shield did not intercept any burns last round.'}
    </div>
  </div>`;
}

function showVerticalMeter() {
  if (!game) return false;
  if (game.mode === 'daily') return true;
  if (game.mode === 'free') return Boolean(settings.freePlayMeter);
  return false;
}

function getMeterZoneInfo(pts, isMoon) {
  if (isMoon) {
    return pts <= 10
      ? { label: 'MOON!', color: '#fde047' }
      : { label: 'BUST', color: '#fb7185' };
  }
  if (pts <= 10) return { label: '0-10', color: '#fbbf24' };
  if (pts <= 20) return { label: '−5🪙', color: '#fb7185' };
  if (pts <= 30) return { label: 'LOW', color: '#fb923c' };
  if (pts <= 40) return { label: 'EVEN', color: '#cbd5e1' };
  if (pts <= 45) return { label: '+1🪙', color: '#34d399' };
  if (pts <= 50) return { label: '+5🪙', color: '#38bdf8' };
  return { label: 'POT!', color: '#fef08a' };
}

function updateVerticalMeterDOM() {
  const wrap = root.querySelector('#tier-meter-wrap');
  if (!wrap || !game) return;
  const pts = game.scores.reduce((a, b) => a + b, 0);
  const pct = Math.max(2, Math.min(98, (Math.min(60, pts) / 60) * 100));
  const zone = getMeterZoneInfo(pts, Boolean(game.moon));
  const valEl = wrap.querySelector('#tier-meter-val');
  const needleEl = wrap.querySelector('#tier-meter-needle');
  const zoneEl = wrap.querySelector('#tier-meter-zone');
  if (valEl) valEl.textContent = pts;
  if (needleEl) needleEl.style.bottom = `${pct}%`;
  if (zoneEl) {
    zoneEl.textContent = zone.label;
    zoneEl.style.color = zone.color;
  }
}

function getVerticalMeterHTML() {
  if (!showVerticalMeter()) return '';
  const pts = game.scores.reduce((a, b) => a + b, 0);
  const pct = Math.max(2, Math.min(98, (Math.min(60, pts) / 60) * 100));
  const zone = getMeterZoneInfo(pts, Boolean(game.moon));
  const predMarker = game.mode === 'daily' && Number.isInteger(game.predictedScore)
    ? `<div class="tier-meter-pred" style="bottom:${Math.max(2, Math.min(98, (Math.min(60, game.predictedScore) / 60) * 100))}%" title="Your Prediction: ${game.predictedScore} pts"></div>`
    : '';
  return `<div class="tier-meter-wrap" id="tier-meter-wrap" title="Live Score & Payout Tier Meter">
    <div class="tier-meter-val" id="tier-meter-val">${pts}</div>
    <div class="tier-meter-track">
      ${predMarker}
      <div class="tier-meter-needle" id="tier-meter-needle" style="bottom:${pct}%"></div>
    </div>
    <div class="tier-meter-zone" id="tier-meter-zone" style="color:${zone.color}">${zone.label}</div>
  </div>`;
}

let oddsFilter = { open: false, r: null, s: null };

function getCardOddsHTML() {
  if (!game || game.cut || !settings.showCardOdds) return '';

  let unseen;
  let hasFog = false;

  if (game.mode === '1v1') {
    const chId = game.challengeId || active1v1Id;
    const ch = allChallenges.find(x => String(x.id) === String(chId));
    if (ch && (isSabotageMatch(ch) || game.isSabotage1v1)) {
      const isChallenger = String(ch.challenger_tag).toUpperCase() === profile.tag;
      const sab = ch.sabotage_state || defaultSabotageState();
      const myBurned = Array.isArray(game.sabotageBurned)
        ? game.sabotageBurned
        : (isChallenger ? (sab.cBurned || []) : (sab.oBurned || []));
      const myKnownList = Array.isArray(game.sabotageKnown)
        ? game.sabotageKnown
        : (isChallenger ? (sab.cKnown || []) : (sab.oKnown || []));

      hasFog = myBurned.length > myKnownList.length;

      // Build what the player is actually ALLOWED to know is gone:
      // 1. Cards visible on grid + crib + current Next Card
      const knownGone = new Set();
game.grid.filter(Boolean).forEach(c => knownGone.add(cardKey(c)));
if (!settings.hiddenCrib) game.crib.filter(Boolean).forEach(c => knownGone.add(cardKey(c)));
if (game.deck[0]) knownGone.add(cardKey(game.deck[0]));
      // 2. Burned cards that were EXPOSED (not hidden in fog)
      myKnownList.forEach(c => knownGone.add(cardKey(c)));

      unseen = [];
      for (let s = 0; s < 4; s++) {
        for (let r = 1; r <= 13; r++) {
          if (!knownGone.has(`${r}-${s}`)) unseen.push({ r, s });
        }
      }
    } else {
      unseen = game.deck.slice(1);
    }
  } else {
    unseen = game.deck.slice(1);
  }

  const totalUnseen = unseen.length;

  let label = 'Card Odds';
  let resultText = 'Tap to check';

  if (oddsFilter.r !== null || oddsFilter.s !== null) {
    const matches = unseen.filter(c =>
      (oddsFilter.r === null || c.r === oddsFilter.r) &&
      (oddsFilter.s === null || c.s === oddsFilter.s)
    ).length;
    const pct = totalUnseen > 0 ? ((matches / totalUnseen) * 100).toFixed(1) : '0.0';
    const rLbl = oddsFilter.r !== null ? RANKS[oddsFilter.r - 1] : 'Any';
    const sLbl = oddsFilter.s !== null ? SUITS[oddsFilter.s] : 'Any';
    label = oddsFilter.r !== null && oddsFilter.s !== null
      ? `${rLbl}${sLbl}`
      : (oddsFilter.r !== null ? `Any ${rLbl}` : `Any ${sLbl}`);
    resultText = hasFog
      ? `${matches}/${totalUnseen} (~${pct}%)`
      : `${matches}/${totalUnseen} (${pct}%)`;
  }
  const pickerHTML = oddsFilter.open ? `
    <div class="odds-picker">
      <div class="odds-picker-row">
        <button type="button" class="odds-chip ${oddsFilter.r === null ? 'active' : ''}" data-odds-r="any">Any</button>
        ${RANKS.map((rk, i) => `<button type="button" class="odds-chip ${oddsFilter.r === i + 1 ? 'active' : ''}" data-odds-r="${i + 1}">${rk}</button>`).join('')}
      </div>
      <div class="odds-picker-row">
        <button type="button" class="odds-chip ${oddsFilter.s === null ? 'active' : ''}" data-odds-s="any">Any Suit</button>
        ${SUITS.map((st, i) => `<button type="button" class="odds-chip ${i === 1 || i === 2 ? 'red' : ''} ${oddsFilter.s === i ? 'active' : ''}" data-odds-s="${i}">${st}</button>`).join('')}
        <button type="button" class="odds-chip clear" id="odds-clear">Clear</button>
      </div>
    </div>` : '';

  return `<div class="odds-box">
    <button type="button" class="odds-toggle" id="odds-toggle-btn">
      <span>🎯 <b>${escapeHTML(label)}</b></span>
      <span class="odds-result">${resultText} ${oddsFilter.open ? '▲' : '▼'}</span>
    </button>
    ${pickerHTML}
  </div>`;
}

function bindCardOddsEvents(main) {
  const toggleBtn = main.querySelector('#odds-toggle-btn');
  if (toggleBtn) {
    toggleBtn.onclick = () => {
      oddsFilter.open = !oddsFilter.open;
      renderBoard();
    };
  }
  main.querySelectorAll('[data-odds-r]').forEach(btn => {
    btn.onclick = () => {
      const val = btn.getAttribute('data-odds-r');
      oddsFilter.r = val === 'any' ? null : Number(val);
      renderBoard();
    };
  });
  main.querySelectorAll('[data-odds-s]').forEach(btn => {
    btn.onclick = () => {
      const val = btn.getAttribute('data-odds-s');
      oddsFilter.s = val === 'any' ? null : Number(val);
      renderBoard();
    };
  });
  const clearBtn = main.querySelector('#odds-clear');
  if (clearBtn) {
    clearBtn.onclick = () => {
      oddsFilter.r = null;
      oddsFilter.s = null;
      renderBoard();
    };
  }
}

function renderBoard() {
  const main = root.querySelector('#main');
  if (!main) return;
  const n = placed();
  const moonLocked = game.isSabotage1v1 || game.moon || n >= 8;
  const hideCribCards = !game.cut || (settings.hiddenCrib && !game.cribRevealed && !game.done);
  main.innerHTML = `<div class="felt"><div class="trays">
      <div class="tray"><div class="lbl">NEXT CARD</div><div class="slot" id="next"></div></div>
      <div class="tray cut"><div class="lbl">CUT CARD</div><div class="slot" id="cut"></div></div></div>
    ${getCardOddsHTML()}
    ${getLive1v1BoxHTML()}
    <label class="row">🌙 Shoot the Moon ${game.moon ? '(ON)' : ''} <input type="checkbox" id="moon" ${game.moon ? 'checked' : ''} ${moonLocked ? 'disabled' : ''}></label>
    <div class="board-with-meter">
      <div class="grid" id="grid"></div>
      ${getVerticalMeterHTML()}
    </div>
    <div class="scores">${['Hand 1', 'Hand 2', 'Hand 3', 'Hand 4', 'Crib'].map((l, i) => `<div class="sc">${l}<b id="sc${i}">${game.scores[i]}</b></div>`).join('')}</div>
    </div><div id="result"></div>`;
  main.querySelector('#moon').onchange = e => { if (e.target.checked) { game.moon = true; save('cotd_game', game); renderBoard(); renderHud(); } };
  bindCardOddsEvents(main);
  const grid = main.querySelector('#grid');
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 5; c++) {
      const cell = el(`<div class="cell ${c === 4 ? 'crib' : ''}" data-r="${r}" data-c="${c}"></div>`);
      if (c < 4) {
        const card = game.grid[r * 4 + c];
        if (card) cell.innerHTML = cardHTML(card);
        else if (!game.cut && r === Math.floor(n / 4)) {
          cell.classList.add('open');
          cell.onclick = () => placeCard(r * 4 + c);
        }
      } else if (game.crib[r]) {
        cell.innerHTML = cardHTML(game.crib[r], hideCribCards);
      }
      grid.appendChild(cell);
    }
  }
  if (!game.cut) main.querySelector('#next').innerHTML = game.deck[0] ? cardHTML(game.deck[0]) : '';
  else main.querySelector('#cut').innerHTML = cardHTML(game.cut);
  if (game.done) showResult();
}

function liveScores() {
  for (let c = 0; c < 4; c++) {
    const hand = [0, 1, 2, 3].map(r => game.grid[r * 4 + c]).filter(Boolean);
    game.scores[c] = total(scoreHand(hand, game.cut, false));
  }
}

const COMBO_HL_CLASS = {
  pair: 'hl-pair',
  run: 'hl-run',
  drun: 'hl-drun',
  ddrun: 'hl-ddrun',
  '15': 'hl-15',
  nobs: 'hl-nobs',
  flush: 'hl-flush',
};

function placeCard(i) {
  const col = i % 4;
  const prevCombos = scoreHand([0, 1, 2, 3].map(r => game.grid[r * 4 + col]).filter(Boolean), null, false);
  const prevSigs = new Set(prevCombos.map(cb => `${cb.kind}:${cb.idx.join(',')}`));

  game.grid[i] = game.deck.shift();
  if (settings.sfx) { snap.currentTime = 0; snap.play().catch(() => {}); }
  const n = placed();
  if (n % 4 === 0) game.crib.push(game.deck.shift());
  liveScores();
  save('cotd_game', game);
  renderBoard();
  renderHud();
  root.querySelector('#next')?.classList.add('pulse');

  if (settings.comboColors) {
    const filledRows = [0, 1, 2, 3].filter(r => Boolean(game.grid[r * 4 + col]));
    const nowCombos = scoreHand(filledRows.map(r => game.grid[r * 4 + col]), null, false);
    const newCombos = nowCombos.filter(cb => !prevSigs.has(`${cb.kind}:${cb.idx.join(',')}`));
    newCombos.forEach(cb => {
      const cls = COMBO_HL_CLASS[cb.kind] || 'hl';
      cb.idx.forEach(localIdx => {
        const actualRow = filledRows[localIdx];
        const cardEl = root.querySelector(`.cell[data-r="${actualRow}"][data-c="${col}"] .card`);
        if (cardEl) {
          cardEl.classList.add(cls);
          setTimeout(() => cardEl.classList.remove(cls), 217.7);
        }
      });
    });
  }

  if (n === 16) setTimeout(revealCut, 400);
}

const sleep = s => new Promise(resolve => setTimeout(resolve, s * 1000));

async function revealCut() {
  if (!game || game.done || !game.cut && placed() !== 16) return;
  const deferCrib = Boolean(settings.hiddenCrib) && !settings.quick;
  if (!game.cut) {
    game.cut = game.deck.shift();
    game.cribRevealed = !deferCrib;
    game.scores = [0, 0, 0, 0, (!deferCrib && game.cut.r === 11) ? 2 : 0];
    save('cotd_game', game);
    renderBoard();
  }
  const hands = [0, 1, 2, 3].map(c => [0, 1, 2, 3].map(r => game.grid[r * 4 + c]));
  hands.push(game.crib);
  for (let c = 0; c < 5; c++) {
    if (c === 4 && deferCrib && !game.cribRevealed) {
      await sleep(0.65);
      for (let r = 0; r < 4; r++) {
        const cribCell = root.querySelector(`.cell[data-r="${r}"][data-c="4"]`);
        if (cribCell && game.crib[r]) {
          cribCell.innerHTML = cardHTML(game.crib[r], false);
          cribCell.querySelector('.card')?.classList.add('crib-flip');
          if (settings.sfx) { snap.currentTime = 0; snap.play().catch(() => {}); }
          await sleep(Math.max(0.48, settings.speed * 0.95));
        }
      }
      await sleep(0.35);
      game.cribRevealed = true;
      save('cotd_game', game);
      if (game.cut.r === 11) {
        game.scores[4] += 2;
        await flash([], 4, { pts: 2, label: 'His Heels for 2', kind: 'nobs' });
      }
    }
    const combos = scoreHand(hands[c], game.cut, c === 4);
    if (settings.quick) { game.scores[c] += total(combos); continue; }
    if (c === 4 && !deferCrib && game.cut.r === 11) await flash([], c, { pts: 2, label: 'His Heels for 2', kind: 'nobs' });
    for (const combo of combos) {
      game.scores[c] += combo.pts;
      await flash(combo.idx, c, combo);
    }
  }
  game.cribRevealed = true;
  game.done = true;
  game.finalTotalScore = game.scores.reduce((a, b) => a + b, 0);
  save('cotd_game', game);
  await finishGame();
}

async function flash(idx, col, combo) {
  const nodes = idx.map(i => i === 4 ? root.querySelector('#cut .card') : root.querySelector(`.cell[data-r="${i}"][data-c="${col}"] .card`)).filter(Boolean);
  if (!nodes.length) nodes.push(root.querySelector('#cut .card'));
  const hlClass = settings.comboColors ? (COMBO_HL_CLASS[combo.kind] || 'hl') : 'hl';
  nodes.forEach(n => n?.classList.add(hlClass));
  const first = nodes.find(Boolean);
  if (!first) return;
  const runningTotal = game.scores.reduce((a, b) => a + b, 0);
  const box = first.getBoundingClientRect();
  const badge = el(`<div class="badge" style="left:${box.left + box.width / 2}px;top:${box.top}px">+${combo.pts} · Total ${runningTotal}${settings.why ? `<small>${escapeHTML(combo.label)}</small>` : ''}</div>`);
  document.body.appendChild(badge);
  const scoreBox = root.querySelector('#sc' + col);
  if (scoreBox) {
    scoreBox.textContent = game.scores[col];
    scoreBox.classList.remove('pulse'); void scoreBox.offsetWidth; scoreBox.classList.add('pulse');
  }
  updateVerticalMeterDOM();
  const live1v1El = root.querySelector('#live-1v1-box');
  if (live1v1El) live1v1El.outerHTML = getLive1v1BoxHTML();
  await sleep(settings.speed);
  badge.remove();
  nodes.forEach(n => n?.classList.remove(hlClass));
}

async function finishGame() {
  if (!game || game.recordSaved || game.finishing) return;
  game.finishing = true;
  const score = Number(game.finalTotalScore ?? game.scores.reduce((a, b) => a + b, 0));
  const predictionMatched = game.mode === 'daily' && Number(game.predictedScore) === Number(game.finalTotalScore);
  let delta = game.mode === 'daily' ? payout(score, game.moon) : 0;
  if (predictionMatched) delta += 5;
  game.total = score;
  game.predictionMatched = predictionMatched;
  game.delta = delta;
  game.potPayout = game.mode === 'daily' && delta > 0 ? delta : 0;
  save('cotd_game', game);

  if (game.mode === 'daily' && delta !== 0) await adjustDailyPot(-delta);
  if (delta) await changeCoins(delta);

  const ceilingSnap = computeMaxGridCeiling(game.grid, game.crib, game.cut, Boolean(settings.autofill));
  const floorSnap = game.moon ? computeMinGridFloor(game.grid, game.crib, game.cut, Boolean(settings.autofill)) : null;
  const row = {
    player_tag: profile.tag,
    mode: game.moon ? 'moon' : game.mode,
    is_moon_shot: Boolean(game.moon),
    score,
    coins_delta: delta,
    pot_payout: game.potPayout,
    date_key: todayKey(),
    board_snapshot: {
      grid: game.grid,
      crib: game.crib,
      cut: game.cut,
      scores: game.scores,
      autofill: Boolean(settings.autofill),
      maxScore: ceilingSnap ? ceilingSnap.maxScore : null,
      mistakeRows: ceilingSnap ? ceilingSnap.rowMistakeInfo.filter(r => r.swappedCount > 0).map(r => r.row) : [],
      minScore: floorSnap ? floorSnap.minScore : null,
      minMistakeRows: floorSnap ? floorSnap.rowMistakeInfo.filter(r => r.swappedCount > 0).map(r => r.row) : [],
    },
  };
  const inserted = await supabase.from('games').insert(row).select('*').single();
  logSupabaseError('insert completed game', inserted.error);
  game.recordSaved = !inserted.error;
  game.finishing = false;
  save('cotd_game', game);

  const chId = game.challengeId || active1v1Id;
  if (game.mode === '1v1' && chId) {
    const { data: freshCh } = await supabase.from('challenges_1v1').select('*').eq('id', chId).single();
    if (freshCh && freshCh.status !== 'expired') {
      const isSab = isSabotageMatch(freshCh);
      const isMoonBattle = Boolean(freshCh.is_moon_battle);
      const isChallenger = String(freshCh.challenger_tag).toUpperCase() === profile.tag;
      const field = isChallenger ? 'challenger_scores' : 'opponent_scores';
      const prevArr = Array.isArray(freshCh[field]) ? freshCh[field] : [];

      const handMax = ceilingSnap ? ceilingSnap.maxScore : null;
      const handMin = floorSnap ? floorSnap.minScore : null;

      let entry;
if (isSab) {
        const origMax = typeof game.origCeiling === 'number' ? game.origCeiling : handMax;
        if (score >= 56) {
          const boosted = score + 10;
          entry = { score: boosted, actualScore: score, bonusPts: 10, maxScore: handMax, origMaxScore: origMax };
          game.effective1v1Label = `🔥 56+ Monster Hand! ${score} + 10 bonus = ${boosted} pts`;
        } else {
          entry = { score, maxScore: handMax, origMaxScore: origMax };
          game.effective1v1Label = `${score} pts (Sabotage Cumulative)`;
        }
      } else if (isMoonBattle) {
        if (score <= 10) {
          const boosted = score - 10;
          entry = { score: boosted, actualScore: score, bonusPts: -10, maxScore: handMax, minScore: handMin };
          game.effective1v1Label = `🌙 True Moon Shot! ${score} − 10 bonus = ${boosted} pts`;
        } else {
          entry = { score, maxScore: handMax, minScore: handMin };
          game.effective1v1Label = `${score} pts (Moon Battle)`;
        }
      } else if (game.moon) {
        if (score <= 10) {
          entry = { score: 55, actualScore: score, maxScore: handMax, minScore: handMin };
          game.effective1v1Label = `🌙 Moon Shot! Counts as 55 pts`;
        } else {
          entry = { score, moonGambleMissed: true, maxScore: handMax, minScore: handMin };
          game.effective1v1Label = `Moon Missed (${score} pts · −2 avg penalty if dropped)`;
        }
      } else if (score >= 56) {
        const boosted = score + 10;
        entry = { score: boosted, actualScore: score, bonusPts: 10, maxScore: handMax };
        game.effective1v1Label = `🏆 56+ Monster Hand! ${score} + 10 bonus = ${boosted} pts`;
      } else {
        entry = { score, maxScore: handMax };
        game.effective1v1Label = `${score} pts`;
      }

      const updatedArr = prevArr.length < 4 ? [...prevArr, entry] : prevArr;
      const patch = { [field]: updatedArr };

      const cScores = isChallenger ? updatedArr : (Array.isArray(freshCh.challenger_scores) ? freshCh.challenger_scores : []);
      const oScores = isChallenger ? (Array.isArray(freshCh.opponent_scores) ? freshCh.opponent_scores : []) : updatedArr;

      if (cScores.length >= 4 && oScores.length >= 4 && freshCh.status !== 'completed') {
        const settled = settle1v1TierMatch(cScores, oScores, isMoonBattle);
        const cMetric = isSab ? sumAllHands1v1(cScores) : score1v1Series(cScores, isMoonBattle);
        const oMetric = isSab ? sumAllHands1v1(oScores) : score1v1Series(oScores, isMoonBattle);
        const stake = Number(freshCh.stake || 2);
        const marginWon = Math.abs(settled.netA);

        let winnerTag = 'TIE';
        if (settled.netA > 0) winnerTag = freshCh.challenger_tag;
        else if (settled.netA < 0) winnerTag = freshCh.opponent_tag;

        patch.status = 'completed';
        patch.challenger_avg = Number(cMetric.toFixed(2));
        patch.opponent_avg = Number(oMetric.toFixed(2));
        patch.winner_tag = winnerTag;
        patch.coins_won = marginWon;

        if (winnerTag === 'TIE') {
          await changeCoins(stake);
          const rivalTag = isChallenger ? freshCh.opponent_tag : freshCh.challenger_tag;
          const rivalProf = profiles.find(p => p.tag === rivalTag);
          if (rivalProf) await supabase.from('profiles').update({ coins: Number(rivalProf.coins) + stake }).eq('tag', rivalTag);
        } else if (winnerTag === profile.tag) {
          await changeCoins(stake + marginWon);
          const loserTag = isChallenger ? freshCh.opponent_tag : freshCh.challenger_tag;
          const loserProf = profiles.find(p => p.tag === loserTag);
          const extraLoss = Math.max(0, marginWon - stake);
          if (loserProf && extraLoss > 0) {
            await supabase.from('profiles').update({ coins: Math.max(0, Number(loserProf.coins) - extraLoss) }).eq('tag', loserTag);
          }
        } else {
          const extraLoss = Math.max(0, marginWon - stake);
          if (extraLoss > 0) await changeCoins(-Math.min(Number(profile.coins), extraLoss));
          const winProf = profiles.find(p => p.tag === winnerTag);
          if (winProf) await supabase.from('profiles').update({ coins: Number(winProf.coins) + stake + marginWon }).eq('tag', winnerTag);
        }
      }
      await supabase.from('challenges_1v1').update(patch).eq('id', chId);
      game.handsCompleted1v1 = updatedArr.length;
      game.isMoonBattle1v1 = isMoonBattle;
      game.isSabotage1v1 = isSab;
      game.needsSabotageDraft = isSab && updatedArr.length >= 1 && updatedArr.length <= 3;
      game.sabotageDraftSubmitted = false;
      save('cotd_game', game);
      if (updatedArr.length >= 4) active1v1Id = null;
    }
  }

 await refreshCloudData();
  if (game.mode === '1v1') check1v1LossStreakEasterEgg();
  const myRecent = allGames
    .filter(g => g.playerTag === profile.tag && g.isMoonShot === Boolean(game.moon))
    .slice(0, 10)
    .reverse()
    .map(g => g.score);
  checkEasterEggTriggers(score, Boolean(game.moon), myRecent);
  renderBoard();
  renderHud();
}

function openSabotageResumedDraft(ch) {
  const isChallenger = String(ch.challenger_tag).toUpperCase() === profile.tag;
  const myScores = Array.isArray(isChallenger ? ch.challenger_scores : ch.opponent_scores)
    ? (isChallenger ? ch.challenger_scores : ch.opponent_scores)
    : [];
  const lastHand = allGames.find(g => g.playerTag === profile.tag && g.boardSnapshot);
  game = {
    playerTag: profile.tag,
    mode: '1v1',
    challengeId: ch.id,
    isMoonBattle: false,
    isSabotage1v1: true,
    moon: false,
    grid: lastHand?.boardSnapshot?.grid || Array(16).fill(null),
    crib: lastHand?.boardSnapshot?.crib || [],
    cut: lastHand?.boardSnapshot?.cut || null,
    done: true,
    recordSaved: true,
    scores: lastHand?.boardSnapshot?.scores || [0, 0, 0, 0, 0],
    total: Number(myScores[myScores.length - 1] ?? 0),
    finalTotalScore: Number(myScores[myScores.length - 1] ?? 0),
    handsCompleted1v1: myScores.length,
    needsSabotageDraft: true,
    sabotageDraftSubmitted: false,
  };
  save('cotd_game', game);
  render();
}

const PERMS_4 = [
  [0, 1, 2, 3], [0, 1, 3, 2], [0, 2, 1, 3], [0, 2, 3, 1], [0, 3, 1, 2], [0, 3, 2, 1],
  [1, 0, 2, 3], [1, 0, 3, 2], [1, 2, 0, 3], [1, 2, 3, 0], [1, 3, 0, 2], [1, 3, 2, 0],
  [2, 0, 1, 3], [2, 0, 3, 1], [2, 1, 0, 3], [2, 1, 3, 0], [2, 3, 0, 1], [2, 3, 1, 0],
  [3, 0, 1, 2], [3, 0, 2, 1], [3, 1, 0, 2], [3, 1, 2, 0], [3, 2, 0, 1], [3, 2, 1, 0],
];

function computeMaxGridCeiling(gridCards, cribCards, cutCard, lockFirstRow = true) {
  if (!Array.isArray(gridCards) || gridCards.length < 16 || gridCards.some(c => !c) || !cutCard) return null;

  const cribPts = total(scoreHand(cribCards || [], cutCard, true)) + (cutCard.r === 11 ? 2 : 0);

  const colScoreTable = new Uint8Array(256);
  for (let c0 = 0; c0 < 4; c0++) {
    const card0 = gridCards[c0];
    for (let c1 = 0; c1 < 4; c1++) {
      const card1 = gridCards[4 + c1];
      for (let c2 = 0; c2 < 4; c2++) {
        const card2 = gridCards[8 + c2];
        for (let c3 = 0; c3 < 4; c3++) {
          const card3 = gridCards[12 + c3];
          const idx = (c0 << 6) | (c1 << 4) | (c2 << 2) | c3;
          colScoreTable[idx] = total(scoreHand([card0, card1, card2, card3], cutCard, false));
        }
      }
    }
  }

  let bestColsScore = -1;
  let bestOverlap = -1;
  let bestP = [0, 0, 0, 0];
  const p0Limit = lockFirstRow ? 1 : 24;

  for (let p0 = 0; p0 < p0Limit; p0++) {
    const r0 = PERMS_4[p0];
    const ov0 = (r0[0] === 0) + (r0[1] === 1) + (r0[2] === 2) + (r0[3] === 3);
    for (let p1 = 0; p1 < 24; p1++) {
      const r1 = PERMS_4[p1];
      const ov1 = ov0 + (r1[0] === 0) + (r1[1] === 1) + (r1[2] === 2) + (r1[3] === 3);
      for (let p2 = 0; p2 < 24; p2++) {
        const r2 = PERMS_4[p2];
        const ov2 = ov1 + (r2[0] === 0) + (r2[1] === 1) + (r2[2] === 2) + (r2[3] === 3);
        const baseA = (r0[0] << 6) | (r1[0] << 4) | (r2[0] << 2);
        const baseB = (r0[1] << 6) | (r1[1] << 4) | (r2[1] << 2);
        const baseC = (r0[2] << 6) | (r1[2] << 4) | (r2[2] << 2);
        const baseD = (r0[3] << 6) | (r1[3] << 4) | (r2[3] << 2);

        for (let p3 = 0; p3 < 24; p3++) {
          const r3 = PERMS_4[p3];
          const sum = colScoreTable[baseA | r3[0]]
                    + colScoreTable[baseB | r3[1]]
                    + colScoreTable[baseC | r3[2]]
                    + colScoreTable[baseD | r3[3]];

          if (sum > bestColsScore) {
            bestColsScore = sum;
            bestOverlap = ov2 + (r3[0] === 0) + (r3[1] === 1) + (r3[2] === 2) + (r3[3] === 3);
            bestP = [p0, p1, p2, p3];
          } else if (sum === bestColsScore) {
            const ov3 = ov2 + (r3[0] === 0) + (r3[1] === 1) + (r3[2] === 2) + (r3[3] === 3);
            if (ov3 > bestOverlap) {
              bestOverlap = ov3;
              bestP = [p0, p1, p2, p3];
            }
          }
        }
      }
    }
  }

  const optimalGrid = Array(16).fill(null);
  const movedFlags = Array(16).fill(false);
  const rowMistakeInfo = [];

  const scoreGridCols = gArr => [0, 1, 2, 3].reduce(
    (acc, c) => acc + total(scoreHand([0, 1, 2, 3].map(r => gArr[r * 4 + c]), cutCard, false)),
    0
  );

  let workingGrid = [...gridCards];
  let prevPts = scoreGridCols(workingGrid);

  for (let r = 0; r < 4; r++) {
    const perm = PERMS_4[bestP[r]];
    let swappedCols = [];
    for (let c = 0; c < 4; c++) {
      const srcCol = perm[c];
      optimalGrid[r * 4 + c] = gridCards[r * 4 + srcCol];
      const moved = srcCol !== c;
      movedFlags[r * 4 + c] = moved;
      if (moved) swappedCols.push(c + 1);
      workingGrid[r * 4 + c] = gridCards[r * 4 + srcCol];
    }
    const afterPts = scoreGridCols(workingGrid);
    const rowGain = afterPts - prevPts;
    prevPts = afterPts;
    rowMistakeInfo.push({
      row: r + 1,
      swappedCount: swappedCols.length,
      swappedCols,
      ptsGain: rowGain,
    });
  }

  const optimalColScores = [0, 1, 2, 3].map(c =>
    total(scoreHand([0, 1, 2, 3].map(r => optimalGrid[r * 4 + c]), cutCard, false))
  );
  optimalColScores.push(cribPts);

  return {
    maxScore: bestColsScore + cribPts,
    optimalGrid,
    movedFlags,
    optimalColScores,
    rowMistakeInfo,
  };
}

function computeMinGridFloor(gridCards, cribCards, cutCard, lockFirstRow = true) {
  if (!Array.isArray(gridCards) || gridCards.length < 16 || gridCards.some(c => !c) || !cutCard) return null;

  const cribPts = total(scoreHand(cribCards || [], cutCard, true)) + (cutCard.r === 11 ? 2 : 0);

  const colScoreTable = new Uint8Array(256);
  for (let c0 = 0; c0 < 4; c0++) {
    const card0 = gridCards[c0];
    for (let c1 = 0; c1 < 4; c1++) {
      const card1 = gridCards[4 + c1];
      for (let c2 = 0; c2 < 4; c2++) {
        const card2 = gridCards[8 + c2];
        for (let c3 = 0; c3 < 4; c3++) {
          const card3 = gridCards[12 + c3];
          const idx = (c0 << 6) | (c1 << 4) | (c2 << 2) | c3;
          colScoreTable[idx] = total(scoreHand([card0, card1, card2, card3], cutCard, false));
        }
      }
    }
  }

  let bestColsScore = Infinity;
  let bestOverlap = -1;
  let bestP = [0, 0, 0, 0];
  const p0Limit = lockFirstRow ? 1 : 24;

  for (let p0 = 0; p0 < p0Limit; p0++) {
    const r0 = PERMS_4[p0];
    const ov0 = (r0[0] === 0) + (r0[1] === 1) + (r0[2] === 2) + (r0[3] === 3);
    for (let p1 = 0; p1 < 24; p1++) {
      const r1 = PERMS_4[p1];
      const ov1 = ov0 + (r1[0] === 0) + (r1[1] === 1) + (r1[2] === 2) + (r1[3] === 3);
      for (let p2 = 0; p2 < 24; p2++) {
        const r2 = PERMS_4[p2];
        const ov2 = ov1 + (r2[0] === 0) + (r2[1] === 1) + (r2[2] === 2) + (r2[3] === 3);
        const baseA = (r0[0] << 6) | (r1[0] << 4) | (r2[0] << 2);
        const baseB = (r0[1] << 6) | (r1[1] << 4) | (r2[1] << 2);
        const baseC = (r0[2] << 6) | (r1[2] << 4) | (r2[2] << 2);
        const baseD = (r0[3] << 6) | (r1[3] << 4) | (r2[3] << 2);

        for (let p3 = 0; p3 < 24; p3++) {
          const r3 = PERMS_4[p3];
          const sum = colScoreTable[baseA | r3[0]]
                    + colScoreTable[baseB | r3[1]]
                    + colScoreTable[baseC | r3[2]]
                    + colScoreTable[baseD | r3[3]];

          if (sum < bestColsScore) {
            bestColsScore = sum;
            bestOverlap = ov2 + (r3[0] === 0) + (r3[1] === 1) + (r3[2] === 2) + (r3[3] === 3);
            bestP = [p0, p1, p2, p3];
          } else if (sum === bestColsScore) {
            const ov3 = ov2 + (r3[0] === 0) + (r3[1] === 1) + (r3[2] === 2) + (r3[3] === 3);
            if (ov3 > bestOverlap) {
              bestOverlap = ov3;
              bestP = [p0, p1, p2, p3];
            }
          }
        }
      }
    }
  }

  const optimalGrid = Array(16).fill(null);
  const movedFlags = Array(16).fill(false);
  const rowMistakeInfo = [];

  const scoreGridCols = gArr => [0, 1, 2, 3].reduce(
    (acc, c) => acc + total(scoreHand([0, 1, 2, 3].map(r => gArr[r * 4 + c]), cutCard, false)),
    0
  );

  let workingGrid = [...gridCards];
  let prevPts = scoreGridCols(workingGrid);

  for (let r = 0; r < 4; r++) {
    const perm = PERMS_4[bestP[r]];
    let swappedCols = [];
    for (let c = 0; c < 4; c++) {
      const srcCol = perm[c];
      optimalGrid[r * 4 + c] = gridCards[r * 4 + srcCol];
      const moved = srcCol !== c;
      movedFlags[r * 4 + c] = moved;
      if (moved) swappedCols.push(c + 1);
      workingGrid[r * 4 + c] = gridCards[r * 4 + srcCol];
    }
    const afterPts = scoreGridCols(workingGrid);
    const rowDelta = afterPts - prevPts;
    prevPts = afterPts;
    rowMistakeInfo.push({
      row: r + 1,
      swappedCount: swappedCols.length,
      swappedCols,
      ptsGain: rowDelta,
    });
  }

  const optimalColScores = [0, 1, 2, 3].map(c =>
    total(scoreHand([0, 1, 2, 3].map(r => optimalGrid[r * 4 + c]), cutCard, false))
  );
  optimalColScores.push(cribPts);

  return {
    minScore: bestColsScore + cribPts,
    optimalGrid,
    movedFlags,
    optimalColScores,
    rowMistakeInfo,
  };
}

function showOptimalBoardModal(ceilingData, actualGrid, cribCards, cutCard, actualTotal, actualColScores = null, floorData = null, initialView = 'max') {
  if (!ceilingData && !floorData) return;
  const baseColScores = actualColScores || (game?.scores ?? [0, 0, 0, 0, 0]);
  let activeMode = (initialView === 'min' && floorData) ? 'min' : 'max';

  const m = modal(`<div id="opt-modal-inner"></div>`);
  m.classList.add('hand-viewer-overlay');

  const renderOptModal = () => {
    const isMin = activeMode === 'min' && Boolean(floorData);
    const data = isMin ? floorData : ceilingData;
    const targetScore = isMin ? data.minScore : data.maxScore;
    const { optimalGrid, movedFlags, optimalColScores, rowMistakeInfo } = data;
    const diff = isMin ? Math.max(0, actualTotal - targetScore) : Math.max(0, targetScore - actualTotal);

    const toggleTabs = (ceilingData && floorData)
      ? `<div class="pill-tabs sub" style="margin:0 0 8px;">
          <button type="button" class="tab-pill ${isMin ? 'active' : ''}" data-opt-view="min">🌙 Lowest Moon (${floorData.minScore} pts)</button>
          <button type="button" class="tab-pill ${!isMin ? 'active' : ''}" data-opt-view="max">🏆 Highest Max (${ceilingData.maxScore} pts)</button>
        </div>`
      : '';

    const rowBreakdownHTML = (rowMistakeInfo || [])
      .filter(info => info.swappedCount > 0)
      .map(info => {
        const colsLabel = `Cols ${info.swappedCols.join(' & ')}`;
        const deltaStr = isMin
          ? (info.ptsGain < 0 ? `${info.ptsGain} pts` : (info.ptsGain > 0 ? `+${info.ptsGain} pts (setup)` : 'setup for later rows'))
          : (info.ptsGain > 0 ? `+${info.ptsGain} pts` : (info.ptsGain < 0 ? `${info.ptsGain} pts (setup)` : 'setup for later rows'));
        return `<div style="display:flex; justify-content:space-between; padding:3px 0; border-bottom:1px solid rgba(255,255,255,.08);">
          <span><b style="color:#ff6b81;">Row ${info.row}</b> (${colsLabel} swapped)</span>
          <b style="color:#fde047;">${deltaStr}</b>
        </div>`;
      }).join('') || '<div style="opacity:.8;">All playable rows were placed optimally!</div>';

    let cellsHTML = '';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const idx = r * 4 + c;
        const card = optimalGrid[idx];
        const origCard = actualGrid?.[idx];
        const moved = movedFlags[idx];

        const cellStyle = moved
          ? 'position:relative; border-radius:8px; box-shadow: 0 0 0 2.5px #ff2d55, 0 0 14px rgba(255, 45, 85, 0.95); z-index:2;'
          : 'position:relative; opacity:0.75;';

        let ghostOverlay = '';
        if (moved && origCard) {
          const isOrigRed = origCard.s === 1 || origCard.s === 2;
          const ghostColor = isOrigRed ? 'rgba(220, 38, 38, 0.28)' : 'rgba(15, 23, 42, 0.25)';
          ghostOverlay = `<div style="position:absolute; inset:0; display:flex; align-items:center; justify-content:center; pointer-events:none; z-index:3; font-size:19px; font-weight:900; letter-spacing:-0.5px; color:${ghostColor};">${formatCardText(origCard)}</div>`;
        }

        cellsHTML += `<div class="cell" style="${cellStyle}">${card ? cardHTML(card) : ''}${ghostOverlay}</div>`;
      }
      const cribCard = (cribCards || [])[r];
      cellsHTML += `<div class="cell crib" style="opacity:0.75;">${cribCard ? cardHTML(cribCard) : ''}</div>`;
    }

    const titleLabel = isMin ? 'Lowest Possible Moon Board' : 'Highest Possible Max Board';
    const badgeText = diff > 0
      ? (isMin ? `+${diff} unneeded pts` : `−${diff} left`)
      : 'Perfect!';

    m.querySelector('#opt-modal-inner').innerHTML = `
      ${toggleTabs}
      <h3>${titleLabel}: ${targetScore} pts <span style="font-size:13px; color:#ff6b81;">(${badgeText})</span></h3>
      <p style="font-size:12px; opacity:.92; margin:4px 0 8px;">
        Glowing <span style="color:#ff4d6d; font-weight:800;">RED</span> slots show swapped cards (with Row 1 locked). The faded watermark in the center shows your original card.
      </p>
      <div class="tray cut" style="margin:0 auto 8px;"><div class="lbl">CUT CARD</div><div class="slot">${cardHTML(cutCard)}</div></div>
      <div class="grid">${cellsHTML}</div>
      <div class="scores" style="margin-top:6px;">
        ${['Hand 1', 'Hand 2', 'Hand 3', 'Hand 4', 'Crib'].map((lbl, i) => {
          const yours = Number(baseColScores[i] ?? 0);
          const opt = optimalColScores[i];
          const delta = opt - yours;
          const goodDelta = isMin ? delta < 0 : delta > 0;
          const tag = delta !== 0
            ? `<span style="color:${goodDelta ? '#4ade80' : '#ff6b81'}; font-size:10px;"> (${delta > 0 ? `+${delta}` : delta})</span>`
            : '';
          return `<div class="sc">${lbl}<b>${opt}</b>${tag}</div>`;
        }).join('')}
      </div>
      <div style="margin-top:10px; padding:8px 10px; border-radius:8px; background:rgba(255,45,85,.12); border:1px solid rgba(255,77,109,.45); font-size:12px;">
        <div style="font-weight:800; color:#ff8fa3; margin-bottom:4px;">📍 Where Mistakes Happened (By Row)</div>
        ${rowBreakdownHTML}
      </div>`;

    m.querySelectorAll('[data-opt-view]').forEach(btn => btn.onclick = () => {
      activeMode = btn.getAttribute('data-opt-view');
      renderOptModal();
    });
  };

  renderOptModal();
}

function showResult() {
  const box = root.querySelector('#result');
  if (!box) return;
  const goal = game.moon ? (game.total <= 10 ? '🌙 Moon shot!' : 'Moon missed') : '';
  const predictionResult = game.mode === 'daily' ? game.predictionMatched
    ? '<div class="prediction-win">Exact Prediction Match! +5 Bonus Coins</div>'
    : `<p class="prediction-summary">Predicted: ${Number(game.predictedScore)} | Actual: ${Number(game.finalTotalScore ?? game.total)}</p>` : '';
  const is1v1 = game.mode === '1v1';
  const isSab = Boolean(game.isSabotage1v1);
  const handsDone = Number(game.handsCompleted1v1 || 0);

  // Sabotage Draft Phase (after Hands 1, 2, or 3)
  if (is1v1 && isSab && game.needsSabotageDraft && !game.sabotageDraftSubmitted) {
    const roundNum = handsDone;
    const cfg = SABOTAGE_ROUNDS[roundNum];
    const chId = game.challengeId || active1v1Id;
    const ch = allChallenges.find(x => String(x.id) === String(chId));
    const isChallenger = ch ? String(ch.challenger_tag).toUpperCase() === profile.tag : true;
    const sab = ch?.sabotage_state || defaultSabotageState();
    const rivalBurned = isChallenger ? (sab.oBurned || []) : (sab.cBurned || []);

    if (!game.sabotagePool || game.sabotagePoolRound !== roundNum) {
      game.sabotagePool = makeDeck('', rivalBurned).slice(0, cfg.pool);
      game.sabotagePoolRound = roundNum;
      save('cotd_game', game);
    }

    const showShield = roundNum > 1;
    let shieldChoice = null; // { type: 'row'|'col', idx: 0..3 }
    let burnSelection = [];  // indices in game.sabotagePool
    let revealSelection = []; // indices in game.sabotagePool (subset of burnSelection)

    const getShieldCards = () => {
      if (!shieldChoice) return [];
      if (shieldChoice.type === 'row') {
        const r = shieldChoice.idx;
        const rowCards = [0, 1, 2, 3].map(c => game.grid[r * 4 + c]).filter(Boolean);
        if (game.crib[r]) rowCards.push(game.crib[r]);
        return rowCards;
      }
      const c = shieldChoice.idx;
      return [0, 1, 2, 3].map(r => game.grid[r * 4 + c]).filter(Boolean);
    };

    const highlightShieldOnBoard = () => {
      root.querySelectorAll('#grid .cell').forEach(cell => cell.classList.remove('shield-hl'));
      if (!shieldChoice) return;
      if (shieldChoice.type === 'row') {
        root.querySelectorAll(`#grid .cell[data-r="${shieldChoice.idx}"]`).forEach(cell => cell.classList.add('shield-hl'));
      } else {
        root.querySelectorAll(`#grid .cell[data-c="${shieldChoice.idx}"]`).forEach(cell => cell.classList.add('shield-hl'));
      }
    };

    const renderSabotageDraft = () => {
      if (showShield) highlightShieldOnBoard();
      const shieldCards = showShield ? getShieldCards() : [];
      const ready = (!showShield || Boolean(shieldChoice)) && burnSelection.length === cfg.burn && revealSelection.length === cfg.chooseReveal;

      const shieldSectionHTML = showShield ? `
        <h3 style="margin:4px 0 8px; color:#f3d27a;">1. Secret Shield (Protect 1 Row or 1 Column)</h3>
        <p style="font-size:12px; margin:0 0 6px; opacity:.9;">
          If your opponent tries to burn any of your shielded cards, the burn fizzles! Rows shield <b>5 cards</b> (incl. Crib); Columns shield <b>4 cards</b>.
        </p>
        <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:6px;">
          ${[0, 1, 2, 3].map(r => `<button type="button" class="btn small ${shieldChoice?.type === 'row' && shieldChoice.idx === r ? 'gold-btn' : ''}" data-sh-type="row" data-sh-idx="${r}">Row ${r + 1}</button>`).join('')}
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:10px;">
          ${[0, 1, 2, 3].map(c => `<button type="button" class="btn small ${shieldChoice?.type === 'col' && shieldChoice.idx === c ? 'gold-btn' : ''}" data-sh-type="col" data-sh-idx="${c}">Hand ${c + 1}</button>`).join('')}
        </div>
        ${shieldChoice ? `<div class="neon-shield-banner">🛡️ <span>SHIELDED:</span> ${shieldCards.map(c => `<span class="neon-card-chip ${c.s === 1 || c.s === 2 ? 'red' : 'blk'}">${formatCardText(c)}</span>`).join(' ')}</div>` : ''}
      ` : '';

      box.innerHTML = `<div class="felt result-card" style="text-align:left;">
        <div class="eyebrow">🔥 SABOTAGE PHASE · AFTER HAND ${roundNum}/4 (HAND SCORE: ${game.finalTotalScore ?? game.total} PTS)</div>
        ${shieldSectionHTML}
        <h3 style="margin:6px 0 4px; color:#f3d27a;">${showShield ? '2. ' : ''}Burn ${cfg.burn} of ${cfg.pool} Rival Cards &amp; Expose ${cfg.chooseReveal}</h3>
        <p style="font-size:12px; margin:0 0 8px; opacity:.9;">
          Tap <b>${cfg.burn}</b> cards to burn (${burnSelection.length}/${cfg.burn}), then tap <b>👁️</b> on <b>${cfg.chooseReveal}</b> to expose (${revealSelection.length}/${cfg.chooseReveal})${cfg.randomReveal ? ` + <b>${cfg.randomReveal} random</b> leaks` : ''}.
        </p>
        <div class="sab-pool" style="display:grid; grid-template-columns:repeat(4, 1fr); gap:10px; margin:10px 0;">
          ${game.sabotagePool.map((c, idx) => {
            const isBurned = burnSelection.includes(idx);
            const isExposed = revealSelection.includes(idx);
            const red = c.s === 1 || c.s === 2;
            return `<div class="sab-slot" style="display:flex; flex-direction:column; align-items:center;">
              <div class="card ${red ? 'red' : 'blk'} ${isBurned ? 'sab-burn' : ''}" data-sab-card="${idx}" style="width:100%; height:104px; cursor:pointer; position:relative; background:#fff; border-radius:8px; box-sizing:border-box;">
                <span class="r" style="font-size:26px; font-weight:800; position:absolute; top:5px; left:8px; line-height:1;">${RANKS[c.r - 1]}</span>
                <span class="s" style="font-size:28px; position:absolute; bottom:5px; right:8px; line-height:1;">${SUITS[c.s]}</span>
              </div>
              ${isBurned ? `<button type="button" class="btn small ${isExposed ? 'gold-btn' : ''}" data-sab-eye="${idx}" style="margin-top:6px; padding:4px 6px; min-height:32px; font-size:12px; width:100%;">${isExposed ? '👁️ Shown' : '🙈 Hide'}</button>` : '<div style="height:38px;"></div>'}
            </div>`;
          }).join('')}
        </div>

        <p class="error-text" id="sab-err" style="margin:6px 0;"></p>
        <button class="btn gold-btn" id="lock-sabotage" type="button" style="width:100%; margin-top:6px;" ${ready ? '' : 'disabled'}>
          ${showShield ? '🔥 Lock In Shield &amp; Sabotage' : '🔥 Lock In Sabotage'}
        </button>
      </div>`;

      box.querySelectorAll('[data-sh-type]').forEach(btn => btn.onclick = () => {
        shieldChoice = { type: btn.getAttribute('data-sh-type'), idx: Number(btn.getAttribute('data-sh-idx')) };
        renderSabotageDraft();
      });

      box.querySelectorAll('[data-sab-card]').forEach(cardEl => cardEl.onclick = () => {
        const idx = Number(cardEl.getAttribute('data-sab-card'));
        if (burnSelection.includes(idx)) {
          burnSelection = burnSelection.filter(i => i !== idx);
          revealSelection = revealSelection.filter(i => i !== idx);
        } else if (burnSelection.length < cfg.burn) {
          burnSelection = [...burnSelection, idx];
          if (revealSelection.length < cfg.chooseReveal) revealSelection = [...revealSelection, idx];
        }
        renderSabotageDraft();
      });

      box.querySelectorAll('[data-sab-eye]').forEach(eyeBtn => eyeBtn.onclick = () => {
        const idx = Number(eyeBtn.getAttribute('data-sab-eye'));
        if (!burnSelection.includes(idx)) return;
        if (revealSelection.includes(idx)) {
          revealSelection = revealSelection.filter(i => i !== idx);
        } else if (revealSelection.length < cfg.chooseReveal) {
          revealSelection = [...revealSelection, idx];
        } else if (cfg.chooseReveal === 1) {
          revealSelection = [idx];
        }
        renderSabotageDraft();
      });

      box.querySelector('#lock-sabotage').onclick = async () => {
        if (!ready) return;
        const submitBtn = box.querySelector('#lock-sabotage');
        submitBtn.disabled = true;
        submitBtn.textContent = 'Locking In…';

        const { data: latestCh, error: loadErr } = await supabase.from('challenges_1v1').select('*').eq('id', chId).single();
        if (loadErr || !latestCh) {
          box.querySelector('#sab-err').textContent = 'Could not sync match. Try again.';
          submitBtn.disabled = false;
          submitBtn.textContent = '🔥 Lock In Shield & Sabotage';
          return;
        }

        const iAmC = String(latestCh.challenger_tag).toUpperCase() === profile.tag;
        let nextState = latestCh.sabotage_state ? { ...defaultSabotageState(), ...latestCh.sabotage_state } : defaultSabotageState();
        const pendingKey = iAmC ? 'cPending' : 'oPending';
        nextState[pendingKey] = {
          round: roundNum,
          shield: showShield ? getShieldCards() : [],
          burn: burnSelection.map(i => game.sabotagePool[i]),
          chosenReveal: revealSelection.map(i => game.sabotagePool[i]),
        };

        if (nextState.cPending && nextState.oPending && nextState.cPending.round === roundNum && nextState.oPending.round === roundNum) {
          nextState = resolveSabotageRound(nextState, roundNum);
        }

        const { error: upErr } = await supabase.from('challenges_1v1').update({ sabotage_state: nextState }).eq('id', chId);
        if (upErr) {
          box.querySelector('#sab-err').textContent = `Save failed: ${upErr.message}`;
          submitBtn.disabled = false;
          submitBtn.textContent = '🔥 Lock In Shield & Sabotage';
          return;
        }

        game.needsSabotageDraft = false;
        game.sabotageDraftSubmitted = true;
        game.sabotagePool = null;
        save('cotd_game', game);
        await refreshCloudData();
        showResult();
      };
    };

    renderSabotageDraft();
    return;
  }

  // Standard Post-Hand Result Panel
  const chId = game.challengeId || active1v1Id;
  const ch = is1v1 ? allChallenges.find(x => String(x.id) === String(chId)) : null;
  const isChallenger = ch ? String(ch.challenger_tag).toUpperCase() === profile.tag : true;
  const sab = ch?.sabotage_state || defaultSabotageState();
  const theirScores = ch && Array.isArray(isChallenger ? ch.opponent_scores : ch.challenger_scores)
    ? (isChallenger ? ch.opponent_scores : ch.challenger_scores) : [];
  const resolvedRounds = Array.isArray(sab.resolvedRounds) ? sab.resolvedRounds : [];
  const roundResolved = resolvedRounds.includes(handsDone);
  const waitingSabotage = is1v1 && isSab && handsDone < 4 && !roundResolved && (
    Boolean(isChallenger ? sab.cPending : sab.oPending) ||
    Boolean(isChallenger ? sab.oPending : sab.cPending) ||
    handsDone > theirScores.length
  );

  const more1v1 = is1v1 && handsDone > 0 && handsDone < 4 && !waitingSabotage;
  const replayLabel = is1v1
    ? (waitingSabotage
        ? `Waiting for Rival's Round ${handsDone} Sabotage…`
        : (more1v1 ? `Play Hand ${handsDone + 1}/4` : '1v1 Hands Complete (4/4)'))
    : 'Replay';

  const actualScore = Number(game.finalTotalScore ?? game.total);
  const ceilingData = settings.showCeiling ? computeMaxGridCeiling(game.grid, game.crib, game.cut, Boolean(settings.autofill)) : null;
  const floorData = (settings.showCeiling && game.moon) ? computeMinGridFloor(game.grid, game.crib, game.cut, Boolean(settings.autofill)) : null;
  const ceilingMax = ceilingData ? ceilingData.maxScore : null;
  const leftOnTable = ceilingMax !== null ? Math.max(0, ceilingMax - actualScore) : null;
  const floorMin = floorData ? floorData.minScore : null;
  const unneededPoints = floorMin !== null ? Math.max(0, actualScore - floorMin) : null;

  let ceilingHTML = '';
  if (game.moon && floorMin !== null && ceilingMax !== null) {
    ceilingHTML = `<div style="margin:6px 0; padding:7px 8px; border-radius:8px; background:rgba(250,204,21,.12); border:1px solid rgba(250,204,21,.45); font-size:12px; color:#fde047; line-height:1.45;">
      <div>🌙 Lowest Possible Score: <b>${floorMin} pts</b> (${unneededPoints === 0 ? 'Perfect Moon board!' : `<span style="color:#ff8fa3;">+${unneededPoints} unneeded pts</span>`})</div>
      <div>🏆 Highest Possible Max: <b>${ceilingMax} pts</b> (${leftOnTable === 0 ? 'Max reached!' : `${leftOnTable} pts left on table`})</div>
      <div style="margin-top:6px; display:flex; gap:6px; justify-content:center; flex-wrap:wrap;">
        <button type="button" class="btn small gold-btn" id="view-min-btn" style="font-size:11px; padding:3px 10px;">🌙 Lowest Board</button>
        <button type="button" class="btn small" id="view-optimal-btn" style="font-size:11px; padding:3px 10px;">🏆 Highest Board</button>
      </div>
    </div>`;
  } else if (leftOnTable !== null) {
    ceilingHTML = `<div style="margin:6px 0; padding:6px 8px; border-radius:8px; background:rgba(250,204,21,.12); border:1px solid rgba(250,204,21,.45); font-size:12px; color:#fde047;">
        📊 Optimal Board Max: <b>${ceilingMax} pts</b> (${leftOnTable === 0 ? 'Perfect board!' : `${leftOnTable} pts left on the table`})
        ${leftOnTable > 0 ? `<div style="margin-top:5px;"><button type="button" class="btn small gold-btn" id="view-optimal-btn" style="font-size:11px; padding:3px 10px;">🔍 View Optimal Board</button></div>` : ''}
      </div>`;
  }

  box.innerHTML = `<div class="felt result-card" style="text-align:center"><h3>Total: ${actualScore} points ${goal}</h3>
    ${ceilingHTML}
    ${predictionResult}
    ${(() => {
      if (!is1v1) return '';
      let endSummaryHTML = '';
      if (handsDone >= 4 && ch) {
        const isC = String(ch.challenger_tag).toUpperCase() === profile.tag;
        const myArr = Array.isArray(isC ? ch.challenger_scores : ch.opponent_scores) ? (isC ? ch.challenger_scores : ch.opponent_scores) : [];
        const theirArr = Array.isArray(isC ? ch.opponent_scores : ch.challenger_scores) ? (isC ? ch.opponent_scores : ch.challenger_scores) : [];
        const isMoon1v1 = Boolean(ch.is_moon_battle);
        const mySt = summarize1v1CeilingStats(myArr, isMoon1v1);
        const thSt = summarize1v1CeilingStats(theirArr, isMoon1v1);
        if (mySt.hasCeiling || thSt.hasCeiling) {
          const boundLbl = isMoon1v1 ? '4-Hand Min Floor' : '4-Hand Max Ceiling';
          const leftLbl = isMoon1v1 ? 'Unneeded Pts' : 'Left on Table';
          endSummaryHTML = `<div style="margin:8px 0; padding:8px; border-radius:8px; background:rgba(0,0,0,.32); border:1px solid rgba(243,210,122,.4); font-size:12px; line-height:1.5;">
            <div><b>${boundLbl}:</b> You <b>${mySt.hasCeiling ? mySt.ceilingSum : '—'}</b> vs Rival <b>${thSt.hasCeiling ? thSt.ceilingSum : '—'}</b></div>
            <div><b>${leftLbl}:</b> You <b style="color:#ff8fa3;">${mySt.leftOnTable !== null ? mySt.leftOnTable : '—'}</b> vs Rival <b style="color:#ff8fa3;">${thSt.leftOnTable !== null ? thSt.leftOnTable : '—'}</b></div>
          </div>`;
        }
      }
      return `<p>⚔️ 1v1 Progress: <b>${handsDone}/4 Hands Played</b>${game.effective1v1Label ? `<br><small>${escapeHTML(game.effective1v1Label)}</small>` : ''}
        ${endSummaryHTML}
        ${handsDone >= 4 && ch ? `<button type="button" class="btn small gold-btn" id="open-1v1-recap" style="margin-top:4px;">📊 View 4-Hand Match Recap</button>` : ''}</p>`;
    })()}
    ${game.mode === 'daily' ? `<p>Coins: ${game.delta >= 0 ? '+' : ''}${game.delta}${game.total >= 51 && !game.moon ? ' · Pot share settles at midnight' : ''}</p>` : ''}
    <div class="row"><button class="btn" id="replay" style="flex:1" ${is1v1 && !more1v1 ? 'disabled' : ''}>${replayLabel}</button><button class="btn" id="back" style="flex:1">Back to Home</button></div></div>`;

  const optBtn = box.querySelector('#view-optimal-btn');
  if (optBtn && ceilingData) {
    optBtn.onclick = () => showOptimalBoardModal(ceilingData, game.grid, game.crib, game.cut, actualScore, null, floorData, 'max');
  }
  const minBtn = box.querySelector('#view-min-btn');
  if (minBtn && floorData) {
    minBtn.onclick = () => showOptimalBoardModal(ceilingData, game.grid, game.crib, game.cut, actualScore, null, floorData, 'min');
  }

  box.querySelector('#replay').onclick = () => {
    if (is1v1) {
      if (!more1v1) return;
      active1v1Id = game.challengeId || active1v1Id;
      startGame('1v1', Boolean(game.isMoonBattle1v1), null, Boolean(game.isMoonBattle1v1), isSab);
    } else {
      startGame(game.mode === 'daily' ? 'free' : game.mode, false, null);
    }
  };
  box.querySelector('#back').onclick = () => { game = null; save('cotd_game', null); render(); };
  const recapBtn = box.querySelector('#open-1v1-recap');
  if (recapBtn && ch) recapBtn.onclick = () => show1v1MatchRecapModal(ch);
  if (waitingSabotage) {
    const pollTimer = setInterval(async () => {
      if (!game || !game.done || game.mode !== '1v1') { clearInterval(pollTimer); return; }
      await refreshCloudData();
      const latest = allChallenges.find(x => String(x.id) === String(chId));
      const latestSab = latest?.sabotage_state || defaultSabotageState();
      if (Array.isArray(latestSab.resolvedRounds) && latestSab.resolvedRounds.includes(handsDone)) {
        clearInterval(pollTimer);
        showResult();
      }
    }, 3000);
  }
}

function modal(html) {
  const m = el(`<div class="overlay"><div class="modal"><button class="modal-x" id="close-m-top" type="button" aria-label="Close">✕</button>${html}<button class="btn" id="close-m" style="width:100%;margin-top:12px">Close</button></div></div>`);
  const closeModal = () => m.remove();
  m.querySelector('#close-m-top').onclick = closeModal;
  m.querySelector('#close-m').onclick = closeModal;
  m.addEventListener('click', e => {
    if (e.target === m) closeModal();
  });
  document.body.appendChild(m);
  return m;
}
function showSettings() {
  const m = modal(`<h3>Settings</h3>
    <label class="row">Background Music <input type="checkbox" data-k="music" ${settings.music ? 'checked' : ''}></label>
    <label class="row">Music Volume <span id="mvv">${Math.round(Number(settings.musicVolume ?? 0.35) * 100)}%</span>
    <input type="range" min="0" max="1" step="0.05" value="${Number(settings.musicVolume ?? 0.35)}" id="mv" style="width:100%"></label>
    <label class="row">Card Sound Effects <input type="checkbox" data-k="sfx" ${settings.sfx ? 'checked' : ''}></label>
    <label class="row">Card Combo Glow <input type="checkbox" data-k="comboColors" ${settings.comboColors ? 'checked' : ''}></label>
    <label class="row">Hidden Crib (Dramatic Flip) <input type="checkbox" data-k="hiddenCrib" ${settings.hiddenCrib ? 'checked' : ''}></label>
    <label class="row">Free Play Payout Meter <input type="checkbox" data-k="freePlayMeter" ${settings.freePlayMeter ? 'checked' : ''}></label>
    <label class="row">Points Left on Table <input type="checkbox" data-k="showCeiling" ${settings.showCeiling ? 'checked' : ''}></label>
    <label class="row">Live Card Odds Picker <input type="checkbox" data-k="showCardOdds" ${settings.showCardOdds ? 'checked' : ''}></label>
    <label class="row">Quick Play <input type="checkbox" data-k="quick" ${settings.quick ? 'checked' : ''}></label>
    <label class="row">Show Why Points Scored <input type="checkbox" data-k="why" ${settings.why ? 'checked' : ''}></label>
    <label class="row">Scoring Animation Speed <span id="spv">${Number(settings.speed).toFixed(2)}s</span>
    <input type="range" min="0.10" max="1.00" step="0.05" value="${settings.speed}" id="sp" style="width:100%"></label>`);
  m.querySelectorAll('[data-k]').forEach(input => input.onchange = () => {
    settings[input.dataset.k] = input.checked;
    save('cotd_settings', settings);
    if (settings.music) ensureMusicPlaying(); else music.pause();
    if (game && (input.dataset.k === 'freePlayMeter' || input.dataset.k === 'showCeiling' || input.dataset.k === 'showCardOdds')) renderBoard();
  });
  const mvSlider = m.querySelector('#mv');
  if (mvSlider) {
    mvSlider.oninput = e => {
      const vol = Number(e.target.value);
      settings.musicVolume = vol;
      TARGET_VOL = vol;
      activeDeck.volume = vol;
      m.querySelector('#mvv').textContent = `${Math.round(vol * 100)}%`;
      save('cotd_settings', settings);
    };
  }
  const spSlider = m.querySelector('#sp');
  if (spSlider) {
    spSlider.oninput = e => {
      settings.speed = Number(e.target.value);
      m.querySelector('#spv').textContent = settings.speed.toFixed(2) + 's';
      save('cotd_settings', settings);
    };
  }
}

function showRules() {
  modal(`<h3>Cribbage Scoring</h3><ul><li>15s: 2 per combination</li><li>Pair 2 · Trips 6 · Quads 12</li><li>Runs: 1 per card (3+), doubles count</li>
    <li>Hand flush: 4 (5 with matching Cut)</li><li>Crib flush: only all 5 cards, 5 points</li><li>His Nobs: Jack matching Cut suit, +1</li><li>His Heels: Cut Card is a Jack, +2 to Crib</li></ul>
    <h3>Crib of the Day Payouts</h3><p>Entry 1 Coin (+1 to the Daily Pot, starts at 10).<br>0–10: +10 · 11–20: −5 · 21–25: −2 · 26–30: −1 · 31–40: 0 · 41–45: +1 · 46–50: +5<br>
    51–55: split Pot 1 (40%) · 56+: split Pot 2 (60%), min 6 Coins each. Exact guess: +5 Coins.</p>
    <h3>Shooting the Moon</h3><p>Toggle anytime before placing the first card in Row 3 (9th slot). Goal: ≤10 points. Daily: ≤10 = +10 Coins, otherwise −5. A 0 enters the Hall of Fame.</p>
<h3>1v1 Arena (Tier Bounty · 4 Hands)</h3><p>Each hand converts directly to a coin tier and settles net per hand (<b>Your Tier − Rival's Tier</b>) with no cap:<br>
<b>Regular / Sabotage:</b> &lt;20: −5 · 20–25: −2 · 26–30: −1 · 31–40: 0 · 41–45: +1 · 46–50: +5 · 51+: +10<br>
<b>Moon 1v1:</b> 0–5: +10 · 6–10: +5 · 11–14: +1 · 15–20: 0 · 21–25: −1 · 26–30: −2 · 31+: −5<br>
Seeds are matched by <b>ceiling bracket</b> so both players face the same caliber boards.<br>
<b>🌙 Moon 1v1 Toggle:</b> Challenge someone to a dedicated Shoot the Moon battle where the <b>lowest</b> 4-hand total wins—scoring <b>≤10</b> gives a built-in <b>−10 pt bonus</b>!<br>
<b>🏆 56+ Monster Hand Bonus:</b> Scoring <b>56 or higher</b> in Regular or Sabotage 1v1 awards a built-in <b>+10 pt bonus</b> to your match total.<br>
<b>Standard 1v1 Moon Gamble:</b> Toggle Shoot the Moon during a standard 1v1 hand—if you hit ≤10, it counts as <b>55 pts</b>! If you miss, it counts as your regular score, and if it is your dropped lowest hand, you take a <b>−2 pt</b> penalty on your 3-hand average.<br>
Matches not completed within 24 hours forfeit automatically with a full 2-Coin refund and no stat impact.<br>
<b>🔥 Sabotage 1v1:</b> 4-hand cumulative total (Moon disabled; payout = <code>⌊lead ÷ 4⌋</code> Coins). After Hands 1, 2, and 3, secretly shield <b>1 Row (5 cards incl. Crib)</b> or <b>1 Column (4 cards)</b> to block incoming burns, then burn <b>2 of 4 → 4 of 6 → 6 of 8</b> cards from your rival's deck permanently (exposing <b>1 → 2 → 3</b> while the rest stay hidden). <i>Graveyard key:</i> Pink = burned ♥/♦, Blue = burned ♠/♣, 🔥? = hidden burned card, Green = blocked by Shield.</p>`);
}

function summarize1v1CeilingStats(entries, isMoon1v1 = false) {
  const list = (Array.isArray(entries) ? entries : []).slice(0, 4);
  let actualSum = 0;
  let ceilingSum = 0;
  let hasCeiling = false;

  for (const item of list) {
    if (typeof item === 'object' && item !== null) {
      const pts = Number(item.actualScore ?? item.score ?? 0);
      actualSum += pts;
      const bound = isMoon1v1 ? item.minScore : item.maxScore;
      if (typeof bound === 'number') {
        ceilingSum += bound;
        hasCeiling = true;
      } else {
        ceilingSum += pts;
      }
    } else if (Number.isFinite(Number(item))) {
      const pts = Number(item);
      actualSum += pts;
      ceilingSum += pts;
    }
  }

  const leftOnTable = hasCeiling
    ? (isMoon1v1 ? Math.max(0, actualSum - ceilingSum) : Math.max(0, ceilingSum - actualSum))
    : null;

  return { hasCeiling, ceilingSum, leftOnTable };
}

function show1v1MatchRecapModal(ch) {
  if (!ch) return;
  const isChallenger = String(ch.challenger_tag).toUpperCase() === profile.tag;
  const rival = isChallenger ? ch.opponent_tag : ch.challenger_tag;
  const myScores = Array.isArray(isChallenger ? ch.challenger_scores : ch.opponent_scores)
    ? (isChallenger ? ch.challenger_scores : ch.opponent_scores) : [];
  const theirScores = Array.isArray(isChallenger ? ch.opponent_scores : ch.challenger_scores)
    ? (isChallenger ? ch.opponent_scores : ch.challenger_scores) : [];
  const isSab = isSabotageMatch(ch);
  const isMoon1v1 = Boolean(ch.is_moon_battle);
  const myTotal = isSab ? sumAllHands1v1(myScores) : top3Total1v1(myScores, isMoon1v1);
  const theirTotal = isSab ? sumAllHands1v1(theirScores) : top3Total1v1(theirScores, isMoon1v1);
  const margin = Number(ch.coins_won || 0);
  const won = ch.winner_tag === profile.tag;
  const tie = ch.winner_tag === 'TIE';

const myBoardStats = summarize1v1CeilingStats(myScores, isMoon1v1);
  const theirBoardStats = summarize1v1CeilingStats(theirScores, isMoon1v1);

  const sumOrigMax = entries => (Array.isArray(entries) ? entries : []).slice(0, 4).reduce((s, item) => {
    if (typeof item === 'object' && item !== null && typeof item.origMaxScore === 'number') return s + item.origMaxScore;
    if (typeof item === 'object' && item !== null && typeof item.maxScore === 'number') return s + item.maxScore;
    return s;
  }, 0);

  const myOrigMax = isSab ? sumOrigMax(myScores) : null;
  const theirOrigMax = isSab ? sumOrigMax(theirScores) : null;
  const myBurnDrop = (isSab && myOrigMax && myBoardStats.hasCeiling) ? (myOrigMax - myBoardStats.ceilingSum) : null;
  const theirBurnDrop = (isSab && theirOrigMax && theirBoardStats.hasCeiling) ? (theirOrigMax - theirBoardStats.ceilingSum) : null;

  const sabotageRowsHTML = isSab && myBoardStats.hasCeiling && theirBoardStats.hasCeiling ? `
    <tr>
      <th>Original 4-Hand Ceiling</th>
      <td><b>${myOrigMax || '—'} pts</b></td>
      <td><b>${theirOrigMax || '—'} pts</b></td>
    </tr>
    <tr>
      <th>Burn Impact (on Ceiling)</th>
      <td style="color:${myBurnDrop > 0 ? '#ff8fa3' : '#7ee787'};"><b>${myBurnDrop > 0 ? `−${myBurnDrop} pts` : (myBurnDrop < 0 ? `+${Math.abs(myBurnDrop)} pts` : '0 pts')}</b></td>
      <td style="color:${theirBurnDrop > 0 ? '#ff8fa3' : '#7ee787'};"><b>${theirBurnDrop > 0 ? `−${theirBurnDrop} pts` : (theirBurnDrop < 0 ? `+${Math.abs(theirBurnDrop)} pts` : '0 pts')}</b></td>
    </tr>
  ` : '';
  const formatEntry = entry => {
    if (entry === undefined || entry === null) return '—';
    if (typeof entry === 'object') {
      const bonusTag = entry.bonusPts
        ? ` <span style="color:#7ee787;">(${entry.bonusPts > 0 ? `+${entry.bonusPts}` : entry.bonusPts} Bonus)</span>`
        : '';
      const base = `${entry.score}${entry.moonGambleMissed ? ' (Moon Miss)' : ''}${bonusTag}`;
      const bound = isMoon1v1 ? entry.minScore : entry.maxScore;
      if (typeof bound === 'number') {
        const rawPts = Number(entry.actualScore ?? entry.score ?? 0);
        const diff = isMoon1v1 ? Math.max(0, rawPts - bound) : Math.max(0, bound - rawPts);
        const tag = diff === 0 ? '★' : (isMoon1v1 ? `+${diff}` : `−${diff}`);
        return `${base} <span style="font-size:11px; opacity:.8;">(${isMoon1v1 ? 'min' : 'max'} ${bound} · ${tag})</span>`;
      }
      return base;
    }
    return String(entry);
  };

  const rowsHTML = [0, 1, 2, 3].map(i => `
    <tr>
      <td>Hand ${i + 1}</td>
      <td><b>${formatEntry(myScores[i])}</b></td>
      <td><b>${formatEntry(theirScores[i])}</b></td>
    </tr>`).join('');

  const ceilingLabel = isMoon1v1 ? '4-Hand Min Floor' : '4-Hand Max Ceiling';
  const leftLabel = isMoon1v1 ? 'Unneeded Points' : 'Left on Table';

  const myCeilingText = myBoardStats.hasCeiling ? `${myBoardStats.ceilingSum} pts` : '—';
  const theirCeilingText = theirBoardStats.hasCeiling ? `${theirBoardStats.ceilingSum} pts` : '—';
  const myLeftText = myBoardStats.leftOnTable !== null
    ? (myBoardStats.leftOnTable === 0 ? '0 pts ★' : `${isMoon1v1 ? '+' : '−'}${myBoardStats.leftOnTable} pts`)
    : '—';
  const theirLeftText = theirBoardStats.leftOnTable !== null
    ? (theirBoardStats.leftOnTable === 0 ? '0 pts ★' : `${isMoon1v1 ? '+' : '−'}${theirBoardStats.leftOnTable} pts`)
    : '—';

  const outcomeBanner = tie
    ? `<div class="pot-banner">🤝 Match Tied · Stake Returned</div>`
    : `<div class="pot-banner">${won ? '🏆 Victory!' : '💀 Defeat'} <strong>${won ? `+${margin}` : `−${margin}`} Coins</strong></div>`;

  let sabotageBurnedSectionHTML = '';
  let myBurnedCount = 0;
  if (isSab && ch.status === 'completed') {
    const sab = ch.sabotage_state || defaultSabotageState();
    const myBurned = isChallenger ? (sab.cBurned || []) : (sab.oBurned || []);
    const theirBurned = isChallenger ? (sab.oBurned || []) : (sab.cBurned || []);
    myBurnedCount = myBurned.length;

    const renderChips = cards => cards.length
      ? cards.map(c => {
          const isRed = c.s === 1 || c.s === 2;
          return `<span class="grave-chip ${isRed ? 'red' : 'blk'}">${formatCardText(c)}</span>`;
        }).join('')
      : '<span style="opacity:.75; font-size:12px;">None</span>';

    sabotageBurnedSectionHTML = `
      <div style="margin-top:10px;">
        <button type="button" class="btn small" id="toggle-recap-burned" style="width:100%;">
          🔥 Show Deleted Cards (${myBurnedCount} from your deck)
        </button>
        <div id="recap-burned-panel" style="display:none; margin-top:8px; padding:10px; border-radius:8px; border:1px solid rgba(255,77,77,.45); background:rgba(28,6,8,.55);">
          <div style="font-size:11px; font-weight:800; color:#ff8585; margin-bottom:6px;">
            DELETED FROM YOUR DECK (${myBurnedCount})
          </div>
          <div class="grave-chips">${renderChips(myBurned)}</div>

          <div style="font-size:11px; font-weight:800; color:#f3d27a; margin:10px 0 6px;">
            DELETED FROM ${escapeHTML(rival)}'S DECK (${theirBurned.length})
          </div>
          <div class="grave-chips">${renderChips(theirBurned)}</div>
        </div>
      </div>
    `;
  }

  const m = modal(`<h2>📊 1v1 Match Recap</h2>
    <p style="font-size:12px; opacity:.85; margin:4px 0 8px;">
      <b>You (${escapeHTML(profile.tag)})</b> vs <b>${escapeHTML(rival)}</b> · ${isSab ? '🔥 Sabotage' : (isMoon1v1 ? '🌙 Moon' : '⚔️ Regular')}
    </p>
    ${outcomeBanner}
    <table class="comparison-table" style="margin-top:8px;">
      <thead>
        <tr><th>Round</th><th>You</th><th>${escapeHTML(rival)}</th></tr>
      </thead>
      <tbody>
        ${rowsHTML}
        <tr>
          <th>4-Hand Total</th>
          <td><b style="color:#f3d27a;">${myTotal}</b></td>
          <td><b>${theirTotal}</b></td>
        </tr>
        ${sabotageRowsHTML}
        <tr>
          <th>${isSab ? 'Real Ceiling (Post-Burn)' : ceilingLabel}</th>
          <td><b>${myCeilingText}</b></td>
          <td><b>${theirCeilingText}</b></td>
        </tr>
        <tr>
          <th>${leftLabel}</th>
          <td><b style="color:${myBoardStats.leftOnTable === 0 ? '#7ee787' : '#ff8fa3'};">${myLeftText}</b></td>
          <td><b style="color:${theirBoardStats.leftOnTable === 0 ? '#7ee787' : '#ff8fa3'};">${theirLeftText}</b></td>
        </tr>
      </tbody>
    </table>
    ${sabotageBurnedSectionHTML}`);

  const toggleBurnedBtn = m.querySelector('#toggle-recap-burned');
  const burnedPanel = m.querySelector('#recap-burned-panel');
  if (toggleBurnedBtn && burnedPanel) {
    toggleBurnedBtn.onclick = () => {
      const opening = burnedPanel.style.display === 'none';
      burnedPanel.style.display = opening ? 'block' : 'none';
      toggleBurnedBtn.textContent = opening
        ? '🙈 Hide Deleted Cards'
        : `🔥 Show Deleted Cards (${myBurnedCount} from your deck)`;
    };
  }
}

function stats(scores, isMoon = false) {
  const clean = scores.map(Number).filter(Number.isFinite);
  const n = clean.length;
  if (!n) return { n: 0, mean: 0, sd: 0, best: null, low: 0, high: 0, width: 0 };
  const mean = clean.reduce((a, b) => a + b, 0) / n;
  const sd = n > 1 ? Math.sqrt(clean.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)) : 0;
  const margin = n > 1 ? 1.645 * sd / Math.sqrt(n) : 0;
  return { n, mean, sd, best: isMoon ? Math.min(...clean) : Math.max(...clean), low: mean - margin, high: mean + margin, width: margin * 2 };
}

function statsSummary(scores, isMoon = false) {
  const s = stats(scores, isMoon);
  if (!s.n) return 'No games yet.';
  const bestLabel = s.best !== null ? ` · Best: ${s.best}` : '';
  return `Average Score = ${s.mean.toFixed(2)} · Std Dev = ${s.sd.toFixed(2)} · Games = ${s.n}${bestLabel}<br>90% Confidence Level: ${s.low.toFixed(2)} – ${s.high.toFixed(2)}<br><i>Range where your true population average score lies.</i>`;
}

function renderHistogramHTML(scores, isMoon = false) {
  const clean = scores.map(Number).filter(Number.isFinite);
  if (!clean.length) return '<p class="empty-note">Play a game in this mode to unlock your score histogram.</p>';

  const maxBucket = isMoon ? 24 : 60;
  const bins = [];
  for (let start = 0; start < maxBucket; start += 2) {
    bins.push({
      label: start % 10 === 0 ? String(start) : '',
      range: `${start}–${start + 1}`,
      min: start,
      max: start + 1,
    });
  }
  bins.push({
    label: `${maxBucket}+`,
    range: `${maxBucket}+`,
    min: maxBucket,
    max: 999,
  });

  const counts = bins.map(b => clean.filter(v => v >= b.min && v <= b.max).length);
  const maxCount = Math.max(1, ...counts);
  const midTick = Math.ceil(maxCount / 2);

  return `
    <div class="hist-box">
      <div class="hist-title">Score Distribution (2-Pt Bins)</div>
      <div class="hist-wrap">
        <div class="hist-yaxis">
          <span>${maxCount}</span>
          <span>${midTick !== maxCount && midTick > 0 ? midTick : ''}</span>
          <span>0</span>
        </div>
        <div class="hist-bars hist-2pt">
          ${bins.map((b, i) => {
            const pct = Math.round((counts[i] / maxCount) * 100);
            const tip = `${b.range} pts: ${counts[i]} ${counts[i] === 1 ? 'game' : 'games'}`;
            return `<div class="hist-col" title="${tip}">
              <div class="hist-count">${counts[i] || ''}</div>
              <div class="hist-track"><div class="hist-fill" style="height:${pct}%"></div></div>
              <div class="hist-xlabel">${b.label}</div>
            </div>`;
          }).join('')}
        </div>
      </div>
    </div>`;
}

function phi(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp(-z * z / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

function gameRows(list, extra) {
  return `<table><tbody>${list.map((g, i) => {
    const snap = g.boardSnapshot || g.board_snapshot;
    const hasBoard = Boolean(snap);
    return `<tr class="${hasBoard ? 'clickable-row' : ''}">
      <td>${i + 1}</td>
      <td>${escapeHTML(g.playerTag)}</td>
      <td><b>${Number(g.score)}</b></td>
      <td>${extra ? extra(g) : ''}</td>
      <td style="text-align:right;">${hasBoard ? `<button type="button" class="btn small" data-view-game="${escapeHTML(g.id)}" style="padding:3px 8px; min-height:28px; font-size:11px;">👁️ Hand</button>` : ''}</td>
    </tr>`;
  }).join('') || '<tr><td colspan="5">No saved games yet</td></tr>'}</tbody></table>`;
}
const CEILING_STORE_KEY = 'cotd_ceiling_store_v1';
const globalCeilingCache = new Map();
const globalFloorCache = new Map();
let persistedCeilingStore = load(CEILING_STORE_KEY, {});
let saveCeilingTimer = null;

function flushCeilingStore() {
  clearTimeout(saveCeilingTimer);
  saveCeilingTimer = setTimeout(() => {
    try {
      save(CEILING_STORE_KEY, persistedCeilingStore);
    } catch (e) {
      console.warn('Could not persist ceiling cache:', e);
    }
  }, 250);
}

function buildMetricsFromStored(g, stored) {
  const actual = Number(g.score);
  const maxScore = stored.maxScore;
  const left = Math.max(0, maxScore - actual);
  const isMoon = Boolean(g.isMoonShot);
  const minScore = typeof stored.minScore === 'number' ? stored.minScore : null;
  const unneeded = minScore !== null ? Math.max(0, actual - minScore) : null;

  let efficiency;
  if (isMoon && minScore !== null) {
    const span = Math.max(1, maxScore - minScore);
    efficiency = Math.max(0, Math.min(100, ((maxScore - actual) / span) * 100));
  } else {
    efficiency = maxScore > 0 ? Math.min(100, (actual / maxScore) * 100) : 100;
  }

  return {
    game: g,
    isMoon,
    maxScore,
    left,
    minScore,
    unneeded,
    efficiency,
    mistakeRows: Array.isArray(stored.mistakeRows) ? stored.mistakeRows : [],
    minMistakeRows: Array.isArray(stored.minMistakeRows) ? stored.minMistakeRows : [],
  };
}

function getGameCeilingMetrics(g) {
  if (!g?.boardSnapshot) return null;
  const idKey = String(g.id);
  const snap = g.boardSnapshot;
  const isMoon = Boolean(g.isMoonShot);

  // 1. Check permanent localStorage cache first (0ms)
  const stored = persistedCeilingStore[idKey];
  if (stored && typeof stored.maxScore === 'number' && (!isMoon || typeof stored.minScore === 'number')) {
    return buildMetricsFromStored(g, stored);
  }

  // 2. Check if already stored on the snapshot itself (for newly finished games)
  if (typeof snap.maxScore === 'number' && (!isMoon || typeof snap.minScore === 'number')) {
    const nextEntry = {
      maxScore: snap.maxScore,
      mistakeRows: Array.isArray(snap.mistakeRows) ? snap.mistakeRows : [],
      minScore: typeof snap.minScore === 'number' ? snap.minScore : null,
      minMistakeRows: Array.isArray(snap.minMistakeRows) ? snap.minMistakeRows : [],
    };
    persistedCeilingStore[idKey] = nextEntry;
    flushCeilingStore();
    return buildMetricsFromStored(g, nextEntry);
  }

  // 3. Otherwise solve once and save to localStorage forever
  const res = (stored && typeof stored.maxScore === 'number')
    ? { maxScore: stored.maxScore, rowMistakeInfo: [] }
    : computeMaxGridCeiling(snap.grid, snap.crib, snap.cut, snap.autofill !== false);
  if (!res) return null;

  const mistakeRows = (stored && Array.isArray(stored.mistakeRows))
    ? stored.mistakeRows
    : res.rowMistakeInfo.filter(r => r.swappedCount > 0).map(r => r.row);
  if (res.optimalGrid) globalCeilingCache.set(idKey, res);

  let minScore = null;
  let minMistakeRows = [];
  if (isMoon) {
    const floorRes = computeMinGridFloor(snap.grid, snap.crib, snap.cut, snap.autofill !== false);
    if (floorRes) {
      minScore = floorRes.minScore;
      minMistakeRows = floorRes.rowMistakeInfo.filter(r => r.swappedCount > 0).map(r => r.row);
      globalFloorCache.set(idKey, floorRes);
    }
  }

  const nextEntry = { maxScore: res.maxScore, mistakeRows, minScore, minMistakeRows };
  persistedCeilingStore[idKey] = nextEntry;
  flushCeilingStore();
  return buildMetricsFromStored(g, nextEntry);
}

function getFullCeilingDetail(g) {
  if (!g?.boardSnapshot) return null;
  const idKey = String(g.id);
  if (globalCeilingCache.has(idKey)) return globalCeilingCache.get(idKey);
  const snap = g.boardSnapshot;
  const res = computeMaxGridCeiling(snap.grid, snap.crib, snap.cut, snap.autofill !== false);
  if (res) {
    globalCeilingCache.set(idKey, res);
    const prev = persistedCeilingStore[idKey] || {};
    const mistakeRows = res.rowMistakeInfo.filter(r => r.swappedCount > 0).map(r => r.row);
    persistedCeilingStore[idKey] = { ...prev, maxScore: res.maxScore, mistakeRows };
    flushCeilingStore();
  }
  return res;
}

function getFullFloorDetail(g) {
  if (!g?.boardSnapshot) return null;
  const idKey = String(g.id);
  if (globalFloorCache.has(idKey)) return globalFloorCache.get(idKey);
  const snap = g.boardSnapshot;
  const res = computeMinGridFloor(snap.grid, snap.crib, snap.cut, snap.autofill !== false);
  if (res) {
    globalFloorCache.set(idKey, res);
    const prev = persistedCeilingStore[idKey] || {};
    const minMistakeRows = res.rowMistakeInfo.filter(r => r.swappedCount > 0).map(r => r.row);
    persistedCeilingStore[idKey] = { ...prev, minScore: res.minScore, minMistakeRows };
    flushCeilingStore();
  }
  return res;
}

function hydrateCeilingStoreInBackground(gamesList) {
  const uncached = gamesList.filter(g => {
    if (!g?.boardSnapshot) return false;
    const stored = persistedCeilingStore[String(g.id)];
    if (!stored || typeof stored.maxScore !== 'number') return true;
    if (g.isMoonShot && typeof stored.minScore !== 'number') return true;
    return false;
  });
  if (!uncached.length) return;
  let idx = 0;
  const processBatch = () => {
    const end = Math.min(idx + 12, uncached.length);
    for (; idx < end; idx++) {
      getGameCeilingMetrics(uncached[idx]);
    }
    if (idx < uncached.length) {
      setTimeout(processBatch, 30);
    }
  };
  setTimeout(processBatch, 400);
}

function analyzeGamesCeiling(gamesList, maxToAnalyze = 30) {
  const slice = maxToAnalyze === Infinity ? gamesList : gamesList.slice(0, maxToAnalyze);
  const analyzed = [];
  for (const g of slice) {
    const entry = getGameCeilingMetrics(g);
    if (entry) analyzed.push(entry);
  }
  return analyzed;
}

async function showStatsModal() {
  await refreshCloudData();

let activeDataset = 'standard';
  let activeLimit = 'all';
  let lotLimit = 'all';
  let winsOnly = false;
  let histVisibleCount = 30;
  let lotVisibleCount = 30;

  const m = modal(`<h2>📊 My Stats</h2>
    <div class="profile-card">
      <div>
        <div class="eyebrow">YOUR PROFILE</div>
        <strong class="profile-tag">${escapeHTML(profile.tag)}</strong> · ${COIN} ${Number(profile.coins)} Coins
      </div>
      <div class="pin-box">
        <span>PIN: <b>${escapeHTML(profile.pin ?? '----')}</b></span>
        <button class="btn small" id="copy-pin">Copy</button>
      </div>
    </div>

    ${(() => {
      const my1v1 = allChallenges.filter(c => c.status === 'completed' && (c.challenger_tag === profile.tag || c.opponent_tag === profile.tag));
      const wins = my1v1.filter(c => c.winner_tag === profile.tag);
      const losses = my1v1.filter(c => c.winner_tag && c.winner_tag !== 'TIE' && c.winner_tag !== profile.tag);
      const netCoins = wins.reduce((s, c) => s + Number(c.coins_won || 0), 0) - losses.reduce((s, c) => s + Number(c.coins_won || 0), 0);
      return `<div class="pot-banner" style="font-size:13px;">
        <span>⚔️ Your 1v1 Record: <b>${wins.length}W – ${losses.length}L</b></span>
        <strong>${netCoins >= 0 ? '+' : ''}${netCoins} Coins</strong>
      </div>
      <section class="stats-summary-card" style="margin-top:8px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
          <h4 style="margin:0; color:#f3d27a;">Your 1v1 Match History</h4>
          <div class="pill-tabs sub" id="sort-1v1-tabs" style="margin:0;">
            <button class="tab-pill active" data-s1v1="newest">Newest</button>
            <button class="tab-pill" data-s1v1="oldest">Oldest</button>
            <button class="tab-pill" data-s1v1="highest">Highest</button>
            <button class="tab-pill" data-s1v1="lowest">Lowest</button>
          </div>
        </div>
        <div id="history-1v1-boxes" style="max-height:220px; overflow-y:auto; margin-top:8px;"></div>
      </section>`;
    })()}

    <section class="stats-summary-card">
      <div class="pill-tabs" id="dataset-tabs">
        <button class="tab-pill active" data-ds="standard">Standard Play</button>
        <button class="tab-pill" data-ds="moon">Shooting the Moon</button>
      </div>
      <div class="pill-tabs sub" id="limit-tabs">
        <button class="tab-pill active" data-lim="all">All-Time</button>
        <button class="tab-pill" data-lim="10">Last 10</button>
        <button class="tab-pill" data-lim="30">Last 30</button>
        <button class="tab-pill" data-lim="100">Last 100</button>
      </div>
      <div id="personal-stats-body"></div>
      <label class="probability-inline">Probability Finder X <input type="number" id="px" style="width:82px"><span id="pout"></span></label>
      <div class="history-header">
        <h4>Your Score History</h4>
        <button class="btn small" id="toggle-wins">All Games</button>
      </div>
      <div class="history-scroll" id="personal-history-table"></div>
      <div id="personal-history-more"></div>
    </section>

    <section class="stats-summary-card" style="margin-top:8px;" id="left-on-table-card">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
        <h3 style="margin:0;" id="lot-section-title">📊 Points Left on Table</h3>
        <span style="font-size:11px; opacity:.8;" id="lot-scope-badge">Standard · All-Time</span>
      </div>
      <div class="pill-tabs sub" id="lot-limit-tabs" style="margin:6px 0;">
        <button class="tab-pill active" data-llim="all">All-Time</button>
        <button class="tab-pill" data-llim="10">Last 10</button>
        <button class="tab-pill" data-llim="30">Last 30</button>
        <button class="tab-pill" data-llim="100">Last 100</button>
      </div>
      <div id="lot-stats-body"></div>
      <div class="history-header" style="margin-top:8px;">
        <h4>Per-Game Efficiency (Tap to Inspect)</h4>
        <span style="font-size:11px; opacity:.75;" id="lot-sub-hint">Actual vs Optimal</span>
      </div>
      <div class="history-scroll" id="lot-history-table"></div>
      <div id="lot-history-more"></div>
    </section>`);

  m.querySelector('#copy-pin').onclick = () => {
    navigator.clipboard?.writeText(`${profile.tag} (PIN: ${profile.pin})`);
    const btn = m.querySelector('#copy-pin');
    btn.textContent = 'Copied!';
    setTimeout(() => { btn.textContent = 'Copy'; }, 1500);
  };

  const getFilteredPersonalGames = () => {
    const isMoon = activeDataset === 'moon';
    let list = allGames.filter(g => g.playerTag === profile.tag && g.isMoonShot === isMoon);
    if (activeLimit !== 'all') list = list.slice(0, Number(activeLimit));
    return list;
  };

  const renderPersonalStats = () => {
    const isMoon = activeDataset === 'moon';
    const myGames = getFilteredPersonalGames();
    const myScores = myGames.map(g => g.score);
    const allModeScores = allGames.filter(g => g.isMoonShot === isMoon).map(g => g.score);

    const tiers = isMoon
      ? [
          { label: 'Moon Win (+10🪙)', range: '0–10',  test: s => s <= 10,              color: '#fde047' },
          { label: 'Moon Miss (−5🪙)', range: '11+',   test: s => s > 10,               color: '#ff8fa3' },
        ]
      : [
          { label: 'Lose Coins',      range: '≤ 30',   test: s => s <= 30,              color: '#ff8fa3' },
          { label: 'Break Even (0)',  range: '31–40',  test: s => s >= 31 && s <= 40,   color: '#cbd5e1' },
          { label: 'Small Win (+1🪙)', range: '41–45',  test: s => s >= 41 && s <= 45,   color: '#34d399' },
          { label: 'Big Win (+5🪙)',   range: '46–50',  test: s => s >= 46 && s <= 50,   color: '#38bdf8' },
          { label: 'Pot 1 (40%)',     range: '51–55',  test: s => s >= 51 && s <= 55,   color: '#fde047' },
          { label: 'Pot 2 (60%)',     range: '56+',    test: s => s >= 56,              color: '#fef08a' },
        ];

    const pctText = (arr, fn) => arr.length
      ? `${((arr.filter(fn).length / arr.length) * 100).toFixed(1)}%`
      : '—';

    const payoutOddsHTML = (myScores.length || allModeScores.length)
      ? `<div style="margin:8px 0 4px;">
          <div style="font-size:11px; font-weight:700; color:#f3d27a; margin-bottom:4px;">Empirical Payout Odds (${isMoon ? 'Moon' : 'Standard'})</div>
          <table style="font-size:11px;">
            <thead><tr><th>Outcome</th><th>Tier</th><th>Your Hit Rate</th><th>All Players</th></tr></thead>
            <tbody>${tiers.map(t => `<tr>
              <td style="color:${t.color}; font-weight:700;">${t.label}</td>
              <td>${t.range}</td>
              <td><b>${pctText(myScores, t.test)}</b></td>
              <td style="opacity:.85;">${pctText(allModeScores, t.test)}</td>
            </tr>`).join('')}</tbody>
          </table>
        </div>`
      : '';

    m.querySelector('#personal-stats-body').innerHTML = `
      <h3>Your ${isMoon ? 'Shooting the Moon' : 'Standard Play'} Summary · ${escapeHTML(profile.tag)}</h3>
      <p>${statsSummary(myScores, isMoon)}</p>
      <p>All players · ${statsSummary(allModeScores, isMoon)}</p>
      ${renderHistogramHTML(myScores, isMoon)}
      ${payoutOddsHTML}`;
    const pxInput = m.querySelector('#px');
    const pout = m.querySelector('#pout');
    if (myScores.length >= 2 && pxInput.value !== '') {
      const own = stats(myScores, isMoon);
      const z = (Number(pxInput.value) - own.mean) / (own.sd || 1);
      pout.textContent = `Z=${z.toFixed(2)} · P(≥X)=${(100 * (1 - phi(z))).toFixed(1)}% · P(≤X)=${(100 * phi(z)).toFixed(1)}%`;
    } else {
      pout.textContent = '';
    }

    const visibleHistory = winsOnly
      ? myGames.filter(g => (isMoon ? g.score <= 10 : g.coinsDelta > 0 || g.potPayout > 0))
      : myGames;

    const slicedHistory = visibleHistory.slice(0, histVisibleCount);
    const histBox = m.querySelector('#personal-history-table');
    histBox.innerHTML = `<table>
      <thead><tr><th>#</th><th>Score</th><th>Mode</th><th>Coins</th><th>Date</th></tr></thead>
      <tbody>${slicedHistory.map((g, idx) => {
        const modeLabel = g.isMoonShot ? 'MOON' : (g.mode === 'daily' ? 'DAILY' : 'FREE');
        const deltaStr = g.coinsDelta ? `${g.coinsDelta > 0 ? '+' : ''}${g.coinsDelta}` : '0';
        const hasBoard = Boolean(g.boardSnapshot);
        return `<tr class="${hasBoard ? 'clickable-row' : ''}" ${hasBoard ? `data-hist-game="${escapeHTML(g.id)}" title="Tap to view hand"` : ''}><td>${idx + 1}</td><td><b>${g.score}</b>${hasBoard ? ' 👁️' : ''}</td><td>${modeLabel}</td><td>${deltaStr}</td><td>${escapeHTML(g.dateKey)}</td></tr>`;
      }).join('') || `<tr><td colspan="5">${winsOnly ? 'No winning rounds in this filter yet' : 'No completed games yet'}</td></tr>`}</tbody>
    </table>`;

    histBox.querySelectorAll('[data-hist-game]').forEach(tr => tr.onclick = () => {
      const found = allGames.find(g => String(g.id) === tr.getAttribute('data-hist-game'));
      if (found) viewHand(found);
    });

    const moreWrap = m.querySelector('#personal-history-more');
    const remaining = visibleHistory.length - slicedHistory.length;
    if (remaining > 0) {
      moreWrap.innerHTML = `<button class="btn small" id="btn-more-hist" style="width:100%; margin-top:6px;">Show 10 More Hands (Showing ${slicedHistory.length} of ${visibleHistory.length})</button>`;
      moreWrap.querySelector('#btn-more-hist').onclick = () => {
        histVisibleCount += 10;
        renderPersonalStats();
      };
    } else {
      moreWrap.innerHTML = '';
    }
  };

 const renderLeftOnTableStats = () => {
    const isMoon = activeDataset === 'moon';
    let myGames = allGames.filter(g => g.playerTag === profile.tag && g.isMoonShot === isMoon);
    if (lotLimit !== 'all') myGames = myGames.slice(0, Number(lotLimit));
    const allAnalyzed = analyzeGamesCeiling(myGames, Infinity);
    const visibleAnalyzed = allAnalyzed.slice(0, lotVisibleCount);

    const titleEl = m.querySelector('#lot-section-title');
    if (titleEl) titleEl.textContent = isMoon ? '🌙 Moon Board Range & Unneeded Points' : '📊 Points Left on Table';
    const subHintEl = m.querySelector('#lot-sub-hint');
    if (subHintEl) subHintEl.textContent = isMoon ? 'You vs Min / Max' : 'Actual vs Optimal';

    const scopeLabel = `${isMoon ? 'Moon' : 'Standard'} · ${lotLimit === 'all' ? `All-Time (${allAnalyzed.length})` : `Last ${allAnalyzed.length}`}`;
    const badge = m.querySelector('#lot-scope-badge');
    if (badge) badge.textContent = scopeLabel;

    const body = m.querySelector('#lot-stats-body');
    const tbl = m.querySelector('#lot-history-table');
    const moreLotWrap = m.querySelector('#lot-history-more');

    if (!allAnalyzed.length) {
      body.innerHTML = '<p class="empty-note">Play a game to see your board efficiency analytics.</p>';
      tbl.innerHTML = '';
      moreLotWrap.innerHTML = '';
      return;
    }

    const leftArr = allAnalyzed.map(a => a.left);
    const avgLeft = leftArr.reduce((s, v) => s + v, 0) / leftArr.length;
    const avgEff = allAnalyzed.reduce((s, a) => s + a.efficiency, 0) / allAnalyzed.length;

    const perfectCount = isMoon
      ? allAnalyzed.filter(a => a.unneeded === 0).length
      : leftArr.filter(v => v === 0).length;
    const perfectPct = ((perfectCount / allAnalyzed.length) * 100).toFixed(1);

    const rowMissCounts = [0, 0, 0, 0];
    for (const a of allAnalyzed) {
      const rowsList = isMoon ? a.minMistakeRows : a.mistakeRows;
      for (const rNum of rowsList) {
        if (rNum >= 1 && rNum <= 4) rowMissCounts[rNum - 1]++;
      }
    }
    const maxRowMiss = Math.max(...rowMissCounts);
    const worstRowIdx = maxRowMiss > 0 ? rowMissCounts.indexOf(maxRowMiss) : -1;
    const worstRowText = worstRowIdx >= 0
      ? `Row ${worstRowIdx + 1} (${Math.round((maxRowMiss / allAnalyzed.length) * 100)}% of games)`
      : 'None yet!';

    if (isMoon) {
      const avgUnneeded = allAnalyzed.reduce((s, a) => s + (a.unneeded ?? 0), 0) / allAnalyzed.length;
      body.innerHTML = `
        <div style="display:grid; grid-template-columns:repeat(2, 1fr); gap:6px; text-align:center; margin:6px 0;">
          <div style="padding:6px; border-radius:8px; background:rgba(0,0,0,.3);">
            <div style="font-size:10px; opacity:.75;">AVG UNNEEDED PTS</div>
            <b style="color:#ff8fa3; font-size:15px;">+${avgUnneeded.toFixed(1)} pts</b>
          </div>
          <div style="padding:6px; border-radius:8px; background:rgba(0,0,0,.3);">
            <div style="font-size:10px; opacity:.75;">AVG MAX MISSED</div>
            <b style="color:#93c5fd; font-size:15px;">−${avgLeft.toFixed(1)} pts</b>
          </div>
          <div style="padding:6px; border-radius:8px; background:rgba(0,0,0,.3);">
            <div style="font-size:10px; opacity:.75;">MOON EFFICIENCY</div>
            <b style="color:#7ee787; font-size:15px;">${avgEff.toFixed(1)}%</b>
          </div>
          <div style="padding:6px; border-radius:8px; background:rgba(0,0,0,.3);">
            <div style="font-size:10px; opacity:.75;">PERFECT LOW BOARDS</div>
            <b style="color:#fde047; font-size:15px;">${perfectCount}/${allAnalyzed.length} (${perfectPct}%)</b>
          </div>
        </div>
        <div style="font-size:12px; padding:6px 8px; border-radius:8px; background:rgba(255,45,85,.12); border:1px solid rgba(255,77,109,.35); margin-bottom:6px;">
          📍 <b>Most Common Unneeded-Point Row:</b> <span style="color:#ff8fa3; font-weight:700;">${worstRowText}</span>
        </div>`;

      tbl.innerHTML = `<table>
        <thead><tr><th>#</th><th>You</th><th>Min</th><th>Unneeded</th><th>Max (Left)</th><th>Date</th></tr></thead>
        <tbody>${visibleAnalyzed.map((a, idx) => {
          const g = a.game;
          const uVal = a.unneeded ?? 0;
          const uColor = uVal === 0 ? '#7ee787' : (uVal <= 4 ? '#fde047' : '#ff8fa3');
          return `<tr class="clickable-row" data-lot-game="${escapeHTML(g.id)}" title="Tap to inspect Lowest vs Highest possible board">
            <td>${idx + 1}</td>
            <td><b>${g.score}</b></td>
            <td>${a.minScore ?? '—'}</td>
            <td style="color:${uColor}; font-weight:800;">${uVal === 0 ? '0 ★' : `+${uVal}`}</td>
            <td style="font-size:11px; opacity:.9;">${a.maxScore} (${a.left === 0 ? '0' : `−${a.left}`})</td>
            <td>${escapeHTML(g.dateKey)}</td>
          </tr>`;
        }).join('')}</tbody>
      </table>`;
} else {
      const brackets = [
        { label: '20–30', min: 20, max: 30 },
        { label: '31–35', min: 31, max: 35 },
        { label: '36–40', min: 36, max: 40 },
        { label: '41–45', min: 41, max: 45 },
        { label: '46–50', min: 46, max: 50 },
        { label: '51–56', min: 51, max: 56 },
        { label: '57+',   min: 57, max: 999 },
      ];
      const bracketRowsHTML = brackets.map(b => {
        const items = allAnalyzed.filter(a => a.maxScore >= b.min && a.maxScore <= b.max);
        if (!items.length) return '';
        const bAvgLeft = items.reduce((s, a) => s + a.left, 0) / items.length;
        const bAvgEff = items.reduce((s, a) => s + a.efficiency, 0) / items.length;
        const bPerf = items.filter(a => a.left === 0).length;
        const leftColor = bAvgLeft <= 4 ? '#7ee787' : (bAvgLeft <= 8 ? '#fde047' : '#ff8fa3');
        return `<tr>
          <td><b>${b.label}</b></td>
          <td>${items.length}</td>
          <td style="color:${leftColor}; font-weight:700;">−${bAvgLeft.toFixed(1)}</td>
          <td>${bAvgEff.toFixed(1)}%</td>
          <td>${bPerf}/${items.length}</td>
        </tr>`;
      }).join('') || '<tr><td colspan="5">No games in these brackets yet</td></tr>';

      body.innerHTML = `
        <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:6px; text-align:center; margin:6px 0;">
          <div style="padding:6px; border-radius:8px; background:rgba(0,0,0,.3);">
            <div style="font-size:10px; opacity:.75;">AVG LEFT</div>
            <b style="color:#ff8fa3; font-size:15px;">${avgLeft.toFixed(1)} pts</b>
          </div>
          <div style="padding:6px; border-radius:8px; background:rgba(0,0,0,.3);">
            <div style="font-size:10px; opacity:.75;">PLAY EFFICIENCY</div>
            <b style="color:#7ee787; font-size:15px;">${avgEff.toFixed(1)}%</b>
          </div>
          <div style="padding:6px; border-radius:8px; background:rgba(0,0,0,.3);">
            <div style="font-size:10px; opacity:.75;">PERFECT BOARDS</div>
            <b style="color:#fde047; font-size:15px;">${perfectCount}/${allAnalyzed.length} (${perfectPct}%)</b>
          </div>
        </div>
        <div style="font-size:12px; padding:6px 8px; border-radius:8px; background:rgba(255,45,85,.12); border:1px solid rgba(255,77,109,.35); margin-bottom:6px;">
          📍 <b>Most Common Mistake Placement:</b> <span style="color:#ff8fa3; font-weight:700;">${worstRowText}</span>
        </div>
        <div style="margin:8px 0 4px;">
          <div style="font-size:11px; font-weight:700; color:#f3d27a; margin-bottom:4px;">Efficiency by Max Score Bracket</div>
          <table style="font-size:11px;">
            <thead><tr><th>Max</th><th>Games</th><th>Avg Left</th><th>Eff</th><th>Perfect</th></tr></thead>
            <tbody>${bracketRowsHTML}</tbody>
          </table>
        </div>`;

      tbl.innerHTML = `<table>
        <thead><tr><th>#</th><th>You</th><th>Max</th><th>Left</th><th>Mistake Rows</th><th>Date</th></tr></thead>
        <tbody>${visibleAnalyzed.map((a, idx) => {
          const g = a.game;
          const rowsMissed = a.mistakeRows.map(r => `R${r}`).join(',') || '—';
          const leftColor = a.left === 0 ? '#7ee787' : (a.left <= 4 ? '#fde047' : '#ff8fa3');
          return `<tr class="clickable-row" data-lot-game="${escapeHTML(g.id)}" title="Tap to inspect optimal vs actual board">
            <td>${idx + 1}</td>
            <td><b>${g.score}</b></td>
            <td>${a.maxScore}</td>
            <td style="color:${leftColor}; font-weight:800;">${a.left === 0 ? '0 ★' : `−${a.left}`}</td>
            <td style="font-size:11px;">${rowsMissed}</td>
            <td>${escapeHTML(g.dateKey)}</td>
          </tr>`;
        }).join('')}</tbody>
      </table>`;
    }

    tbl.querySelectorAll('[data-lot-game]').forEach(tr => tr.onclick = () => {
      const entry = visibleAnalyzed.find(a => String(a.game.id) === tr.getAttribute('data-lot-game'));
      if (entry) {
        const snap = entry.game.boardSnapshot;
        const fullCeiling = getFullCeilingDetail(entry.game);
        const fullFloor = entry.isMoon ? getFullFloorDetail(entry.game) : null;
        if (fullCeiling || fullFloor) {
          showOptimalBoardModal(
            fullCeiling,
            snap.grid,
            snap.crib,
            snap.cut,
            Number(entry.game.score),
            snap.scores,
            fullFloor,
            entry.isMoon ? 'min' : 'max'
          );
        }
      }
    });

    if (allAnalyzed.length > visibleAnalyzed.length) {
      moreLotWrap.innerHTML = `<button class="btn small" id="btn-more-lot" style="width:100%; margin-top:6px;">Show 10 More Games (Showing ${visibleAnalyzed.length} of ${allAnalyzed.length})</button>`;
      moreLotWrap.querySelector('#btn-more-lot').onclick = () => {
        lotVisibleCount += 10;
        renderLeftOnTableStats();
      };
    } else {
      moreLotWrap.innerHTML = '';
    }
  };

  m.querySelectorAll('#dataset-tabs .tab-pill').forEach(btn => btn.onclick = () => {
    activeDataset = btn.dataset.ds;
    histVisibleCount = 30;
    lotVisibleCount = 30;
    m.querySelectorAll('#dataset-tabs .tab-pill').forEach(b => b.classList.toggle('active', b === btn));
    renderPersonalStats();
    renderLeftOnTableStats();
  });

m.querySelectorAll('#limit-tabs .tab-pill').forEach(btn => btn.onclick = () => {
    activeLimit = btn.dataset.lim;
    histVisibleCount = 30;
    lotVisibleCount = 30;
    m.querySelectorAll('#limit-tabs .tab-pill').forEach(b => b.classList.toggle('active', b === btn));
    renderPersonalStats();
    renderLeftOnTableStats();
  });

  m.querySelectorAll('#lot-limit-tabs .tab-pill').forEach(btn => btn.onclick = () => {
    lotLimit = btn.dataset.llim;
    lotVisibleCount = 30;
    m.querySelectorAll('#lot-limit-tabs .tab-pill').forEach(b => b.classList.toggle('active', b === btn));
    renderLeftOnTableStats();
  });

  m.querySelector('#toggle-wins').onclick = () => {
    winsOnly = !winsOnly;
    histVisibleCount = 30;
    m.querySelector('#toggle-wins').textContent = winsOnly ? 'Wins Only ★' : 'All Games';
    renderPersonalStats();
  };

  m.querySelector('#px').oninput = e => {
    const isMoon = activeDataset === 'moon';
    const myScores = getFilteredPersonalGames().map(g => g.score);
    if (myScores.length < 2 || e.target.value === '') {
      m.querySelector('#pout').textContent = '';
      return;
    }
    const own = stats(myScores, isMoon);
    const z = (Number(e.target.value) - own.mean) / (own.sd || 1);
    m.querySelector('#pout').textContent = `Z=${z.toFixed(2)} · P(≥X)=${(100 * (1 - phi(z))).toFixed(1)}% · P(≤X)=${(100 * phi(z)).toFixed(1)}%`;
  };

  renderPersonalStats();
  renderLeftOnTableStats();

  // 1v1 History Sorting (capped at 30 + 10 more)
  let sort1v1Mode = 'newest';
  let visible1v1Count = 30;
  const render1v1HistoryBoxes = () => {
    const boxWrap = m.querySelector('#history-1v1-boxes');
    if (!boxWrap) return;
    const items = allChallenges
      .filter(c => c.status === 'completed' && (c.challenger_tag === profile.tag || c.opponent_tag === profile.tag))
      .map(c => {
        const isChallenger = String(c.challenger_tag).toUpperCase() === profile.tag;
        const rival = isChallenger ? c.opponent_tag : c.challenger_tag;
        const myScores = Array.isArray(isChallenger ? c.challenger_scores : c.opponent_scores)
          ? (isChallenger ? c.challenger_scores : c.opponent_scores) : [];
        const theirScores = Array.isArray(isChallenger ? c.opponent_scores : c.challenger_scores)
          ? (isChallenger ? c.opponent_scores : c.challenger_scores) : [];
        const isSab = isSabotageMatch(c);
        const isMoon1v1 = Boolean(c.is_moon_battle);
        const myTop3 = isSab ? sumAllHands1v1(myScores) : top3Total1v1(myScores, isMoon1v1);
        const theirTop3 = isSab ? sumAllHands1v1(theirScores) : top3Total1v1(theirScores, isMoon1v1);
        return { c, rival, isSab, isMoon1v1, myTop3, theirTop3, ts: new Date(c.created_at).getTime() || 0 };
      });

    if (sort1v1Mode === 'newest') items.sort((a, b) => b.ts - a.ts);
    else if (sort1v1Mode === 'oldest') items.sort((a, b) => a.ts - b.ts);
    else if (sort1v1Mode === 'highest') items.sort((a, b) => b.myTop3 - a.myTop3);
    else if (sort1v1Mode === 'lowest') items.sort((a, b) => a.myTop3 - b.myTop3);

    const shown = items.slice(0, visible1v1Count);
    boxWrap.innerHTML = shown.map(({ c, rival, isSab, isMoon1v1, myTop3, theirTop3 }) => {
      const margin = Number(c.coins_won || 0);
      const won = c.winner_tag === profile.tag;
      const tie = c.winner_tag === 'TIE';
      const outcome = tie ? `TIE (2${COIN} returned)` : (won ? `WON by ${margin} (+${margin}${COIN})` : `LOST by ${margin} (−${margin}${COIN})`);
      const color = tie ? '#f3d27a' : (won ? '#7ee787' : '#ff8b8b');
      return `<div class="row" style="padding:8px; border:1px solid rgba(255,255,255,.2); border-radius:8px; background:rgba(0,0,0,.28); margin:5px 0; gap:8px;">
        <div style="font-size:12px; flex:1;">
          <b>vs ${escapeHTML(rival)}</b> · ${isSab ? '🔥 Sabotage' : (isMoon1v1 ? '🌙 Moon' : '⚔️ Regular')} · <span style="opacity:.75;">${escapeHTML(c.date_key)}</span><br>
          <span style="color:${color}; font-weight:700;">${outcome}</span>
        </div>
        <div style="text-align:right; font-size:12px; padding:4px 8px; border-radius:6px; background:rgba(243,210,122,.1);">
          <div style="font-size:10px; opacity:.8;">${isSab ? '4-HAND TOTAL' : 'TOP-3 SCORE'}</div>
          <b>You ${myTop3}</b> vs <b>${theirTop3}</b>
        </div>
      </div>`;
    }).join('') || '<p class="empty-note">No completed 1v1 matches yet.</p>';

    if (items.length > shown.length) {
      const moreBtn = el(`<button class="btn small" style="width:100%; margin-top:4px;">Show 10 More Matches (${shown.length}/${items.length})</button>`);
      moreBtn.onclick = () => { visible1v1Count += 10; render1v1HistoryBoxes(); };
      boxWrap.appendChild(moreBtn);
    }
  };

  m.querySelectorAll('#sort-1v1-tabs .tab-pill').forEach(btn => btn.onclick = () => {
    sort1v1Mode = btn.getAttribute('data-s1v1');
    visible1v1Count = 30;
    m.querySelectorAll('#sort-1v1-tabs .tab-pill').forEach(b => b.classList.toggle('active', b === btn));
    render1v1HistoryBoxes();
  });
  render1v1HistoryBoxes();
}

async function showFriendsModal() {
  await refreshCloudData();

  let friendsDs = 'standard';
  let friendsLim = 'all';
  let selectedFriend = null;
  let friendGames = [];
  let friendHistLimit = 30;
  let friendLotLimit = 30;

  const m = modal(`<h2>⭐ Friends &amp; Player Lookup</h2>
    <section class="compare-search" style="margin-top:4px;">
      <h3 style="margin:0 0 6px;">🔍 Look Up Any Player</h3>
      <div class="compare-search-row">
        <input type="search" id="f-search" placeholder="Player tag (ACE#1) or initials (ACE)" autocomplete="off">
        <button class="btn" id="f-search-btn">Search</button>
      </div>
      <div id="f-matches" aria-live="polite" style="margin-top:6px;"></div>
    </section>

    <section class="stats-summary-card" style="margin-top:8px;">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
        <h3 style="margin:0;">Friends Circle Averaged vs. You</h3>
        <div class="pill-tabs sub" id="f-ds-tabs" style="margin:0;">
          <button class="tab-pill active" data-fds="standard">Standard</button>
          <button class="tab-pill" data-fds="moon">Moon</button>
        </div>
      </div>
      <div class="pill-tabs sub" id="f-lim-tabs" style="margin:6px 0;">
        <button class="tab-pill active" data-flim="all">All-Time</button>
        <button class="tab-pill" data-flim="100">Last 100</button>
        <button class="tab-pill" data-flim="30">Last 30</button>
        <button class="tab-pill" data-flim="10">Last 10</button>
      </div>
      <div id="f-group-comparison"></div>
      <div style="font-size:11px; opacity:.8; margin-top:8px;">Tap any saved friend below to view their individual stats &amp; Points Left on Table:</div>
      <div class="friend-pill-row" id="f-pills"></div>
    </section>

    <div id="f-individual-panel"></div>`);

  const summarize = scores => {
    const clean = scores.map(Number).filter(Number.isFinite);
    if (!clean.length) return { n: 0, mean: null, high: null, low: null };
    return {
      n: clean.length,
      mean: clean.reduce((a, b) => a + b, 0) / clean.length,
      high: Math.max(...clean),
      low: Math.min(...clean),
    };
  };

  const renderGroupAndPills = () => {
    const isMoon = friendsDs === 'moon';
    const friendTags = getMyFriends();
    const sliceByLim = list => friendsLim === 'all' ? list : list.slice(0, Number(friendsLim));

    const myStats = summarize(sliceByLim(allGames.filter(g => g.playerTag === profile.tag && g.isMoonShot === isMoon)).map(g => g.score));
    const friendsPoolStats = summarize(sliceByLim(allGames.filter(g => friendTags.includes(g.playerTag) && g.isMoonShot === isMoon)).map(g => g.score));

    m.querySelector('#f-group-comparison').innerHTML = `
      <table class="comparison-table">
        <thead><tr><th>Stat</th><th>You (${escapeHTML(profile.tag)})</th><th>Friends Pool (${friendTags.length})</th></tr></thead>
        <tbody>
          <tr><th>Games</th><td>${myStats.n}</td><td>${friendsPoolStats.n}</td></tr>
          <tr><th>Average</th><td><b>${myStats.mean !== null ? myStats.mean.toFixed(1) : '—'}</b></td><td><b>${friendsPoolStats.mean !== null ? friendsPoolStats.mean.toFixed(1) : '—'}</b></td></tr>
          <tr><th>High</th><td>${myStats.high ?? '—'}</td><td>${friendsPoolStats.high ?? '—'}</td></tr>
          <tr><th>Low</th><td>${myStats.low ?? '—'}</td><td>${friendsPoolStats.low ?? '—'}</td></tr>
        </tbody>
      </table>`;

    const pillsBox = m.querySelector('#f-pills');
    if (!friendTags.length) {
      pillsBox.innerHTML = '<span style="font-size:12px; opacity:.75;">No friends added yet—look someone up above to view their stats or add them!</span>';
    } else {
      pillsBox.innerHTML = friendTags.map(f => `<span class="friend-chip ${selectedFriend === f ? 'active' : ''}" data-ftag="${escapeHTML(f)}">⭐ ${escapeHTML(f)}</span>`).join('');
      pillsBox.querySelectorAll('[data-ftag]').forEach(chip => chip.onclick = () => selectPlayer(chip.getAttribute('data-ftag')));
    }
  };

  const renderIndividualPlayer = () => {
    const panel = m.querySelector('#f-individual-panel');
    if (!selectedFriend) { panel.innerHTML = ''; return; }

    const isMoon = friendsDs === 'moon';
    const sliceByLim = list => friendsLim === 'all' ? list : list.slice(0, Number(friendsLim));
    const myGames = sliceByLim(allGames.filter(g => g.playerTag === profile.tag && g.isMoonShot === isMoon));
    const theirGames = sliceByLim(friendGames.filter(g => g.isMoonShot === isMoon));

    const mine = summarize(myGames.map(g => g.score));
    const theirs = summarize(theirGames.map(g => g.score));
    const isFriend = getMyFriends().includes(selectedFriend);

    const allAnalyzed = analyzeGamesCeiling(theirGames, Infinity);
    const visibleAnalyzed = allAnalyzed.slice(0, friendLotLimit);
    const avgLeft = allAnalyzed.length ? (allAnalyzed.reduce((s, a) => s + a.left, 0) / allAnalyzed.length).toFixed(1) : '—';
    const avgUnneeded = (isMoon && allAnalyzed.length)
      ? (allAnalyzed.reduce((s, a) => s + (a.unneeded ?? 0), 0) / allAnalyzed.length).toFixed(1)
      : '—';
    const avgEff = allAnalyzed.length ? (allAnalyzed.reduce((s, a) => s + a.efficiency, 0) / allAnalyzed.length).toFixed(1) + '%' : '—';
    const perfects = isMoon
      ? allAnalyzed.filter(a => a.unneeded === 0).length
      : allAnalyzed.filter(a => a.left === 0).length;
    const perfectPct = allAnalyzed.length ? ` (${((perfects / allAnalyzed.length) * 100).toFixed(1)}%)` : '';

    const visibleHands = theirGames.slice(0, friendHistLimit);

    const lotMetricsGrid = isMoon
      ? `<div style="display:grid; grid-template-columns:repeat(2, 1fr); gap:6px; text-align:center; margin-bottom:6px;">
          <div style="padding:5px; border-radius:8px; background:rgba(0,0,0,.3);"><div style="font-size:10px; opacity:.75;">AVG UNNEEDED</div><b style="color:#ff8fa3;">+${avgUnneeded} pts</b></div>
          <div style="padding:5px; border-radius:8px; background:rgba(0,0,0,.3);"><div style="font-size:10px; opacity:.75;">AVG MAX MISSED</div><b style="color:#93c5fd;">−${avgLeft} pts</b></div>
          <div style="padding:5px; border-radius:8px; background:rgba(0,0,0,.3);"><div style="font-size:10px; opacity:.75;">EFFICIENCY</div><b style="color:#7ee787;">${avgEff}</b></div>
          <div style="padding:5px; border-radius:8px; background:rgba(0,0,0,.3);"><div style="font-size:10px; opacity:.75;">PERFECT LOW</div><b style="color:#fde047;">${perfects}/${allAnalyzed.length}${perfectPct}</b></div>
        </div>`
      : `<div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:6px; text-align:center; margin-bottom:6px;">
          <div style="padding:5px; border-radius:8px; background:rgba(0,0,0,.3);"><div style="font-size:10px; opacity:.75;">AVG LEFT</div><b style="color:#ff8fa3;">${avgLeft} pts</b></div>
          <div style="padding:5px; border-radius:8px; background:rgba(0,0,0,.3);"><div style="font-size:10px; opacity:.75;">EFFICIENCY</div><b style="color:#7ee787;">${avgEff}</b></div>
          <div style="padding:5px; border-radius:8px; background:rgba(0,0,0,.3);"><div style="font-size:10px; opacity:.75;">PERFECT</div><b style="color:#fde047;">${perfects}/${allAnalyzed.length}${perfectPct}</b></div>
        </div>`;

    const lotTableHTML = isMoon
      ? `<table>
          <thead><tr><th>#</th><th>Score</th><th>Min</th><th>Unneeded</th><th>Max (Left)</th><th>Date</th></tr></thead>
          <tbody>${visibleAnalyzed.map((a, idx) => {
            const uVal = a.unneeded ?? 0;
            return `<tr class="clickable-row" data-flot-idx="${idx}" title="Tap to inspect Lowest vs Highest possible board">
              <td>${idx + 1}</td><td><b>${a.game.score}</b></td><td>${a.minScore ?? '—'}</td>
              <td style="color:${uVal === 0 ? '#7ee787' : '#ff8fa3'}; font-weight:700;">${uVal === 0 ? '0 ★' : `+${uVal}`}</td>
              <td style="font-size:11px;">${a.maxScore} (${a.left === 0 ? '0' : `−${a.left}`})</td><td>${escapeHTML(a.game.dateKey)}</td>
            </tr>`;
          }).join('') || '<tr><td colspan="6">No saved boards to analyze yet</td></tr>'}</tbody>
        </table>`
      : `<table>
          <thead><tr><th>#</th><th>Score</th><th>Max</th><th>Left</th><th>Mistake Rows</th><th>Date</th></tr></thead>
          <tbody>${visibleAnalyzed.map((a, idx) => {
            const rowsMissed = a.mistakeRows.map(r => `R${r}`).join(',') || '—';
            return `<tr class="clickable-row" data-flot-idx="${idx}" title="Tap to inspect their optimal board">
              <td>${idx + 1}</td><td><b>${a.game.score}</b></td><td>${a.maxScore}</td>
              <td style="color:${a.left === 0 ? '#7ee787' : '#ff8fa3'}; font-weight:700;">${a.left === 0 ? '0 ★' : `−${a.left}`}</td>
              <td style="font-size:11px;">${rowsMissed}</td><td>${escapeHTML(a.game.dateKey)}</td>
            </tr>`;
          }).join('') || '<tr><td colspan="6">No saved boards to analyze yet</td></tr>'}</tbody>
        </table>`;

    panel.innerHTML = `
      <section class="stats-summary-card" style="margin-top:8px;">
        <div class="head-to-head-title">
          <h3 style="margin:0;">⚔️ You vs. ${escapeHTML(selectedFriend)} (${isMoon ? 'Moon' : 'Standard'})</h3>
          <div style="display:flex; gap:6px;">
            <button class="btn small ${isFriend ? '' : 'gold-btn'}" id="f-toggle-friend">${isFriend ? '✕ Unfriend' : '+ Add Friend'}</button>
            <button class="btn small" id="f-close-ind">Close</button>
          </div>
        </div>
        <table class="comparison-table" style="margin-top:6px;">
          <thead><tr><th>Stat</th><th>You</th><th>${escapeHTML(selectedFriend)}</th></tr></thead>
          <tbody>
            <tr><th>Games</th><td>${mine.n}</td><td>${theirs.n}</td></tr>
            <tr><th>Average</th><td>${mine.mean !== null ? mine.mean.toFixed(1) : '—'}</td><td>${theirs.mean !== null ? theirs.mean.toFixed(1) : '—'}</td></tr>
            <tr><th>High</th><td>${mine.high ?? '—'}</td><td>${theirs.high ?? '—'}</td></tr>
            <tr><th>Low</th><td>${mine.low ?? '—'}</td><td>${theirs.low ?? '—'}</td></tr>
          </tbody>
        </table>

        <h4 style="margin:10px 0 4px; color:#f3d27a;">${isMoon ? '🌙' : '📊'} ${escapeHTML(selectedFriend)}'s ${isMoon ? 'Moon Range & Unneeded Points' : 'Points Left on Table'} (${allAnalyzed.length} Games)</h4>
        ${lotMetricsGrid}
        <div class="history-scroll" style="max-height:150px;">
          ${lotTableHTML}
        </div>
        ${allAnalyzed.length > visibleAnalyzed.length ? `<button class="btn small" id="f-more-lot" style="margin-top:6px; width:100%;">Show 10 More Games (${visibleAnalyzed.length} of ${allAnalyzed.length})</button>` : ''}

        <h4 style="margin:10px 0 4px; color:#f3d27a;">👁️ ${escapeHTML(selectedFriend)}'s Hand History (Showing ${visibleHands.length} of ${theirGames.length})</h4>
        <div class="history-scroll" style="max-height:150px;">
          <table>
            <thead><tr><th>#</th><th>Score</th><th>Mode</th><th>Date</th></tr></thead>
            <tbody>${visibleHands.map((g, idx) => {
              const hasBoard = Boolean(g.boardSnapshot);
              const mLbl = g.isMoonShot ? 'MOON' : (g.mode === 'daily' ? 'DAILY' : 'FREE');
              return `<tr class="${hasBoard ? 'clickable-row' : ''}" ${hasBoard ? `data-fhand-idx="${idx}"` : ''}>
                <td>${idx + 1}</td><td><b>${g.score}</b>${hasBoard ? ' 👁️' : ''}</td><td>${mLbl}</td><td>${escapeHTML(g.dateKey)}</td>
              </tr>`;
            }).join('') || '<tr><td colspan="4">No hands in this mode yet</td></tr>'}</tbody>
          </table>
        </div>
        ${theirGames.length > visibleHands.length ? `<button class="btn small" id="f-more-hands" style="margin-top:6px; width:100%;">Show 10 More Hands (${visibleHands.length} of ${theirGames.length})</button>` : ''}
      </section>`;

    panel.querySelectorAll('[data-flot-idx]').forEach(tr => tr.onclick = () => {
      const entry = visibleAnalyzed[Number(tr.getAttribute('data-flot-idx'))];
      if (entry) {
        const snap = entry.game.boardSnapshot;
        const fullCeiling = getFullCeilingDetail(entry.game);
        const fullFloor = entry.isMoon ? getFullFloorDetail(entry.game) : null;
        if (fullCeiling || fullFloor) {
          showOptimalBoardModal(
            fullCeiling,
            snap.grid,
            snap.crib,
            snap.cut,
            Number(entry.game.score),
            snap.scores,
            fullFloor,
            entry.isMoon ? 'min' : 'max'
          );
        }
      }
    });
    panel.querySelectorAll('[data-fhand-idx]').forEach(tr => tr.onclick = () => {
      const g = visibleHands[Number(tr.getAttribute('data-fhand-idx'))];
      if (g) viewHand(g);
    });
    const moreLotBtn = panel.querySelector('#f-more-lot');
    if (moreLotBtn) moreLotBtn.onclick = () => { friendLotLimit += 10; renderIndividualPlayer(); };
    const moreHandsBtn = panel.querySelector('#f-more-hands');
    if (moreHandsBtn) moreHandsBtn.onclick = () => { friendHistLimit += 10; renderIndividualPlayer(); };
    panel.querySelector('#f-toggle-friend').onclick = async () => {
      await toggleFriend(selectedFriend);
      renderGroupAndPills();
      renderIndividualPlayer();
    };
    panel.querySelector('#f-close-ind').onclick = () => {
      selectedFriend = null; friendGames = []; renderGroupAndPills(); renderIndividualPlayer();
    };
  };

  const selectPlayer = async tag => {
    selectedFriend = tag.toUpperCase();
    friendHistLimit = 30;
    friendLotLimit = 30;
    m.querySelector('#f-individual-panel').innerHTML = '<p class="empty-note">Loading player stats...</p>';
    const { data } = await supabase.from('games').select('*').eq('player_tag', selectedFriend).order('created_at', { ascending: false });
    friendGames = (data ?? []).map(mapGame);
    renderGroupAndPills();
    renderIndividualPlayer();
  };

  m.querySelectorAll('#f-ds-tabs .tab-pill').forEach(btn => btn.onclick = () => {
    friendsDs = btn.dataset.fds;
    friendHistLimit = 30;
    friendLotLimit = 30;
    m.querySelectorAll('#f-ds-tabs .tab-pill').forEach(b => b.classList.toggle('active', b === btn));
    renderGroupAndPills();
    renderIndividualPlayer();
  });

  m.querySelectorAll('#f-lim-tabs .tab-pill').forEach(btn => btn.onclick = () => {
    friendsLim = btn.dataset.flim;
    friendHistLimit = 30;
    friendLotLimit = 30;
    m.querySelectorAll('#f-lim-tabs .tab-pill').forEach(b => b.classList.toggle('active', b === btn));
    renderGroupAndPills();
    renderIndividualPlayer();
  });

  const searchInput = m.querySelector('#f-search');
  const matchesBox = m.querySelector('#f-matches');
  const doSearch = async () => {
    const term = searchInput.value.replace(/\s+/g, '').toUpperCase();
    if (!term) { matchesBox.innerHTML = '<p class="error-text">Enter a Player Tag (e.g. ACE#1) or initials (e.g. ACE).</p>'; return; }
    matchesBox.innerHTML = '<p style="font-size:12px; opacity:.8;">Searching…</p>';
    const localMatches = profiles.filter(p => p.tag.toUpperCase().startsWith(term) || p.initials.toUpperCase() === term);
    const { data } = await supabase.from('profiles').select('tag, initials, tag_number').ilike('tag', `${term}%`).order('tag_number', { ascending: true }).limit(20);
    const merged = new Map();
    [...localMatches, ...(data ?? [])].forEach(p => { if (p?.tag) merged.set(String(p.tag).toUpperCase(), p); });
    const choices = [...merged.values()].filter(p => p.tag.toUpperCase() !== profile.tag);

    if (!choices.length) { matchesBox.innerHTML = '<p>No matching players found.</p>'; return; }
    if (choices.length === 1) {
      matchesBox.innerHTML = '';
      searchInput.value = choices[0].tag.toUpperCase();
      await selectPlayer(choices[0].tag);
      return;
    }
    matchesBox.innerHTML = `<div class="tag-options">${choices.map(p => `<button type="button" class="btn small tag-option" data-pick="${escapeHTML(p.tag)}">${escapeHTML(p.tag)}</button>`).join('')}</div>`;
    matchesBox.querySelectorAll('[data-pick]').forEach(b => b.onclick = async () => {
      matchesBox.innerHTML = '';
      searchInput.value = b.getAttribute('data-pick');
      await selectPlayer(b.getAttribute('data-pick'));
    });
  };

  m.querySelector('#f-search-btn').onclick = doSearch;
  searchInput.addEventListener('keydown', e => { if (e.key === 'Enter') doSearch(); });

  renderGroupAndPills();
}

async function showLeaderboardsModal() {
  await refreshCloudData();
  const today = allGames.filter(g => g.dateKey === todayKey());
  const standard = allGames.filter(g => !g.isMoonShot);
  const daily = today.filter(g => g.mode === 'daily' && !g.isMoonShot).sort((a, b) => b.score - a.score);
  const todayTop = today.filter(g => !g.isMoonShot).sort((a, b) => b.score - a.score).slice(0, 10);
  const moonWinners = today.filter(g => g.isMoonShot && g.score <= 10).sort((a, b) => a.score - b.score);
  const topAll = [...standard].sort((a, b) => b.score - a.score).slice(0, 14);
  const lowest = [...standard].sort((a, b) => a.score - b.score).slice(0, 1);
  const zeroMoons = allGames.filter(g => g.isMoonShot && g.score === 0);
  const potWinners = [...standard].filter(g => g.mode === 'daily' && Number(g.potPayout) > 0).sort((a, b) => b.potPayout - a.potPayout).slice(0, 5);
  const championsMarkup = champions.map(c => `<tr><td>${escapeHTML(c.date_key)}</td><td>${escapeHTML(c.player_tag)}</td><td>${Number(c.winning_score)}</td><td><button class="btn small" data-champ="${escapeHTML(c.id)}">View Hand</button></td></tr>`).join('') || '<tr><td colspan="4">No champions recorded yet</td></tr>';

  const m = modal(`<h2>🏆 Leaderboards &amp; Hall of Fame</h2>
    <div class="pot-banner">Current Pot Value <strong>${livePot} Coins</strong></div>
    <h3>Crib of the Day · Today</h3>${gameRows(daily)}
    <h3>Top 10 Today · Standard</h3>${gameRows(todayTop, g => g.mode === 'daily' ? 'DAILY' : 'FREE')}
    <h3>Shooting the Moon Winners · Today</h3>${gameRows(moonWinners)}
    <h3>Hall of Fame · Top 14 Standard Scores</h3>${gameRows(topAll, g => escapeHTML(g.dateKey))}
    <h3>Lowest Standard Score</h3>${gameRows(lowest, g => escapeHTML(g.dateKey))}
    <h3>Zero-Score Moon Legends</h3>${gameRows(zeroMoons, g => `<button class="btn small" data-view-game="${escapeHTML(g.id)}">View Hand</button>`)}
    <h3>Top 5 Daily Pot Payouts</h3>${gameRows(potWinners, g => `${Number(g.potPayout)} Coins · ${escapeHTML(g.dateKey)}`)}
    <h3>Crib of the Day Champions</h3><table><tbody>${championsMarkup}</tbody></table>`);

  m.querySelectorAll('[data-view-game]').forEach(elNode => {
    elNode.style.cursor = 'pointer';
    elNode.onclick = async e => {
      e.stopPropagation();
      const gid = elNode.getAttribute('data-view-game');
      let found = allGames.find(g => String(g.id) === String(gid));
      if (!found?.boardSnapshot) {
        const { data } = await supabase.from('games').select('*').eq('id', gid).maybeSingle();
        if (data) found = mapGame(data);
      }
      if (found) viewHand(found);
    };
  });

  m.querySelectorAll('[data-champ]').forEach(button => button.onclick = () => {
    const champion = champions.find(c => String(c.id) === button.dataset.champ);
    if (champion?.board_snapshot) viewHand({ playerTag: champion.player_tag, score: champion.winning_score, boardSnapshot: champion.board_snapshot });
  });
}
async function showBoards() {
  await refreshCloudData();
  const today = allGames.filter(g => g.dateKey === todayKey());
  const standard = allGames.filter(g => !g.isMoonShot);
  const daily = today.filter(g => g.mode === 'daily' && !g.isMoonShot).sort((a, b) => b.score - a.score);
  const todayTop = today.filter(g => !g.isMoonShot).sort((a, b) => b.score - a.score).slice(0, 10);
  const moonWinners = today.filter(g => g.isMoonShot && g.score <= 10).sort((a, b) => a.score - b.score);
  const topAll = [...standard].sort((a, b) => b.score - a.score).slice(0, 14);
  const lowest = [...standard].sort((a, b) => a.score - b.score).slice(0, 1);
  const zeroMoons = allGames.filter(g => g.isMoonShot && g.score === 0);
  const potWinners = [...standard].filter(g => g.mode === 'daily' && Number(g.potPayout) > 0).sort((a, b) => b.potPayout - a.potPayout).slice(0, 5);
  const championsMarkup = champions.map(c => `<tr><td>${escapeHTML(c.date_key)}</td><td>${escapeHTML(c.player_tag)}</td><td>${Number(c.winning_score)}</td><td><button class="btn small" data-champ="${escapeHTML(c.id)}">View Hand</button></td></tr>`).join('') || '<tr><td colspan="4">No champions recorded yet</td></tr>';

  let activeDataset = 'standard';
  let activeLimit = 'all';
  let winsOnly = false;

  const m = modal(`<h2>Boards &amp; Stats</h2>
    <div class="profile-card">
      <div>
        <div class="eyebrow">YOUR PROFILE</div>
        <strong class="profile-tag">${escapeHTML(profile.tag)}</strong> · ${COIN} ${Number(profile.coins)} Coins
      </div>
      <div class="pin-box">
        <span>PIN: <b>${escapeHTML(profile.pin ?? '----')}</b></span>
        <button class="btn small" id="copy-pin">Copy</button>
      </div>
    </div>
    <div class="pot-banner">Current Pot Value <strong>${livePot} Coins</strong></div>
${(() => {
      const my1v1 = allChallenges.filter(c => c.status === 'completed' && (c.challenger_tag === profile.tag || c.opponent_tag === profile.tag));
      const wins = my1v1.filter(c => c.winner_tag === profile.tag);
      const losses = my1v1.filter(c => c.winner_tag && c.winner_tag !== 'TIE' && c.winner_tag !== profile.tag);
      const netCoins = wins.reduce((s, c) => s + Number(c.coins_won || 0), 0) - losses.reduce((s, c) => s + Number(c.coins_won || 0), 0);
      return `<div class="pot-banner" style="font-size:13px;">
        <span>⚔️ Your 1v1 Record: <b>${wins.length}W – ${losses.length}L</b></span>
        <strong>${netCoins >= 0 ? '+' : ''}${netCoins} Coins</strong>
      </div>
      <section class="stats-summary-card" style="margin-top:8px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
          <h4 style="margin:0; color:#f3d27a;">Your 1v1 Match History</h4>
          <div class="pill-tabs sub" id="sort-1v1-tabs" style="margin:0;">
            <button class="tab-pill active" data-s1v1="newest">Newest</button>
            <button class="tab-pill" data-s1v1="oldest">Oldest</button>
            <button class="tab-pill" data-s1v1="highest">Highest</button>
            <button class="tab-pill" data-s1v1="lowest">Lowest</button>
          </div>
        </div>
        <div id="history-1v1-boxes" style="max-height:240px; overflow-y:auto; margin-top:8px;"></div>
      </section>`;
    })()}
    <section class="stats-summary-card">
      <div class="pill-tabs" id="dataset-tabs">
        <button class="tab-pill active" data-ds="standard">Standard Play</button>
        <button class="tab-pill" data-ds="moon">Shooting the Moon</button>
      </div>
      <div class="pill-tabs sub" id="limit-tabs">
        <button class="tab-pill active" data-lim="all">All-Time</button>
        <button class="tab-pill" data-lim="10">Last 10</button>
        <button class="tab-pill" data-lim="30">Last 30</button>
        <button class="tab-pill" data-lim="100">Last 100</button>
      </div>
      <div id="personal-stats-body"></div>
      <label class="probability-inline">Probability Finder X <input type="number" id="px" style="width:82px"><span id="pout"></span></label>
      <div class="history-header">
        <h4>Your Score History</h4>
        <button class="btn small" id="toggle-wins">All Games</button>
      </div>
      <div class="history-scroll" id="personal-history-table"></div>
    </section><section class="stats-summary-card" style="margin-top:8px;" id="left-on-table-card">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
        <h3 style="margin:0;" id="lot-section-title">📊 Points Left on Table</h3>
        <span style="font-size:11px; opacity:.8;" id="lot-scope-badge">Standard · All-Time</span>
      </div>
      <div class="pill-tabs sub" id="lot-limit-tabs" style="margin:6px 0;">
        <button class="tab-pill active" data-llim="all">All-Time</button>
        <button class="tab-pill" data-llim="10">Last 10</button>
        <button class="tab-pill" data-llim="30">Last 30</button>
        <button class="tab-pill" data-llim="100">Last 100</button>
      </div>
      <div id="lot-stats-body"></div>
      <div class="history-header" style="margin-top:8px;">
        <h4>Per-Game Efficiency (Tap to Inspect)</h4>
        <span style="font-size:11px; opacity:.75;">Actual vs Optimal</span>
      </div>
      <div class="history-scroll" id="lot-history-table"></div>
    </section>
    <section class="stats-summary-card" style="margin-top:8px;">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
        <h3 style="margin:0;">⭐ Friends Circle &amp; Group Stats</h3>
        <div class="pill-tabs sub" id="friends-ds-tabs" style="margin:0;">
          <button class="tab-pill active" data-fds="standard">Standard</button>
          <button class="tab-pill" data-fds="moon">Moon</button>
        </div>
      </div>
      <div class="pill-tabs sub" id="friends-lim-tabs" style="margin:6px 0;">
        <button class="tab-pill active" data-flim="all">All-Time</button>
        <button class="tab-pill" data-flim="100">Last 100</button>
        <button class="tab-pill" data-flim="30">Last 30</button>
        <button class="tab-pill" data-flim="10">Last 10</button>
      </div>
      <div id="friends-group-stats"></div>
      <div style="font-size:11px; opacity:.8; margin-top:6px;">Tap any friend below to view their individual Head-to-Head stats:</div>
      <div class="friend-pill-row" id="boards-friend-pills"></div>
    </section>
    <section class="compare-search"><h3>Compare Against Another Player</h3><div class="compare-search-row"><input type="search" id="tag-search" placeholder="Player tag (ACE#1) or initials (ACE)" autocomplete="off"><button class="btn" id="tag-search-btn">Search</button></div>
      <label class="moon-compare-toggle"><input type="checkbox" id="compare-moon"> Compare Shooting the Moon stats</label>
      <div id="compare-matches" aria-live="polite"></div><div id="comparison-card"></div>
    </section>
    <h3>Crib of the Day · Today</h3>${gameRows(daily)}
    <h3>Top 10 Today · Standard</h3>${gameRows(todayTop, g => g.mode === 'daily' ? 'DAILY' : 'FREE')}
    <h3>Shooting the Moon Winners · Today</h3>${gameRows(moonWinners)}
    <h3>Hall of Fame · Top 14 Standard Scores</h3>${gameRows(topAll, g => escapeHTML(g.dateKey))}
    <h3>Lowest Standard Score</h3>${gameRows(lowest, g => escapeHTML(g.dateKey))}
    <h3>Zero-Score Moon Legends</h3>${gameRows(zeroMoons, g => `<button class="btn small" data-view-game="${escapeHTML(g.id)}">View Hand</button>`)}
    <h3>Top 5 Daily Pot Payouts</h3>${gameRows(potWinners, g => `${Number(g.potPayout)} Coins · ${escapeHTML(g.dateKey)}`)}
    <h3>Crib of the Day Champions</h3><table><tbody>${championsMarkup}</tbody></table>`);

  m.querySelector('#copy-pin').onclick = () => {
    navigator.clipboard?.writeText(`${profile.tag} (PIN: ${profile.pin})`);
    const btn = m.querySelector('#copy-pin');
    btn.textContent = 'Copied!';
    setTimeout(() => { btn.textContent = 'Copy'; }, 1500);
  };

  const getFilteredPersonalGames = () => {
    const isMoon = activeDataset === 'moon';
    let list = allGames.filter(g => g.playerTag === profile.tag && g.isMoonShot === isMoon);
    if (activeLimit !== 'all') list = list.slice(0, Number(activeLimit));
    return list;
  };

  const renderPersonalStats = () => {
    const isMoon = activeDataset === 'moon';
    const myGames = getFilteredPersonalGames();
    const myScores = myGames.map(g => g.score);
    const allModeScores = allGames.filter(g => g.isMoonShot === isMoon).map(g => g.score);

    m.querySelector('#personal-stats-body').innerHTML = `
      <h3>Your ${isMoon ? 'Shooting the Moon' : 'Standard Play'} Summary · ${escapeHTML(profile.tag)}</h3>
      <p>${statsSummary(myScores, isMoon)}</p>
      <p>All players · ${statsSummary(allModeScores, isMoon)}</p>
      ${renderHistogramHTML(myScores, isMoon)}`;

    const pxInput = m.querySelector('#px');
    const pout = m.querySelector('#pout');
    if (myScores.length >= 2 && pxInput.value !== '') {
      const own = stats(myScores, isMoon);
      const z = (Number(pxInput.value) - own.mean) / (own.sd || 1);
      pout.textContent = `Z=${z.toFixed(2)} · P(≥X)=${(100 * (1 - phi(z))).toFixed(1)}% · P(≤X)=${(100 * phi(z)).toFixed(1)}%`;
    } else {
      pout.textContent = '';
    }

    const visibleHistory = winsOnly
      ? myGames.filter(g => (isMoon ? g.score <= 10 : g.coinsDelta > 0 || g.potPayout > 0))
      : myGames;

    const histBox = m.querySelector('#personal-history-table');
    histBox.innerHTML = `<table>
      <thead><tr><th>#</th><th>Score</th><th>Mode</th><th>Coins</th><th>Date</th></tr></thead>
      <tbody>${visibleHistory.map((g, idx) => {
        const modeLabel = g.isMoonShot ? 'MOON' : (g.mode === 'daily' ? 'DAILY' : 'FREE');
        const deltaStr = g.coinsDelta ? `${g.coinsDelta > 0 ? '+' : ''}${g.coinsDelta}` : '0';
        const hasBoard = Boolean(g.boardSnapshot);
        return `<tr class="${hasBoard ? 'clickable-row' : ''}" ${hasBoard ? `data-hist-game="${escapeHTML(g.id)}" title="Tap to view hand"` : ''}><td>${idx + 1}</td><td><b>${g.score}</b>${hasBoard ? ' 👁️' : ''}</td><td>${modeLabel}</td><td>${deltaStr}</td><td>${escapeHTML(g.dateKey)}</td></tr>`;
      }).join('') || `<tr><td colspan="5">${winsOnly ? 'No winning rounds in this filter yet' : 'No completed games yet'}</td></tr>`}</tbody>
    </table>`;
    histBox.querySelectorAll('[data-hist-game]').forEach(tr => tr.onclick = () => {
      const found = allGames.find(g => String(g.id) === tr.getAttribute('data-hist-game'));
      if (found) viewHand(found);
    });
  };

  m.querySelectorAll('#dataset-tabs .tab-pill').forEach(btn => btn.onclick = () => {
    activeDataset = btn.dataset.ds;
    m.querySelectorAll('#dataset-tabs .tab-pill').forEach(b => b.classList.toggle('active', b === btn));
    renderPersonalStats();
    renderLeftOnTableStats();
  });

  m.querySelectorAll('#limit-tabs .tab-pill').forEach(btn => btn.onclick = () => {
    activeLimit = btn.dataset.lim;
    m.querySelectorAll('#limit-tabs .tab-pill').forEach(b => b.classList.toggle('active', b === btn));
    renderPersonalStats();
    renderLeftOnTableStats();
  });

  m.querySelector('#toggle-wins').onclick = () => {
    winsOnly = !winsOnly;
    m.querySelector('#toggle-wins').textContent = winsOnly ? 'Wins Only ★' : 'All Games';
    renderPersonalStats();
  };

  m.querySelector('#px').oninput = e => {
    const isMoon = activeDataset === 'moon';
    const myScores = getFilteredPersonalGames().map(g => g.score);
    if (myScores.length < 2 || e.target.value === '') {
      m.querySelector('#pout').textContent = '';
      return;
    }
    const own = stats(myScores, isMoon);
    const z = (Number(e.target.value) - own.mean) / (own.sd || 1);
    m.querySelector('#pout').textContent = `Z=${z.toFixed(2)} · P(≥X)=${(100 * (1 - phi(z))).toFixed(1)}% · P(≤X)=${(100 * phi(z)).toFixed(1)}%`;
  };

 const ceilingCache = new Map();
  const getGameCeilingAnalysis = g => {
    if (!g?.boardSnapshot) return null;
    if (ceilingCache.has(g.id)) return ceilingCache.get(g.id);
    const snap = g.boardSnapshot;
    const res = computeMaxGridCeiling(snap.grid, snap.crib, snap.cut, snap.autofill !== false);
    if (!res) {
      ceilingCache.set(g.id, null);
      return null;
    }
    const left = Math.max(0, res.maxScore - Number(g.score));
    const entry = {
      game: g,
      maxScore: res.maxScore,
      left,
      efficiency: res.maxScore > 0 ? Math.min(100, (Number(g.score) / res.maxScore) * 100) : 100,
      ceilingData: res,
    };
    ceilingCache.set(g.id, entry);
    return entry;
  };

  const renderLeftOnTableHistogram = leftValues => {
    if (!leftValues.length) return '<p class="empty-note">No saved board snapshots in this filter yet.</p>';
    const bins = [];
    for (let start = 0; start < 24; start += 2) {
      bins.push({
        label: start % 4 === 0 ? String(start) : '',
        range: `${start}–${start + 1}`,
        min: start,
        max: start + 1,
      });
    }
    bins.push({ label: '24+', range: '24+', min: 24, max: 999 });
    const counts = bins.map(b => leftValues.filter(v => v >= b.min && v <= b.max).length);
    const maxCount = Math.max(1, ...counts);
    const midTick = Math.ceil(maxCount / 2);

    return `<div class="hist-box">
      <div class="hist-title">Points Left on Table Distribution (Lower = Better)</div>
      <div class="hist-wrap">
        <div class="hist-yaxis">
          <span>${maxCount}</span>
          <span>${midTick !== maxCount && midTick > 0 ? midTick : ''}</span>
          <span>0</span>
        </div>
        <div class="hist-bars hist-2pt">
          ${bins.map((b, i) => {
            const pct = Math.round((counts[i] / maxCount) * 100);
            const tip = `${b.range} pts left: ${counts[i]} ${counts[i] === 1 ? 'game' : 'games'}`;
            return `<div class="hist-col" title="${tip}">
              <div class="hist-count">${counts[i] || ''}</div>
              <div class="hist-track"><div class="hist-fill" style="height:${pct}%; background:linear-gradient(180deg, #ff6b81, #be123c);"></div></div>
              <div class="hist-xlabel">${b.label}</div>
            </div>`;
          }).join('')}
        </div>
      </div>
    </div>`;
  };

  const renderLeftOnTableStats = () => {
    const isMoon = activeDataset === 'moon';
    const scopeLabel = `${isMoon ? 'Moon' : 'Standard'} · ${activeLimit === 'all' ? 'All-Time' : `Last ${activeLimit}`}`;
    const badge = m.querySelector('#lot-scope-badge');
    if (badge) badge.textContent = scopeLabel;

    const myGames = getFilteredPersonalGames();
    const analyzed = myGames.map(getGameCeilingAnalysis).filter(Boolean);
    const body = m.querySelector('#lot-stats-body');
    const tbl = m.querySelector('#lot-history-table');

    if (!analyzed.length) {
      body.innerHTML = '<p class="empty-note">Play a game to see your Points Left on Table analytics.</p>';
      tbl.innerHTML = '';
      return;
    }

    const leftArr = analyzed.map(a => a.left);
    const avgLeft = leftArr.reduce((s, v) => s + v, 0) / leftArr.length;
    const perfectCount = leftArr.filter(v => v === 0).length;
    const avgEff = analyzed.reduce((s, a) => s + a.efficiency, 0) / analyzed.length;

    const rowMissCounts = [0, 0, 0, 0];
    for (const a of analyzed) {
      for (const info of a.ceilingData.rowMistakeInfo) {
        if (info.swappedCount > 0) rowMissCounts[info.row - 1]++;
      }
    }
    const maxRowMiss = Math.max(...rowMissCounts);
    const worstRowIdx = maxRowMiss > 0 ? rowMissCounts.indexOf(maxRowMiss) : -1;
    const worstRowText = worstRowIdx >= 0
      ? `Row ${worstRowIdx + 1} (${Math.round((maxRowMiss / analyzed.length) * 100)}% of games)`
      : 'None yet!';

    body.innerHTML = `
      <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:6px; text-align:center; margin:6px 0;">
        <div style="padding:6px; border-radius:8px; background:rgba(0,0,0,.3);">
          <div style="font-size:10px; opacity:.75;">AVG LEFT</div>
          <b style="color:#ff8fa3; font-size:15px;">${avgLeft.toFixed(1)} pts</b>
        </div>
        <div style="padding:6px; border-radius:8px; background:rgba(0,0,0,.3);">
          <div style="font-size:10px; opacity:.75;">EFFICIENCY</div>
          <b style="color:#7ee787; font-size:15px;">${avgEff.toFixed(1)}%</b>
        </div>
        <div style="padding:6px; border-radius:8px; background:rgba(0,0,0,.3);">
          <div style="font-size:10px; opacity:.75;">PERFECT BOARDS</div>
          <b style="color:#fde047; font-size:15px;">${perfectCount}/${analyzed.length}</b>
        </div>
      </div>
      <div style="font-size:12px; padding:6px 8px; border-radius:8px; background:rgba(255,45,85,.12); border:1px solid rgba(255,77,109,.35); margin-bottom:6px;">
        📍 <b>Most Common Mistake Placement:</b> <span style="color:#ff8fa3; font-weight:700;">${worstRowText}</span>
      </div>
      ${renderLeftOnTableHistogram(leftArr)}`;

    tbl.innerHTML = `<table>
      <thead><tr><th>#</th><th>You</th><th>Max</th><th>Left</th><th>Mistake Rows</th><th>Date</th></tr></thead>
      <tbody>${analyzed.map((a, idx) => {
        const g = a.game;
        const rowsMissed = a.ceilingData.rowMistakeInfo.filter(r => r.swappedCount > 0).map(r => `R${r.row}`).join(',') || '—';
        const leftColor = a.left === 0 ? '#7ee787' : (a.left <= 4 ? '#fde047' : '#ff8fa3');
        return `<tr class="clickable-row" data-lot-game="${escapeHTML(g.id)}" title="Tap to inspect optimal vs actual board">
          <td>${idx + 1}</td>
          <td><b>${g.score}</b></td>
          <td>${a.maxScore}</td>
          <td style="color:${leftColor}; font-weight:800;">${a.left === 0 ? '0 ★' : `−${a.left}`}</td>
          <td style="font-size:11px;">${rowsMissed}</td>
          <td>${escapeHTML(g.dateKey)}</td>
        </tr>`;
      }).join('')}</tbody>
    </table>`;

    tbl.querySelectorAll('[data-lot-game]').forEach(tr => tr.onclick = () => {
      const entry = analyzed.find(a => String(a.game.id) === tr.getAttribute('data-lot-game'));
      if (entry) {
        const snap = entry.game.boardSnapshot;
        showOptimalBoardModal(entry.ceilingData, snap.grid, snap.crib, snap.cut, Number(entry.game.score), snap.scores);
      }
    });
  };

  renderPersonalStats();
  renderLeftOnTableStats();

  const renderFriendsSection = () => {
    const groupBox = m.querySelector('#friends-group-stats');
    const pillsBox = m.querySelector('#boards-friend-pills');
    if (!groupBox || !pillsBox) return;
    const friendTags = getMyFriends();
    const circleTags = new Set([profile.tag, ...friendTags]);
    const isMoon = friendsDs === 'moon';

    let pooled = allGames.filter(g => circleTags.has(g.playerTag) && g.isMoonShot === isMoon);
    if (friendsLim !== 'all') pooled = pooled.slice(0, Number(friendsLim));
    const scores = pooled.map(g => g.score);

    if (!scores.length) {
      groupBox.innerHTML = `<p style="font-size:12px; opacity:.8; margin:4px 0;">No ${isMoon ? 'Moon' : 'Standard'} games recorded for your Friends Circle yet.</p>`;
    } else {
      const high = Math.max(...scores);
      const low = Math.min(...scores);
      const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
      groupBox.innerHTML = `<div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:6px; text-align:center; margin:6px 0;">
        <div style="padding:6px; border-radius:8px; background:rgba(0,0,0,.3);">
          <div style="font-size:10px; opacity:.75;">GAMES</div><b>${scores.length}</b>
        </div>
        <div style="padding:6px; border-radius:8px; background:rgba(0,0,0,.3);">
          <div style="font-size:10px; opacity:.75;">AVERAGE</div><b style="color:#f3d27a;">${avg.toFixed(1)}</b>
        </div>
        <div style="padding:6px; border-radius:8px; background:rgba(0,0,0,.3);">
          <div style="font-size:10px; opacity:.75;">HIGH</div><b style="color:#7ee787;">${high}</b>
        </div>
        <div style="padding:6px; border-radius:8px; background:rgba(0,0,0,.3);">
          <div style="font-size:10px; opacity:.75;">LOW</div><b style="color:#ff8b8b;">${low}</b>
        </div>
      </div>`;
    }

    if (!friendTags.length) {
      pillsBox.innerHTML = '<span style="font-size:12px; opacity:.75;">No friends added yet—add friends in the ⚔️ 1v1 Arena or search below.</span>';
    } else {
      pillsBox.innerHTML = friendTags.map(f => `<span class="friend-chip ${selectedOpponent === f ? 'active' : ''}" data-board-friend="${escapeHTML(f)}">⭐ ${escapeHTML(f)} <b data-board-unfriend="${escapeHTML(f)}" title="Unfriend ${escapeHTML(f)}" style="margin-left:4px; padding:0 4px; border-radius:999px; background:rgba(0,0,0,.25); color:#ff8b8b;">✕</b></span>`).join('');
      pillsBox.querySelectorAll('[data-board-unfriend]').forEach(xBtn => xBtn.onclick = async e => {
        e.stopPropagation();
        const fTag = xBtn.getAttribute('data-board-unfriend');
        await toggleFriend(fTag);
        if (selectedOpponent === fTag) {
          selectedOpponent = null;
          opponentGames = [];
          comparison.innerHTML = '';
        }
        renderFriendsSection();
      });
      pillsBox.querySelectorAll('[data-board-friend]').forEach(btn => btn.onclick = async () => {
        const fTag = btn.getAttribute('data-board-friend');
        moonCompare = friendsDs === 'moon';
        const moonChk = m.querySelector('#compare-moon');
        if (moonChk) moonChk.checked = moonCompare;
        search.value = fTag;
        await loadComparison(fTag);
        renderFriendsSection();
        comparison.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }
  };

  m.querySelectorAll('#friends-ds-tabs .tab-pill').forEach(btn => btn.onclick = () => {
    friendsDs = btn.dataset.fds;
    m.querySelectorAll('#friends-ds-tabs .tab-pill').forEach(b => b.classList.toggle('active', b === btn));
    renderFriendsSection();
  });

  m.querySelectorAll('#friends-lim-tabs .tab-pill').forEach(btn => btn.onclick = () => {
    friendsLim = btn.dataset.flim;
    m.querySelectorAll('#friends-lim-tabs .tab-pill').forEach(b => b.classList.toggle('active', b === btn));
    renderFriendsSection();
  });

  renderFriendsSection();

  let sort1v1Mode = 'newest';
  const render1v1HistoryBoxes = () => {
    const boxWrap = m.querySelector('#history-1v1-boxes');
    if (!boxWrap) return;
    const items = allChallenges
      .filter(c => c.status === 'completed' && (c.challenger_tag === profile.tag || c.opponent_tag === profile.tag))
      .map(c => {
        const isChallenger = String(c.challenger_tag).toUpperCase() === profile.tag;
        const rival = isChallenger ? c.opponent_tag : c.challenger_tag;
        const myScores = Array.isArray(isChallenger ? c.challenger_scores : c.opponent_scores)
          ? (isChallenger ? c.challenger_scores : c.opponent_scores)
          : [];
        const theirScores = Array.isArray(isChallenger ? c.opponent_scores : c.challenger_scores)
          ? (isChallenger ? c.opponent_scores : c.challenger_scores)
          : [];
       const isSab = isSabotageMatch(c);
        const isMoon1v1 = Boolean(c.is_moon_battle);
        const myTop3 = isSab ? sumAllHands1v1(myScores) : top3Total1v1(myScores, isMoon1v1);
        const theirTop3 = isSab ? sumAllHands1v1(theirScores) : top3Total1v1(theirScores, isMoon1v1);
        return { c, rival, isSab, isMoon1v1, myTop3, theirTop3, ts: new Date(c.created_at).getTime() || 0 };
      });

    if (sort1v1Mode === 'newest') items.sort((a, b) => b.ts - a.ts);
    else if (sort1v1Mode === 'oldest') items.sort((a, b) => a.ts - b.ts);
    else if (sort1v1Mode === 'highest') items.sort((a, b) => b.myTop3 - a.myTop3);
    else if (sort1v1Mode === 'lowest') items.sort((a, b) => a.myTop3 - b.myTop3);

    boxWrap.innerHTML = items.map(({ c, rival, isSab, isMoon1v1, myTop3, theirTop3 }) => {
      const margin = Number(c.coins_won || 0);
      const won = c.winner_tag === profile.tag;
      const tie = c.winner_tag === 'TIE';
      const outcome = tie ? 'TIE (2🪙 returned)' : (won ? `WON by ${margin} (+${margin}🪙)` : `LOST by ${margin} (−${margin}🪙)`);
      const color = tie ? '#f3d27a' : (won ? '#7ee787' : '#ff8b8b');
      return `<div class="row" style="padding:8px; border:1px solid rgba(255,255,255,.2); border-radius:8px; background:rgba(0,0,0,.28); margin:5px 0; gap:8px;">
        <div style="font-size:12px; flex:1;">
          <b>vs ${escapeHTML(rival)}</b> · ${isSab ? '🔥 Sabotage' : (isMoon1v1 ? '🌙 Moon' : '⚔️ Regular')} · <span style="opacity:.75;">${escapeHTML(c.date_key)}</span><br>
          <span style="color:${color}; font-weight:700;">${outcome}</span>
        </div>
        <div style="text-align:right; font-size:12px; padding:4px 8px; border-radius:6px; background:rgba(243,210,122,.1);">
          <div style="font-size:10px; opacity:.8;">${isSab ? '4-HAND TOTAL' : 'TOP-3 SCORE'}</div>
          <b>You ${myTop3}</b> vs <b>${theirTop3}</b>
        </div>
      </div>`;
}).join('') || '<p class="empty-note">No completed 1v1 matches yet.</p>';
  };

  m.querySelectorAll('#sort-1v1-tabs .tab-pill').forEach(btn => btn.onclick = () => {
    sort1v1Mode = btn.getAttribute('data-s1v1');
    m.querySelectorAll('#sort-1v1-tabs .tab-pill').forEach(b => b.classList.toggle('active', b === btn));
    render1v1HistoryBoxes();
  });
  render1v1HistoryBoxes();

  m.querySelectorAll('[data-view-game]').forEach(elNode => {
    elNode.style.cursor = 'pointer';
    elNode.onclick = async e => {
      e.stopPropagation();
      const gid = elNode.getAttribute('data-view-game');
      let found = allGames.find(g => String(g.id) === String(gid));
      if (!found?.boardSnapshot) {
        const { data } = await supabase.from('games').select('*').eq('id', gid).maybeSingle();
        if (data) found = mapGame(data);
      }
      if (found) viewHand(found);
    };
  });
  m.querySelectorAll('[data-champ]').forEach(button => button.onclick = () => {
    const champion = champions.find(c => String(c.id) === button.dataset.champ);
    if (champion?.board_snapshot) viewHand({ playerTag: champion.player_tag, score: champion.winning_score, boardSnapshot: champion.board_snapshot });
  });

  const search = m.querySelector('#tag-search');
  const searchBtn = m.querySelector('#tag-search-btn');
  const matches = m.querySelector('#compare-matches');
  const comparison = m.querySelector('#comparison-card');
  let selectedOpponent = null;
  let opponentGames = [];
  let moonCompare = false;

 let compareLimit = 'all';

  const loadComparison = async (targetTag, shouldRender = true) => {
    const { data, error } = await supabase.from('games').select('*').eq('player_tag', targetTag).eq('is_moon_shot', moonCompare).order('created_at', { ascending: false });
    logSupabaseError(`load ${moonCompare ? 'Moon' : 'standard'} games for ${targetTag}`, error);
    selectedOpponent = targetTag;
    opponentGames = (data ?? []).map(mapGame);
    if (shouldRender) renderComparison();
  };

  const sliceByLimit = list => compareLimit === 'all' ? list : list.slice(0, Number(compareLimit));

  const summarizeSimple = scores => {
    const clean = scores.map(Number).filter(Number.isFinite);
    if (!clean.length) return { n: 0, mean: null, high: null, low: null };
    const mean = clean.reduce((a, b) => a + b, 0) / clean.length;
    return {
      n: clean.length,
      mean,
      high: Math.max(...clean),
      low: Math.min(...clean),
    };
  };

  const get1v1Summary = (tag, lim) => {
    let list = allChallenges.filter(c => c.status === 'completed' && (c.challenger_tag === tag || c.opponent_tag === tag));
    if (lim === '10') list = list.slice(0, 10);
    const w = list.filter(c => c.winner_tag === tag);
    const l = list.filter(c => c.winner_tag && c.winner_tag !== 'TIE' && c.winner_tag !== tag);
    const net = w.reduce((s, c) => s + Number(c.coins_won || 0), 0) - l.reduce((s, c) => s + Number(c.coins_won || 0), 0);
    return `${w.length}W–${l.length}L (${net >= 0 ? '+' : ''}${net}${COIN})`;
  };

  const getDirectRivalry1v1 = (myTag, oppTag, lim) => {
    let matchesBetween = allChallenges.filter(c =>
      c.status === 'completed' &&
      ((c.challenger_tag === myTag && c.opponent_tag === oppTag) ||
       (c.challenger_tag === oppTag && c.opponent_tag === myTag))
    );
    if (lim === '10') matchesBetween = matchesBetween.slice(0, 10);

    let wins = 0;
    let losses = 0;
    let ties = 0;
    let netCoins = 0;
    let myRawPts = 0;
    let oppRawPts = 0;

    const sumRawHandScores = arr => (Array.isArray(arr) ? arr : []).reduce((sum, item) => {
      const val = typeof item === 'object' && item !== null ? Number(item.score) : Number(item);
      return sum + (Number.isFinite(val) ? val : 0);
    }, 0);

    for (const c of matchesBetween) {
      const iAmChallenger = c.challenger_tag === myTag;
      myRawPts += sumRawHandScores(iAmChallenger ? c.challenger_scores : c.opponent_scores);
      oppRawPts += sumRawHandScores(iAmChallenger ? c.opponent_scores : c.challenger_scores);

      const margin = Number(c.coins_won || 0);
      if (c.winner_tag === 'TIE') {
        ties++;
      } else if (c.winner_tag === myTag) {
        wins++;
        netCoins += margin;
      } else if (c.winner_tag === oppTag) {
        losses++;
        netCoins -= margin;
      }
    }

    return {
      played: matchesBetween.length,
      wins,
      losses,
      ties,
      netCoins,
      myRawPts,
      oppRawPts,
    };
  };

  const renderComparison = () => {
    if (!selectedOpponent) { comparison.innerHTML = ''; return; }
    const myFiltered = sliceByLimit(allGames.filter(g => g.playerTag === profile.tag && g.isMoonShot === moonCompare));
    const theirFiltered = sliceByLimit(opponentGames);
    const mine = summarizeSimple(myFiltered.map(g => g.score));
    const theirs = summarizeSimple(theirFiltered.map(g => g.score));

    const hasBoth = mine.n > 0 && theirs.n > 0;
    const compareHigh = (you, opp) => !hasBoth ? [false, false] : you > opp ? [true, false] : you < opp ? [false, true] : [false, false];
    const compareLow = (you, opp) => !hasBoth ? [false, false] : you < opp ? [true, false] : you > opp ? [false, true] : [false, false];

    const meanLeads = moonCompare ? compareLow(mine.mean, theirs.mean) : compareHigh(mine.mean, theirs.mean);
    const highLeads = moonCompare ? compareLow(mine.high, theirs.high) : compareHigh(mine.high, theirs.high);
    const lowLeads = moonCompare ? compareLow(mine.low, theirs.low) : compareHigh(mine.low, theirs.low);

    const fmtHigh = val => val === null ? '—' : (!moonCompare && val >= 50 ? `${val} <span class="leader-tag">50+</span>` : val);
    const cell = (value, leads) => `<td>${leads ? '<span class="leader-tag">LEADS</span><br>' : ''}${leads ? '<b>' : ''}${value}${leads ? '</b>' : ''}</td>`;
    const row = (label, yVal, oVal, yLeads, oLeads) => `<tr><th>${label}</th>${cell(yVal, yLeads)}${cell(oVal, oLeads)}</tr>`;

    const summarizeEfficiency = gamesList => {
      const items = gamesList.map(getGameCeilingAnalysis).filter(Boolean);
      if (!items.length) return { avgLeft: null, avgEff: null };
      return {
        avgLeft: items.reduce((s, x) => s + x.left, 0) / items.length,
        avgEff: items.reduce((s, x) => s + x.efficiency, 0) / items.length,
      };
    };

    const myEff = summarizeEfficiency(myFiltered);
    const theirEff = summarizeEfficiency(theirFiltered);
    const hasBothEff = myEff.avgLeft !== null && theirEff.avgLeft !== null;
    const leftLeads = !hasBothEff ? [false, false] : compareLow(myEff.avgLeft, theirEff.avgLeft);
    const effLeads = !hasBothEff ? [false, false] : compareHigh(myEff.avgEff, theirEff.avgEff);

    const rows = [
      row('Games Counted', mine.n, theirs.n, false, false),
      row('Average Score', mine.mean !== null ? mine.mean.toFixed(1) : '—', theirs.mean !== null ? theirs.mean.toFixed(1) : '—', meanLeads[0], meanLeads[1]),
      row('Highest Score', fmtHigh(mine.high), fmtHigh(theirs.high), highLeads[0], highLeads[1]),
      row('Lowest Score', mine.low ?? '—', theirs.low ?? '—', lowLeads[0], lowLeads[1]),
      row('Avg Left on Table', myEff.avgLeft !== null ? `${myEff.avgLeft.toFixed(1)} pts` : '—', theirEff.avgLeft !== null ? `${theirEff.avgLeft.toFixed(1)} pts` : '—', leftLeads[0], leftLeads[1]),
      row('Board Efficiency', myEff.avgEff !== null ? `${myEff.avgEff.toFixed(1)}%` : '—', theirEff.avgEff !== null ? `${theirEff.avgEff.toFixed(1)}%` : '—', effLeads[0], effLeads[1]),
    ].join('');

    const scope1v1 = compareLimit === '10' ? 'Last 10' : 'All-Time';
    const rivalry = getDirectRivalry1v1(profile.tag, selectedOpponent, compareLimit);
    const coinColor = rivalry.netCoins > 0 ? '#7ee787' : rivalry.netCoins < 0 ? '#ff8b8b' : '#f3d27a';
    const rivalryHTML = rivalry.played === 0
      ? `<div style="font-size:12px; padding:8px; margin-top:6px; border-radius:8px; border:1px solid rgba(243,210,122,.3); background:rgba(0,0,0,.28); text-align:center; opacity:.85;">
          No completed 1v1 matches directly against <b>${escapeHTML(selectedOpponent)}</b> yet.
        </div>`
      : `<div style="margin-top:8px; padding:8px 10px; border-radius:8px; border:1px solid rgba(243,210,122,.45); background:rgba(0,0,0,.35); font-size:12px;">
          <div class="eyebrow" style="margin-bottom:4px;">DIRECT 1V1 RIVALRY · YOU VS ${escapeHTML(selectedOpponent)} (${scope1v1})</div>
          <div style="display:flex; justify-content:space-between; margin:3px 0;">
            <span>Record (${rivalry.played} ${rivalry.played === 1 ? 'match' : 'matches'}):</span>
            <b>${rivalry.wins}W – ${rivalry.losses}L${rivalry.ties ? ` – ${rivalry.ties}T` : ''}</b>
          </div>
          <div style="display:flex; justify-content:space-between; margin:3px 0;">
            <span>Total Raw Points Scored:</span>
            <b>You ${rivalry.myRawPts} vs ${rivalry.oppRawPts}</b>
          </div>
          <div style="display:flex; justify-content:space-between; margin:3px 0;">
            <span>Net Coins vs ${escapeHTML(selectedOpponent)}:</span>
            <b style="color:${coinColor};">${rivalry.netCoins >= 0 ? '+' : ''}${rivalry.netCoins}${COIN}</b>
          </div>
        </div>`;

    const oppIsFriend = getMyFriends().includes(selectedOpponent);
    comparison.innerHTML = `<div class="head-to-head">
      <div class="head-to-head-title">
        <h3>${moonCompare ? 'Shoot the Moon' : 'Standard Play'} · Head-to-Head</h3>
        <div style="display:flex; gap:6px;">
          <button class="btn small" id="toggle-comp-friend">${oppIsFriend ? '✕ Unfriend' : '+ Friend'}</button>
          <button class="btn small" id="clear-comparison">Clear</button>
        </div>
      </div>
      <div class="pill-tabs sub" id="compare-limit-tabs" style="margin:6px 0 8px;">
        <button class="tab-pill ${compareLimit === 'all' ? 'active' : ''}" data-clim="all">All-Time</button>
        <button class="tab-pill ${compareLimit === '30' ? 'active' : ''}" data-clim="30">Last 30</button>
        <button class="tab-pill ${compareLimit === '10' ? 'active' : ''}" data-clim="10">Last 10</button>
      </div>
      <table class="comparison-table">
        <thead><tr><th>Stat</th><th>You<br>${escapeHTML(profile.tag)}</th><th>Opponent<br>${escapeHTML(selectedOpponent)}</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      ${rivalryHTML}
      <div style="display:flex; justify-content:space-between; font-size:12px; padding:6px 8px; margin-top:6px; border-radius:8px; background:rgba(0,0,0,.3);">
        <span>Overall 1v1 (${scope1v1}): <b>${get1v1Summary(profile.tag, compareLimit)}</b></span>
        <span>Them: <b>${get1v1Summary(selectedOpponent, compareLimit)}</b></span>
      </div>
      <div style="margin-top:8px;">
        <div style="font-size:11px; font-weight:700; color:#f3d27a; margin-bottom:4px;">👁️ ${escapeHTML(selectedOpponent)}'s Recent Hands (Tap to View)</div>
        <div class="history-scroll" style="max-height:140px;">
          <table>
            <thead><tr><th>#</th><th>Score</th><th>Mode</th><th>Date</th></tr></thead>
            <tbody>${theirFiltered.slice(0, 15).map((g, idx) => {
              const hasBoard = Boolean(g.boardSnapshot);
              const mLbl = g.isMoonShot ? 'MOON' : (g.mode === 'daily' ? 'DAILY' : 'FREE');
              return `<tr class="${hasBoard ? 'clickable-row' : ''}" ${hasBoard ? `data-opp-game="${idx}"` : ''}>
                <td>${idx + 1}</td>
                <td><b>${g.score}</b>${hasBoard ? ' 👁️' : ''}</td>
                <td>${mLbl}</td>
                <td>${escapeHTML(g.dateKey)}</td>
              </tr>`;
            }).join('') || '<tr><td colspan="4">No hands in this mode yet</td></tr>'}</tbody>
          </table>
        </div>
      </div>
    </div>`;

    comparison.querySelectorAll('[data-opp-game]').forEach(tr => tr.onclick = () => {
      const g = theirFiltered[Number(tr.getAttribute('data-opp-game'))];
      if (g) viewHand(g);
    });

    comparison.querySelectorAll('#compare-limit-tabs .tab-pill').forEach(btn => btn.onclick = () => {
      compareLimit = btn.dataset.clim;
      renderComparison();
    });

    comparison.querySelector('#toggle-comp-friend').onclick = async () => {
      await toggleFriend(selectedOpponent);
      renderComparison();
      renderFriendsSection();
    };
    comparison.querySelector('#clear-comparison').onclick = () => { selectedOpponent = null; opponentGames = []; comparison.innerHTML = ''; matches.innerHTML = ''; search.value = ''; renderFriendsSection(); };
  };

  const lookupTags = async () => {
    const term = search.value.replace(/\s+/g, '').toUpperCase();
    if (!term) { matches.innerHTML = '<p class="error-text">Enter a Player Tag (e.g. ACE#1) or initials (e.g. ACE).</p>'; return; }
    matches.innerHTML = '<p style="font-size:12px; opacity:.8;">Searching…</p>';

    // Search local cached profiles first + Supabase wildcard match so friends and partial tags always resolve
    const localMatches = profiles.filter(p =>
      p.tag.toUpperCase() === term ||
      p.tag.toUpperCase().startsWith(term) ||
      p.initials.toUpperCase() === term
    );

    const { data, error } = await supabase
      .from('profiles')
      .select('tag, initials, tag_number')
      .ilike('tag', `${term}%`)
      .order('tag_number', { ascending: true })
      .limit(20);
    logSupabaseError('search profiles for comparison', error);

    const mergedMap = new Map();
    [...localMatches, ...(data ?? [])].forEach(p => {
      if (p?.tag) mergedMap.set(String(p.tag).toUpperCase(), p);
    });
    const choices = [...mergedMap.values()];

    if (!choices.length) { matches.innerHTML = '<p>No matching Player Tags found.</p>'; return; }
    if (choices.length === 1 && choices[0].tag.toUpperCase() !== profile.tag) {
      const tag = choices[0].tag.toUpperCase();
      search.value = tag;
      matches.innerHTML = '<p>Loading comparison…</p>';
      await loadComparison(tag);
      matches.innerHTML = '';
      renderFriendsSection();
      return;
    }

    matches.innerHTML = `<div class="tag-options">${choices.map(p => `<button type="button" class="btn small tag-option" data-tag="${escapeHTML(p.tag)}">${escapeHTML(p.tag)}</button>`).join('')}</div>`;
    matches.querySelectorAll('[data-tag]').forEach(button => button.onclick = async () => {
      const tag = button.dataset.tag.toUpperCase();
      if (tag === profile.tag) { matches.innerHTML = '<p>That is your current Player Tag.</p>'; return; }
      search.value = tag;
      matches.innerHTML = '<p>Loading comparison…</p>';
      await loadComparison(tag);
      matches.innerHTML = '';
      renderFriendsSection();
    });
  };
  searchBtn.onclick = lookupTags;
  search.addEventListener('keydown', e => { if (e.key === 'Enter') lookupTags(); });
  m.querySelector('#compare-moon').onchange = async e => {
    moonCompare = e.target.checked;
    if (selectedOpponent) await loadComparison(selectedOpponent);
  };
}

function viewHand(g) {
  if (!g?.boardSnapshot) return;
  const b = typeof g.boardSnapshot === 'string' ? JSON.parse(g.boardSnapshot) : g.boardSnapshot;
  if (!b?.grid || !b?.cut) return;

  const COMBO_META = {
    '15':   { label: '15s',        color: '#f59e0b' },
    pair:   { label: 'Pairs',      color: '#3b82f6' },
    run:    { label: 'Run',        color: '#10b981' },
    drun:   { label: 'Dbl Run',    color: '#a855f7' },
    ddrun:  { label: '2x2 Run',    color: '#f43f5e' },
    flush:  { label: 'Flush',      color: '#06b6d4' },
    nobs:   { label: 'Nobs/Heels', color: '#facc15' },
  };

  // Collect combos per column (0..3 = Hands 1-4, 4 = Crib)
  const colCombos = [0, 1, 2, 3, 4].map(c => {
    const hand = c < 4 ? [0, 1, 2, 3].map(r => b.grid[r * 4 + c]) : b.crib;
    const list = scoreHand(hand, b.cut, c === 4);
    if (c === 4 && b.cut?.r === 11) {
      list.unshift({ pts: 2, label: 'His Heels for 2', idx: [4], kind: 'nobs' });
    }
    return list;
  });

  const usedKinds = new Set();
  colCombos.forEach(list => list.forEach(cb => usedKinds.add(cb.kind)));

  let activeKind = null;
  let activeCol = null;
  let showColors = true;
  let replayToken = 0;

  const m = modal(`<h3>${escapeHTML(g.playerTag)} · ${Number(g.score)} pts</h3>
    <div class="tray cut" style="margin:auto"><div class="lbl">CUT CARD</div><div class="slot" id="vh-cut">${cardHTML(b.cut)}</div></div>
    <div id="vh-legend" style="display:flex; flex-wrap:wrap; gap:5px; justify-content:center; margin:8px 0 4px;"></div>
    <div class="grid" id="vh-grid" style="margin-top:6px"></div>
    <div class="scores" id="vh-scores" style="margin-top:6px"></div>
    <div id="vh-breakdown" style="font-size:11px; opacity:.85; text-align:center; margin-top:6px; min-height:16px;"></div>`);
  m.classList.add('hand-viewer-overlay');

  const runScoreReplay = async () => {
    const token = ++replayToken;
    activeKind = null;
    activeCol = null;

    const legendBox = m.querySelector('#vh-legend');
    const gridEl = m.querySelector('#vh-grid');
    const scoresBox = m.querySelector('#vh-scores');
    const bd = m.querySelector('#vh-breakdown');

    legendBox.innerHTML = `<button type="button" id="vh-stop-replay" style="font-size:11px; font-weight:700; padding:3px 10px; border-radius:999px; cursor:pointer; border:1px solid #f43f5e; background:rgba(244,63,94,.2); color:#fda4af;">⏹ Stop Replay</button>`;
    legendBox.querySelector('#vh-stop-replay').onclick = () => {
      replayToken++;
      document.querySelectorAll('.badge').forEach(el => el.remove());
      renderView();
    };

    // Reset grid (hide crib cards for dramatic flip) & zero out column scores
    let cells = '';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const card = b.grid[r * 4 + c];
        cells += `<div class="cell" data-r="${r}" data-c="${c}">${card ? cardHTML(card) : ''}</div>`;
      }
      const cribCard = b.crib[r];
      cells += `<div class="cell crib" data-r="${r}" data-c="4">${cribCard ? cardHTML(cribCard, true) : ''}</div>`;
    }
    gridEl.innerHTML = cells;

    const liveScores = [0, 0, 0, 0, 0];
    scoresBox.innerHTML = liveScores.map((s, i) => {
      const lbl = ['Hand 1', 'Hand 2', 'Hand 3', 'Hand 4', 'Crib'][i];
      return `<div class="sc">${lbl}<b id="vh-sc-${i}">0</b></div>`;
    }).join('');
    bd.textContent = 'Replaying hand scoring…';

    const flashReplayCombo = async (col, combo) => {
      const nodes = combo.idx
        .map(i => i === 4 ? m.querySelector('#vh-cut .card') : gridEl.querySelector(`.cell[data-r="${i}"][data-c="${col}"] .card`))
        .filter(Boolean);
      if (!nodes.length) nodes.push(m.querySelector('#vh-cut .card'));
      const hlClass = settings.comboColors ? (COMBO_HL_CLASS[combo.kind] || 'hl') : 'hl';
      nodes.forEach(n => n?.classList.add(hlClass));

      liveScores[col] += combo.pts;
      const runningTotal = liveScores.reduce((a, x) => a + x, 0);
      const scEl = scoresBox.querySelector(`#vh-sc-${col}`);
      if (scEl) {
        scEl.textContent = liveScores[col];
        scEl.classList.remove('pulse');
        void scEl.offsetWidth;
        scEl.classList.add('pulse');
      }
      bd.textContent = `${['Hand 1', 'Hand 2', 'Hand 3', 'Hand 4', 'Crib'][col]}: ${combo.label} (+${combo.pts})`;

      const first = nodes.find(Boolean);
      let badge = null;
      if (first) {
        const box = first.getBoundingClientRect();
        badge = el(`<div class="badge" style="left:${box.left + box.width / 2}px;top:${box.top}px">+${combo.pts} · Total ${runningTotal}<small>${escapeHTML(combo.label)}</small></div>`);
        document.body.appendChild(badge);
      }

      await sleep(settings.speed);
      badge?.remove();
      nodes.forEach(n => n?.classList.remove(hlClass));
    };

    for (let c = 0; c < 5; c++) {
      if (token !== replayToken || !document.body.contains(m)) return;

      // Dramatic Crib Flip before Crib combos
      if (c === 4) {
        await sleep(0.5);
        for (let r = 0; r < 4; r++) {
          if (token !== replayToken || !document.body.contains(m)) return;
          const cribCell = gridEl.querySelector(`.cell[data-r="${r}"][data-c="4"]`);
          if (cribCell && b.crib[r]) {
            cribCell.innerHTML = cardHTML(b.crib[r], false);
            cribCell.querySelector('.card')?.classList.add('crib-flip');
            if (settings.sfx) { snap.currentTime = 0; snap.play().catch(() => {}); }
            await sleep(Math.max(0.42, settings.speed * 0.85));
          }
        }
        await sleep(0.25);
      }

      for (const combo of colCombos[c]) {
        if (token !== replayToken || !document.body.contains(m)) return;
        await flashReplayCombo(c, combo);
      }
    }

    if (token === replayToken && document.body.contains(m)) {
      await sleep(0.35);
      renderView();
    }
  };

  const renderView = () => {
    const cellKinds = {};
    const cutKinds = new Set();

    colCombos.forEach((list, c) => {
      if (activeCol !== null && activeCol !== c) return;
      list.forEach(cb => {
        if (activeKind !== null && cb.kind !== activeKind) return;
        cb.idx.forEach(i => {
          if (i === 4) cutKinds.add(cb.kind);
          else (cellKinds[`${i}-${c}`] ??= new Set()).add(cb.kind);
        });
      });
    });

    const buildRingStyle = kindsSet => {
      if (!showColors || !kindsSet || !kindsSet.size) return '';
      const colors = [...kindsSet].map(k => COMBO_META[k]?.color).filter(Boolean);
      const shadows = colors.map((col, idx) =>
        idx === 0
          ? `0 0 0 2.5px ${col}, 0 0 12px ${col}`
          : `inset 0 0 0 ${2.5 * idx}px ${col}`
      );
      return `style="box-shadow:${shadows.join(', ')}; z-index:2;"`;
    };

    let cells = '';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const card = b.grid[r * 4 + c];
        const rings = buildRingStyle(cellKinds[`${r}-${c}`]);
        const dimmed = showColors && (activeKind !== null || activeCol !== null) && !cellKinds[`${r}-${c}`]?.size ? 'opacity:.42;' : '';
        cells += `<div class="cell" style="${dimmed}">${card ? cardHTML(card).replace('<div class="card ', `<div ${rings} class="card `) : ''}</div>`;
      }
      const cribCard = b.crib[r];
      const cribRings = buildRingStyle(cellKinds[`${r}-4`]);
      const cribDim = showColors && (activeKind !== null || activeCol !== null) && !cellKinds[`${r}-4`]?.size ? 'opacity:.42;' : '';
      cells += `<div class="cell crib" style="${cribDim}">${cribCard ? cardHTML(cribCard).replace('<div class="card ', `<div ${cribRings} class="card `) : ''}</div>`;
    }
    m.querySelector('#vh-grid').innerHTML = cells;

    const cutSlot = m.querySelector('#vh-cut');
    cutSlot.innerHTML = cardHTML(b.cut);
    const cutCardEl = cutSlot.querySelector('.card');
    if (cutCardEl && showColors && cutKinds.size) {
      const cutCol = cutKinds.size === 1 ? COMBO_META[[...cutKinds][0]]?.color : '#facc15';
      cutCardEl.style.boxShadow = `0 0 0 2.5px ${cutCol}, 0 0 14px ${cutCol}`;
    }

    const legendBox = m.querySelector('#vh-legend');
    const pills = [...usedKinds].map(k => {
      const meta = COMBO_META[k];
      if (!meta) return '';
      const isSel = activeKind === k;
      return `<button type="button" data-vh-kind="${k}" style="font-size:11px; font-weight:700; padding:3px 8px; border-radius:999px; cursor:pointer; border:1.5px solid ${meta.color}; background:${isSel ? meta.color : 'rgba(0,0,0,.35)'}; color:${isSel ? '#111827' : '#f8fafc'}; box-shadow:0 0 8px ${meta.color}55;">● ${meta.label}</button>`;
    }).join('');

    legendBox.innerHTML = `
      <button type="button" id="vh-replay-btn" style="font-size:11px; font-weight:700; padding:3px 9px; border-radius:999px; cursor:pointer; border:1px solid #34d399; background:rgba(16,185,129,.18); color:#6ee7b7;">
        ▶ Replay
      </button>
      <button type="button" id="vh-toggle-colors" style="font-size:11px; font-weight:700; padding:3px 8px; border-radius:999px; cursor:pointer; border:1px solid rgba(243,210,122,.6); background:rgba(243,210,122,.15); color:#f3d27a;">
        ${showColors ? '🎨 Colors: ON' : '🎨 Colors: OFF'}
      </button>
      ${showColors ? pills : ''}`;

    legendBox.querySelector('#vh-replay-btn').onclick = runScoreReplay;
    legendBox.querySelector('#vh-toggle-colors').onclick = () => {
      showColors = !showColors;
      if (!showColors) { activeKind = null; activeCol = null; }
      renderView();
    };
    legendBox.querySelectorAll('[data-vh-kind]').forEach(btn => btn.onclick = () => {
      const k = btn.getAttribute('data-vh-kind');
      activeKind = activeKind === k ? null : k;
      renderView();
    });

    const scoresBox = m.querySelector('#vh-scores');
    scoresBox.innerHTML = b.scores.map((s, i) => {
      const lbl = ['Hand 1', 'Hand 2', 'Hand 3', 'Hand 4', 'Crib'][i];
      const isSel = activeCol === i;
      return `<div class="sc" data-vh-col="${i}" style="cursor:pointer; ${isSel ? 'outline:2px solid #facc15; background:rgba(250,204,21,.18);' : ''}" title="Tap to inspect ${lbl}">${lbl}<b>${Number(s)}</b></div>`;
    }).join('');

    scoresBox.querySelectorAll('[data-vh-col]').forEach(box => box.onclick = () => {
      const c = Number(box.getAttribute('data-vh-col'));
      activeCol = activeCol === c ? null : c;
      renderView();
    });

    const bd = m.querySelector('#vh-breakdown');
    if (activeCol !== null) {
      const name = ['Hand 1', 'Hand 2', 'Hand 3', 'Hand 4', 'Crib'][activeCol];
      const items = colCombos[activeCol].map(cb => `${cb.label} (+${cb.pts})`);
      bd.textContent = items.length ? `${name}: ${items.join(' · ')}` : `${name}: 0 pts`;
    } else {
      bd.textContent = 'Tip: Tap ▶ Replay to animate, or tap any pill/column to isolate combos.';
    }
  };

  renderView();
}

function ensureMusicPlaying() {
  if (!settings.music || !music.paused) return;
  music.play().then(() => {
    window.removeEventListener('pointerdown', ensureMusicPlaying);
    window.removeEventListener('keydown', ensureMusicPlaying);
  }).catch(() => {});
}

window.addEventListener('pointerdown', ensureMusicPlaying);
window.addEventListener('keydown', ensureMusicPlaying);

async function boot() {
  if (!deviceId) {
    deviceId = makeDeviceId();
    localStorage.setItem('cotd_device_id', deviceId);
  }
  await findProfileForDevice();
  await refreshCloudData();
  await settlePastDailyPots();
  await refreshCloudData();
  if (!profile) {
    game = null;
    save('cotd_game', null);
  } else if (game?.playerTag && game.playerTag !== profile.tag) {
    game = null;
    save('cotd_game', null);
  }
  render();
  if (profile) {
    hydrateCeilingStoreInBackground(allGames.filter(g => g.playerTag === profile.tag));
  }
  if (game?.cut && !game.done) revealCut();
  if (game?.done && !game.recordSaved) { game.finishing = false; finishGame(); }
  setInterval(refreshLivePot, 30000);
}

boot();