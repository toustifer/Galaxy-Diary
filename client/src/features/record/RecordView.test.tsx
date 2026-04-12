import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RecordView } from "./RecordView";

describe("RecordView", () => {
  it("calls onSubmit with trimmed transcript", () => {
    const onSubmit = vi.fn();
    render(<RecordView onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText("日记输入"), {
      target: { value: "  Today was hard but kind.  " }
    });

    fireEvent.click(screen.getByRole("button", { name: "使用当前内容继续" }));

    expect(onSubmit).toHaveBeenCalledWith("Today was hard but kind.");
  });

  it("emits draft updates without submitting immediately", () => {
    const onSubmit = vi.fn();
    const onDraftChange = vi.fn();
    render(<RecordView onSubmit={onSubmit} onDraftChange={onDraftChange} />);

    fireEvent.change(screen.getByLabelText("日记输入"), {
      target: { value: "今天想慢一点" }
    });

    expect(onDraftChange).toHaveBeenLastCalledWith("今天想慢一点");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("disables continue button when input is empty", () => {
    const onSubmit = vi.fn();
    render(<RecordView onSubmit={onSubmit} />);
    const button = screen.getByRole("button", { name: "使用当前内容继续" });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByLabelText("日记输入"), {
      target: { value: "A memory" }
    });
    expect(button).not.toBeDisabled();
  });

  it("renders fallback input copy for the galaxy stage", () => {
    render(<RecordView onSubmit={vi.fn()} />);

    expect(screen.getByText("你也可以直接输入，文字会继续漂浮在银河里。")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("说出来或写下来，文字会漂浮进银河。")).toBeInTheDocument();
  });

  it("does not render gesture-only controls in the voice area", () => {
    render(<RecordView onSubmit={vi.fn()} />);

    expect(screen.queryByText("手势测试（5秒）")).not.toBeInTheDocument();
    expect(screen.queryByText("启用结束手势")).not.toBeInTheDocument();
    expect(screen.queryByTestId("gesture-confirm-overlay")).not.toBeInTheDocument();
    expect(screen.getByText(/语音引擎：idle/)).toBeInTheDocument();
    expect(screen.getByText(/识别语言：未初始化/)).toBeInTheDocument();
    expect(screen.getByText(/结果接收：none/)).toBeInTheDocument();
    expect(screen.queryByText(/调试录音：/)).not.toBeInTheDocument();
  });
});
