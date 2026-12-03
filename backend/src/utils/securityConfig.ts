export class SecurityError extends Error {
  constructor(public code: string, message: string, public status = 503) {
    super(message);
  }
}

export function requiredSecret(name: string): string {
  const value = process.env[name];
  if (!value || value.length < 32) {
    throw new SecurityError('SECURITY_CONFIGURATION_REQUIRED', `${name} must be configured with at least 32 characters.`);
  }
  return value;
}
