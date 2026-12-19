export function replyLanguage(choice: unknown) {
  return (
    "Write patient-facing text in " +
    (choice === "ur" ? "Urdu script" : choice === "roman" ? "Roman Urdu" : "plain English") +
    ". Keep field names and status tags in English."
  );
}
