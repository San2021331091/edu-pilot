export function accessSecret(): string {
  return process.env.JWT_ACCESS_SECRET ?? (process.env.NODE_ENV === 'production'
    ? fail('JWT_ACCESS_SECRET')
    : 'local-only-edupilot-access-secret-change-me');
}

export function refreshSecret(): string {
  return process.env.JWT_REFRESH_SECRET ?? (process.env.NODE_ENV === 'production'
    ? fail('JWT_REFRESH_SECRET')
    : 'local-only-edupilot-refresh-secret-change-me');
}

function fail(key: string): never {
  throw new Error(`${key} must be configured in production.`);
}
