import { boxFromCenterSize, vec3 } from '../math/linalg3d';
import type { ChapterDefinition, Stage3DDefinition } from './types';

export const CHAPTERS: readonly ChapterDefinition[] = [
  {
    id: 'ch1-vectors',
    number: 1,
    title: '第1章：ベクトル',
    subtitle: '3D座標・成分表示・加法・スカラー倍・一次結合',
    topics: ['成分 (X, Y, Z)', 'ベクトルの大きさ ‖v‖', '3Dジャンプ', '合成 k₁v₁ + k₂v₂', '一次結合'],
  },
  {
    id: 'ch2-matrices',
    number: 2,
    title: '第2章：行列と線形変換',
    subtitle: '回転・拡大縮小・鏡映・行列の積・逆行列',
    topics: ['回転行列 R(θ)', '拡大縮小 diag(sₓ, s_z)', '鏡映変換', '行列の積 M₂M₁', '逆行列 M⁻¹'],
  },
  {
    id: 'ch3-basis',
    number: 3,
    title: '第3章：座標と基底',
    subtitle: '線形独立・基底変換・回転座標系（今後追加予定）',
    topics: ['座標系', '基底変換', '線形独立'],
    comingSoon: true,
  },
  {
    id: 'ch4-systems',
    number: 4,
    title: '第4章：連立一次方程式',
    subtitle: 'ガウスの消去法・行列式・エネルギー配分（今後追加予定）',
    topics: ['連立方程式 Ax = b', '行列式 det(A)', '逆行列解法'],
    comingSoon: true,
  },
  {
    id: 'ch5-eigen',
    number: 5,
    title: '第5章：固有値・固有ベクトル',
    subtitle: '固有空間・方向維持ギミック・対角化（今後追加予定）',
    topics: ['Av = λv', '固有空間', '対角化'],
    comingSoon: true,
  },
];

