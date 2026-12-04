import { useMemo, useState } from "react";
import { Check, Copy, ExternalLink, Link2, Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { AD_CHANNELS, arrivalCounts, buildLeadLink, campaignBreakdown } from "@/lib/leads";

interface TrackedLead {
  createdAt?: string;
  source?: string;
  status: string;
  utmCampaign?: string;
  captureForm?: string;
}

/** The form's address on this host: the ERP lives under BASE_URL. */
function leadFormUrl(kind: "student" | "franchise", origin = window.location.origin): string {
  const base = import.meta.env.BASE_URL.endsWith("/") ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`;
  return new URL(`${base}lead/${kind}`, origin).toString();
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label={label}
      title={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          toast({ title: "Could not copy", description: "Select the link and copy it by hand.", variant: "destructive" });
        }
      }}
    >
      {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
    </Button>
  );
}

/**
 * The lead form's shareable link, a builder that tags it for an ad, and how
 * many leads each ad campaign has brought in.
 *
 * Shown on Admission Leads (kind "student") and Branch Leads ("franchise").
 * A centre's student link carries its branch, so the leads its own ads bring
 * land in its own list.
 */
export function LeadCapturePanel({
  kind,
  leads,
  convertedStage,
  centreId,
}: {
  kind: "student" | "franchise";
  leads: TrackedLead[];
  convertedStage: string;
  centreId?: string | null;
}) {
  const [channel, setChannel] = useState<string>(AD_CHANNELS[0].source);
  const [campaign, setCampaign] = useState("");

  const plainLink = useMemo(
    () => buildLeadLink(leadFormUrl(kind), { centre: centreId }),
    [kind, centreId],
  );
  const adLink = useMemo(() => {
    const picked = AD_CHANNELS.find((c) => c.source === channel) ?? AD_CHANNELS[0];
    return buildLeadLink(leadFormUrl(kind), {
      centre: centreId,
      source: picked.source,
      medium: picked.medium,
      campaign,
    });
  }, [kind, centreId, channel, campaign]);

  const arrivals = useMemo(() => arrivalCounts(leads), [leads]);
  const fromForms = useMemo(() => leads.filter((l) => l.captureForm === "lead-form"), [leads]);
  const formArrivals = useMemo(() => arrivalCounts(fromForms), [fromForms]);
  const fromWebsite = useMemo(() => leads.filter((l) => l.captureForm === "website" || l.source === "Website").length, [leads]);
  const campaigns = useMemo(() => campaignBreakdown(leads, convertedStage), [leads, convertedStage]);

  return (
    <div className="mb-6 grid gap-6 xl:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-primary" />
            {kind === "student" ? "Student lead form" : "Franchise lead form"}
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Share this link anywhere, or tag it for an ad below. Every lead from it lands in this list with the
            ad it came from.
          </p>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-1.5">
            <Label htmlFor={`${kind}-form-link`}>Form link</Label>
            <div className="flex gap-2">
              <Input id={`${kind}-form-link`} readOnly value={plainLink} onFocus={(e) => e.currentTarget.select()} />
              <CopyButton value={plainLink} label="Copy form link" />
              <Button type="button" variant="outline" size="icon" asChild aria-label="Open form" title="Open form">
                <a href={plainLink} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-4 w-4" />
                </a>
              </Button>
            </div>
          </div>

          <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
            <p className="flex items-center gap-2 text-sm font-medium">
              <Megaphone className="h-4 w-4 text-primary" />
              Link for an ad
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor={`${kind}-ad-channel`}>Where the ad runs</Label>
                <Select value={channel} onValueChange={setChannel}>
                  <SelectTrigger id={`${kind}-ad-channel`}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {AD_CHANNELS.map((c) => (
                      <SelectItem key={c.source} value={c.source}>{c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`${kind}-ad-campaign`}>Campaign name</Label>
                <Input
                  id={`${kind}-ad-campaign`}
                  placeholder={kind === "student" ? "e.g. DCA January" : "e.g. Franchise Bihar"}
                  value={campaign}
                  onChange={(e) => setCampaign(e.target.value)}
                  maxLength={80}
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Input aria-label="Ad link" readOnly value={adLink} onFocus={(e) => e.currentTarget.select()} />
              <CopyButton value={adLink} label="Copy ad link" />
            </div>
            <p className="text-xs text-muted-foreground">
              In Meta Ads Manager, paste this as the ad's <strong>Website URL</strong>. Give each ad its own campaign
              name so you can see which one brings leads.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Lead count</CardTitle>
          <p className="text-xs text-muted-foreground">How many leads arrived, and which ads brought them.</p>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-3 gap-3 text-center">
            {[
              ["Today", arrivals.today, formArrivals.today],
              ["Last 7 days", arrivals.week, formArrivals.week],
              ["This month", arrivals.month, formArrivals.month],
            ].map(([label, all, forms]) => (
              <div key={label as string} className="rounded-lg border p-3">
                <p className="text-2xl font-bold">{all}</p>
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="mt-1 text-[11px] text-primary">{forms} from lead form</p>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground">
            <span>All time from lead form: <strong className="text-foreground">{fromForms.length}</strong></span>
            <span>From website: <strong className="text-foreground">{fromWebsite}</strong></span>
          </div>

          <div>
            <p className="mb-2 text-sm font-medium">By ad campaign</p>
            {campaigns.length === 0 ? (
              <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
                No campaign leads yet. Leads from a tagged ad link show up here.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-xs text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium">Campaign</th>
                      <th className="px-3 py-2 text-left font-medium">Channel</th>
                      <th className="px-3 py-2 text-right font-medium">Leads</th>
                      <th className="px-3 py-2 text-right font-medium">Converted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {campaigns.map((row) => (
                      <tr key={`${row.campaign}-${row.source}`} className="border-t">
                        <td className="px-3 py-2 font-medium">{row.campaign}</td>
                        <td className="px-3 py-2 text-muted-foreground">{row.source}</td>
                        <td className="px-3 py-2 text-right font-semibold">{row.count}</td>
                        <td className="px-3 py-2 text-right">{row.converted}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
