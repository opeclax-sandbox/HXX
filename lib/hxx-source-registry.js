import registry from "../data/hxx-source-registry.json" with { type: "json" };
import { listAppleCmsProviderStatuses } from "./applecms-provider.js";
import { appleCmsCategories, appleCmsList } from "./applecms-provider-extended.js";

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
    configured: provider ? Boolean(provider.configured) : true,
    rightsStatus: provider ? (provider.rightsApproved ? "PROVIDER_APPROVED_METADATA_ONLY" : "PENDING_RIGHTS") : "PENDING_API_AND_DISTRIBUTION_RIGHTS",
    metadataEnabled: false, playbackEnabled: false
  };

  // Only a configured, rights-approved AppleCMS API may return categories and
  // per-video-approved metadata. All other sources receive a bodyless HEAD probe.
  if (provider?.configured && provider?.rightsApproved) {
    try {
      const [categoryResult, videoResult] = await Promise.all([
        appleCmsCategories(env, source.id),
        appleCmsList(env, source.id, { page: 1, limit: 20 })
      ]);
      return {
        ...base, connection: "API_VALID", metadataEnabled: true,
        categoryCount: categoryResult.categories.length,
        approvedMetadataCount: videoResult.items.length,
        metadataTotal: videoResult.total,
        checkedAt: new Date().toISOString()
      };
    } catch (error) {
      return {
        ...base, connection: "API_ERROR",
        errorCode: error?.code || "PROVIDER_API_ERROR",
        checkedAt: new Date().toISOString()
      };
    }
  }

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
      const metadataEnabled = Boolean(provider?.configured && provider?.rightsApproved);
      return {
        id: source.id, name: source.name, type: source.type, url: source.url, paths: source.paths,
        configured: provider ? provider.configured : true,
        rightsStatus: provider?.rightsApproved ? "PROVIDER_APPROVED_METADATA_ONLY" : provider ? "PENDING_RIGHTS" : "PENDING_API_AND_DISTRIBUTION_RIGHTS",
        connection: "NOT_CHECKED", metadataEnabled, playbackEnabled: false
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
