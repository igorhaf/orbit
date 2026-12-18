export const orbitContextRuntime='prod';
export const orbitProductName='Workspace';
export const boardCreationFields=['title', 'background', 'workspace_id', 'project_environment_id', 'project_environment_name'] as const;
export const mfaRateLimits = {
  challenge:{action:'account.mfa.challenge',perIdentity:5,perOrigin:20,windowMs:60*60*1000},
  confirmation:{action:'account.mfa.confirm',perIdentity:10,perOrigin:40,windowMs:15*60*1000},
} as const;
