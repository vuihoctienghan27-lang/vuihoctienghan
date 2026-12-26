// Một phiên thi đấu: tạo phòng, vào phòng, theo dõi trận. Diễn biến trong trận do script cũ lo:
// duel-tug.js (kéo co), duel-ninja.js (ninja), duel-bot.js (phòng giả trong bộ nhớ khi đấu với máy).
import { db, fieldValue, userDoc } from '../shared/firebase.js';
import { shuffle } from '../shared/shuffle.js';
import { resultHtml } from './result.js';
import { cleanCode, newCode, openRooms, opponentOf, quizQuestions, rewardOf, toPool } from './logic.js';

const HEARTBEAT_MS = 12 * 1000;
const EXP_RETRY_MS = 25 * 1000; // firestore.rules chỉ cho cộng EXP 20 giây một lần

const rooms = () => db().collection('duels');
const now = () => fieldValue().serverTimestamp();
const alertBox = (icon, titleText, text) => window.Swal.fire({ icon, titleText, text });
const failed = (e) => alertBox('error', 'Lỗi', e.message);
const setUrl = (query) => history.replaceState(null, '', window.location.pathname + query);

// show({ screen, room }): báo cho giao diện. Phải vẽ xong ngay, vì trò chơi đo kích thước khung liền sau đó.
export function createSession({ me, name, show }) {
  const myName = name.slice(0, 60);
  const myKey = `s_${me.uid}`;
  let room = null;
  let roomRef = null;
  let stopRoom = null;
  let heartbeat = null;
  let engine = null; // trò đang chạy: window.DuelTug | window.DuelNinja
  let over = false; // trận đã có kết quả
  let fresh = false; // vào từ lúc phòng còn chờ (không phải tải lại trang giữa trận)

  // ---------- Câu hỏi ----------
  async function buildQuestions({ game, mode, source }) {
    let pool = toPool(window.VOCAB_DATA || []);
    if (source === 'mine') {
      const snap = await userDoc(me.uid).collection('vocabulary').get();
      const mine = toPool(snap.docs.map((d) => d.data()));
      if (mine.length >= 8) pool = mine;
      else await alertBox('info', 'Chưa đủ từ', 'Sổ từ vựng của bạn cần ít nhất 8 từ có nghĩa. Tạm dùng bộ TOPIK II nhé!');
    }
    return game === 'ninja' ? window.DuelNinja.buildQuestions(pool, mode, shuffle) : quizQuestions(pool);
  }

  // ---------- Tạo phòng, vào phòng ----------
  // Bấm đúp, tải lại trang, mở trận ở tab khác… để lại phòng chờ không có ai → huỷ trước khi mở phòng mới
  async function cancelOldRooms() {
    try {
      const snap = await rooms().where('hostId', '==', me.uid).where('status', '==', 'waiting').get();
      await Promise.all(snap.docs.map((d) => d.ref.update({ status: 'cancelled' }).catch(() => {})));
    } catch (e) { console.warn('[Duel] Không huỷ được phòng cũ:', e); }
  }

  // Trả về mã phòng, hoặc null nếu không tạo được
  async function createRoom(setup, open = false) {
    try {
      await cancelOldRooms();
      const questions = await buildQuestions(setup);
      for (let tries = 0; tries < 5; tries++) {
        const code = newCode();
        if ((await rooms().doc(code).get()).exists) continue;
        await rooms().doc(code).set({
          hostId: me.uid, hostName: myName, guestId: null, guestName: '',
          status: 'waiting', open, questions, createdAt: now(), game: setup.game,
          ...(setup.game === 'ninja' && { ninjaMode: setup.mode }),
          [myKey]: { score: 0, done: false },
        });
        enter(rooms().doc(code), `?room=${code}`);
        return code;
      }
      alertBox('error', 'Lỗi', 'Không tạo được phòng, thử lại nhé.');
    } catch (e) { failed(e); }
    return null;
  }

  // Dùng transaction để hai người không cùng vào một chỗ. quiet: đang ghép ngẫu nhiên, hụt thì thử phòng khác
  async function joinRoom(text, quiet = false) {
    const code = cleanCode(text);
    if (!code) { alertBox('warning', 'Mã không hợp lệ', 'Mã phòng gồm 6 ký tự.'); return false; }
    const ref = rooms().doc(code);
    try {
      const result = await db().runTransaction(async (tx) => {
        const doc = await tx.get(ref);
        if (!doc.exists) return 'missing';
        const r = doc.data();
        if (r.hostId === me.uid || r.guestId === me.uid) return 'mine';
        if (r.status !== 'waiting' || r.guestId) return 'full';
        tx.update(ref, { guestId: me.uid, guestName: myName, status: 'playing', startAt: now(), [myKey]: { score: 0, done: false } });
        return 'joined';
      });
      if (result === 'joined' || result === 'mine') { enter(ref, `?room=${code}`, result === 'joined'); return true; }
      if (!quiet) {
        if (result === 'missing') alertBox('info', 'Không tìm thấy phòng', 'Kiểm tra lại mã phòng nhé.');
        else alertBox('info', 'Phòng đã đủ người', 'Trận đấu này đã bắt đầu.');
      }
    } catch (e) { if (!quiet) failed(e); }
    return false;
  }

  // Vào phòng đang chờ, không có thì mở phòng để người khác vào
  async function quickMatch(setup) {
    try {
      const snap = await rooms().where('status', '==', 'waiting').limit(20).get();
      const found = openRooms(snap.docs.map((d) => ({ ...d.data(), id: d.id })), me.uid, setup.game);
      for (const r of found) if (await joinRoom(r.id, true)) return;
      await createRoom(setup, true);
    } catch (e) { failed(e); }
  }

  async function playBot(setup, level) {
    try {
      const questions = await buildQuestions(setup);
      const bot = window.DuelBot.createRoom({ me, myName, game: setup.game, ninjaMode: setup.mode, questions, level });
      enter(bot.ref, '', true);
      window.DuelBot.attach(bot);
    } catch (e) { failed(e); }
  }

  // ---------- Trong phòng ----------
  function reset() {
    stopRoom?.();
    clearInterval(heartbeat);
    for (const part of [window.DuelTug, window.DuelNinja, window.DuelBot]) part.stop();
    room = roomRef = stopRoom = heartbeat = engine = null;
    over = fresh = false;
  }

  function enter(ref, query, justJoined = false) {
    reset();
    roomRef = ref;
    fresh = justJoined;
    setUrl(query);
    stopRoom = ref.onSnapshot((doc) => {
      if (!doc.exists) { leave('Phòng đã bị huỷ.'); return; }
      room = { ...doc.data(), id: doc.id };
      update();
    }, failed);
  }

  function update() {
    if (room.status === 'cancelled') {
      if (room.hostId !== me.uid) leave('Chủ phòng đã huỷ trận.');
      else leave('Phòng chờ này đã được huỷ vì bạn vừa mở trận khác (ở tab hoặc thiết bị khác cùng tài khoản).');
      return;
    }
    const waiting = room.status === 'waiting';
    beat(waiting && room.open && room.hostId === me.uid);
    if (waiting) { fresh = true; show({ screen: 'waiting', room }); return; }
    if (over) return;
    if (engine) { engine.update(room); return; }
    if (room.game === 'ninja' && room.status === 'finished') { over = true; window.DuelNinja.showFinished(context('duNinja')); return; }
    if (room.game !== 'ninja' && room.game !== 'tug') { leave('Trận này thuộc trò chơi cũ, không còn mở được.'); return; }
    const id = room.game === 'ninja' ? 'duNinja' : 'duTug';
    engine = room.game === 'ninja' ? window.DuelNinja : window.DuelTug;
    show({ screen: id, room });
    engine.start(context(id));
  }

  // Báo "chủ phòng còn đây" để người ghép ngẫu nhiên không vào phòng bỏ trống
  function beat(on) {
    if (!on) { clearInterval(heartbeat); heartbeat = null; return; }
    if (heartbeat) return;
    const ref = roomRef;
    const send = () => ref.update({ [`${myKey}.hb`]: now() }).catch(() => {});
    send();
    heartbeat = setInterval(send, HEARTBEAT_MS);
  }

  // Những thứ duel-tug.js và duel-ninja.js cần từ trang
  function context(containerId) {
    const c = {
      room, roomRef, me, myName, db, fresh,
      FV: fieldValue,
      esc: (s) => String(s ?? '').replace(/[&<>"']/g, (x) => `&#${x.charCodeAt(0)};`),
      tile: window.UIIcons.tile,
      ic: window.UIIcons.svg,
      show: (screen) => show({ screen, room }),
      myKey: () => myKey,
      opId: () => room && opponentOf(room, me.uid).uid,
      opName: () => (room ? opponentOf(room, me.uid).name : 'Đối thủ'),
      container: document.getElementById(containerId),
      giveReward,
      resultHtml,
      onDone: () => { over = true; },
    };
    c.serverOffset = () => window.DuelNinja.serverOffset(c);
    return c;
  }

  // Mỗi trận nhận EXP một lần. Đấu với máy không tính vào số trận, số thắng
  function giveReward(outcome) {
    const key = `duel_reward_${room.id}_${me.uid}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, '1');
    } catch { /* trình duyệt chặn bộ nhớ: vẫn thưởng */ }
    const bot = room.bot && window.DuelBot.LEVELS[room.bot];
    const exp = rewardOf(outcome, bot?.exp);
    const { increment } = fieldValue();
    const save = () => userDoc(me.uid).set({
      bonusEXP: increment(exp), bonusEXPAt: now(),
      ...(!bot && { duelPlayed: increment(1), duelWins: increment(outcome === 'win' ? 1 : 0) }),
    }, { merge: true }).then(() => {
      const box = document.getElementById('duReward'); // nằm trong bảng kết quả do script trò chơi vẽ
      if (box) box.textContent = `+${exp} EXP`;
      window.Badges?.check?.();
    });
    save().catch(() => setTimeout(() => save().catch((e) => console.warn('[Duel] Không cộng được EXP:', e)), EXP_RETRY_MS));
  }

  // ---------- Rời phòng, đấu lại ----------
  function leave(message) {
    const abandoned = room?.status === 'waiting' && room.hostId === me.uid ? roomRef : null;
    reset(); // ngừng theo dõi trước khi huỷ, kẻo tự nhận tin "phòng đã bị huỷ"
    abandoned?.update({ status: 'cancelled' }).catch(() => {});
    setUrl('');
    show({ screen: 'lobby', room: null });
    if (message) alertBox('info', 'Thông báo', message);
  }

  const notify = (uid, code, message) => db().collection('notifications').add({
    userId: uid, type: 'duel', fromUserId: me.uid, fromUserName: myName, message: `${message} Mã phòng: ${code}`,
    link: `duel.html?room=${code}`, read: false, createdAt: now(),
  });

  // Mở phòng mới cùng trò rồi mời đối thủ cũ
  async function rematch(setup) {
    if (room.bot) { await playBot(setup, room.bot); return; }
    const { uid } = opponentOf(room, me.uid);
    const code = await createRoom(setup);
    if (code && uid) notify(uid, code, 'muốn thách đấu lại!').catch(() => {});
  }

  return {
    createRoom, joinRoom, quickMatch, playBot, rematch,
    currentRoom: () => room,
    invite: (uid) => notify(uid, room.id, 'mời bạn thi đấu từ vựng 1-1!'),
    toLobby: () => leave(),
    close: reset,
  };
}
