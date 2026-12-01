import { expect, MOCK_USER, test } from "../fixtures/auth.ts";
import { LandingPage } from "../pages/LandingPage.ts";
import { OverviewPage } from "../pages/OverviewPage.ts";

/**
 * The expired-session path (issue #67, fix of #23): when the calendar API
 * answers 401, the app re-establishes the session silently (GIS
 * `requestAccessToken({prompt: ""})` + one retry). When that re-request
 * succeeds, the board loads as usual; when it cannot (the user's Google
 * session is gone), the app ends the session and the landing page shows
 * "Je sessie is verlopen. Log opnieuw in." — no raw "401" error text.
 *
 * The WireMock scenario "calendar-401" answers 401 for one request, but
 * only for requests carrying this spec's unique access token, so parallel
 * specs (which use the fixture's token) are never affected; the 401 flips
 * the scenario back to "Started", so the retried request hits the normal
 * stub. The localStorage flag `boekjehokje_e2e_refresh` stubs the silent
 * token re-request deterministically ("fail"/"succeed") — the GIS token
 * client cannot be pointed at the mock (seam documented in AGENTS.md).
 *
 * The two tests share the scenario and the token, so they run serially.
 */

test.describe.configure({ mode: "serial" });

/** The WireMock admin API of the google-mock container */
const MOCK_ADMIN = "http://localhost:8081/__admin";

/** The scenario that flips the events endpoint to 401 for one request */
const SCENARIO = "calendar-401";

/**
 * This spec's unique access token: the 401 mapping matches on it, so only
 * this spec's requests can ever get a 401, never a parallel spec's.
 */
const UNIQUE_TOKEN = "e2e-401-access-token";

/** One recorded request in the WireMock request journal */
interface RecordedRequest {
  request: { method: string; url: string; headers: Record<string, string> };
}

/** The Authorization header of a recorded request, case-insensitive */
function authorizationOf(request: RecordedRequest): string | undefined {
  return Object.entries(request.request.headers).find(([key]) =>
    key.toLowerCase() === "authorization"
  )?.[1];
}

/** The GET requests this spec made against the mocked events endpoint */
async function ownEventRequests(
  page: import("@playwright/test").Page,
): Promise<RecordedRequest[]> {
  const journal = await (await page.request.get(`${MOCK_ADMIN}/requests`))
    .json() as { requests: RecordedRequest[] };
  return journal.requests.filter((r) => {
    const auth = authorizationOf(r);
    // WireMock journals relative URLs, the local loopback mock absolute ones
    const pathname = new URL(r.request.url, MOCK_ADMIN).pathname;
    return r.request.method === "GET" &&
      pathname.includes("/calendar/v3/calendars/") &&
      pathname.endsWith("/events") &&
      (auth === `Bearer ${UNIQUE_TOKEN}` ||
        auth === "Bearer e2e-refreshed-access-token");
  });
}

/** Switch the events endpoint to 401 (or back to normal) */
async function setScenarioState(
  page: import("@playwright/test").Page,
  state: "Started" | "Unauthorized",
): Promise<void> {
  const response = await page.request.put(
    `${MOCK_ADMIN}/scenarios/${SCENARIO}/state`,
    { data: { state } },
  );
  expect(response.ok()).toBe(true);
}

/** Reset all WireMock scenarios to their initial state */
async function resetScenarios(
  page: import("@playwright/test").Page,
): Promise<void> {
  await page.request.post(`${MOCK_ADMIN}/scenarios/reset`);
}

/**
 * Clear the WireMock request journal, so a test only sees its own requests
 * (parallel specs share the mock; nothing else reads the journal)
 */
async function resetJournal(
  page: import("@playwright/test").Page,
): Promise<void> {
  await page.request.delete(`${MOCK_ADMIN}/requests`);
}

/**
 * Seed the fake session with this spec's unique access token (on top of the
 * fixture's session) and stub the silent access-token re-request through
 * the e2e seam
 */
