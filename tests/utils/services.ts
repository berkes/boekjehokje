/**
 * Test service trees
 *
 * buildTestServices composes a subset of the real service tree with the
 * central fakes as dependencies — the same shape the composition root in
 * App.tsx builds, but with fakes for every repository and for the
 * authentication service. Unit tests use it (or the individual fakes) to
 * test one service without the state of others; integration tests in
 * tests/integration use it to test the interaction of two real services.
 */
import { CalendarService } from "../../src/services/calendar/CalendarService.ts";
import type { StoredEvent } from "../../src/services/calendar/CalendarEventRepositoryPort.ts";
import { EventFormatService } from "../../src/services/eventformat/EventFormatService.ts";
import { OverlapsService } from "../../src/services/overlaps/OverlapsService.ts";
import { PendingActionsService } from "../../src/services/pendingactions/PendingActionsService.ts";
import type { PendingActionsPort } from "../../src/services/pendingactions/PendingActionsPort.ts";
import { PermissionService } from "../../src/services/permissions/PermissionService.ts";
import { PreferencesService } from "../../src/services/preferences/PreferencesService.ts";
import { RoomsService } from "../../src/services/rooms/RoomsService.ts";
import type { AuthenticationServicePort } from "../../src/services/authentication/AuthenticationServicePort.ts";
import type { CalendarServicePort } from "../../src/services/calendar/CalendarServicePort.ts";
import type { ClockPort } from "../../src/services/clock/ClockPort.ts";
import type { EventFormatPort } from "../../src/services/eventformat/EventFormatPort.ts";
import type { OverlapsPort } from "../../src/services/overlaps/OverlapsPort.ts";
import type { PermissionServicePort } from "../../src/services/permissions/PermissionServicePort.ts";
import type { PreferencesPort } from "../../src/services/preferences/PreferencesPort.ts";
import type { RoomsPort } from "../../src/services/rooms/RoomsPort.ts";
import type { AuthenticatedUser } from "../../src/services/authentication/AuthenticationServicePort.ts";
import { FakeAuthenticationService, fakeSession } from "./authentication.ts";
import { FakeCalendarEventRepository } from "./calendar.ts";
import { FakeClock } from "./clock.ts";
import { InMemoryKeyValueStore, InMemorySessionStorage } from "./storage.ts";
import { FakeTimer } from "./timers.ts";

/**
 * A test tree: the composed services plus the fakes behind them
 */
export interface TestServices {
  services: {
    authentication: AuthenticationServicePort;
    calendar: CalendarServicePort;
    eventFormat: EventFormatPort;
    overlaps: OverlapsPort;
    permissions: PermissionServicePort;
    rooms: RoomsPort;
    clock: ClockPort;
    preferences: PreferencesPort;
    pendingActions: PendingActionsPort;
  };
  fakes: {
    authentication: FakeAuthenticationService;
    events: FakeCalendarEventRepository;
    clock: FakeClock;
    store: InMemoryKeyValueStore;
    sessionStorage: InMemorySessionStorage;
    timer: FakeTimer;
  };
}

/**
 * Options for buildTestServices
 */
export interface TestServicesOptions {
  /** The signed-in user (null: signed out; default: the fake user) */
  user?: AuthenticatedUser | null;
  /** The events the fake calendar repository starts with */
  events?: StoredEvent[];
  /** The fixed "now" of the fake clock */
  now?: Date;
}

/**
 * Compose a subset of the real service tree over the central fakes
 */
export function buildTestServices(
  options: TestServicesOptions = {},
): TestServices {
  const clock = new FakeClock(options.now);
  const sessionStorage = new InMemorySessionStorage();
  const authentication = new FakeAuthenticationService(
    options.user === null ? null : fakeSession(options.user ?? undefined),
  );
  const permissions = new PermissionService({ authentication });
  const events = new FakeCalendarEventRepository(options.events ?? []);
  const rooms = new RoomsService();
  const eventFormat = new EventFormatService({ rooms });
  const overlaps = new OverlapsService();
  const store = new InMemoryKeyValueStore();
  const preferences = new PreferencesService({ store });
  const calendar = new CalendarService({
    events,
    agendaList: events,
    preferences,
    authentication,
    permissions,
    clock,
    eventFormat,
    rooms,
  });
  const timer = new FakeTimer();
  const pendingActions = new PendingActionsService({
    calendar,
    rooms,
    timer,
  });

  return {
    services: {
      authentication,
      calendar,
      eventFormat,
      overlaps,
      permissions,
      rooms,
      clock,
      preferences,
      pendingActions,
    },
    fakes: { authentication, events, clock, store, sessionStorage, timer },
  };
}
