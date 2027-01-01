// ゲームの数字は、すべてここにまとめる。長さはm、時間は秒（本物の時間）、角度は度。
export const C = {
  // 時間の流れ。1で本物の速さ。URLに ?speed=0.33 のように付けると、ゆっくりにもできる
  timeScale: 1,

  // 顔に寄るカメラ。構える前と、結果の前
  introTime: 1.6,      // 触れれば、すぐに引く
  outroTime: 2.0,      // 触れれば、すぐに結果を出す

  // 落ちる
  gravity: 9.81,
  platform: 10,        // 台の高さ
  jumpMax: 0.5,        // いちばん強く踏み切った時に跳び上がる高さ
  jumpMin: 0.12,       // いちばん弱い時
  pushTime: 0.22,      // 踏み切って足が離れるまで。この間に丸まると高さを失う
  forwardSpeed: 1.1,   // 前へ進む速さ（m/秒）

  // 回る
  lean: 8,             // 足が離れた時の前への傾き
  spin: 148,           // 伸びた時の回る速さ（度/秒）。跳んだあとは変わらない勢い
  tuckRatio: 3.5,      // 丸まると、伸びた時の何倍で回るか
  poseTime: 0.12,      // 伸びた形と丸まった形が入れ替わる時間
  hipShare: 0.38,      // 腰を曲げた角度のうち、上体が前へ倒れる分。残りは脚が動く（見た目だけ。結果の角度には入らない）
  shortTuck: 0.08,     // これより短い長押しは、もう一度丸まれる

  // 傾きを直す（回る勢いは変えず、体の反りで向きだけ動かす）
  steerMax: 12,        // 直せる角度の限り
  steerSpeed: 60,      // 直る速さ（度/秒）
  steerDrag: 45,       // 画面の幅いっぱいに動かした時の角度

  // 入水
  angleOK: 5,          // しぶきが消える、角度のずれの限り
  handIdeal: 0.06,     // 水に着く何秒前に手を合わせるのが一番か
  handOK: 0.06,        // その前後の許される幅
  handWorst: 4,        // 手のずれの上限（たたかなかった時の値）。handOKの何倍か

  // しぶきの高さ（cm）
  cleanBase: 1, cleanGain: 1.5,          // 消えた時：1〜4cm
  splashBase: 8, splashGain: 12, splashPower: 1.35, splashMax: 320,
  wetLine: 100,        // これ以上で「前の列のお客様が、ぬれました」

  // 演出
  cheerDelay: 0.5,     // しぶきが消えてから歓声までの時間（画面の時間）

  // 逆立ち
  armJumpMin: 0.03, armJumpMax: 0.12,    // 腕で押して上がる高さ
  armPush: 0.34,       // 倒れながら押す時間
  armLean: 14,         // 手が離れた時の傾き
  armSway: 5,          // 揺れの大きさ（度）。画面を下へ引いたまま待つと収まる
};

// 技。code=競技の番号、dd=10mの難しさ（World Aquatics 競技規則 2026年2月版 付則の表）、turn=回る角度、spin=伸びた時の回る速さ（度/秒）
// face=-1は後ろ向きに立つ。straight=丸まらない。arm=逆立ちから
export const DIVES = [
  { id: 1, code: '101A', dd: 1.6, turn: 180, spin: 96.5, face: 1, straight: true },
  { id: 2, code: '103C', dd: 1.5, turn: 540, spin: C.spin, face: 1 },
  { id: 3, code: '105C', dd: 2.1, turn: 900, spin: 214, face: 1 },
  { id: 4, code: '205C', dd: 2.7, turn: 900, spin: 214, face: -1 },
  { id: 5, code: '107C', dd: 2.7, turn: 1260, spin: 284, face: 1 },
  { id: 6, code: '614C', dd: 2.1, turn: 900, spin: 200, face: 1, arm: true },
  { id: 7, code: '103C', dd: 1.5, turn: 540, spin: C.spin, face: 1, pair: true },
];
