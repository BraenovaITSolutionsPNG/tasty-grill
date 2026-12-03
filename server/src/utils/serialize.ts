// Converts Mongoose documents (with _id/__v) into plain API objects using `id`.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function serialize<T = any>(doc: unknown): T {
  if (Array.isArray(doc)) {
    return doc.map((d) => serialize(d)) as unknown as T;
  }
  if (doc && typeof doc === 'object') {
    const obj = doc as Record<string, unknown>;
    const plain: Record<string, unknown> =
      typeof obj.toObject === 'function' ? (obj.toObject as () => Record<string, unknown>)() : { ...obj };
    if (plain._id !== undefined) {
      plain.id = String(plain._id);
      delete plain._id;
    }
    delete plain.__v;
    // Recurse into nested arrays/objects that are not dates.
    for (const key of Object.keys(plain)) {
      const value = plain[key];
      if (Array.isArray(value) || (value && typeof value === 'object' && !(value instanceof Date))) {
        plain[key] = serialize(value);
      }
    }
    return plain as T;
  }
  return doc as T;
}