export const STAGES_3D: readonly Stage3DDefinition[] = [
  /* ===================== CHAPTER 1: VECTORS ===================== */
  {
    id: 'ch1-s1',
    chapterId: 'ch1-vectors',
    code: '1-1',
    difficulty: '入門',
    title: 'はじめてのベクトル移動',
    subtitle: 'X成分を入力して谷を越えよう',
    objectiveBanner:
      '緑のゴール光柱 (3, 0, 0) へ到達しよう！ 右パネルで X を増やし、青い矢印がゴールに重なったら「ベクトル実行」を押してください。',
    mathTopic: 'ベクトルの成分表示 (X, Y, Z) と大きさ ‖v‖',
    allowedModes: ['vector'],
    defaultMode: 'vector',
    startPos: vec3(-2, 0, 0),
    goalPos: vec3(3, 0, 0),
    defaultVec1: vec3(2, 0, 0),
    tiles: [
      { id: 'start', kind: 'start', center: vec3(-2, 0, 0), sizeX: 2.4, sizeZ: 2.6, neonColor: '#00E5FF' },
      { id: 'goal', kind: 'goal', center: vec3(3, 0, 0), sizeX: 2.4, sizeZ: 2.6, neonColor: '#10B981' },
    ],
    obstacles: [],
    energyBudget: 12,
    stars: {
      threeStars: { maxOps: 1, maxEnergy: 5.5, maxTimeSec: 60 },
      twoStars: { maxOps: 2, maxEnergy: 8.0 },
    },
    hints: [
      '現在位置は P = (-2, 0, 0)、ゴールは G = (3, 0, 0) です。',
      '必要な移動ベクトルは G - P = (3 - (-2), 0, 0) = (5, 0, 0) です。',
      '右パネルで X = 5, Y = 0, Z = 0 にして「ベクトル実行」を押すと、一直線にゴールへ到達できます。',
    ],
  },
  {
    id: 'ch1-s2',
    chapterId: 'ch1-vectors',
    code: '1-2',
    difficulty: '基礎',
    title: '高低差と3Dジャンプ',
    subtitle: '水平(X)と高さ(Y)を組み合わせて高台へ登る',
    objectiveBanner:
      '赤いレーザー壁を越えて高台 (1, 2, 2) へ登り、奥のゴール (1, 2, -2) を目指そう！',
    mathTopic: '3次元ベクトル移動 (ΔX, ΔY, ΔZ) と空間距離',
    allowedModes: ['vector'],
    defaultMode: 'vector',
    startPos: vec3(-3, 0, 2),
    goalPos: vec3(1, 2, -2),
    defaultVec1: vec3(4, 0, 0),
    tiles: [
      { id: 'start', kind: 'start', center: vec3(-3, 0, 2), sizeX: 2.4, sizeZ: 2.4, neonColor: '#00E5FF' },
      { id: 'high-mid', kind: 'floating', center: vec3(1, 2, 2), sizeX: 2.4, sizeZ: 2.4, neonColor: '#3B82F6' },
      { id: 'bridge', kind: 'normal', center: vec3(1, 2, 0), sizeX: 1.5, sizeZ: 2.0, neonColor: '#60A5FA' },
      { id: 'goal', kind: 'goal', center: vec3(1, 2, -2), sizeX: 2.4, sizeZ: 2.4, neonColor: '#10B981' },
    ],
    obstacles: [
      {
        id: 'wall-low',
        box: boxFromCenterSize(vec3(-0.9, 0.75, 1.5), 0.5, 1.5, 4.2),
        color: '#FF4D4F',
        label: '低層バリア',
      },
    ],
    energyBudget: 14,
    stars: {
      threeStars: { maxOps: 1, maxEnergy: 6.2, maxTimeSec: 75 },
      twoStars: { maxOps: 2, maxEnergy: 9.5 },
    },
    hints: [
      'Y = 0 のまま X = 4 を入力すると低層バリアに衝突します。Y 成分（高さ）を加えて飛び越えましょう。',
      '高台の座標は (1, 2, 2) です。現在地 (-3, 0, 2) から v = (4, 2, 0) で登ったあと、WASDで橋を渡ってゴールへ行けます。',
      '応用：現在地 (-3, 0, 2) から直接 v = (4, 2, -4) を入力すると1手でゴールへ到達できます！',
    ],
  },
  {
    id: 'ch1-s3',
    chapterId: 'ch1-vectors',
    code: '1-3',
    difficulty: '標準',
    title: '障害物と迂回ルート',
    subtitle: '中央の壁を避けて2通りのルートから最適解を探す',
    objectiveBanner:
      '中央の赤い壁は通り抜けられません。左右どちらかの浮遊島を経由してゴール (3, 0, -2) へ到達しよう！',
    mathTopic: '経路ごとのベクトルノルム ‖v₁‖ + ‖v₂‖ の比較',
    allowedModes: ['vector', 'vector-combo'],
    defaultMode: 'vector',
    startPos: vec3(-3, 0, 2),
    goalPos: vec3(3, 0, -2),
    defaultVec1: vec3(6, 0, -4),
    tiles: [
      { id: 'start', kind: 'start', center: vec3(-3, 0, 2), sizeX: 2.4, sizeZ: 2.4, neonColor: '#00E5FF' },
      { id: 'flank-left', kind: 'floating', center: vec3(-3, 0, -2), sizeX: 2.2, sizeZ: 2.2, neonColor: '#A855F7' },
      { id: 'flank-right', kind: 'floating', center: vec3(2, 1, 2), sizeX: 2.2, sizeZ: 2.2, neonColor: '#F59E0B' },
      { id: 'goal', kind: 'goal', center: vec3(3, 0, -2), sizeX: 2.4, sizeZ: 2.4, neonColor: '#10B981' },
    ],
    obstacles: [
      {
        id: 'center-wall',
        box: boxFromCenterSize(vec3(0, 1.9, 0), 1.2, 3.8, 3.2),
        color: '#FF4D4F',
        label: '中央遮蔽ウォール',
      },
    ],
    energyBudget: 16,
    stars: {
      threeStars: { maxOps: 2, maxEnergy: 9.6, maxTimeSec: 90 },
      twoStars: { maxOps: 2, maxEnergy: 11.0 },
    },
    hints: [
      '左奥の紫の島 (-3, 0, -2) を経由するルートと、右手前の橙の島 (2, 1, 2) を経由するルートの2通りがあります。',
      '左ルートは v₁ = (0, 0, -4) → v₂ = (6, 0, 0) で消費エネルギー 10.0 E（星2）。',
      '右のショートカット島 (2, 1, 2) へ v₁ = (5, 1, 0)、そこから v₂ = (1, -1, -4) を使うと合計約 9.34 E で星3を獲得できます！',
    ],
  },
  {
    id: 'ch1-s4',
    chapterId: 'ch1-vectors',
    code: '1-4',
    difficulty: '応用',
    title: 'ベクトル合成とパワーキューブ',
    subtitle: '2つのベクトルを合成してキューブをスイッチへ送り込む',
    objectiveBanner:
      '操作対象を「パワーキューブ」に切り替え、合成ベクトル k₁v₁ + k₂v₂ でキューブを橙のスイッチ (3, 0, -2) へ運んでゴール扉を解放しよう！',
    mathTopic: 'ベクトルの加法・スカラー倍（k₁v₁ + k₂v₂）',
    allowedModes: ['vector-combo', 'vector'],
    defaultMode: 'vector-combo',
    startPos: vec3(-3, 0, 0),
    goalPos: vec3(0, 0, 3.5),
    defaultVec1: vec3(1, 0, 0),
    defaultVec2: vec3(0, 0, -1),
    tiles: [
      { id: 'start', kind: 'start', center: vec3(-3, 0, 0), sizeX: 2.4, sizeZ: 2.4, neonColor: '#00E5FF' },
      { id: 'terminal-pad', kind: 'normal', center: vec3(-1.1, 0, 0), sizeX: 1.8, sizeZ: 2.4, neonColor: '#38BDF8' },
      { id: 'cube-deck', kind: 'normal', center: vec3(1.5, 0, -1.0), sizeX: 5.0, sizeZ: 4.4, neonColor: '#818CF8' },
      { id: 'goal-bridge', kind: 'normal', center: vec3(0, 0, 2.0), sizeX: 2.0, sizeZ: 2.2, neonColor: '#34D399' },
      { id: 'goal', kind: 'goal', center: vec3(0, 0, 3.5), sizeX: 2.4, sizeZ: 2.2, neonColor: '#10B981' },
    ],
    obstacles: [
      {
        id: 'laser-door',
        box: boxFromCenterSize(vec3(0, 1.5, 1.6), 2.3, 3.0, 0.35),
        color: '#FF5A36',
        label: 'ロックされたエネルギー扉',
        unlockBySwitchId: 'sw-cube-1',
      },
    ],
    pushCube: {
      id: 'power-cube',
      startPos: vec3(0, 0, 0),
      targetSwitchId: 'sw-cube-1',
      switchPos: vec3(3, 0, -2),
      label: 'パワーキューブ',
    },
    terminals: [
      {
        id: 'term-cube',
        pos: vec3(-1.3, 0, 0.8),
        label: 'キューブ送信端末 [E]',
        targetMode: 'vector-combo',
        targetEntity: 'cube',
      },
    ],
    energyBudget: 14,
    stars: {
      threeStars: { maxOps: 1, maxEnergy: 4.5, maxTimeSec: 90 },
      twoStars: { maxOps: 3, maxEnergy: 9.0 },
    },
    hints: [
      '端末に近づいて [E] キーを押すか、右パネル上部の「操作対象：パワーキューブ」を選択してください。',
      'キューブの現在位置は (0, 0, 0)、橙のスイッチは (3, 0, -2) です。合成結果 w = (3, 0, -2) を作りましょう。',
      'v₁ = (1, 0, 0) に k₁ = 3、v₂ = (0, 0, -1) に k₂ = 2 を設定すると 3v₁ + 2v₂ = (3, 0, -2) で扉が開きます。あとは WASD でゴールへ歩いてクリア！',
    ],
  },
  {
    id: 'ch1-s5',
    chapterId: 'ch1-vectors',
    code: '1-5',
    difficulty: '挑戦',
    title: '浮遊回廊と一次結合',
    subtitle: '2つの基底ベクトル a, b の一次結合で高層ゴールを狙う',
    objectiveBanner:
      '与えられた2本のベクトル a = (2, 1, -1), b = (2, 0, 1) の一次結合 c₁a + c₂b を使って頂上のゴール (3, 2, -1) へ到達しよう！',
    mathTopic: '一次結合 c₁a + c₂b と生成空間（Span）',
    allowedModes: ['vector-combo', 'vector'],
    defaultMode: 'vector-combo',
    startPos: vec3(-3, 0, 0),
    goalPos: vec3(3, 2, -1),
    defaultVec1: vec3(2, 1, -1),
    defaultVec2: vec3(2, 0, 1),
    basisComboVectors: {
      a: vec3(2, 1, -1),
      b: vec3(2, 0, 1),
      labelA: 'a',
      labelB: 'b',
    },
    tiles: [
      { id: 'start', kind: 'start', center: vec3(-3, 0, 0), sizeX: 2.4, sizeZ: 2.4, neonColor: '#00E5FF' },
      { id: 'island-a', kind: 'floating', center: vec3(-1, 1, -1), sizeX: 2.2, sizeZ: 2.2, neonColor: '#38BDF8' },
      {
        id: 'island-blink',
        kind: 'disappearing',
        center: vec3(-1, 0, 1.2),
        sizeX: 2.0,
        sizeZ: 2.0,
        neonColor: '#A855F7',
        blinkPeriod: 4.5,
        blinkOnDuration: 3.1,
      },
      {
        id: 'island-move',
        kind: 'moving',
        center: vec3(1.2, 1, 0.8),
        sizeX: 2.0,
        sizeZ: 2.0,
        neonColor: '#F59E0B',
        moveAmplitude: vec3(0, 0, 0.8),
        moveSpeed: 1.5,
      },
      { id: 'goal', kind: 'goal', center: vec3(3, 2, -1), sizeX: 2.6, sizeZ: 2.6, neonColor: '#10B981' },
    ],
    obstacles: [
      {
        id: 'mid-pillar',
        box: boxFromCenterSize(vec3(-0.8, 1.5, 0.8), 0.7, 3.0, 1.8),
        color: '#FF4D4F',
        label: '干渉ピラー',
      },
    ],
    energyBudget: 14,
    stars: {
      threeStars: { maxOps: 1, maxEnergy: 6.8, maxTimeSec: 90 },
      twoStars: { maxOps: 2, maxEnergy: 8.5 },
    },
    hints: [
      '現在地 P = (-3, 0, 0)、ゴール G = (3, 2, -1) なので、合計移動量は Δ = (6, 2, -1) です。',
      '2ステップで行く場合：まず c₁ = 1, c₂ = 0 で島 (-1, 1, -1) へ移動し、次に c₁ = 1, c₂ = 1 で (3, 2, -1) へ着地できます。',
      '1ステップ星3解法：c₁ = 2, c₂ = 1 とすると 2(2, 1, -1) + 1(2, 0, 1) = (6, 2, -1) で一気にゴールへ到達します！',
    ],
  },

  /* ===================== CHAPTER 2: MATRICES ===================== */
  {
    id: 'ch2-s1',
    chapterId: 'ch2-matrices',
    code: '2-1',
    difficulty: '入門',
    title: '回転行列の架け橋',
    subtitle: '2×2 回転行列で浮遊ブリッジの向きを90°変えよう',
    objectiveBanner:
      '中央の紫ブリッジが縦向きで渡れません！ 右パネルの行列変換で90°回転 R(90°) を適用して橋を架け、WASDでゴール (4, 0, 0) へ渡ろう！',
    mathTopic: '2次元回転行列 R(θ) と線形変換 p\' = M·p',
    allowedModes: ['matrix', 'vector'],
    defaultMode: 'matrix',
    startPos: vec3(-4, 0, 0),
    goalPos: vec3(4, 0, 0),
    defaultVec1: vec3(2, 0, 0),
    tiles: [
      { id: 'start', kind: 'start', center: vec3(-4, 0, 0), sizeX: 2.4, sizeZ: 2.4, neonColor: '#00E5FF' },
      { id: 'matrix-bridge', kind: 'matrix', center: vec3(0, 0, 0), sizeX: 1.6, sizeZ: 6.0, neonColor: '#A855F7' },
      { id: 'goal', kind: 'goal', center: vec3(4, 0, 0), sizeX: 2.4, sizeZ: 2.4, neonColor: '#10B981' },
    ],
    obstacles: [],
    terminals: [
      {
        id: 'term-rot',
        pos: vec3(-3.3, 0, 0.8),
        label: '空間変換端末 [E]',
        targetMode: 'matrix',
        targetEntity: 'matrix',
      },
    ],
    energyBudget: 10,
    stars: {
      threeStars: { maxOps: 1, maxEnergy: 2.5, maxTimeSec: 60 },
      twoStars: { maxOps: 2, maxEnergy: 5.0 },
    },
    hints: [
      '中央の紫ブリッジは Z 軸方向（縦向き）に伸びています。原点 (0, 0, 0) を中心に 90° 回転させると X 軸方向へ繋がります。',
      '右パネルの行列プリセット「90°回転 R(90°)」を押して半透明のワイヤーフレーム予測を確認してください。',
      '「行列変換を実行」を押して橋が横に繋がったら、WASDキーでそのままゴール (4, 0, 0) まで歩いて渡れます！',
    ],
  },
  {
    id: 'ch2-s2',
    chapterId: 'ch2-matrices',
    code: '2-2',
    difficulty: '基礎',
    title: '拡大・鏡映と行列の積',
    subtitle: '拡大行列と鏡映行列を組み合わせて2つの谷を渡ろう',
    objectiveBanner:
      '短い紫ブリッジを「X拡大 2×」で伸ばして中央の島へ渡り、次に「鏡映（左右反転）」で右側へ移してゴール (4, 0, 0) へ到達しよう！',
    mathTopic: '拡大行列・鏡映行列・行列の合成積 M₂M₁ と逆行列 M⁻¹',
    allowedModes: ['matrix', 'vector'],
    defaultMode: 'matrix',
    startPos: vec3(-4, 0, 0),
    goalPos: vec3(4, 0, 0),
    defaultVec1: vec3(2, 0, 0),
    tiles: [
      { id: 'start', kind: 'start', center: vec3(-4, 0, 0), sizeX: 2.2, sizeZ: 2.4, neonColor: '#00E5FF' },
      { id: 'hub', kind: 'floating', center: vec3(0, 0, 0), sizeX: 2.2, sizeZ: 2.4, neonColor: '#3B82F6' },
      { id: 'matrix-seg', kind: 'matrix', center: vec3(-1, 0, 0), sizeX: 1.0, sizeZ: 1.6, neonColor: '#A855F7' },
      { id: 'goal', kind: 'goal', center: vec3(4, 0, 0), sizeX: 2.2, sizeZ: 2.4, neonColor: '#10B981' },
    ],
    obstacles: [],
    terminals: [
      {
        id: 'term-scale',
        pos: vec3(-3.3, 0, 0.8),
        label: '変換制御端末 [E]',
        targetMode: 'matrix',
        targetEntity: 'matrix',
      },
    ],
    energyBudget: 12,
    stars: {
      threeStars: { maxOps: 2, maxEnergy: 4.5, maxTimeSec: 90 },
      twoStars: { maxOps: 3, maxEnergy: 7.0 },
    },
    hints: [
      '紫の足場は初期状態で x ∈ [-1.5, -0.5] にあります。X方向に2倍の拡大行列 [[2, 0], [0, 1]] を掛けると x ∈ [-3, -1] へ伸びて左の谷が繋がります。',
      '左の谷を WASD で渡って中央の島 (0, 0, 0) に乗りましょう。',
      '中央の島に着いたら、鏡映行列 [[-1, 0], [0, 1]] を掛けて合成行列 M = [[-2, 0], [0, 1]] にすると右の谷 x ∈ [1, 3] に橋が移り、ゴールへ渡れます！',
    ],
  },
];

export function getStageById(id: string): Stage3DDefinition | undefined {
  return STAGES_3D.find((s) => s.id === id);
}

export function getNextStage(currentId: string): Stage3DDefinition | null {
  const idx = STAGES_3D.findIndex((s) => s.id === currentId);
  if (idx < 0 || idx + 1 >= STAGES_3D.length) return null;
  return STAGES_3D[idx + 1];
}
