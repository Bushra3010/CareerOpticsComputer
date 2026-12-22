import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { passwordIssue } from "@/lib/passwords";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/**
 * The signed-in person changes their own password. The current password is
 * checked first (by signing in with it again), so someone who finds an
 * unattended, still-open session cannot lock the owner out.
 */
export function ChangePasswordDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { user } = useAuth();
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCurrent(""); setPassword(""); setConfirm(""); setShow(false); setError(""); setDone(false);
  }, [open]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!user?.email) return setError("Your session has no account email. Sign in again and retry.");
    const issue = passwordIssue(password);
    if (issue) return setError(`New password: ${issue}`);
    if (password !== confirm) return setError("The two new passwords do not match.");
    if (password === current) return setError("The new password is the same as the current one.");

    setBusy(true);
    const { error: wrong } = await supabase.auth.signInWithPassword({ email: user.email, password: current });
    if (wrong) { setBusy(false); return setError("The current password is not correct."); }
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) return setError(err.message);
    setDone(true);
  };

  const type = show ? "text" : "password";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px]" data-perm-ignore>
        <DialogHeader>
          <DialogTitle>Change password</DialogTitle>
          <DialogDescription>Use it the next time you sign in{user?.email ? ` as ${user.email}` : ""}.</DialogDescription>
        </DialogHeader>
        {done ? (
          <>
            <div className="flex gap-2 rounded-[14px] border border-success/25 bg-success/10 p-3 text-sm text-success">
              <CheckCircle2 className="h-4 w-4 shrink-0" />Password changed. Use the new one from your next sign-in.
            </div>
            <DialogFooter><Button type="button" onClick={() => onOpenChange(false)}>Done</Button></DialogFooter>
          </>
        ) : (
          <form onSubmit={save} className="space-y-3.5">
            {error && <div className="flex gap-2 rounded-[14px] border border-destructive/25 bg-destructive/10 p-3 text-sm text-destructive"><AlertCircle className="h-4 w-4 shrink-0" />{error}</div>}
            <div className="space-y-2">
              <Label htmlFor="cp-current">Current password</Label>
              <div className="relative">
                <Input id="cp-current" type={type} autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required autoFocus className="pr-10" />
                <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide passwords" : "Show passwords"} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground">
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-2"><Label htmlFor="cp-new">New password</Label><Input id="cp-new" type={type} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
            <div className="space-y-2"><Label htmlFor="cp-confirm">Confirm new password</Label><Input id="cp-confirm" type={type} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required /></div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save password"}</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
