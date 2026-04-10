import { test, expect } from "@playwright/test";

test("record -> seal -> galaxy happy path", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("screen-galaxy")).toBeVisible();
  await page.getByRole("button", { name: "先用文本创建" }).click();
  await page.getByLabel("今日记忆").fill("今天很累，但还是被善意接住了。");
  await page.getByRole("button", { name: "继续" }).click();
  await page.getByRole("button", { name: "30天后开启" }).click();
  await page.getByRole("button", { name: "立即封存" }).click();
  await expect(page.getByTestId("screen-galaxy")).toBeVisible();
  await expect(page.getByRole("img", { name: "记忆银河" })).toBeVisible();
});
