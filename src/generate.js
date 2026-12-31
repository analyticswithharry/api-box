// Builds a small fetch client from an OpenAPI 3 spec (no path or query parameters yet)
export const generate = (spec) => Object.entries(spec.paths).flatMap(([path, ops]) =>
  Object.entries(ops).map(([method, op]) => {
    const body = Boolean(op.requestBody);
    const verb = method.toUpperCase();
    const options = body
      ? `{ method: '${verb}', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }`
      : `{ method: '${verb}' }`;
    return `export const ${op.operationId} = (${body ? 'body' : ''}) =>\n  fetch('${path}', ${options}).then((r) => r.json());\n`;
  })).join('\n');
