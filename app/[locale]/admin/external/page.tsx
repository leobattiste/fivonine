import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { isLocale, locales, type Locale } from "@/lib/i18n";
import { getCurator, listExternalCampaigns } from "@/lib/external-data";
import { getCategories } from "@/lib/data";
import { countryOptions } from "@/lib/countries";
import {
  saveExternalCampaign,
  saveCuratorProfile,
} from "@/app/external-actions";
import ActionForm, { Submit } from "@/components/ActionForm";
import type { ExternalCampaign, Localized } from "@/lib/external-campaigns";
export const metadata = {
  title: "External campaigns",
  robots: { index: false },
};
function TranslationFields({
  name,
  label,
  values,
  area = false,
}: {
  name: string;
  label: string;
  values?: Localized;
  area?: boolean;
}) {
  return (
    <div className="stack">
      {locales.map((l) => (
        <label key={l} className="field">
          <span>
            {label} · {l.toUpperCase()}
            {l === "en" ? " (required)" : " (optional)"}
          </span>
          {area ? (
            <textarea
              className="input"
              name={`${name}_${l}`}
              rows={3}
              required={l === "en"}
              maxLength={name === "bio" ? 2000 : 3000}
              defaultValue={values?.[l] ?? ""}
            />
          ) : (
            <input
              className="input"
              name={`${name}_${l}`}
              required={l === "en"}
              maxLength={160}
              defaultValue={values?.[l] ?? ""}
            />
          )}
        </label>
      ))}
    </div>
  );
}
function CampaignForm({
  campaign: c,
  locale,
  categories,
}: {
  campaign?: ExternalCampaign;
  locale: Locale;
  categories: { slug: string; name_en: string }[];
}) {
  return (
    <ActionForm action={saveExternalCampaign} className="external-admin-form">
      <input type="hidden" name="locale" value={locale} />
      {c && <input type="hidden" name="id" value={c.id} />}
      <label className="field">
        <span>Original GoFundMe or Givebutter campaign URL</span>
        <input
          className="input"
          name="source_url"
          type="url"
          required
          defaultValue={c?.source_url}
          maxLength={2048}
        />
      </label>
      <label className="field">
        <span>Original organizer</span>
        <input
          className="input"
          name="organizer"
          required
          defaultValue={c?.organizer}
          maxLength={160}
        />
      </label>
      <TranslationFields name="title" label="Title" values={c?.title} />
      <TranslationFields
        name="summary"
        label="Original summary written for Yonkoutmen"
        values={c?.summary}
        area
      />
      <div className="cols-2">
        <label className="field">
          <span>Category</span>
          <select
            name="category"
            className="input"
            defaultValue={c?.category ?? "other"}
          >
            {categories.map((cat) => (
              <option key={cat.slug} value={cat.slug}>
                {cat.name_en}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Beneficiary country</span>
          <select
            className="input"
            name="country_code"
            defaultValue={c?.country_code ?? "HT"}
          >
            {countryOptions("en").map((v) => (
              <option key={v.code} value={v.code}>
                {v.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="field">
        <span>Public location description</span>
        <input
          className="input"
          name="location"
          required
          maxLength={160}
          defaultValue={c?.location}
        />
      </label>
      <label className="field">
        <span>Original publication date (leave empty if unknown)</span>
        <input
          className="input"
          name="source_published_at"
          type="date"
          defaultValue={c?.source_published_at?.slice(0, 10) ?? ""}
        />
      </label>
      <label className="field">
        <span>Listing status</span>
        <select
          name="status"
          className="input"
          defaultValue={c?.status ?? "draft"}
        >
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="archived">Archived</option>
        </select>
      </label>
      <label className="check">
        <input type="checkbox" name="reviewed" required />
        <span>
          I checked the original campaign, its donation link and its explicit
          connection to Haitian beneficiaries. This listing uses an original
          summary and does not copy private information or imply Yonkoutmen
          verified the organizer.
        </span>
      </label>
      <Submit>Save external campaign</Submit>
    </ActionForm>
  );
}
export default async function ExternalAdmin({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireAdmin(locale);
  const [curator, campaigns, categories] = await Promise.all([
    getCurator(),
    listExternalCampaigns(true),
    getCategories(),
  ]);
  return (
    <div className="wrap page">
      <header className="stack">
        <Link href={`/${locale}/admin`}>Admin</Link>
        <h1>External campaigns</h1>
        <p>
          Manage Yonkoutmen’s curated listings. Donations always go to the
          original campaign. Published summaries are public; drafts and archived
          listings are hidden.
        </p>
        <Link
          className="text-link"
          href={`/${locale}/organizations/yonkoutmen`}
        >
          View Yonkoutmen profile
        </Link>
      </header>
      {curator && (
        <details className="disclose">
          <summary>Edit Yonkoutmen profile</summary>
          <ActionForm
            action={saveCuratorProfile}
            className="external-admin-form"
          >
            <input type="hidden" name="locale" value={locale} />
            <label className="field">
              <span>Public profile name</span>
              <input
                className="input"
                name="name"
                defaultValue={curator.name}
                required
                maxLength={120}
              />
            </label>
            <TranslationFields
              name="bio"
              label="Profile bio"
              values={curator.bio}
              area
            />
            <Submit>Save profile</Submit>
          </ActionForm>
        </details>
      )}
      <details className="disclose">
        <summary>Add an external campaign</summary>
        <CampaignForm locale={locale} categories={categories} />
      </details>
      {campaigns.map((c) => (
        <details className="disclose" key={c.id}>
          <summary>
            {c.title.en} · {c.status}
          </summary>
          <div className="stack">
            <Link href={`/${locale}/campaigns/${c.slug}`}>
              View published listing
            </Link>
            <CampaignForm
              campaign={c}
              locale={locale}
              categories={categories}
            />
          </div>
        </details>
      ))}
    </div>
  );
}
