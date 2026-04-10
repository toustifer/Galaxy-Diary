import { useEffect, useMemo, useState } from "react";
import type { MemoryEntry } from "../../domain/memoryEntry";
import { mapEntriesToStars } from "./layout";
import { TimelineReplay } from "./TimelineReplay";

type GalaxyViewProps = {
  entries: MemoryEntry[];
  onEntrySelect?: (entry: MemoryEntry) => void;
  onCreateFirstDiary?: () => void;
  onArmGesture?: () => void;
  showOnboarding?: boolean;
  gestureStatus?: string;
};

const emotionLabelMap: Record<string, string> = {
  "tired-but-warm": "疲惫但温暖",
  warm: "温暖",
  calm: "平静",
  reflective: "反思",
  mixed: "复杂"
};

export function GalaxyView({
  entries,
  onEntrySelect,
  onCreateFirstDiary,
  onArmGesture,
  showOnboarding = false,
  gestureStatus = "在同一页面里独立测试手势识别与日记输入。"
}: GalaxyViewProps) {
  const stars = useMemo(() => mapEntriesToStars(entries), [entries]);
  const [activeId, setActiveId] = useState<string | null>(stars[0]?.id ?? null);

  useEffect(() => {
    if (!activeId && stars.length) {
      setActiveId(stars[0].id);
    }
    if (activeId && !stars.some((star) => star.id === activeId)) {
      setActiveId(stars[0]?.id ?? null);
    }
  }, [stars, activeId]);

  const activeStar = stars.find((star) => star.id === activeId) ?? null;

  const handleStarClick = (id: string) => {
    const selected = stars.find((star) => star.id === id);
    if (!selected) return;
    setActiveId(id);
    onEntrySelect?.(entries.find((entry) => entry.id === id) ?? entries[0]!);
  };

  return (
    <section data-testid="screen-galaxy" className="galaxy-view">
      {showOnboarding && (
        <div className="galaxy-view__onboarding" data-testid="gesture-onboarding">
          <h3>创建你的第一篇日记</h3>
          <p>{gestureStatus}</p>
          {(onArmGesture || onCreateFirstDiary) && (
            <div className="galaxy-view__onboarding-actions">
              {onArmGesture && (
                <button type="button" onClick={() => onArmGesture()}>
                  启用摄像头手势
                </button>
              )}
              {onCreateFirstDiary && (
                <button type="button" onClick={() => onCreateFirstDiary()}>
                  先用文本创建
                </button>
              )}
            </div>
          )}
        </div>
      )}
      <div className="galaxy-view__canvas">
        <svg
          width="760"
          height="360"
          role="img"
          aria-label="记忆银河"
          className="galaxy-view__svg"
        >
          <defs>
            <radialGradient id="galaxyGlow" cx="50%" cy="50%" r="80%">
              <stop offset="0%" stopColor="#f2a65a" stopOpacity="0.3" />
              <stop offset="70%" stopColor="#030712" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="100%" height="100%" fill="url(#galaxyGlow)" />
          {stars.map((star) => (
            <circle
              key={star.id}
              data-testid={`star-${star.id}`}
              cx={star.x}
              cy={star.y}
              r={activeId === star.id ? 10 : 7}
              fill={star.color}
              opacity={activeId === star.id ? 1 : 0.8}
              role="button"
              tabIndex={0}
              onClick={() => handleStarClick(star.id)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  handleStarClick(star.id);
                }
              }}
            />
          ))}
        </svg>
        <div className="galaxy-view__detail">
          {activeStar ? (
            <>
              <h3>{activeStar.title}</h3>
              <p className="galaxy-view__emotion">
                情绪：<span>{emotionLabelMap[activeStar.emotion] ?? activeStar.emotion}</span>
              </p>
              <p className="galaxy-view__future">{activeStar.futureMessage}</p>
              <p className="galaxy-view__reopen">
                预计开启：{new Date(activeStar.reopenAt).toLocaleString()}
              </p>
            </>
          ) : (
            <p className="galaxy-view__empty">封存第一条记忆后，这里会点亮第一颗星。</p>
          )}
        </div>
      </div>
      <TimelineReplay entryCount={stars.length} />
    </section>
  );
}
