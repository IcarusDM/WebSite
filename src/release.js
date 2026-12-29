// A hosted build supplies its content and artwork with the compiled application.
export const release = globalThis.icarusRelease;
export function artwork(name) {
  return release?.art[name] || "/" + name + ".webp";
}
