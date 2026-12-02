"use client";
import Icon from "./Icon";
import { proofOptions, type ProofChoices, type ProofType } from "@/lib/campaign-proof";
import { campaignProof } from "@/lib/dict/campaign-proof";
import type { Locale } from "@/lib/i18n";

export default function CampaignProofChoices({ locale, relation, category, choices, documents, busy, invalid, describedBy, onChange, onAdd, onRemove }: {
  locale: Locale; relation: string; category: string; choices: ProofChoices; documents: string[]; busy: boolean;
  invalid?: boolean; describedBy?: string;
  onChange: (choices: ProofChoices) => void; onAdd: (file: File, type: ProofType) => void; onRemove: (path: string) => void;
}) {
  const copy = campaignProof[locale];
  const assigned = new Set(Object.values(choices.evidence).flat());
  const unassigned = documents.filter(path => !assigned.has(path));
  const fileRow = (path: string, label: string) => <li key={path} className="row spread"><span><Icon name="lock" size={16} /> {label}</span><button type="button" className="btn small quiet" disabled={busy} aria-label={`${copy.remove}: ${label}`} onClick={() => onRemove(path)}><Icon name="trash" size={16} /></button></li>;
  return <fieldset className="field proof-options" tabIndex={-1} aria-invalid={invalid || undefined} aria-describedby={["supporting-proof-hint", describedBy].filter(Boolean).join(" ")}>
    <legend>{copy.supporting}</legend>
    <p id="supporting-proof-hint" className="small muted">{copy.hint}</p>
    {proofOptions(relation, category, choices).map(type => {
      const selected = Object.hasOwn(choices.evidence, type);
      return <div key={type} className={`proof-option${selected ? " selected" : ""}`}>
        <label className="check"><input type="checkbox" name={`proof-${type}`} checked={selected} disabled={busy} onChange={event => {
          const evidence = { ...choices.evidence };
          if (event.target.checked) evidence[type] = []; else delete evidence[type];
          onChange({ ...choices, evidence });
        }} /><span>{copy.evidence[type]}</span></label>
        {selected && <div className="stack tight proof-files">
          <ul className="stack tight">{(choices.evidence[type] ?? []).map((path, index) => fileRow(path, `${copy.evidence[type]} · ${index + 1}`))}</ul>
          {documents.length < 8 && <label className="upload-zone small"><input type="file" accept="image/*,application/pdf" disabled={busy} onChange={event => {
            const file = event.target.files?.[0]; event.target.value = ""; if (file) onAdd(file, type);
          }} /><Icon name="file" size={18} /><span>{copy.add}</span><span className="sr">{copy.evidence[type]}</span></label>}
        </div>}
      </div>;
    })}
    {unassigned.length > 0 && <div className="stack tight"><p>{copy.saved}</p><ul className="stack tight">{unassigned.map((path, index) => fileRow(path, `${copy.saved} · ${index + 1}`))}</ul></div>}
  </fieldset>;
}
