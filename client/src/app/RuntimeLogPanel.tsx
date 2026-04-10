export type RuntimeLogEntry = {
  id: string;
  at: number;
  source: string;
  level: "info" | "warn" | "error";
  message: string;
  detail?: string;
};

type RuntimeLogPanelProps = {
  logs: RuntimeLogEntry[];
  onClose: () => void;
  onClear: () => void;
};

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString();
}

export function RuntimeLogPanel({ logs, onClose, onClear }: RuntimeLogPanelProps) {
  return (
    <aside className="runtime-log-panel" data-testid="runtime-log-panel">
      <div className="runtime-log-panel__header">
        <h3>运行日志</h3>
        <div className="runtime-log-panel__actions">
          <button type="button" onClick={onClear}>清空</button>
          <button type="button" onClick={onClose}>关闭</button>
        </div>
      </div>
      <div className="runtime-log-panel__meta">
        <span>条目数：{logs.length}</span>
      </div>
      <ul className="runtime-log-panel__list">
        {logs.length === 0 && <li className="runtime-log-panel__empty">暂无日志</li>}
        {logs.map((log) => (
          <li key={log.id} className={`runtime-log-panel__item runtime-log-panel__item--${log.level}`}>
            <p>
              {formatTime(log.at)} | {log.source} | {log.level.toUpperCase()}
            </p>
            <p>{log.message}</p>
            {log.detail ? <p className="runtime-log-panel__detail">{log.detail}</p> : null}
          </li>
        ))}
      </ul>
    </aside>
  );
}
