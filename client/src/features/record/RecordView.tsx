import { useEffect, useRef, useState } from "react";

type SpeechRecognitionResultLike = {
  isFinal?: boolean;
  length: number;
  item: (index: number) => { transcript: string };
  [index: number]: { transcript: string };
};

type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: SpeechRecognitionResultLike[];
};

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type VoiceSessionState = "idle" | "starting" | "listening" | "stopping" | "ended" | "error";

export type VoiceDiagnosticsSnapshot = {
  speechSupported: boolean;
  listeningLabel: string;
  sessionState: VoiceSessionState;
  recognitionLanguage: string;
  micPermission: "granted" | "denied" | "prompt" | "unknown";
  micVizStatus: string;
  audioLevelPercent: number;
  recognizedChunks: number;
  resultReceptionStatus: "none" | "waiting" | "received";
  resultWaitSeconds: number;
  resultWaitHint: string;
  lastChunk: string;
  lastVoiceError: string;
  lastVoiceEndReason: string;
  lastVoiceEventAt: number | null;
  speechTestMessage: string;
  voiceStatus: string;
};

type RecordViewProps = {
  onSubmit: (transcript: string) => void;
  onVoiceStarted?: () => void;
  onVoiceEvent?: (event: string, detail?: string) => void;
  onDiagnosticsChange?: (snapshot: VoiceDiagnosticsSnapshot) => void;
  onDraftChange?: (value: string) => void;
  showDiagnostics?: boolean;
  controlSignal?: {
    action: "start" | "stop";
    nonce: number;
  } | null;
};

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  const windowAny = window as Window & {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return windowAny.SpeechRecognition ?? windowAny.webkitSpeechRecognition ?? null;
}

