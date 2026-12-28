/**
 * Unit tests for the preferences service
 *
 * The preferences (booker name and contact, hidden room columns) are user
 * preferences, stored through the injected key-value store repository
 * (never business data). Tests use the central in-memory fake from
 * tests/utils and never touch real localStorage.
 */
import { assert, assertEquals } from "@std/assert";
import { InMemoryKeyValueStore } from "../../../utils/index.ts";
import type { KeyValueStorePort } from "../../../../src/services/preferences/KeyValueStorePort.ts";
import { PreferencesService } from "../../../../src/services/preferences/PreferencesService.ts";

function makeService(store: KeyValueStorePort = new InMemoryKeyValueStore()) {
  return { service: new PreferencesService({ store }), store };
}

Deno.test("getBookerName returns an empty name when nothing is stored", () => {
  assertEquals(makeService().service.getBookerName(), "");
});

Deno.test("saveBookerName persists the name and getBookerName reads it back", () => {
  const { service } = makeService();

  service.saveBookerName("Bèr de Tester");

  assertEquals(service.getBookerName(), "Bèr de Tester");
});

Deno.test("getBookerName returns an empty name for invalid stored data", () => {
  const store = new InMemoryKeyValueStore();
  store.write("boekjehokje_booker_name", "{not json");
  const { service } = makeService(store);

  assertEquals(service.getBookerName(), "");
});

Deno.test("getBookerName returns an empty name for a non-string value", () => {
  const store = new InMemoryKeyValueStore();
  store.write("boekjehokje_booker_name", JSON.stringify(42));
  const { service } = makeService(store);

  assertEquals(service.getBookerName(), "");
});

Deno.test("getBookerContact returns an empty contact when nothing is stored", () => {
  assertEquals(makeService().service.getBookerContact(), "");
});

Deno.test("saveBookerContact persists the contact and getBookerContact reads it back", () => {
  const { service } = makeService();

  service.saveBookerContact("ber@boekjehokje.test");

  assertEquals(service.getBookerContact(), "ber@boekjehokje.test");
});

Deno.test("getBookerContact returns an empty contact for invalid stored data", () => {
  const store = new InMemoryKeyValueStore();
  store.write("boekjehokje_booker_contact", "{not json");
  const { service } = makeService(store);

  assertEquals(service.getBookerContact(), "");
});

Deno.test("getBookerContact returns an empty contact for a non-string value", () => {
  const store = new InMemoryKeyValueStore();
  store.write("boekjehokje_booker_contact", JSON.stringify(42));
  const { service } = makeService(store);

  assertEquals(service.getBookerContact(), "");
});

Deno.test("getInDigitaleWerkplaats defaults to false when nothing is stored (issue #43)", () => {
  assertEquals(makeService().service.getInDigitaleWerkplaats(), false);
});

Deno.test("saveInDigitaleWerkplaats persists the declaration and getInDigitaleWerkplaats reads it back", () => {
  const { service } = makeService();

  service.saveInDigitaleWerkplaats(true);
  assertEquals(service.getInDigitaleWerkplaats(), true);

  service.saveInDigitaleWerkplaats(false);
  assertEquals(service.getInDigitaleWerkplaats(), false);
});

Deno.test("getInDigitaleWerkplaats returns false for invalid stored data", () => {
  const store = new InMemoryKeyValueStore();
  store.write("boekjehokje_in_digitale_werkplaats", "{not json");
  assertEquals(makeService(store).service.getInDigitaleWerkplaats(), false);

  const store2 = new InMemoryKeyValueStore();
  store2.write(
    "boekjehokje_in_digitale_werkplaats",
    JSON.stringify("ja"),
  );
  assertEquals(makeService(store2).service.getInDigitaleWerkplaats(), false);
});

Deno.test("getPersonalAgendaId returns null when no agenda is selected", () => {
  assertEquals(makeService().service.getPersonalAgendaId(), null);
});

Deno.test("savePersonalAgendaId persists the selection and can clear it", () => {
  const { service } = makeService();

  service.savePersonalAgendaId("personal@boekjehokje.test");
  assertEquals(
    service.getPersonalAgendaId(),
    "personal@boekjehokje.test",
  );

  service.savePersonalAgendaId(null);
  assertEquals(service.getPersonalAgendaId(), null);
});

