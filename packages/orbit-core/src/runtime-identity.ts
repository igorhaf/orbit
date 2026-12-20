// Host-neutral identity for canonical-source tests. Product runtimes own their declarations.
export const orbitContextRuntime=process.env.ORBIT_TEST_RUNTIME||'unknown';
export const orbitProductName='Orbita';
export const boardCreationFields=['title','background','workspace_id','project_environment_id','project_environment_name'] as const;
