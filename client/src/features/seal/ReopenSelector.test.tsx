import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ReopenSelector } from "./ReopenSelector";

describe("ReopenSelector", () => {
  it("emits a 30-day ISO date for the preset button", () => {
    const now = new Date("2026-04-10T00:00:00.000Z");
    const onChange = vi.fn();
    render(<ReopenSelector now={now} onChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: "30天后开启" }));

    expect(onChange).toHaveBeenCalledWith("2026-05-10T00:00:00.000Z");
  });
});
