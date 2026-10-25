export function formatSchoolName(name) {
  if (typeof name !== "string") return "";

  return name
    .toLocaleLowerCase("en")
    .replace(/(^|[\s'-])(\p{L})/gu, (_match, separator, letter) =>
      separator + letter.toLocaleUpperCase("en"),
    );
}
