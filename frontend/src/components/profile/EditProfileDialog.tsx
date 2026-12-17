import { useState } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useApp } from "@/store/AppStore";
import { toast } from "sonner";

import { Loader2 } from "lucide-react";
import { tokenStorage } from "@/lib/authApi";
import { useT } from "@/lib/language";

export const EditProfileDialog = ({ trigger }: { trigger: React.ReactNode }) => {
  const t = useT();
  const { candidate, updateCandidate } = useApp();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: candidate.name, title: candidate.title, location: candidate.location, bio: candidate.bio });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenStorage.get()) {
      toast.error(t("Sign in to save profile changes to your account."));
      return;
    }

    setSaving(true);
    try {
      await updateCandidate(form);
      toast.success(t("Profile saved to database successfully."));
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Failed to update profile."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (v) setForm({ name: candidate.name, title: candidate.title, location: candidate.location, bio: candidate.bio }); }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{t("Edit profile")}</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div><Label>{t("Name")}</Label><Input className="mt-1" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><Label>{t("Headline")}</Label><Input className="mt-1" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div><Label>{t("Location")}</Label><Input className="mt-1" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
          <div><Label>{t("Bio")}</Label><Textarea className="mt-1" rows={4} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} /></div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>{t("Cancel")}</Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t("Save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
