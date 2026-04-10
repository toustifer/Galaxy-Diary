type TimelineReplayProps = {
  entryCount: number;
};

export function TimelineReplay({ entryCount }: TimelineReplayProps) {
  return (
    <div className="timeline-replay" data-testid="timeline-replay">
      <p className="timeline-replay__label">
        时间线（{entryCount} 条记忆）已准备好回放。
      </p>
      <div className="timeline-replay__actions">
        <button type="button">回放旅程</button>
        <button type="button">高亮最新</button>
      </div>
    </div>
  );
}
