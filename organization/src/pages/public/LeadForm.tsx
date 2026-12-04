import { useEffect, useMemo, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { CheckCircle2, Loader2, PhoneCall } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { INDIAN_STATES, districtsFor } from "@/data/indianStates";
import { readTracking } from "@/lib/leads";
import { getPublicCentres, getPublicCourses, type PublicCentre } from "@/lib/supabase/onlineAdmission";
import { submitFranchiseLead, submitStudentLead } from "@/lib/supabase/leadCapture";

export type LeadFormKind = "student" | "franchise";

const QUALIFICATIONS = ["8th", "10th", "12th", "Graduate", "Post Graduate", "Other"];
const INVESTMENTS = ["Under ₹1 lakh", "₹1–2 lakh", "₹2–5 lakh", "Above ₹5 lakh"];

const COPY: Record<LeadFormKind, { title: string; hindi: string; lead: string; button: string }> = {
  student: {
    title: "Computer course enquiry",
    hindi: "कंप्यूटर कोर्स के लिए पूछताछ करें",
    lead: "Leave your name and mobile number — our counsellor will call you about courses, fees and batch timings.",
    button: "Call me back",
  },
  franchise: {
    title: "Open a computer centre franchise",
    hindi: "अपना कंप्यूटर सेंटर फ्रेंचाइजी खोलें",
    lead: "Tell us where you want to open a centre — our franchise team will call you with the details.",
    button: "Request a call",
  },
};

const validPhone = (value: string) => /^[6-9]\d{9}$/.test(value.replace(/\D/g, "").slice(-10));

/**
 * The short lead form an ad links to: /lead/student or /lead/franchise.
 *
 * Open to anyone. It keeps the tags the ad put on its link (utm_*, fbclid,
 * gclid), so the lead pages can say which ad brought each lead in. A centre's
 * own student link adds ?centre=<branchId> and its leads land with it.
 */
export default function LeadForm({ kind }: { kind: LeadFormKind }) {
  const [params] = useSearchParams();
  const location = useLocation();
  const copy = COPY[kind];
  // Read once: the tags are the ad's, and nothing on the page changes them.
  const tracking = useMemo(() => readTracking(location.search, location.pathname), [location.search, location.pathname]);
  const centreId = kind === "student" ? params.get("centre") || "" : "";

  const [centre, setCentre] = useState<PublicCentre | null>(null);
  const [courses, setCourses] = useState<Array<{ id: string; name: string }>>([]);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    course: params.get("course") || "",
    qualification: "",
    city: "",
    state: kind === "franchise" ? "Bihar" : "",
    district: "",
    investment: "",
    message: "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ name: string; centre: string | null } | null>(null);

  useEffect(() => {
    document.title = `${copy.title} | Career Optics Computer Academy`;
  }, [copy.title]);

  // A centre's link names the centre and offers its own courses.
  useEffect(() => {
    if (!centreId) return;
    let cancelled = false;
    getPublicCentres()
      .then((list) => { if (!cancelled) setCentre(list.find((c) => c.id === centreId) ?? null); })
      .catch(() => undefined);
    getPublicCourses(centreId)
      .then((list) => { if (!cancelled) setCourses(list); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [centreId]);

  const set = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }));
  const districts = useMemo(() => (form.state ? districtsFor(form.state) : []), [form.state]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!form.name.trim()) return setError("Please enter your name.");
    if (!validPhone(form.phone)) return setError("Please enter a valid 10-digit mobile number.");
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      return setError("Please enter a valid email address, or leave it empty.");
    }
    setBusy(true);
    try {
      if (kind === "student") {
        const result = await submitStudentLead(
          {
            name: form.name,
            phone: form.phone,
            course: form.course,
            city: form.city,
            qualification: form.qualification,
            message: form.message,
            centreId: centreId || null,
          },
          tracking,
        );
        setDone({ name: form.name.trim().split(/\s+/)[0], centre: result.centre });
      } else {
        await submitFranchiseLead(
          {
            name: form.name,
            phone: form.phone,
            email: form.email,
            state: form.state,
            district: form.district,
            city: form.city,
            investment: form.investment,
            message: form.message,
          },
          tracking,
        );
        setDone({ name: form.name.trim().split(/\s+/)[0], centre: null });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-muted/30 pb-16">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-xl items-center gap-3 px-4 py-3">
          <img
            src={`${import.meta.env.BASE_URL}career-optics-logo.webp`}
            alt="Career Optics Computer Academy"
            className="h-11 w-11 rounded-xl object-contain"
          />
          <div className="min-w-0">
            <p className="truncate font-bold leading-tight">{centre?.name || "Career Optics Computer Academy"}</p>
            <p className="text-xs text-muted-foreground">ISO 9001:2015 certified computer institute</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-xl px-4 pt-5">
        {done ? (
          <Card>
            <CardContent className="space-y-3 py-10 text-center">
              <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" />
              <p className="text-xl font-bold">Thank you, {done.name}!</p>
              <p className="text-sm text-muted-foreground">धन्यवाद! हमारी टीम जल्द ही आपको कॉल करेगी।</p>
              <p className="mx-auto max-w-sm text-sm text-muted-foreground">
                {kind === "franchise"
                  ? `Our franchise team will call you on ${form.phone} soon.`
                  : `${done.centre || "Our counsellor"} will call you on ${form.phone} soon.`}
              </p>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader className="space-y-1">
              <CardTitle className="text-xl">{copy.title}</CardTitle>
              <p className="text-sm font-medium text-primary">{copy.hindi}</p>
              <p className="text-sm text-muted-foreground">{copy.lead}</p>
            </CardHeader>
            <CardContent>
              <form className="space-y-4" onSubmit={submit} noValidate>
                <div className="space-y-1.5">
                  <Label htmlFor="lf-name">Your name / आपका नाम *</Label>
                  <Input id="lf-name" autoComplete="name" value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={120} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="lf-phone">Mobile number / मोबाइल नंबर *</Label>
                  <Input
                    id="lf-phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel"
                    placeholder="10-digit mobile"
                    value={form.phone}
                    onChange={(e) => set("phone", e.target.value.replace(/[^\d+\s]/g, ""))}
                    maxLength={14}
                  />
                </div>

                {kind === "student" ? (
                  <>
                    <div className="space-y-1.5">
                      <Label htmlFor="lf-course">Course you are interested in / कोर्स</Label>
                      {courses.length ? (
                        <Select value={form.course} onValueChange={(v) => set("course", v)}>
                          <SelectTrigger id="lf-course"><SelectValue placeholder="Choose a course" /></SelectTrigger>
                          <SelectContent>
                            {courses.map((c) => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input id="lf-course" placeholder="e.g. DCA, ADCA, Tally, Typing" value={form.course} onChange={(e) => set("course", e.target.value)} maxLength={160} />
                      )}
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="lf-qualification">Qualification / योग्यता</Label>
                        <Select value={form.qualification} onValueChange={(v) => set("qualification", v)}>
                          <SelectTrigger id="lf-qualification"><SelectValue placeholder="Choose" /></SelectTrigger>
                          <SelectContent>
                            {QUALIFICATIONS.map((q) => <SelectItem key={q} value={q}>{q}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="lf-city">City / village / शहर</Label>
                        <Input id="lf-city" value={form.city} onChange={(e) => set("city", e.target.value)} maxLength={120} />
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="lf-state">State / राज्य</Label>
                        <Select value={form.state} onValueChange={(v) => setForm((f) => ({ ...f, state: v, district: "" }))}>
                          <SelectTrigger id="lf-state"><SelectValue placeholder="Choose state" /></SelectTrigger>
                          <SelectContent searchable searchPlaceholder="Search state…">
                            {INDIAN_STATES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="lf-district">District / जिला</Label>
                        {districts.length ? (
                          <Select value={form.district} onValueChange={(v) => set("district", v)}>
                            <SelectTrigger id="lf-district"><SelectValue placeholder="Choose district" /></SelectTrigger>
                            <SelectContent searchable searchPlaceholder="Search district…">
                              {districts.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        ) : (
                          <Input id="lf-district" value={form.district} onChange={(e) => set("district", e.target.value)} maxLength={80} />
                        )}
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="lf-city">City / block / शहर</Label>
                        <Input id="lf-city" value={form.city} onChange={(e) => set("city", e.target.value)} maxLength={80} />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="lf-investment">Investment budget / निवेश</Label>
                        <Select value={form.investment} onValueChange={(v) => set("investment", v)}>
                          <SelectTrigger id="lf-investment"><SelectValue placeholder="Choose" /></SelectTrigger>
                          <SelectContent>
                            {INVESTMENTS.map((i) => <SelectItem key={i} value={i}>{i}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="lf-email">Email (optional)</Label>
                      <Input id="lf-email" type="email" autoComplete="email" value={form.email} onChange={(e) => set("email", e.target.value)} maxLength={120} />
                    </div>
                  </>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="lf-message">Anything else? (optional)</Label>
                  <Textarea id="lf-message" rows={2} value={form.message} onChange={(e) => set("message", e.target.value)} maxLength={800} />
                </div>

                {error && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}

                <Button type="submit" size="lg" className="w-full gap-2" disabled={busy}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <PhoneCall className="h-4 w-4" />}
                  {busy ? "Sending…" : copy.button}
                </Button>
                <p className="text-center text-xs text-muted-foreground">
                  We only use your number to call you about this enquiry.
                </p>
              </form>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
