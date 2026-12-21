import { createClient } from "@aws-amplifygen3/backend-client-js";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";

export function adminClient() {
  const url = process.env.AMPLIFY_BACKEND_URL;
  if (!url) {
    throw new Error("AMPLIFY_BACKEND_URL is not set");
  }
  return createClient(url, {
    awsCredentialsProvider: fromNodeProviderChain(),
  });
}
