import React from 'react';
import type {
  ChapterDefinition,
  Stage3DDefinition,
  StageClearRecord,
} from '../game/types';

export interface StageSelectProps {
  chapters: readonly ChapterDefinition[];
  stages: readonly Stage3DDefinition[];
  progress: Record<string, StageClearRecord>;
  unlockAll: boolean;
  onToggleUnlockAll: () => void;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  onSelectStage: (stageId: string) => void;
}

export const StageSelect: React.FC<StageSelectProps> = ({
  chapters,
  stages,
  progress,
  unlockAll,
  onToggleUnlockAll,
  audioEnabled,
  onToggleAudio,
  onSelectStage,
}) => {
  const isUnlocked = (index: number): boolean => {
    if (unlockAll || index === 0) return true;
    const prevStage = stages[index - 1];
    return Boolean(prevStage && progress[prevStage.id]?.cleared);
  };

  const totalCleared = stages.filter((s) => progress[s.id]?.cleared).length;
  const totalStars = stages.reduce((sum, s) => sum + (progress[s.id]?.bestStars ?? 0), 0);

  return (
    <div className="select-screen">
      <div className="select-bg-grid" aria-hidden="true" />
      <div className="select-container">
        <header className="select-hero">
          <div>
            <p className="hero-kicker">VECTOR LAB · 3D LINEAR ALGEBRA PUZZLE</p>
            <h1>VECTOR LAB</h1>
            <p className="hero-desc">
              ベクトルや行列の数式操作で3D空間の足場・ギミックを操り、ゴールを目指す近未来パズルアクション。
              キャラクター操作（WASD / Space）と数学パネルを組み合わせて攻略しましょう。
            </p>
          </div>

          <div className="hero-controls">
            <div className="progress-summary mono">
              <span>CLEAR: {totalCleared} / {stages.length}</span>
              <span className="star-total">★ {totalStars} / {stages.length * 3}</span>
            </div>
            <div className="hero-btns">
              <button
                type="button"
                id="btn-unlock-all"
                className={unlockAll ? 'btn-chip active' : 'btn-chip'}
                onClick={onToggleUnlockAll}
              >
                {unlockAll ? '全ステージ解放中' : '全ステージ解放'}
              </button>
              <button
                type="button"
                id="select-audio-btn"
                className={audioEnabled ? 'btn-chip active' : 'btn-chip'}
                onClick={onToggleAudio}
              >
                {audioEnabled ? 'SFX ON' : 'SFX OFF'}
              </button>
            </div>
          </div>
        </header>

        <main className="chapters-stack">
          {chapters.map((chapter) => {
            const chapterStages = stages.filter((s) => s.chapterId === chapter.id);
            return (
              <section
                key={chapter.id}
                className={`chapter-section ${chapter.comingSoon ? 'coming-soon' : ''}`}
              >
                <div className="chapter-head">
                  <div>
                    <div className="chapter-title-row">
                      <span className="chapter-num mono">CHAPTER 0{chapter.number}</span>
                      <h2>{chapter.title}</h2>
                      {chapter.comingSoon && <span className="soon-badge">COMING SOON</span>}
                    </div>
                    <p className="chapter-sub">{chapter.subtitle}</p>
                  </div>
                  <div className="topic-chips">
                    {chapter.topics.map((t) => (
                      <span key={t} className="topic-chip">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>

                {!chapter.comingSoon && (
                  <div className="stage-card-grid">
                    {chapterStages.map((stage) => {
                      const globalIdx = stages.findIndex((s) => s.id === stage.id);
                      const unlocked = isUnlocked(globalIdx);
                      const rec = progress[stage.id];
                      const stars = rec?.bestStars ?? 0;

                      return (
                        <article
                          key={stage.id}
                          className={`stage-card-3d ${unlocked ? '' : 'locked'} ${
                            rec?.cleared ? 'cleared' : ''
                          }`}
                        >
                          <div className="sc-top">
                            <span className="sc-code mono">STAGE {stage.code}</span>
                            <span className={`diff-tag diff-${stage.difficulty}`}>
                              {stage.difficulty}
                            </span>
                          </div>

                          <h3>{stage.title}</h3>
                          <p className="sc-sub">{stage.subtitle}</p>
                          <p className="sc-topic">{stage.mathTopic}</p>

                          <div className="sc-footer">
                            <div className="star-row" aria-label={`獲得星 ${stars} / 3`}>
                              {[1, 2, 3].map((n) => (
                                <span key={n} className={n <= stars ? 'star on' : 'star'}>
                                  ★
                                </span>
                              ))}
                            </div>

                            {unlocked ? (
                              <button
                                type="button"
                                id={`play-${stage.id}`}
                                className="btn-stage-play"
                                onClick={() => onSelectStage(stage.id)}
                              >
                                {rec?.cleared ? '再挑戦 →' : 'プレイ →'}
                              </button>
                            ) : (
                              <span className="lock-label mono">LOCKED</span>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </main>
      </div>
    </div>
  );
};
