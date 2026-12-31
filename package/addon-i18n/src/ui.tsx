import { useSyncExternalStore } from "react";
import { resolveLocale, languages } from "./locale.js";
import { english } from "./messages.js";
const key = "xv-language";
let choice =
  typeof window === "undefined"
    ? "auto"
    : (localStorage.getItem(key) ?? "auto");
const listeners = new Set<() => void>();
export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
function current() {
  return resolveLocale(
    choice,
    typeof navigator === "undefined" ? [] : navigator.languages,
  );
}
if (typeof document !== "undefined") document.documentElement.lang = current();
export function useLanguage() {
  return useSyncExternalStore(
    subscribe,
    () => choice,
    () => "auto",
  );
}
export function t(message: keyof typeof english) {
  return current() === "en" ? english[message] : message;
}
export function LanguagePicker() {
  const value = useLanguage();
  return (
    <select
      className="x-input xv-language"
      aria-label={current() === "en" ? "Language" : "Bahasa"}
      value={value}
      onChange={(e) => {
        choice = e.target.value;
        localStorage.setItem(key, choice);
        document.documentElement.lang = current();
        listeners.forEach((fn) => fn());
      }}
    >
      <option value="auto">Auto · {current().toUpperCase()}</option>
      {Object.entries(languages).map(([id, label]) => (
        <option key={id} value={id}>
          {label}
        </option>
      ))}
    </select>
  );
}
