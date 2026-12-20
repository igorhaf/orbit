/** Start and finish must execute in the same uninterrupted synchronous section. */
export type SynchronousCpuMeter=()=>()=>number|null;
