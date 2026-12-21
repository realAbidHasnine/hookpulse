import { cookies } from "next/headers";
import { createServerAuth } from "@aws-amplifygen3/auth-js/server";

export type ServerUser = {
  id: string;
  email?: string;
  name?: string;
};

export async function getServerUser(): Promise<ServerUser | null> {
  const url = process.env.AMPLIFY_BACKEND_URL;
  const publishableKey = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
  if (!url || !publishableKey) {
    return null;
  }

  const auth = createServerAuth({
    baseUrl: `${url}/auth`,
    publishableKey,
    cookies: await cookies(),
  });

  const { data, error } = await auth.getUser();
  if (error || !data.user) {
    return null;
  }

  return {
    id: data.user.id,
    email: data.user.email,
    name: data.user.name,
  };
}
