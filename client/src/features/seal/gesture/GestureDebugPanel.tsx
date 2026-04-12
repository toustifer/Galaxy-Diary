import type { GestureTelemetry } from "./gestureEngine";
import type { TutorialEventType } from "../../../tutorial/tutorialEngine";

type TutorialLogLike = {
  stepId: string;
  event: TutorialEventType;
  at: number;
};

type GestureDebugPanelProps = {
  telemetry: GestureTelemetry | null;
  logs: TutorialLogLike[];
  onClose: () => void;
};

const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17]
];

const VIEW_W = 280;
const VIEW_H = 180;

function formatTelemetryState(state: GestureTelemetry["state"]): string {
  if (state === "tracking") return "跟踪中";
  if (state === "pinch-detected") return "检测到捏合";
  if (state === "no-hand") return "未检测到手";
  return "回退模式";
}

function formatTelemetryPose(pose?: GestureTelemetry["pose"]): string {
  if (pose === "pinch") return "捏合";
  if (pose === "thumbs-up") return "竖起拇指";
  if (pose === "open-palm") return "张开手掌";
  if (pose === "v-sign") return "V 手势";
  if (pose === "pointing") return "单指指向";
  return "未知";
}

export function GestureDebugPanel({ telemetry, logs, onClose }: GestureDebugPanelProps) {
  const lastUpdatedAt = telemetry?.at ? new Date(telemetry.at) : null;
  const lastUpdatedLabel = lastUpdatedAt ? lastUpdatedAt.toLocaleTimeString() : "无";
  return (
    <aside className="gesture-debug" data-testid="gesture-debug-panel">
      <div className="gesture-debug__header">
        <h3>手势调试面板</h3>
        <button type="button" onClick={onClose}>关闭</button>
      </div>

      <div className="gesture-debug__metrics">
        <p>来源：{telemetry?.source === "mediapipe" ? "MediaPipe" : telemetry ? "回退" : "未启动"}</p>
        <p>状态：{telemetry ? formatTelemetryState(telemetry.state) : "无数据"}</p>
        <p>姿态：{telemetry ? formatTelemetryPose(telemetry.pose) : "无数据"}</p>
        <p>最近更新：{lastUpdatedLabel}</p>
        <p>捏合距离：{typeof telemetry?.pinchDistance === "number" ? telemetry.pinchDistance.toFixed(4) : "-"}</p>
        <p>详情：{telemetry?.detail ?? "—"}</p>
      </div>

      <div className="gesture-debug__skeleton">
        <svg width={VIEW_W} height={VIEW_H} role="img" aria-label="手部骨架调试图">
          <rect x="0" y="0" width={VIEW_W} height={VIEW_H} rx="12" fill="rgba(2, 6, 23, 0.55)" />
          {telemetry?.landmarks && telemetry.landmarks.length > 0 && (
            <>
              {HAND_CONNECTIONS.map(([a, b], idx) => {
                const pa = telemetry.landmarks?.[a];
                const pb = telemetry.landmarks?.[b];
                if (!pa || !pb) return null;
                return (
                  <line
                    key={`line-${idx}`}
                    x1={(1 - pa.x) * VIEW_W}
                    y1={pa.y * VIEW_H}
                    x2={(1 - pb.x) * VIEW_W}
                    y2={pb.y * VIEW_H}
                    stroke="rgba(125, 211, 252, 0.9)"
                    strokeWidth="2"
                  />
                );
              })}
              {telemetry.landmarks.map((point, idx) => (
                <circle
                  key={`point-${idx}`}
                  cx={(1 - point.x) * VIEW_W}
                  cy={point.y * VIEW_H}
                  r={idx === 4 || idx === 8 ? 4.5 : 3}
                  fill={idx === 4 || idx === 8 ? "#f59e0b" : "#e2e8f0"}
                />
              ))}
            </>
          )}
          {(!telemetry?.landmarks || telemetry.landmarks.length === 0) && (
            <text x="18" y="95" fill="#94a3b8" fontSize="14">尚未捕获到手部关键点</text>
          )}
        </svg>
      </div>

      <div className="gesture-debug__events">
        <h4>教程事件</h4>
        <ul>
          {logs.length === 0 && <li>暂无事件</li>}
          {logs.map((log, index) => (
            <li key={`${log.at}-${index}`}>
              {new Date(log.at).toLocaleTimeString()} | {log.stepId} | {log.event}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
