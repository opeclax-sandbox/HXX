import registry from "../data/hxx-source-registry.json" with { type: "json" };
import { listAppleCmsProviderStatuses } from "./applecms-provider.js";

function classifyResponse(status) {
  if (status >= 200 && status < 300) return "REACHABLE";
  if ([301, 302, 303, 307, 308].includes(status)) return "REDIRECTED_NOT_FOLLOWED";
  if (status === 405 || status === 501) return "REACHABLE_METHOD_UNSUPPORTED";
  if (status >= 500) return "UPSTREAM_ERROR";
  return "HTTP_ERROR";
}

async function probe(source, env, provider) {
  const configuredUrl = provider && env[source.envKey] ? env[source.envKey] : source.url;
  const base = {
    id: source.id, name: source.name, type: source.type, url: source.url, paths: source.paths,
    configured: provider ? Boolean(env[source.envKey]) : true,
    rightsStatus: provider ? (provider.rightsApproved ? "PROVIDER_APPROVED_METADATA_ONLY" : "PENDING_RIGHTS") : "PENDING_API_AND_DISTRIBUTION_RIGHTS",
    metadataEnabled: false, playbackEnabled: false
  };
  try {
    const response = await fetch(configuredUrl, {
      method: "HEAD", redirect: "manual",
      headers: { Accept: "application/json, text/html;q=0.9", "User-Agent": "HXX-Source-Registry/1.0" },
      signal: AbortSignal.timeout(8000)
    });
    return { ...base, connection: classifyResponse(response.status), httpStatus: response.status, checkedAt: new Date().toISOString() };
  } catch (error) {
    return { ...base, connection: "UNREACHABLE", error: error?.name === "TimeoutError" ? "TIMEOUT" : "CONNECTION_FAILED", checkedAt: new Date().toISOString() };
  }
}

export async function getHxxSourceRegistry(env = process.env, { checkConnections = true } = {}) {
  const providers = new Map(listAppleCmsProviderStatuses(env).map(item => [item.id, item]));
  const sources = registry.sources;
  if (!checkConnections) {
    return sources.map(source => {
      const provider = providers.get(source.id);
      return {
        id: source.id, name: source.name, type: source.type, url: source.url, paths: source.paths,
        configured: provider ? provider.configured : true,
        rightsStatus: provider?.rightsApproved ? "PROVIDER_APPROVED_METADATA_ONLY" : provider ? "PENDING_RIGHTS" : "PENDING_API_AND_DISTRIBUTION_RIGHTS",
        connection: "NOT_CHECKED", metadataEnabled: false, playbackEnabled: false
      };
    });
  }
  const results = new Array(sources.length);
  let cursor = 0;
  const workers = Array.from({ length: 4 }, async () => {
    while (cursor < sources.length) {
      const index = cursor++;
      const source = sources[index];
      results[index] = await probe(source, env, providers.get(source.id));
    }
  });
  await Promise.all(workers);
  return results;
}

export const HXX_SOURCE_COUNT = registry.sources.length;
