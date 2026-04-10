import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AppShell } from "./AppShell";

describe("AppShell", () => {
  it("renders the unified create page with voice input and gesture showcase", () => {
    render(<AppShell />);
    expect(screen.getByText("时间胶囊银河")).toBeInTheDocument();
    expect(screen.getByTestId("screen-create")).toBeInTheDocument();
    expect(screen.getByTestId("screen-record")).toBeInTheDocument();
    expect(screen.getByTestId("gesture-showcase")).toBeInTheDocument();
    expect(screen.getByTestId("screen-galaxy")).toBeInTheDocument();
    expect(screen.getByTestId("voice-control-banner")).toHaveTextContent("录音状态： 空闲");
  });

  it("opens runtime logs by default and can hide it", () => {
    render(<AppShell />);
    expect(screen.getByTestId("runtime-log-panel")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "隐藏日志" }));
    expect(screen.queryByTestId("runtime-log-panel")).not.toBeInTheDocument();
  });

  it("submits transcript from the create page into the refine flow", () => {
    render(<AppShell />);

    fireEvent.change(screen.getByLabelText("今日记忆"), {
      target: { value: "A bright new memory" }
    });
    fireEvent.click(screen.getByRole("button", { name: "继续" }));

    expect(screen.getByTestId("refine-view")).toBeInTheDocument();
    expect(screen.getByText("A bright new memory")).toBeInTheDocument();
  });
});