export function RecordView({
  onSubmit,
  onVoiceStarted,
  onVoiceEvent,
  onDiagnosticsChange,
  onDraftChange,
  showDiagnostics = true,
  controlSignal = null
}: RecordViewProps) {
  const speechSupported = !!getSpeechRecognitionCtor();
  const [value, setValue] = useState("");
  const [voiceStatus, setVoiceStatus] = useState("可先输入文字，或点击开始语音测试语音识别。");
  const [recognizedChunks, setRecognizedChunks] = useState(0);
  const [lastChunk, setLastChunk] = useState("");
  const [sessionState, setSessionState] = useState<VoiceSessionState>("idle");
  const [lastVoiceEventAt, setLastVoiceEventAt] = useState<number | null>(null);
  const [micPermission, setMicPermission] = useState<"granted" | "denied" | "prompt" | "unknown">("unknown");
  const [audioLevel, setAudioLevel] = useState(0);
  const [micVizStatus, setMicVizStatus] = useState("请使用说话测试");
  const [speechTestStatus, setSpeechTestStatus] = useState<"idle" | "running" | "pass" | "fail">("idle");
  const [speechTestMessage, setSpeechTestMessage] = useState("未测试");
  const [autoStartFallbackVisible, setAutoStartFallbackVisible] = useState(false);
  const [resultReceptionStatus, setResultReceptionStatus] = useState<"none" | "waiting" | "received">("none");
  const [lastVoiceError, setLastVoiceError] = useState("暂无");
  const [lastVoiceEndReason, setLastVoiceEndReason] = useState("暂无");
  const [recognitionLanguage, setRecognitionLanguage] = useState("未初始化");
  const [resultWaitSeconds, setResultWaitSeconds] = useState(0);
  const [resultWaitHint, setResultWaitHint] = useState("暂无");
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const lastHandledControlNonceRef = useRef<number | null>(null);
  const sessionIdRef = useRef(0);
  const activeSessionIdRef = useRef<number | null>(null);
  const sessionStateRef = useRef<VoiceSessionState>("idle");
  const resultReceptionStatusRef = useRef<"none" | "waiting" | "received">("none");
  const pendingStopReasonRef = useRef<string | null>(null);
  const startWatchdogRef = useRef<number | null>(null);
  const waitTimerRef = useRef<number | null>(null);
  const meterContextRef = useRef<AudioContext | null>(null);
  const meterAnalyserRef = useRef<AnalyserNode | null>(null);
  const meterFrameRef = useRef<number | null>(null);
  const meterStreamRef = useRef<MediaStream | null>(null);
  const sessionBaseValueRef = useRef("");
  const sessionVoiceTranscriptRef = useRef("");
  const lastDiagnosticsSignatureRef = useRef("");
  const lastDraftSentRef = useRef("");
  const trimmed = value.trim();

  const clearWaitTimer = () => {
    if (waitTimerRef.current !== null) {
      window.clearInterval(waitTimerRef.current);
      waitTimerRef.current = null;
    }
  };

  const updateSessionState = (nextState: VoiceSessionState) => {
    sessionStateRef.current = nextState;
    setSessionState(nextState);
  };

  const updateResultReceptionStatus = (nextStatus: "none" | "waiting" | "received") => {
    resultReceptionStatusRef.current = nextStatus;
    setResultReceptionStatus(nextStatus);
  };

  const stopAudioMetering = async () => {
    if (meterFrameRef.current !== null) {
      cancelAnimationFrame(meterFrameRef.current);
      meterFrameRef.current = null;
    }
    meterAnalyserRef.current = null;
    meterStreamRef.current?.getTracks().forEach((track) => track.stop());
    meterStreamRef.current = null;
    if (meterContextRef.current) {
      await meterContextRef.current.close().catch(() => undefined);
      meterContextRef.current = null;
    }
    setAudioLevel(0);
    setMicVizStatus("请使用说话测试");
  };

  const startAudioMetering = async (sessionId: number) => {
    await stopAudioMetering();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        },
        video: false
      });
      if (activeSessionIdRef.current !== sessionId) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      const context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.72;
      const source = context.createMediaStreamSource(stream);
      source.connect(analyser);

      meterContextRef.current = context;
      meterStreamRef.current = stream;
      meterAnalyserRef.current = analyser;
      setMicVizStatus("实时语音输入");
      onVoiceEvent?.("voice_meter_started", `session=${sessionId}`);

      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (activeSessionIdRef.current !== sessionId) return;
        const currentAnalyser = meterAnalyserRef.current;
        if (!currentAnalyser) return;
        currentAnalyser.getByteTimeDomainData(data as Uint8Array<ArrayBuffer>);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) {
          const centered = (data[i] - 128) / 128;
          sum += centered * centered;
        }
        const rms = Math.sqrt(sum / data.length);
        const normalized = Math.min(1, rms * 4);
        setAudioLevel(normalized);
        meterFrameRef.current = requestAnimationFrame(tick);
      };

      meterFrameRef.current = requestAnimationFrame(tick);
    } catch (error) {
      const detail = error instanceof Error ? error.message : "unknown";
      if (activeSessionIdRef.current !== sessionId) return;
      setMicVizStatus(`实时音量不可用：${detail}`);
      setLastVoiceError(`meter:${detail}`);
      onVoiceEvent?.("voice_meter_unavailable", `session=${sessionId}; detail=${detail}`);
    }
  };

  const resetSessionDiagnostics = () => {
    clearWaitTimer();
    setRecognizedChunks(0);
    setLastChunk("");
    updateResultReceptionStatus("none");
    setLastVoiceError("暂无");
    setLastVoiceEndReason("暂无");
    setResultWaitSeconds(0);
    setResultWaitHint("暂无");
    setAutoStartFallbackVisible(false);
  };

  const refreshMicPermission = async () => {
    try {
      if (!("permissions" in navigator) || !navigator.permissions?.query) {
        setMicPermission("unknown");
        return;
      }
      const result = await navigator.permissions.query({ name: "microphone" as PermissionName });
      if (result.state === "granted" || result.state === "denied" || result.state === "prompt") {
        setMicPermission(result.state);
      } else {
        setMicPermission("unknown");
      }
    } catch {
      setMicPermission("unknown");
    }
  };

  const runSpeechTest = async () => {
    if (speechTestStatus === "running") return;
    setSpeechTestStatus("running");
    setSpeechTestMessage("正在采样 3 秒音量...");
    onVoiceEvent?.("speech_test_start");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      const context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.72;
      const source = context.createMediaStreamSource(stream);
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      let maxLevel = 0;
      const startAt = performance.now();

      await new Promise<void>((resolve) => {
        const tick = () => {
          analyser.getByteTimeDomainData(data as Uint8Array<ArrayBuffer>);
          let sum = 0;
          for (let i = 0; i < data.length; i += 1) {
            const centered = (data[i] - 128) / 128;
            sum += centered * centered;
          }
          const rms = Math.sqrt(sum / data.length);
          const normalized = Math.min(1, rms * 4);
          maxLevel = Math.max(maxLevel, normalized);
          if (performance.now() - startAt >= 3000) {
            resolve();
            return;
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });

      source.disconnect();
      await context.close();
      stream.getTracks().forEach((track) => track.stop());
      const passed = maxLevel >= 0.08;
      setSpeechTestStatus(passed ? "pass" : "fail");
      setAudioLevel(maxLevel);
      setMicVizStatus("来自说话测试");
      const message = passed
        ? `通过，最大音量 ${(maxLevel * 100).toFixed(0)}%`
        : `未通过，最大音量 ${(maxLevel * 100).toFixed(0)}%，请检查麦克风输入源`;
      setSpeechTestMessage(message);
      onVoiceEvent?.("speech_test_result", `passed=${passed}; maxLevel=${maxLevel.toFixed(3)}`);
    } catch (error) {
      const detail = error instanceof Error ? error.message : "unknown";
      setSpeechTestStatus("fail");
      setSpeechTestMessage(`失败：${detail}`);
      onVoiceEvent?.("speech_test_error", detail);
    }
  };

  const finalizeStop = async (reason: string) => {
    activeSessionIdRef.current = null;
    recognitionRef.current = null;
    if (startWatchdogRef.current !== null) {
      window.clearTimeout(startWatchdogRef.current);
      startWatchdogRef.current = null;
    }
    clearWaitTimer();
    await stopAudioMetering();
    updateSessionState(reason === "error" ? "error" : "ended");
    setLastVoiceEndReason(reason);
    pendingStopReasonRef.current = null;
    if (resultReceptionStatusRef.current === "waiting") {
      updateResultReceptionStatus("none");
      setResultWaitHint("已停止等待识别结果");
      setResultWaitSeconds(0);
    }
  };

  const stopListening = (reason = "manual-stop", emitEvent = true) => {
    if (!recognitionRef.current && activeSessionIdRef.current === null) return;
    pendingStopReasonRef.current = reason;
    updateSessionState("stopping");
    setVoiceStatus("正在停止语音监听...");
    if (emitEvent) {
      onVoiceEvent?.("voice_stopped", `reason=${reason}`);
    }
    const recognition = recognitionRef.current;
    if (!recognition) {
      void finalizeStop(reason);
      return;
    }
    try {
      recognition.stop();
    } catch {
      void finalizeStop(reason);
    }
  };

  const startResultWaitTimer = (sessionId: number) => {
    clearWaitTimer();
    const startedAt = Date.now();
    waitTimerRef.current = window.setInterval(() => {
      if (activeSessionIdRef.current !== sessionId || sessionStateRef.current !== "listening") {
        clearWaitTimer();
        return;
      }
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      setResultWaitSeconds(elapsed);
      setResultWaitHint(
        elapsed >= 4
          ? "语音引擎已启动，但暂未收到识别结果"
          : "语音引擎已启动，等待识别结果..."
      );
    }, 1000);
  };

  const startListening = () => {
    if (recognitionRef.current || activeSessionIdRef.current !== null) return;
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceStatus("当前浏览器不支持语音识别，请直接输入。");
      onVoiceEvent?.("voice_not_supported");
      return;
    }

    const sessionId = ++sessionIdRef.current;
    activeSessionIdRef.current = sessionId;
    resetSessionDiagnostics();
    sessionBaseValueRef.current = value.trim();
    sessionVoiceTranscriptRef.current = "";
    pendingStopReasonRef.current = null;
    updateSessionState("starting");
    updateResultReceptionStatus("waiting");
    setResultWaitHint("语音引擎已启动，等待识别结果...");

    const recognition = new Ctor();
    recognitionRef.current = recognition;
    recognition.lang = navigator.language?.startsWith("zh") ? "zh-CN" : "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;
    setRecognitionLanguage(recognition.lang);
    setVoiceStatus("正在启动语音引擎...");
    onVoiceEvent?.("voice_start", `session=${sessionId}`);

    recognition.onstart = () => {
      if (activeSessionIdRef.current !== sessionId) return;
      if (startWatchdogRef.current !== null) {
        window.clearTimeout(startWatchdogRef.current);
        startWatchdogRef.current = null;
      }
      updateSessionState("listening");
      setLastVoiceEventAt(Date.now());
      setVoiceStatus("正在聆听，请开始说话。");
      onVoiceEvent?.("voice_engine_started", `session=${sessionId}`);
      onVoiceStarted?.();
      startResultWaitTimer(sessionId);
      void startAudioMetering(sessionId);
    };

    recognition.onresult = (event) => {
      if (activeSessionIdRef.current !== sessionId) return;
      setLastVoiceEventAt(Date.now());
      let transcriptChunk = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const first = event.results[i]?.[0]?.transcript ?? event.results[i]?.item?.(0)?.transcript ?? "";
        transcriptChunk += first;
      }
      if (!transcriptChunk.trim()) return;

      const normalizedChunk = transcriptChunk.trim();
      sessionVoiceTranscriptRef.current = normalizedChunk;
      setRecognizedChunks((prev) => prev + 1);
      updateResultReceptionStatus("received");
      setResultWaitHint("已收到识别结果");
      setLastChunk(normalizedChunk);
      setValue(`${sessionBaseValueRef.current} ${normalizedChunk}`.trim());
      setVoiceStatus("已识别到语音片段，可继续说话。");
      onVoiceEvent?.("voice_chunk", `session=${sessionId}; text=${normalizedChunk}`);
    };

    recognition.onerror = (event) => {
      if (activeSessionIdRef.current !== sessionId) return;
      setLastVoiceEventAt(Date.now());
      setLastVoiceError(event.error ?? "unknown");
      updateSessionState("error");
      setVoiceStatus(
        event.error ? `语音识别错误：${event.error}。可改为手动输入。` : "语音识别错误，可改为手动输入。"
      );
      onVoiceEvent?.("voice_error", `session=${sessionId}; error=${event.error ?? "unknown"}`);
      void finalizeStop("error");
    };

    recognition.onend = () => {
      if (activeSessionIdRef.current !== sessionId) return;
      setLastVoiceEventAt(Date.now());
      if (sessionStateRef.current === "stopping") {
        void finalizeStop(pendingStopReasonRef.current ?? "manual-stop");
        setVoiceStatus("语音监听已停止。");
        return;
      }
      void finalizeStop("ended");
      setVoiceStatus("语音录入结束，请检查内容后继续。");
      onVoiceEvent?.("voice_end", `session=${sessionId}`);
    };

    try {
      recognition.start();
      setLastVoiceEventAt(Date.now());
      void refreshMicPermission();
      startWatchdogRef.current = window.setTimeout(() => {
        if (activeSessionIdRef.current !== sessionId) return;
        setAutoStartFallbackVisible(true);
        setVoiceStatus("浏览器未真正启动语音，请点击“开始语音对话”继续。");
        onVoiceEvent?.("voice_auto_start_timeout", `session=${sessionId}`);
        void finalizeStop("auto-start-timeout");
      }, 1500);
    } catch (error) {
      const detail = error instanceof Error ? error.message : "unknown";
      updateSessionState("error");
      setLastVoiceError(detail);
      setAutoStartFallbackVisible(true);
      setVoiceStatus("浏览器阻止语音启动，请点击“开始语音对话”重试。");
      onVoiceEvent?.("voice_error_start_failed", `session=${sessionId}; detail=${detail}`);
      void finalizeStop("error");
    }
  };

  useEffect(() => {
    void refreshMicPermission();
  }, []);

  useEffect(() => {
    if (!controlSignal) return;
    if (lastHandledControlNonceRef.current === controlSignal.nonce) return;
    lastHandledControlNonceRef.current = controlSignal.nonce;
    if (controlSignal.action === "start") {
      setVoiceStatus("页面已收到手势信号，正在启动语音引擎...");
      startListening();
      return;
    }
    if (controlSignal.action === "stop") {
      stopListening("gesture-stop");
      setVoiceStatus("页面已收到结束手势，语音监听已停止。");
    }
  }, [controlSignal]);

  useEffect(() => {
    return () => {
      if (startWatchdogRef.current !== null) {
        window.clearTimeout(startWatchdogRef.current);
        startWatchdogRef.current = null;
      }
      clearWaitTimer();
      void stopAudioMetering();
      recognitionRef.current = null;
      activeSessionIdRef.current = null;
      pendingStopReasonRef.current = null;
      sessionStateRef.current = "idle";
      resultReceptionStatusRef.current = "none";
    };
  }, []);

  useEffect(() => {
    const snapshot = {
      speechSupported,
      listeningLabel: sessionState === "listening" ? "监听中" : "未监听",
      sessionState,
      recognitionLanguage,
      micPermission,
      micVizStatus,
      audioLevelPercent: Math.round(audioLevel * 100),
      recognizedChunks,
      resultReceptionStatus,
      resultWaitSeconds,
      resultWaitHint,
      lastChunk,
      lastVoiceError,
      lastVoiceEndReason,
      lastVoiceEventAt,
      speechTestMessage,
      voiceStatus
    };
    const signature = JSON.stringify(snapshot);
    if (signature === lastDiagnosticsSignatureRef.current) return;
    lastDiagnosticsSignatureRef.current = signature;
    onDiagnosticsChange?.(snapshot);
  }, [
    audioLevel,
    lastChunk,
    lastVoiceEndReason,
    lastVoiceError,
    lastVoiceEventAt,
    micPermission,
    micVizStatus,
    onDiagnosticsChange,
    recognitionLanguage,
    recognizedChunks,
    resultReceptionStatus,
    resultWaitHint,
    resultWaitSeconds,
    sessionState,
    speechSupported,
    speechTestMessage,
    voiceStatus
  ]);

  useEffect(() => {
    if (value === lastDraftSentRef.current) return;
    lastDraftSentRef.current = value;
    onDraftChange?.(value);
  }, [onDraftChange, value]);

  return (
    <div data-testid="screen-record" className="record-view">
      <label htmlFor="record-transcript" className="record-view__label">
        日记输入
      </label>
      <textarea
        id="record-transcript"
        aria-label="日记输入"
        className="record-view__input"
        rows={4}
        value={value}
        onChange={(event) => {
          const nextValue = event.target.value;
          setValue(nextValue);
          if (sessionState === "idle" || sessionState === "ended" || sessionState === "error") {
            sessionBaseValueRef.current = nextValue.trim();
          }
        }}
        placeholder="说出来或写下来，文字会漂浮进银河。"
      />
      <p className="record-view__hint">你也可以直接输入，文字会继续漂浮在银河里。</p>
      <p className="record-view__voice-status">{voiceStatus}</p>
      {autoStartFallbackVisible && (
        <div className="record-view__autostart-warning" data-testid="voice-autostart-warning">
          浏览器没有成功启动语音输入，请点击下方“开始语音对话”继续。
        </div>
      )}
      {showDiagnostics && (
        <div className="record-view__diag" data-testid="voice-diagnostics">
          <p>语音识别支持：{speechSupported ? "支持" : "不支持"}</p>
          <p>监听状态：{sessionState === "listening" ? "监听中" : "未监听"}</p>
          <p>录音状态机：{sessionState}</p>
          <p>语音引擎：{sessionState}</p>
          <p>识别语言：{recognitionLanguage}</p>
          <p>麦克风权限：{micPermission}</p>
          <p>音量采集：{micVizStatus}</p>
          <div className="record-view__level">
            <span style={{ width: `${Math.round(audioLevel * 100)}%` }} />
          </div>
          <p>当前音量：{Math.round(audioLevel * 100)}%</p>
          <p>识别片段数：{recognizedChunks}</p>
          <p>结果接收：{resultReceptionStatus}</p>
          <p>等待结果：{resultWaitSeconds} 秒</p>
          <p>等待提示：{resultWaitHint}</p>
          <p>最后识别：{lastChunk || "暂无"}</p>
          <p>最近错误：{lastVoiceError}</p>
          <p>结束原因：{lastVoiceEndReason}</p>
          <p>最近语音事件：{lastVoiceEventAt ? new Date(lastVoiceEventAt).toLocaleTimeString() : "暂无"}</p>
          <div className="record-view__test-actions">
            <button type="button" onClick={() => void runSpeechTest()} disabled={speechTestStatus === "running"}>
              {speechTestStatus === "running" ? "说话测试中..." : "说话测试（3秒）"}
            </button>
          </div>
          <p>说话测试：{speechTestMessage}</p>
        </div>
      )}
      <div className="record-view__actions">
        <button
          type="button"
          className="record-view__button record-view__button--secondary"
          onClick={() => {
            startListening();
          }}
          disabled={sessionState === "starting" || sessionState === "listening" || sessionState === "stopping"}
        >
          开始语音对话
        </button>
        <button
          type="button"
          className="record-view__button record-view__button--secondary"
          onClick={() => {
            stopListening("manual-stop");
            setVoiceStatus("已手动停止语音监听。");
          }}
          disabled={sessionState !== "starting" && sessionState !== "listening"}
        >
          停止语音
        </button>
        <button className="record-view__button" onClick={() => onSubmit(trimmed)} disabled={!trimmed}>
          使用当前内容继续
        </button>
      </div>
    </div>
  );
}
