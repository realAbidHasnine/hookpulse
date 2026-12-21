import { createClient, type BackendClient } from "@aws-amplifygen3/backend-client-js";

let client: BackendClient | undefined;

export function getBackendClient(): BackendClient {
  if (!client) {
    const url = process.env.AMPLIFY_BACKEND_URL!;
    const publishableKey = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!;
    if (!url || !publishableKey) {
      throw new Error(
        "AMPLIFY_BACKEND_URL and AMPLIFY_BACKEND_PUBLISHABLE_KEY must be set",
      );
    }
    client = createClient(url, publishableKey, {
      auth: {
        sessionStore: "cookie",
      },
    });
  }
  return client;
}
