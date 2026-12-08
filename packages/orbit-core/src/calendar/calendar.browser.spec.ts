import "dotenv/config";
import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { chromium } from "playwright";
import * as jwt from "jsonwebtoken";
import { Db } from "../db";

test("Calendar Workspace renders all views and scheduled Cards on desktop and mobile", async () => {
  const db = new Db(),
    user = await db.one<{ id: string; name: string; email: string; session_version: number }>(
      "SELECT id,name,email,session_version FROM users WHERE email=$1",
      ["igorhaf@gmail.com"],
    );
  assert.ok(user);
  const token = jwt.sign({ sub: user.id, email: user.email, version: user.session_version }, process.env.JWT_SECRET!, { expiresIn: "10m" });
  const project = `cal-${randomUUID()}`;
  const api = (process.env.API_ORIGIN || "http://localhost:4000").replace(/\/$/, "");
  let board: string | undefined;
  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
  try {
    const response = await fetch(`${api}/boards`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ title: "Calendar browser test", project_environment_id: project, project_environment_name: project }) });
    assert.equal(response.status, 201, "board creation failed");
    board = (await response.json() as { id: string }).id;
  const list = (await db.one<{ id: string }>(
    "INSERT INTO lists(board_id,title) VALUES($1,'Agenda') RETURNING id",
    [board],
  ))!.id;
  await db.query(
    "INSERT INTO cards(list_id,title,schedule_start_at,schedule_end_at,schedule_time_zone) VALUES($1,'Scheduled browser card',now(),now()+interval '1 hour','America/Recife')",
    [list],
  );
  browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox"],
  });
    const context = await browser.newContext({
      viewport: { width: 1365, height: 900 },
    });
    await context.addInitScript(
      ({ token, user }) => {
        localStorage.setItem("orbit_token", token);
        localStorage.setItem("orbit_user", JSON.stringify(user));
      },
      { token, user },
    );
    const page = await context.newPage(),
      errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(
      `${process.env.WEB_ORIGIN || "http://localhost:3000"}/calendar`,
    );
    await page.getByRole("heading", { name: "Calendário", exact: true }).waitFor();
    await page.getByText("Scheduled browser card", { exact: false }).first().waitFor({ timeout: 15000 });
    const body=await page.locator("body").innerText();
    assert.match(body,/Scheduled browser card/);
    for (const name of ["Semana", "Dia", "Agenda", "Timeline", "Mês"]) {
      await page.getByRole("button", { name, exact: true }).click();
      await page
        .getByRole("heading", { name: "Calendário", exact: true })
        .waitFor();
    }
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(
      await page.evaluate(
        "document.documentElement.scrollWidth > window.innerWidth",
      ),
      false,
    );
    assert.deepEqual(errors, []);
    await context.close();
  } finally {
    const errors: unknown[] = [];
    try { await browser?.close(); } catch (error) { errors.push(error); }
    try {
      const boards = await db.query<{id:string}>("SELECT id FROM boards WHERE project_environment_id=$1", [project]);
      for (const { id } of boards) {
        const response = await fetch(`${api}/boards/${id}`, { method: "DELETE", headers: { authorization: `Bearer ${token}` } });
        assert.ok(response.ok || response.status === 404, "board cleanup failed");
      }
      await db.query("DELETE FROM project_environments WHERE id=$1 AND NOT EXISTS (SELECT 1 FROM boards WHERE project_environment_id=$1)", [project]);
    } catch (error) { errors.push(error); }
    try { await db.onModuleDestroy(); } catch (error) { errors.push(error); }
    if (errors.length) await Promise.reject(new AggregateError(errors, "fixture cleanup failed"));
  }
});
