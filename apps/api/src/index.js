// Transitional rollout on main. Keep legacy OAuth/publishing intact until the
// coordinated migration and real provider checks have passed. Remove the
// legacy implementation once cutover has been verified.
import legacy from './legacy.js';
import membership from './membership.js';

const enabled = env => env.APNAFLOW_ACCESS_RULES_ENABLED === 'true';
export default {
  async fetch(request, env) {
    if (enabled(env)) return membership.fetch(request, env);
    // Existing owner entitlement RPC is already installed. Read it without
    // ever starting a trial while the coordinated rollout is disabled.
    if (request.method === 'GET' && new URL(request.url).pathname === '/api/entitlement') {
      return membership.fetch(request, {...env, SUBSCRIPTION_GATE_ENABLED:'false', MEDIA_RETENTION_ENABLED:'false'});
    }
    return legacy.fetch(request, env);
  },
  async scheduled(controller, env, ctx) {
    if (enabled(env) && env.MEDIA_RETENTION_ENABLED === 'true') {
      return membership.scheduled(controller, env, ctx);
    }
  },
};
