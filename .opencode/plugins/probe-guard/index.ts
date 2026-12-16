import { Plugin } from "@opencode/plugin"

// Secret env files: `.env`, `.env.local`, `backend/.env`, shell commands that
// mention them. Templates such as `.env.example` stay readable for agents.
const SECRET_ENV = /(^|[\s\\/'"=])\.env(?!\.example(?=$|[\s\\/.'";&|]))(?=$|[\s\\/.'";&|])/i

export function referencesSecretEnv(value: string): boolean {
  return SECRET_ENV.test(value)
}

export default Plugin.define({
  id: "probe-guard",
  async setup(ctx) {
    await ctx.permission.hook("evaluate", (event) => {
      if (event.resources.some((resource) => referencesSecretEnv(String(resource)))) {
        event.effect = "deny"
        event.message = "PROBE guard: .env files hold secrets; use .env.example instead."
      }
    })
  },
})