Deno.test("getPersonalAgendaId returns null for invalid stored data", () => {
  const store = new InMemoryKeyValueStore();
  store.write("boekjehokje_personal_agenda_id", "{not json");
  assertEquals(makeService(store).service.getPersonalAgendaId(), null);

  const nonStringStore = new InMemoryKeyValueStore();
  nonStringStore.write("boekjehokje_personal_agenda_id", JSON.stringify(42));
  assertEquals(
    makeService(nonStringStore).service.getPersonalAgendaId(),
    null,
  );

  const emptyStore = new InMemoryKeyValueStore();
  emptyStore.write("boekjehokje_personal_agenda_id", JSON.stringify(" "));
  assertEquals(makeService(emptyStore).service.getPersonalAgendaId(), null);
});

Deno.test("getHiddenRooms returns null when nothing is stored", () => {
  assertEquals(makeService().service.getHiddenRooms(), null);
});

Deno.test("getHiddenRooms returns an empty set when an empty array was stored", () => {
  const store = new InMemoryKeyValueStore();
  store.write("boekjehokje_hidden_rooms", "[]");
  const { service } = makeService(store);

  assertEquals(service.getHiddenRooms(), new Set());
});

Deno.test("getHiddenRooms returns the stored room ids", () => {
  const store = new InMemoryKeyValueStore();
  store.write(
    "boekjehokje_hidden_rooms",
    '["Kletshok 03","Kletshok 04"]',
  );
  const { service } = makeService(store);

  assertEquals(
    service.getHiddenRooms(),
    new Set(["Kletshok 03", "Kletshok 04"]),
  );
});

Deno.test("getHiddenRooms returns null for invalid JSON", () => {
  const store = new InMemoryKeyValueStore();
  store.write("boekjehokje_hidden_rooms", "[not json");
  const { service } = makeService(store);

  assertEquals(service.getHiddenRooms(), null);
});

Deno.test("getHiddenRooms returns null for a non-array value", () => {
  const store = new InMemoryKeyValueStore();
  store.write("boekjehokje_hidden_rooms", '"Kletshok 03"');
  const { service } = makeService(store);

  assertEquals(service.getHiddenRooms(), null);
});

Deno.test("getHiddenRooms ignores non-string entries", () => {
  const store = new InMemoryKeyValueStore();
  store.write("boekjehokje_hidden_rooms", '["Kletshok 03",5,null]');
  const { service } = makeService(store);

  assertEquals(service.getHiddenRooms(), new Set(["Kletshok 03"]));
});

Deno.test("saveHiddenRooms stores the hidden rooms as JSON", () => {
  const store = new InMemoryKeyValueStore();
  const { service } = makeService(store);

  service.saveHiddenRooms(new Set(["Kletshok 03"]));

  assertEquals(
    store.read("boekjehokje_hidden_rooms"),
    '["Kletshok 03"]',
  );
});

Deno.test("saveHiddenRooms round-trips through getHiddenRooms", () => {
  const { service } = makeService();
  const hidden = new Set(["Kletshok 03", "Kletshok 05"]);

  service.saveHiddenRooms(hidden);

  assertEquals(service.getHiddenRooms(), hidden);
});

Deno.test("the service does not throw when the store fails", () => {
  const failing: KeyValueStorePort = {
    read: () => {
      throw new Error("storage broken");
    },
    write: () => {
      throw new Error("quota exceeded");
    },
  };
  const { service } = makeService(failing);

  try {
    service.saveBookerName("Bèr de Tester");
    service.saveBookerContact("ber@boekjehokje.test");
    service.saveHiddenRooms(new Set(["Kletshok 03"]));
    service.savePersonalAgendaId("personal@boekjehokje.test");
    assertEquals(service.getBookerName(), "");
    assertEquals(service.getBookerContact(), "");
    assertEquals(service.getHiddenRooms(), null);
    assertEquals(service.getPersonalAgendaId(), null);
  } catch {
    assert(false, "preference operations should not throw");
  }
});
