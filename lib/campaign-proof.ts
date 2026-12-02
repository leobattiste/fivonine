export const IDENTITY_TYPES = ["government_id", "national_id", "passport", "drivers_license", "residence_permit"] as const;
export type IdentityType = (typeof IDENTITY_TYPES)[number];
export const PROOF_TYPES = ["authorization", "relationship", "organization_registration", "medical", "education", "funeral", "damage", "budget", "invoice", "residency", "legal", "project_plan", "other"] as const;
export type ProofType = (typeof PROOF_TYPES)[number];
export type ProofChoices = { identity: IdentityType; evidence: Partial<Record<ProofType, string[]>> };

const BY_CATEGORY: Record<string, ProofType[]> = {
  agriculture: ["budget", "invoice"], "arts-culture": ["project_plan", "budget"],
  business: ["budget", "invoice"], community: ["project_plan", "budget"],
  "disability-accessibility": ["medical", "budget"], "disaster-relief": ["damage", "budget"],
  education: ["education", "invoice"], employment: ["budget", "invoice"],
  environment: ["project_plan", "budget"], "family-children": ["relationship", "invoice"],
  food: ["invoice", "budget"], funeral: ["funeral", "invoice"], housing: ["residency", "damage", "budget"],
  "immigration-relocation": ["residency", "legal", "budget"], "legal-assistance": ["legal", "invoice"],
  medical: ["medical", "invoice"], "mental-health": ["medical", "invoice"],
  "religious-spiritual": ["project_plan", "budget"], emergency: ["damage", "budget"],
  "sports-recreation": ["project_plan", "budget"], technology: ["budget", "invoice"],
  transportation: ["budget", "invoice"], "water-sanitation": ["project_plan", "budget"], other: ["budget"],
};

/** Suggestions change with the campaign; previously selected documents remain available. */
export function proofOptions(relation: string, category: string, selected: ProofChoices): ProofType[] {
  const recipient: ProofType[] = relation === "organization" ? ["organization_registration", "authorization"]
    : relation && relation !== "self" ? ["authorization", "relationship"] : [];
  return Array.from(new Set([...recipient, ...(Object.hasOwn(BY_CATEGORY, category) ? BY_CATEGORY[category] : []),
    ...PROOF_TYPES.filter(type => Object.hasOwn(selected.evidence, type)), "other" as const]));
}

/** Classifications can reference only attachments already authorized for this campaign. */
export function normalizeProofChoices(value: unknown, documents: readonly string[]): ProofChoices {
  const input = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  const identity = IDENTITY_TYPES.find(type => type === input.identity) ?? "government_id";
  const raw = input.evidence && typeof input.evidence === "object" && !Array.isArray(input.evidence) ? input.evidence as Record<string, unknown> : {};
  const allowed = new Set(documents.slice(0, 8)), assigned = new Set<string>();
  const evidence: ProofChoices["evidence"] = {};
  for (const type of PROOF_TYPES) {
    if (!Object.hasOwn(raw, type) || !Array.isArray(raw[type])) continue;
    evidence[type] = (raw[type] as unknown[]).filter((path): path is string =>
      typeof path === "string" && allowed.has(path) && !assigned.has(path) && Boolean(assigned.add(path))).slice(0, 8);
  }
  return { identity, evidence };
}
