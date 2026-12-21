import { type ClientSchema, a, defineData } from '@aws-amplify/backend';

/* ============================================================================
 * HookPulse real backend schema.
 *
 * Two models replace the old placeholder `Todo`:
 *   - Endpoint: a destination webhook target with its own circuit breaker state.
 *   - WebhookEvent: a signed outbound delivery with its attempt timeline.
 *
 * Authorization uses `allow.guest()` (unauthenticated identity pool access) so
 * the dashboard works immediately for hackathon demo purposes. Swap to
 * `allow.owner()` / `allow.authenticated()` for a production deployment.
 * ==========================================================================*/
const schema = a.schema({
  Endpoint: a
    .model({
      name: a.string().required(),
      targetUrl: a.string().required(),
      signingSecret: a.string().required(),
      circuitState: a.enum(['CLOSED', 'HALF_OPEN', 'OPEN']),
      failureCount: a.integer().required(),
      lastFailureAt: a.datetime(),
      isActive: a.boolean().required(),
    })
    .authorization((allow) => [allow.guest()]),

  WebhookEvent: a
    .model({
      endpointId: a.string().required(),
      eventType: a.string().required(),
      payload: a.json(),
      signature: a.string(),
      status: a.enum(['QUEUED', 'RETRYING', 'DEAD', 'DELIVERED']),
      attemptCount: a.integer().required(),
      httpStatus: a.integer(),
      responseBody: a.string(),
      latencyMs: a.integer(),
      timeline: a.json(),
    })
    .authorization((allow) => [allow.guest()]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'identityPool',
  },
});
