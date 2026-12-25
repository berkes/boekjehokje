import type { CalendarAgenda } from "./CalendarServicePort.ts";

export interface CalendarListRepositoryPort {
  fetchAgendas(): Promise<CalendarAgenda[]>;
}
