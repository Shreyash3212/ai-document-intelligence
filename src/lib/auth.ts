import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { nextCookies } from "better-auth/next-js";
import { env } from "../config/env";
import { db } from "../db";
import * as schema from "../db/schema";
import { CLIENT_IP_HEADER } from "./client-ip";

export const auth = betterAuth({
  baseURL: env.APP_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
  advanced: {
    ipAddress: {
      // Only read the address from a header our own route sets (see the auth route).
      ipAddressHeaders: [CLIENT_IP_HEADER],
    },
  },
  plugins: [nextCookies()],
});