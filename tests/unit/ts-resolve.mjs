// Node's type stripping needs explicit extensions for relative imports.
// Next.js resolves extensionless TS imports itself, so the app code keeps
// `./crc`; tests add the extension at resolve time instead.
export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith(".") && !/\.[a-z0-9]+$/i.test(specifier)) {
    try {
      return await nextResolve(`${specifier}.ts`, context)
    } catch {
      // Fall through to the original specifier.
    }
  }
  return nextResolve(specifier, context)
}
