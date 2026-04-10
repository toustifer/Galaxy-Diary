import { useEffect, useRef, useState } from "react";

type SpeechRecognitionResultLike = {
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

type RecordViewProps = {
  onSubmit: (transcript: string) => void;
  onVoiceStarted?: () => void;
  onVoiceEvent?: (event: string, detail?: string) => void;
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

export function RecordView({ onSubmit, onVoiceStarted, onVoiceEvent, controlSignal = null }: RecordViewProps) {
  const speechSupported = !!getSpeechRecognitionCtor();
  const [value, setValue] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState("可先输入文字，或点击开始语音测试语音识别。");
  const [recognizedChunks, setRecognizedChunks] = useState(0);
  const [lastChunk, setLastChunk] = useState("");
  const [recognitionState, setRecognitionState] = useState<
    "idle" | "starting" | "listening" | "restarting" | "error"
  >("idle");
  const [lastVoiceEventAt, setLastVoiceEventAt] = useState<number | null>(null);
  const [micPermission, setMicPermission] = useState<"granted" | "denied" | "prompt" | "unknown">("unknown");
  const [audioLevel, setAudioLevel] = useState(0);
  const [micVizStatus, setMicVizStatus] = useState("请使用说话测试");
  const [speechTestStatus, setSpeechTestStatus] = useState<"idle" | "running" | "pass" | "fail">("idle");
  const [speechTestMessage, setSpeechTestMessage] = useState("未测试");
  const [autoStartFallbackVisible, setAutoStartFallbackVisible] = useState(false);
  const [recordingDebugStatus, setRecordingDebugStatus] = useState<"idle" | "recording" | "ready" | "error">("idle");
  const [recordingDebugMessage, setRecordingDebugMessage] = useState("暂无录音");
  const [lastRecordingUrl, setLastRecordingUrl] = useState<string | null>(null);
  const [lastRecordingBytes, setLastRecordingBytes] = useState(0);
  const [voiceEngineStatus, setVoiceEngineStatus] = useState<"idle" | "starting" | "running" | "ended" | "error">(
    "idle"
  );
  const [resultReceptionStatus, setResultReceptionStatus] = useState<"none" | "waiting" | "received">("none");
  const [lastVoiceError, setLastVoiceError] = useState("暂无");
  const [lastVoiceEndReason, setLastVoiceEndReason] = useState("暂无");
  const [recognitionLanguage, setRecognitionLanguage] = useState("未初始化");
  const [resultWaitSeconds, setResultWaitSeconds] = useState(0);
  const [resultWaitHint, setResultWaitHint] = useState("暂无");
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const listeningRef = useRef(false);
  const desiredListeningRef = useRef(false);
  const manualStopRef = useRef(false);
  const autoRestartCountRef = useRef(0);
  const lastErrorRef = useRef<string | null>(null);
  const startWatchdogRef = useRef<number | null>(null);
  const lastHandledControlNonceRef = useRef<number | null>(null);
  const audioSessionStreamRef = useRef<MediaStream | null>(null);
  const meterContextRef = useRef<AudioContext | null>(null);
  const meterAnalyserRef = useRef<AnalyserNode | null>(null);
  const meterFrameRef = useRef<number | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recorderChunksRef = useRef<Blob[]>([]);
  const lastRecordingUrlRef = useRef<string | null>(null);
  const trimmed = value.trim();

  const cleanupAudioSessionStream = () => {
    audioSessionStreamRef.current?.getTracks().forEach((track) => track.stop());
    audioSessionStreamRef.current = null;
  };

  const stopAudioSession = async () => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }
    recorderRef.current = null;
    if (meterFrameRef.current !== null) {
      cancelAnimationFrame(meterFrameRef.current);
      meterFrameRef.current = null;
    }
    meterAnalyserRef.current = null;
    if (meterContextRef.current) {
      await meterContextRef.current.close().catch(() => undefined);
      meterContextRef.current = null;
    }
    cleanupAudioSessionStream();
    setAudioLevel(0);
    setMicVizStatus("请使用说话测试");
  };

  const startAudioSession = async () => {
    await stopAudioSession();
    recorderChunksRef.current = [];
    setRecordingDebugStatus("recording");
    setRecordingDebugMessage("正在录制最近一次调试音频...");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        },
        video: false
      });
      audioSessionStreamRef.current = stream;

      const context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.72;
      const source = context.createMediaStreamSource(stream);
      source.connect(analyser);

      meterContextRef.current = context;
      meterAnalyserRef.current = analyser;
      setMicVizStatus("实时语音输入");
      onVoiceEvent?.("voice_meter_started");

      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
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

      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          recorderChunksRef.current.push(event.data);
        }
      };
      recorder.onerror = () => {
        setRecordingDebugStatus("error");
        setRecordingDebugMessage("调试录音失败");
        onVoiceEvent?.("voice_recording_error");
      };
      recorder.onstop = () => {
        if (recorderChunksRef.current.length === 0) {
          setRecordingDebugStatus("error");
          setRecordingDebugMessage("本次录音未生成可回放音频");
          setLastRecordingBytes(0);
          return;
        }

        const blob = new Blob(recorderChunksRef.current, { type: recorder.mimeType || "audio/webm" });
        recorderChunksRef.current = [];
        if (lastRecordingUrlRef.current) {
          URL.revokeObjectURL(lastRecordingUrlRef.current);
        }
        const nextUrl = URL.createObjectURL(blob);
        lastRecordingUrlRef.current = nextUrl;
        setLastRecordingUrl(nextUrl);
        setLastRecordingBytes(blob.size);
        setRecordingDebugStatus("ready");
        setRecordingDebugMessage(`最近一次录音已保存（${Math.round(blob.size / 1024)} KB）`);
        onVoiceEvent?.("voice_recording_ready", `bytes=${blob.size}`);
      };
      recorder.start();
      onVoiceEvent?.("voice_recording_started");
    } catch (error) {
      const detail = error instanceof Error ? error.message : "unknown";
      setMicVizStatus(`实时音量不可用：${detail}`);
      setLastVoiceError(`meter:${detail}`);
      onVoiceEvent?.("voice_meter_unavailable", detail);
      setRecordingDebugStatus("error");
      setRecordingDebugMessage(`调试录音不可用：${detail}`);
      onVoiceEvent?.("voice_recording_unavailable", detail);
      cleanupAudioSessionStream();
      recorderRef.current = null;
    }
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

  const stopListening = (emitEvent = true) => {
    if (!recognitionRef.current && !listeningRef.current) return;
    desiredListeningRef.current = false;
    manualStopRef.current = true;
    autoRestartCountRef.current = 0;
    setAutoStartFallbackVisible(false);
    setLastVoiceEndReason("手动停止");
    if (startWatchdogRef.current !== null) {
      window.clearTimeout(startWatchdogRef.current);
      startWatchdogRef.current = null;
    }
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    listeningRef.current = false;
    setIsListening(false);
    if (emitEvent) {
      onVoiceEvent?.("voice_stopped");
    }
  };

  const startListening = () => {
    if (listeningRef.current || recognitionRef.current) return;
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceStatus("当前浏览器不支持语音识别，请直接输入。");
      onVoiceEvent?.("voice_not_supported");
      return;
    }

    const recognition = new Ctor();
    let engineStarted = false;
    desiredListeningRef.current = true;
    manualStopRef.current = false;
    lastErrorRef.current = null;
    setAutoStartFallbackVisible(false);
    setVoiceEngineStatus("starting");
    setResultReceptionStatus("waiting");
    setLastVoiceError("暂无");
    setLastVoiceEndReason("暂无");
    recognition.lang = navigator.language?.startsWith("zh") ? "zh-CN" : "en-US";
    setRecognitionLanguage(recognition.lang);
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onstart = () => {
      engineStarted = true;
      if (startWatchdogRef.current !== null) {
        window.clearTimeout(startWatchdogRef.current);
        startWatchdogRef.current = null;
      }
      listeningRef.current = true;
      setIsListening(true);
      setRecognitionState("listening");
      setVoiceEngineStatus("running");
      setLastVoiceEventAt(Date.now());
      setVoiceStatus("正在聆听，请开始说话。");
      setAutoStartFallbackVisible(false);
      onVoiceEvent?.("voice_engine_started");
      onVoiceStarted?.();
      void startAudioSession();
    };

    recognition.onresult = (event) => {
      setLastVoiceEventAt(Date.now());
      let transcriptChunk = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const first = event.results[i]?.[0]?.transcript ?? event.results[i]?.item?.(0)?.transcript ?? "";
        transcriptChunk += first;
      }
      if (transcriptChunk.trim()) {
        autoRestartCountRef.current = 0;
        setRecognitionState("listening");
        setRecognizedChunks((prev) => prev + 1);
        setResultReceptionStatus("received");
        setResultWaitHint("已收到识别结果");
        setLastChunk(transcriptChunk.trim());
        setValue((prev) => `${prev} ${transcriptChunk}`.trim());
        setVoiceStatus("已识别到语音片段，可继续说话。");
        onVoiceEvent?.("voice_chunk", transcriptChunk.trim());
      }
    };

    recognition.onerror = (event) => {
      setLastVoiceEventAt(Date.now());
      if (startWatchdogRef.current !== null) {
        window.clearTimeout(startWatchdogRef.current);
        startWatchdogRef.current = null;
      }
      setVoiceStatus(
        event.error ? `语音识别错误：${event.error}。可改为手动输入。` : "语音识别错误，可改为手动输入。"
      );
      onVoiceEvent?.("voice_error", event.error ?? "unknown");
      lastErrorRef.current = event.error ?? "unknown";
      setLastVoiceError(event.error ?? "unknown");
      setVoiceEngineStatus("error");
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        desiredListeningRef.current = false;
        setRecognitionState("error");
      }
      setIsListening(false);
      listeningRef.current = false;
      recognitionRef.current = null;
      void stopAudioSession();
    };

    recognition.onend = () => {
      setLastVoiceEventAt(Date.now());
      if (startWatchdogRef.current !== null) {
        window.clearTimeout(startWatchdogRef.current);
        startWatchdogRef.current = null;
      }
      setIsListening(false);
      listeningRef.current = false;
      recognitionRef.current = null;
      void stopAudioSession();
      setVoiceEngineStatus("ended");
      if (manualStopRef.current) {
        manualStopRef.current = false;
        setLastVoiceEndReason("manual-stop");
        setRecognitionState("idle");
        return;
      }
      if (desiredListeningRef.current) {
        if (lastErrorRef.current === "not-allowed" || lastErrorRef.current === "service-not-allowed") {
          desiredListeningRef.current = false;
          setRecognitionState("error");
          setLastVoiceEndReason("terminal-error");
          setVoiceStatus("语音权限被拒绝，请在浏览器站点权限中允许麦克风。");
          onVoiceEvent?.("voice_terminal_error", lastErrorRef.current ?? "unknown");
          return;
        }
        const maxRetries = 5;
        if (autoRestartCountRef.current >= maxRetries) {
          desiredListeningRef.current = false;
          setRecognitionState("error");
          setLastVoiceEndReason("auto-restart-exhausted");
          setVoiceStatus("语音连接中断次数过多，请点击“开始语音对话”重试。");
          onVoiceEvent?.("voice_auto_restart_exhausted", `maxRetries=${maxRetries}`);
          return;
        }
        autoRestartCountRef.current += 1;
        const attempt = autoRestartCountRef.current;
        setRecognitionState("restarting");
        setLastVoiceEndReason("engine-ended-await-restart");
        setVoiceStatus(`语音连接中断，正在重连（${attempt}/${maxRetries}）...`);
        onVoiceEvent?.("voice_auto_restart", `attempt=${attempt}; lastError=${lastErrorRef.current ?? "-"}`);
        setTimeout(() => {
          if (!desiredListeningRef.current) return;
          startListening();
        }, 220);
        return;
      }
      setRecognitionState("idle");
      setLastVoiceEndReason("normal-end");
      setVoiceStatus("语音录入结束，请检查内容后继续。");
      onVoiceEvent?.("voice_end");
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    setRecognitionState("starting");
    setVoiceEngineStatus("starting");
    setVoiceStatus("正在启动语音引擎...");
    onVoiceEvent?.("voice_start");
    try {
      recognition.start();
      setLastVoiceEventAt(Date.now());
      void refreshMicPermission();
      startWatchdogRef.current = window.setTimeout(() => {
        if (engineStarted || recognitionRef.current !== recognition) return;
        desiredListeningRef.current = false;
        recognitionRef.current = null;
        listeningRef.current = false;
        setIsListening(false);
        setRecognitionState("idle");
        setVoiceEngineStatus("idle");
        setLastVoiceEndReason("auto-start-timeout");
        setAutoStartFallbackVisible(true);
        setVoiceStatus("浏览器未真正启动语音，请点击“开始语音对话”继续。");
        onVoiceEvent?.("voice_auto_start_timeout");
        try {
          recognition.stop();
        } catch {
          // Ignore stop errors from half-open speech engines.
        }
      }, 1500);
    } catch (error) {
      const detail = error instanceof Error ? error.message : "unknown";
      if (startWatchdogRef.current !== null) {
        window.clearTimeout(startWatchdogRef.current);
        startWatchdogRef.current = null;
      }
      recognitionRef.current = null;
      listeningRef.current = false;
      desiredListeningRef.current = false;
      setIsListening(false);
      setRecognitionState("error");
      setVoiceEngineStatus("error");
      setLastVoiceError(detail);
      setAutoStartFallbackVisible(true);
      setVoiceStatus("浏览器阻止语音启动，请点击“开始语音对话”重试。");
      onVoiceEvent?.("voice_error_start_failed", detail);
    }
  };

  useEffect(() => {
    void refreshMicPermission();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isListening) return;
    if (recognitionState === "idle" && voiceStatus.includes("正在聆听")) {
      setVoiceStatus("语音未启动，请点击“开始语音对话”。");
    }
  }, [isListening, recognitionState, voiceStatus]);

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
      if (!isListening && recognitionState !== "starting" && recognitionState !== "restarting") {
        return;
      }
      stopListening();
      setVoiceStatus("页面已收到结束手势，语音监听已停止。");
    }
  }, [controlSignal, isListening, recognitionState]);

  useEffect(() => {
    if (!isListening) {
      void stopAudioSession();
    }
  }, [isListening]);

  useEffect(() => {
    return () => {
      if (startWatchdogRef.current !== null) {
        window.clearTimeout(startWatchdogRef.current);
        startWatchdogRef.current = null;
      }
      void stopAudioSession();
      stopListening(false);
      if (lastRecordingUrlRef.current) {
        URL.revokeObjectURL(lastRecordingUrlRef.current);
        lastRecordingUrlRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (voiceEngineStatus !== "running" || resultReceptionStatus !== "waiting") {
      setResultWaitSeconds(0);
      if (resultReceptionStatus === "none") {
        setResultWaitHint("暂无");
      }
      return;
    }

    setResultWaitHint("语音引擎已启动，等待识别结果...");
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      setResultWaitSeconds(elapsed);
      if (elapsed >= 4) {
        setResultWaitHint("语音引擎已启动，但暂未收到识别结果");
      }
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [resultReceptionStatus, voiceEngineStatus]);

  return (
    <div data-testid="screen-record" className="record-view">
      <label htmlFor="record-transcript" className="record-view__label">
        今日记忆
      </label>
      <textarea
        id="record-transcript"
        aria-label="今日记忆"
        className="record-view__input"
        rows={4}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="说出来或写下来，记录今天的一段故事。"
      />
      <p className="record-view__voice-status">{voiceStatus}</p>
      {autoStartFallbackVisible && (
        <div className="record-view__autostart-warning" data-testid="voice-autostart-warning">
          浏览器没有成功启动语音输入，请点击下方“开始语音对话”继续。
        </div>
      )}
      <div className="record-view__diag" data-testid="voice-diagnostics">
        <p>语音识别支持：{speechSupported ? "支持" : "不支持"}</p>
        <p>监听状态：{isListening ? "监听中" : "未监听"}</p>
        <p>录音状态机：{recognitionState}</p>
        <p>语音引擎：{voiceEngineStatus}</p>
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
        <p>调试录音：{recordingDebugStatus}</p>
        <p>录音调试信息：{recordingDebugMessage}</p>
        <p>最近录音大小：{lastRecordingBytes > 0 ? `${Math.round(lastRecordingBytes / 1024)} KB` : "暂无"}</p>
        <p>最后识别：{lastChunk || "暂无"}</p>
        <p>最近错误：{lastVoiceError}</p>
        <p>结束原因：{lastVoiceEndReason}</p>
        <p>最近语音事件：{lastVoiceEventAt ? new Date(lastVoiceEventAt).toLocaleTimeString() : "暂无"}</p>
        {lastRecordingUrl && (
          <div className="record-view__playback" data-testid="voice-playback">
            <p>最近一次录音回放</p>
            <audio controls src={lastRecordingUrl} />
          </div>
        )}
        <div className="record-view__test-actions">
          <button type="button" onClick={() => void runSpeechTest()} disabled={speechTestStatus === "running"}>
            {speechTestStatus === "running" ? "说话测试中..." : "说话测试（3秒）"}
          </button>
        </div>
        <p>说话测试：{speechTestMessage}</p>
      </div>
      <div className="record-view__actions">
        <button
          type="button"
          className="record-view__button record-view__button--secondary"
          onClick={() => {
            startListening();
          }}
          disabled={isListening || recognitionState === "starting" || recognitionState === "restarting"}
        >
          开始语音对话
        </button>
        <button
          type="button"
          className="record-view__button record-view__button--secondary"
          onClick={() => {
            stopListening();
            setVoiceStatus("已手动停止语音监听。");
          }}
          disabled={!isListening && recognitionState !== "starting" && recognitionState !== "restarting"}
        >
          停止语音
        </button>
        <button className="record-view__button" onClick={() => onSubmit(trimmed)} disabled={!trimmed}>
          继续
        </button>
      </div>
    </div>
  );
}
