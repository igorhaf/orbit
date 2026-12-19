export const identifier=(value:unknown):value is string=>typeof value==='string'&&/^[a-z][a-z0-9_-]{0,79}$/.test(value);
export const isId=(value:unknown):value is string=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