async function seedSessionWithUniqueToken(
  page: import("@playwright/test").Page,
  refreshMode: "fail" | "succeed",
): Promise<void> {
  await page.addInitScript(
    (args: {
      token: string;
      mode: string;
      user: { name: string; email: string };
    }) => {
      // deno-lint-ignore no-window
      window.localStorage.setItem(
        "boekjehokje_authentication",
        JSON.stringify({
          user: args.user,
          tokens: {
            accessToken: args.token,
            tokenType: "Bearer",
            expiresAt: Date.now() + 3_600_000,
          },
        }),
      );
      // deno-lint-ignore no-window
      window.localStorage.setItem("boekjehokje_e2e_refresh", args.mode);
    },
    { token: UNIQUE_TOKEN, mode: refreshMode, user: { ...MOCK_USER } },
  );
}

/**
 * Given I am signed in, the calendar API answers 401 and no silent
 * access-token re-request is possible
 * When the app loads the overview
 * Then the session is ended and the landing page shows
 * "Je sessie is verlopen. Log opnieuw in." next to the sign-in button
 * And no raw "401" error text is shown and no refreshed token was issued
 * So that a regression in the useCalendar -> expireSession -> landing
 * wiring is caught (#67).
 */
test("A 401 from the calendar API without a possible silent refresh ends the session with a Dutch message", async ({ authedPage }) => {
  await seedSessionWithUniqueToken(authedPage, "fail");
  await setScenarioState(authedPage, "Unauthorized");
  await resetJournal(authedPage);

  try {
    await authedPage.goto("/");
    const landing = new LandingPage(authedPage);

    await expect(
      authedPage.getByRole("alert").filter({
        hasText: "Je sessie is verlopen. Log opnieuw in.",
      }),
    ).toHaveText("Je sessie is verlopen. Log opnieuw in.");
    await landing.assertShowsSignInInvitation();
    await expect(authedPage.getByText(/401/)).toHaveCount(0);
    // The failed refresh never produced a new token
    const requests = await ownEventRequests(authedPage);
    expect(requests.length).toBeGreaterThan(0);
    expect(requests.map(authorizationOf)).toEqual(
      requests.map(() => `Bearer ${UNIQUE_TOKEN}`),
    );
  } finally {
    // Leave the scenario in its normal state for the other specs
    await resetScenarios(authedPage);
  }
});

/**
 * Given I am signed in, the calendar API answers 401 once and the silent
 * access-token re-request succeeds (the user's Google session is active)
 * When the app loads the overview
 * Then the request is retried with the refreshed token and the board
 * loads as usual, with no session-expired message
 * So that the silent-recovery branch of the #23 fix is covered (#67).
 */
test("A 401 from the calendar API is recovered silently when the token re-request succeeds", async ({ authedPage }) => {
  await seedSessionWithUniqueToken(authedPage, "succeed");
  await setScenarioState(authedPage, "Unauthorized");
  await resetJournal(authedPage);

  try {
    const overview = await new OverviewPage(authedPage).goto();
    await overview.assertShowsAllRooms();

    await expect(
      authedPage.getByText("Je sessie is verlopen. Log opnieuw in."),
    ).toHaveCount(0);
    // First call with the seeded token (401), the retry with the refreshed
    // one (the board may also reload once more in dev StrictMode, with the
    // seeded token — the journal order is not guaranteed, so assert that
    // both tokens were sent: a refreshed token can only follow a 401 on
    // the seeded one)
    await expect
      .poll(async () =>
        (await ownEventRequests(authedPage)).map(authorizationOf)
      )
      .toContain("Bearer e2e-refreshed-access-token");
    const auths = (await ownEventRequests(authedPage)).map(authorizationOf);
    expect(auths, `journal auths: ${auths}`).toContain(
      `Bearer ${UNIQUE_TOKEN}`,
    );
  } finally {
    // Leave the scenario in its normal state for the other specs
    await resetScenarios(authedPage);
  }
});
