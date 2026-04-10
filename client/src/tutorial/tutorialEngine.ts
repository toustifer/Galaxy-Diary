import { useCallback, useMemo, useState } from "react";

export type TutorialEventType =
  | "gesture_arm_requested"
  | "type_path_selected"
  | "gesture_detected"
  | "voice_started"
  | "record_submitted"
  | "reopen_selected"
  | "memory_sealed";

export type TutorialStatus = "running" | "paused" | "completed";

type TutorialStep = {
  id: string;
  title: string;
  message: string;
  accepts: TutorialEventType[];
};

type TutorialLog = {
  stepId: string;
  event: TutorialEventType;
  at: number;
};

const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: "arm-gesture",
    title: "第1步：开启教程",
    message: "点击“启用摄像头手势”，并允许摄像头权限。",
    accepts: ["gesture_arm_requested", "type_path_selected"]
  },
  {
    id: "pinch-detect",
    title: "第2步：完成手势",
    message: "对着摄像头做“拇指+食指捏合”动作，系统会带你进入录音页。",
    accepts: ["gesture_detected", "type_path_selected"]
  },
  {
    id: "submit-memory",
    title: "第3步：记录今天",
    message: "点击“开始语音对话”或直接输入内容，然后点击“继续”。",
    accepts: ["record_submitted"]
  },
  {
    id: "select-reopen",
    title: "第4步：设置开启时间",
    message: "请选择记忆开启时间，比如“30天后开启”。",
    accepts: ["reopen_selected"]
  },
  {
    id: "seal-entry",
    title: "第5步：封存记忆",
    message: "点击“立即封存”或使用手势完成封存。",
    accepts: ["memory_sealed"]
  }
];

export function useTutorialEngine() {
  const [status, setStatus] = useState<TutorialStatus>("running");
  const [stepIndex, setStepIndex] = useState(0);
  const [logs, setLogs] = useState<TutorialLog[]>([]);

  const currentStep = TUTORIAL_STEPS[Math.min(stepIndex, TUTORIAL_STEPS.length - 1)];
  const isCompleted = status === "completed";
  const isRunning = status === "running";

  const pushLog = useCallback((event: TutorialEventType) => {
    const activeStep = TUTORIAL_STEPS[Math.min(stepIndex, TUTORIAL_STEPS.length - 1)];
    setLogs((prev) => [...prev, { stepId: activeStep.id, event, at: Date.now() }]);
  }, [stepIndex]);

  const advance = useCallback(() => {
    setStepIndex((prev) => {
      const next = prev + 1;
      if (next >= TUTORIAL_STEPS.length) {
        setStatus("completed");
        return TUTORIAL_STEPS.length - 1;
      }
      return next;
    });
  }, []);

  const onEvent = useCallback((event: TutorialEventType) => {
    if (!isRunning) return;
    pushLog(event);

    const step = TUTORIAL_STEPS[stepIndex];
    if (!step) return;

    if (step.id === "arm-gesture" && event === "type_path_selected") {
      setStepIndex(2);
      return;
    }

    if (step.id === "pinch-detect" && event === "type_path_selected") {
      setStepIndex(2);
      return;
    }

    if (step.accepts.includes(event)) {
      advance();
    }
  }, [advance, isRunning, pushLog, stepIndex]);

  const restart = useCallback(() => {
    setStatus("running");
    setStepIndex(0);
    setLogs([]);
  }, []);

  const pause = useCallback(() => {
    setStatus("paused");
  }, []);

  const resume = useCallback(() => {
    if (isCompleted) return;
    setStatus("running");
  }, [isCompleted]);

  const latestLogs = useMemo(() => logs.slice(-8), [logs]);
  const currentMessage = useMemo(() => {
    if (currentStep.id !== "submit-memory") {
      return currentStep.message;
    }

    const hasVoiceStarted = logs.some(
      (log) => log.stepId === "submit-memory" && log.event === "voice_started"
    );

    if (hasVoiceStarted) {
      return "语音已启动，记录一句话后点击“继续”进入封存页。";
    }

    return currentStep.message;
  }, [currentStep, logs]);

  return useMemo(
    () => ({
      status,
      currentStep,
      currentMessage,
      stepIndex,
      totalSteps: TUTORIAL_STEPS.length,
      isCompleted,
      isRunning,
      logs: latestLogs,
      onEvent,
      restart,
      pause,
      resume
    }),
    [
      status,
      currentStep,
      currentMessage,
      stepIndex,
      isCompleted,
      isRunning,
      latestLogs,
      onEvent,
      restart,
      pause,
      resume
    ]
  );
}
