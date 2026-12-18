export const orbitContextRuntime='dev';
export const orbitProductName='Forge';
export const boardCreationFields=['title', 'background', 'workspace_id', 'project_environment_id', 'project_environment_name'] as const;
export const mfaRateLimits = {
  challenge:{action:'auth.mfa.change',perIdentity:5,perOrigin:20,windowMs:60*60*1000},
  confirmation:{action:'auth.mfa.confirm',perIdentity:10,perOrigin:30,windowMs:60*60*1000},
} as const;
