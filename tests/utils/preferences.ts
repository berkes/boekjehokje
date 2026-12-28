import type { PreferencesPort } from "../../src/services/preferences/PreferencesPort.ts";

export class FakePreferencesService implements PreferencesPort {
  private bookerName = "";
  private bookerContact = "";
  private hiddenRooms: ReadonlySet<string> | null = null;
  private inDigitaleWerkplaats = false;
  private personalAgendaId: string | null = null;

  getBookerName(): string {
    return this.bookerName;
  }

  saveBookerName(name: string): void {
    this.bookerName = name;
  }

  getBookerContact(): string {
    return this.bookerContact;
  }

  saveBookerContact(contact: string): void {
    this.bookerContact = contact;
  }

  getHiddenRooms(): ReadonlySet<string> | null {
    return this.hiddenRooms;
  }

  saveHiddenRooms(hidden: ReadonlySet<string>): void {
    this.hiddenRooms = new Set(hidden);
  }

  getInDigitaleWerkplaats(): boolean {
    return this.inDigitaleWerkplaats;
  }

  saveInDigitaleWerkplaats(inDigitaleWerkplaats: boolean): void {
    this.inDigitaleWerkplaats = inDigitaleWerkplaats;
  }

  getPersonalAgendaId(): string | null {
    return this.personalAgendaId;
  }

  savePersonalAgendaId(agendaId: string | null): void {
    this.personalAgendaId = agendaId;
  }
}
