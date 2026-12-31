// Client code from an OpenAPI 3 spec (query parameters are not generated yet)
export const generate = (spec, lang) => Object.entries(spec.paths || {}).flatMap(([path, ops]) =>
  Object.entries(ops).filter(([m]) => /^(get|post|put|patch|delete)$/.test(m)).map(([m, op]) => {
    const name = (op.operationId || m + path).replace(/\W/g, '_');
    const args = [...path.matchAll(/{(\w+)}/g)].map((x) => x[1]);
    if (op.requestBody) args.push('body');
    if (lang === 'cURL') return `curl -X ${m.toUpperCase()} "$BASE_URL${path}"` + (op.requestBody ? ` -H 'Content-Type: application/json' -d '{}'` : '');
    if (lang === 'Python') return `def ${name}(${args.join(', ')}):\n    return requests.${m}(BASE_URL + f"${path}"${op.requestBody ? ', json=body' : ''}).json()`;
    const body = op.requestBody ? `, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)` : '';
    return `export const ${name} = (${args.join(', ')}) =>\n  fetch(\`${path.replace(/{/g, '${')}\`, { method: '${m.toUpperCase()}'${body} }).then((r) => r.json());`;
  })).join('\n\n');
