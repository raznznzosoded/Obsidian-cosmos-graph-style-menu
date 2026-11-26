import { expect, test } from "bun:test";
import { normalizeLanguage, translate } from "./i18n";

test("only supported saved languages are accepted", () => {
  expect(normalizeLanguage("en")).toBe("en");
  expect(normalizeLanguage("ru")).toBe("ru");
  for (const input of [null, undefined, "ENG", "constructor", {}, 42]) expect(normalizeLanguage(input)).toBe("ru");
});
test("hide and restore controls have distinct Russian and English labels", () => {
  expect(translate("ru", "hideUi")).toBe("Скрыть интерфейс");
  expect(translate("ru", "showUi")).toBe("Показать интерфейс");
  expect(translate("en", "hideUi")).toBe("Hide interface");
  expect(translate("en", "showUi")).toBe("Show interface");
});
test("dynamic messages translate without changing note paths", () => {
  const path = "Идеи/<не HTML>.md";
  expect(translate("en", "selected", { path })).toBe(`Selected: ${path} · demo data`);
  expect(translate("ru", "selected", { path })).toBe(`Выбрано: ${path} · демоданные`);
  expect(translate("en", "counts", { notes: 720, folders: 5 })).toBe("720 notes · 5 folders · demo data");
  expect(translate("en", "resume")).toBe("Resume");
});
