import { passkeyClient } from "@better-auth/passkey/client"
import { emailOTPClient, organizationClient } from "better-auth/client/plugins"
import { createAuthClient } from "better-auth/react"

export const authClient = createAuthClient({ plugins: [organizationClient(), emailOTPClient(), passkeyClient()] })

// A passkey prompt the person closed or that timed out (the browser's NotAllowedError, which @simplewebauthn
// passes through), or one replaced by another request. Saying nothing is right for all of them.
export const PASSKEY_CANCELLED = new Set(["ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY", "ERROR_CEREMONY_ABORTED", "AUTH_CANCELLED"])
