import { useState } from "react";
import { ReopenSelector } from "./ReopenSelector";
import { plusDaysIso } from "./reopenTime";
import { SealGesture } from "./SealGesture";

type RefineSealViewProps = {
  transcript: string;
  onSealed: (payload: { reopenAt: string; sealedByGesture: boolean }) => void;
  onReopenSelected?: (reopenAt: string) => void;
};

export function RefineSealView({
  transcript,
  onSealed,
  onReopenSelected
}: RefineSealViewProps) {
  const [reopenAt, setReopenAt] = useState(() => plusDaysIso(new Date(), 30));

  const handleReopenChange = (nextReopenAt: string) => {
    setReopenAt(nextReopenAt);
    onReopenSelected?.(nextReopenAt);
  };

  return (
    <div className="refine-view" data-testid="refine-view">
      <div className="refine-view__summary">
        <p className="refine-view__label">已捕获内容</p>
        <blockquote>{transcript || "暂无内容。"}</blockquote>
      </div>

      <div className="refine-view__selector">
        <p className="refine-view__label">记忆开启时间</p>
        <ReopenSelector now={new Date()} onChange={handleReopenChange} />
        <p className="refine-view__hint">
          当前开启时间：{new Date(reopenAt).toLocaleString()}
        </p>
      </div>

      <div className="refine-view__actions">
        <SealGesture
          reopenAt={reopenAt}
          onSeal={(sealedByGesture) => onSealed({ reopenAt, sealedByGesture })}
        />
      </div>
    </div>
  );
}
