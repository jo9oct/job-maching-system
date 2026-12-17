import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { adminApi, type PlatformAdvertisement, type PlatformAdvertisementPayload } from "@/lib/adminApi";
import { mediaApi } from "@/lib/mediaApi";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/errorMessage";
import { useT } from "@/lib/language";

const today = () => new Date().toISOString().slice(0, 10);
const afterDays = (days: number) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
const emptyForm = () => ({
  title: "",
  description: "",
  targetUrl: "",
  imageUrl: "",
  placement: "feed" as PlatformAdvertisementPayload["placement"],
  status: "active" as PlatformAdvertisementPayload["status"],
  startsAt: today(),
  endsAt: afterDays(30),
});
const placements: PlatformAdvertisementPayload["placement"][] = ["feed", "jobs", "sidebar"];
const toIso = (date: string) => new Date(`${date}T00:00:00`).toISOString();
const toDate = (date: string) => date.slice(0, 10);

export const PlatformAdvertisementManager = () => {
  const t = useT();
  const [ads, setAds] = useState<PlatformAdvertisement[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const result = await adminApi.listPlatformAdvertisements();
      if (!result.success || !Array.isArray(result.data)) throw new Error(t("Invalid platform-ad response."));
      setAds(result.data);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("Could not load platform advertisements.")));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (new Date(form.endsAt) <= new Date(form.startsAt)) {
      toast.error(t("Expiration date must be after the start date."));
      return;
    }
    const payload: PlatformAdvertisementPayload = {
      ...form,
      startsAt: toIso(form.startsAt),
      endsAt: toIso(form.endsAt),
      imageUrl: form.imageUrl.trim() || null,
    };
    try {
      setLoading(true);
      if (editingId) {
        await adminApi.updatePlatformAdvertisement(editingId, payload);
      } else {
        await adminApi.createPlatformAdvertisement(payload);
      }
      toast.success(editingId ? t("Platform advertisement updated.") : t("Platform advertisement created."));
      setForm(emptyForm());
      setEditingId(null);
      await load();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("Could not save platform advertisement.")));
    } finally {
      setLoading(false);
    }
  };

  const edit = (ad: PlatformAdvertisement) => {
    setEditingId(ad._id);
    setForm({
      title: ad.title,
      description: ad.description,
      targetUrl: ad.targetUrl,
      imageUrl: ad.imageUrl || "",
      placement: ad.placement,
      status: ad.status,
      startsAt: toDate(ad.startsAt),
      endsAt: toDate(ad.endsAt),
    });
  };

  const toggle = async (ad: PlatformAdvertisement) => {
    try {
      await adminApi.updatePlatformAdvertisement(ad._id, { status: ad.status === "active" ? "paused" : "active" });
      await load();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("Could not update platform-ad status.")));
    }
  };

  const remove = async (ad: PlatformAdvertisement) => {
    if (!window.confirm(`${t("Delete platform advertisement")} "${ad.title}"?`)) return;
    try {
      await adminApi.deletePlatformAdvertisement(ad._id);
      await load();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("Could not delete platform advertisement.")));
    }
  };

  return (
    <section className="card-elevated space-y-5 p-5">
      <div>
        <h2 className="font-semibold">Platform Fallback Advertisements</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Free admin-managed ads appear only when no eligible paid ad exists in the same placement.
        </p>
      </div>
      <form className="grid gap-3 md:grid-cols-2" onSubmit={submit}>
        <div>
          <Label>Title</Label>
          <Input className="mt-1" value={form.title} maxLength={150} required onChange={(event) => setForm({ ...form, title: event.target.value })} />
        </div>
        <div>
          <Label>Destination URL</Label>
          <Input className="mt-1" type="url" value={form.targetUrl} required onChange={(event) => setForm({ ...form, targetUrl: event.target.value })} />
        </div>
        <div className="md:col-span-2">
          <Label>Description</Label>
          <Textarea className="mt-1" value={form.description} maxLength={2000} required onChange={(event) => setForm({ ...form, description: event.target.value })} />
        </div>
        <div>
          <Label>Banner image URL</Label>
          <Input className="mt-1" type="url" value={form.imageUrl} onChange={(event) => setForm({ ...form, imageUrl: event.target.value })} />
          <Input
            className="mt-2"
            type="file"
            accept="image/*"
            disabled={loading}
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              try {
                const uploaded = await mediaApi.uploadMedia(file);
                setForm((current) => ({ ...current, imageUrl: uploaded.data.url }));
                toast.success(t("Banner uploaded."));
              } catch (error: unknown) {
                toast.error(getErrorMessage(error, t("Banner upload failed.")));
              }
            }}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Placement</Label>
            <Select value={form.placement} onValueChange={(placement: PlatformAdvertisementPayload["placement"]) => setForm({ ...form, placement })}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>{placements.map((placement) => <SelectItem key={placement} value={placement}>{t(placement === "feed" ? "Community feed" : placement === "sidebar" ? "Right sidebar" : "Jobs")}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <Label>Status</Label>
            <Select value={form.status} onValueChange={(status: PlatformAdvertisementPayload["status"]) => setForm({ ...form, status })}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="active">Active</SelectItem><SelectItem value="paused">Paused</SelectItem></SelectContent>
            </Select>
          </div>
        </div>
        <div>
          <Label>Start date</Label>
          <Input className="mt-1" type="date" value={form.startsAt} required onChange={(event) => setForm({ ...form, startsAt: event.target.value })} />
        </div>
        <div>
          <Label>Expiration date</Label>
          <Input className="mt-1" type="date" value={form.endsAt} required onChange={(event) => setForm({ ...form, endsAt: event.target.value })} />
        </div>
        {form.imageUrl && (
          <div className="md:col-span-2">
            <img src={form.imageUrl} alt="Platform ad preview" className="h-28 w-full rounded-md border object-cover" />
          </div>
        )}
        <div className="flex gap-2 md:col-span-2">
          <Button type="submit" disabled={loading}>{loading ? t("Saving...") : editingId ? t("Save Changes") : t("Create Platform Ad")}</Button>
          {editingId && <Button type="button" variant="outline" onClick={() => { setEditingId(null); setForm(emptyForm()); }}>Cancel Edit</Button>}
        </div>
      </form>

      <div className="space-y-2">
        {ads.map((ad) => (
          <div key={ad._id} className="flex flex-col gap-3 rounded-lg border border-border/60 p-3 sm:flex-row sm:items-center">
            {ad.imageUrl && <img src={ad.imageUrl} alt="" className="h-14 w-20 rounded object-cover" />}
            <div className="min-w-0 flex-1">
              <p className="font-medium">{ad.title} <span className="text-xs text-muted-foreground">({ad.placement}, {ad.status})</span></p>
              <p className="truncate text-xs text-muted-foreground">{ad.targetUrl}</p>
              <p className="text-xs text-muted-foreground">Impressions {ad.impressions} · Clicks {ad.clicks} · Ends {toDate(ad.endsAt)}</p>
            </div>
            <div className="flex gap-1">
              <Button size="sm" variant="outline" onClick={() => edit(ad)}>Edit</Button>
              <Button size="sm" variant="outline" onClick={() => void toggle(ad)}>{ad.status === "active" ? t("Pause") : t("Activate")}</Button>
              <Button size="sm" variant="destructive" onClick={() => void remove(ad)}>Delete</Button>
            </div>
          </div>
        ))}
        {!ads.length && !loading && <p className="text-sm text-muted-foreground">No platform ads configured.</p>}
      </div>
    </section>
  );
};
