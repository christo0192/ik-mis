import type { Metadata } from "next";

import { ApproveRejectButtons } from "@/components/approve-reject-buttons";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { BodyText, Field } from "@/components/review/parts";
import { Badge, statusVariant } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { UnavailableBanner } from "@/components/ui/unavailable-banner";
import { getAdCopyDraftByAssetId, getAudienceAngleByAssetId } from "@/lib/ce-queries";
import { formatDate, humanize } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ assetId: string }>;
}): Promise<Metadata> {
  const { assetId } = await params;
  return { title: decodeURIComponent(assetId) };
}

/** Run and review facts under an asset. */
function RunLine({
  runDate,
  runId,
  reviewedBy,
  reviewedAt,
}: {
  runDate: string | null;
  runId: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
}) {
  return (
    <p className="flex flex-wrap gap-x-6 gap-y-1 border-t border-line-soft pt-4 text-[13px] text-muted">
      <span>Run date {formatDate(runDate)}</span>
      <span>
        Run ID <span className="font-mono text-xs">{runId ?? "—"}</span>
      </span>
      {reviewedBy ? <span>Reviewed by {reviewedBy}</span> : null}
      {reviewedAt ? <span>Reviewed on {formatDate(reviewedAt)}</span> : null}
    </p>
  );
}

function AssetHeading({ kind, status }: { kind: string; status: string | null }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <h2 className="text-[15px] font-semibold leading-5 text-foreground">{kind}</h2>
      <Badge variant={statusVariant(status)}>{status ? humanize(status) : "No status"}</Badge>
    </div>
  );
}

export default async function AssetDetailPage({
  params,
}: {
  params: Promise<{ segment: string; campaign: string; assetId: string }>;
}) {
  const { segment: rawSegment, campaign: rawCampaign, assetId: rawAssetId } = await params;
  const segment = decodeURIComponent(rawSegment);
  const campaignName = decodeURIComponent(rawCampaign);
  const assetId = decodeURIComponent(rawAssetId);

  const [draftResult, angleResult] = await Promise.all([
    getAdCopyDraftByAssetId(assetId),
    getAudienceAngleByAssetId(assetId),
  ]);

  const draft = draftResult.rows[0] ?? null;
  const angle = angleResult.rows[0] ?? null;

  const crumbs = [
    { label: "Review queue", href: "/generation" },
    { label: segment, href: `/generation/${encodeURIComponent(segment)}` },
    {
      label: campaignName,
      href: `/generation/${encodeURIComponent(segment)}/${encodeURIComponent(campaignName)}`,
    },
    { label: assetId },
  ];

  // An asset is either a draft or an angle, so one failed read is enough to make
  // "nothing has this ID" unknowable. Each failed read gets its own notice.
  const failedReads = (
    <>
      {draftResult.error ? (
        <UnavailableBanner label="ce_ad_copy_drafts" error={draftResult.error} />
      ) : null}
      {angleResult.error ? (
        <UnavailableBanner label="ce_audience_angles" error={angleResult.error} />
      ) : null}
    </>
  );
  const anyReadFailed = Boolean(draftResult.error || angleResult.error);

  if (!draft && !angle) {
    return (
      <>
        <Breadcrumbs items={crumbs} />
        <PageHeader title={assetId} className="[&_h1]:break-all" />
        {anyReadFailed ? (
          <div className="space-y-3">{failedReads}</div>
        ) : (
          <EmptyState message="No ad copy draft or audience angle has this ID." />
        )}
      </>
    );
  }

  return (
    <>
      <Breadcrumbs items={crumbs} />
      <PageHeader title={assetId} description={campaignName} className="[&_h1]:break-all" />

      <div className="max-w-4xl space-y-5">
        {failedReads}
        {draft ? (
          <Card className="space-y-5 px-6 py-5">
            <AssetHeading kind="Ad copy draft" status={draft.status} />
            {draft.linkedin_format ? (
              <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                <Field label="Format">
                  {draft.linkedin_format === "conversation" ? "Conversation ad" : "InMail"}
                </Field>
                <Field label="Platform">{draft.platform ?? "—"}</Field>
                {draft.subject ? <Field label="Subject">{draft.subject}</Field> : null}
                <Field label="Call to action">{draft.cta ?? "—"}</Field>
                <Field label="Message body" className="sm:col-span-2">
                  <BodyText>{draft.body ?? "No body recorded"}</BodyText>
                </Field>
              </dl>
            ) : (
              <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                <Field label="Headline">{draft.headline ?? "—"}</Field>
                <Field label="Call to action">{draft.cta ?? "—"}</Field>
                <Field label="Primary text">{draft.primary_text ?? "—"}</Field>
                <Field label="Description">{draft.description ?? "—"}</Field>
                <Field label="Platform">{draft.platform ?? "—"}</Field>
                <Field label="Edit distance">{draft.edit_distance ?? "—"}</Field>
              </dl>
            )}
            <dl>
              <Field label="Signal it came from">
                <span className="block rounded-lg bg-sunken px-3 py-2 text-[13px] leading-5 text-secondary">
                  {draft.source_signal ?? "No signal recorded"}
                </span>
              </Field>
            </dl>
            <RunLine
              runDate={draft.run_date}
              runId={draft.run_id}
              reviewedBy={draft.reviewed_by}
              reviewedAt={draft.reviewed_at}
            />
            <ApproveRejectButtons
              table="ad_copy_drafts"
              status={draft.status}
              label={draft.subject ?? draft.headline ?? draft.asset_id}
              where={{
                run_date: draft.run_date ?? "",
                run_id: draft.run_id ?? "",
                campaign_name: draft.campaign_name,
                asset_id: draft.asset_id,
              }}
            />
          </Card>
        ) : null}

        {angle ? (
          <Card className="space-y-5 px-6 py-5">
            <AssetHeading kind="Audience angle" status={angle.status} />
            <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
              <Field label="Angle">{angle.angle_name}</Field>
              <Field label="Persona">{angle.persona ?? "—"}</Field>
              <Field label="Platform">{angle.platform ?? "—"}</Field>
              <Field label="Description" className="sm:col-span-2">
                {angle.angle_description ?? "—"}
              </Field>
              <Field label="Signal it came from" className="sm:col-span-2">
                <span className="block rounded-lg bg-sunken px-3 py-2 text-[13px] leading-5 text-secondary">
                  {angle.source_signal ?? "No signal recorded"}
                </span>
              </Field>
            </dl>
            <RunLine
              runDate={angle.run_date}
              runId={angle.run_id}
              reviewedBy={angle.reviewed_by}
              reviewedAt={angle.reviewed_at}
            />
            <ApproveRejectButtons
              table="audience_angles"
              status={angle.status}
              label={angle.angle_name ?? angle.asset_id}
              where={{
                run_date: angle.run_date ?? "",
                run_id: angle.run_id ?? "",
                campaign_name: angle.campaign_name,
                asset_id: angle.asset_id,
              }}
            />
          </Card>
        ) : null}
      </div>
    </>
  );
}
