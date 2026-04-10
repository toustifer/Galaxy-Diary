import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RecordView } from "./RecordView";

describe("RecordView", () => {
  it("calls onSubmit with trimmed transcript", () => {
    const onSubmit = vi.fn();
    render(<RecordView onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText("今日记忆"), {
      target: { value: "  Today was hard but kind.  " }
    });

    fireEvent.click(screen.getByRole("button", { name: "继续" }));

    expect(onSubmit).toHaveBeenCalledWith("Today was hard but kind.");
  });

  it("disables continue button when input is empty", () => {
    const onSubmit = vi.fn();
    render(<RecordView onSubmit={onSubmit} />);
    const button = screen.getByRole("button", { name: "继续" });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByLabelText("今日记忆"), {
      target: { value: "A memory" }
    });
    expect(button).not.toBeDisabled();
  });

  it("does not render gesture-only controls in the voice area", () => {
    render(<RecordView onSubmit={vi.fn()} />);

    expect(screen.queryByText("手势测试（5秒）")).not.toBeInTheDocument();
    expect(screen.queryByText("启用结束手势")).not.toBeInTheDocument();
    expect(screen.queryByTestId("gesture-confirm-overlay")).not.toBeInTheDocument();
    expect(screen.getByText(/语音引擎：idle/)).toBeInTheDocument();
    expect(screen.getByText(/识别语言：未初始化/)).toBeInTheDocument();
    expect(screen.getByText(/结果接收：none/)).toBeInTheDocument();
    expect(screen.getByText(/调试录音：idle/)).toBeInTheDocument();
  });
});
