export const discoveryCategories=['technical_observation','dependency_candidate','risk_candidate','hypothesis','incompatibility_report','decision_proposal','documentation_reference'] as const;
export type DiscoveryCategory=typeof discoveryCategories[number];
