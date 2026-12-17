import { useEffect, useRef, useState } from "react";
import { Building2, Camera, Globe, Loader2, MapPin } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useApp } from "@/store/AppStore";
import type { EmployerProfile } from "@/lib/mockApi";
import { userApi } from "@/lib/userApi";
import { toast } from "sonner";
import { useT } from "@/lib/language";
import { DEFAULT_PROFILE_COVER } from "@/lib/profileMedia";

const companySizes = ["1-10", "11-50", "51-200", "201-500", "500+"] as const satisfies readonly EmployerProfile["companySize"][];

const CompanyProfile = () => {
  const t = useT();
  const { employerProfile, updateEmployerProfile, uploadMediaFile } = useApp();
  const [form, setForm] = useState<EmployerProfile>({ ...employerProfile });
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState<"logoUrl" | "coverImageUrl" | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setForm({ ...employerProfile, coverImageUrl: employerProfile.coverImageUrl || "" });
  }, [employerProfile]);

  const handleImageUpload = (field: "logoUrl" | "coverImageUrl") =>
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        toast.error(t("Please choose an image file."));
        return;
      }

      setUploadingImage(field);
      try {
        const uploaded = await uploadMediaFile(file, file.name);
        if (!uploaded.url) throw new Error(t("The image upload did not return an image URL."));

        const savedProfile = await userApi.updateEmployerProfile(
          field === "logoUrl"
            ? { companyLogo: uploaded.url }
            : { companyCoverImage: uploaded.url }
        );
        const savedUrl = field === "logoUrl"
          ? savedProfile?.companyLogo
          : savedProfile?.companyCoverImage;
        if (!savedUrl) throw new Error(t("The image was uploaded but could not be saved to the company profile."));

        const updatedForm = field === "logoUrl"
          ? { ...form, logoUrl: savedUrl }
          : { ...form, coverImageUrl: savedUrl };
        setForm(updatedForm);
        updateEmployerProfile(updatedForm);
        toast.success(field === "logoUrl" ? t("Company logo uploaded.") : t("Company cover image uploaded."));
      } catch (error: unknown) {
        toast.error(error instanceof Error ? error.message : t("Could not upload the image."));
      } finally {
        setUploadingImage(null);
      }
    };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    try {
      const savedProfile = await userApi.updateEmployerProfile({
        companyName: form.companyName.trim(),
        industry: form.industry.trim(),
        companySize: form.companySize,
        description: form.description.trim(),
        website: form.website.trim(),
        companyLogo: form.logoUrl.trim(),
        companyCoverImage: form.coverImageUrl?.trim() || "",
        location: form.location,
      });

      updateEmployerProfile({
        ...form,
        logoUrl: savedProfile?.companyLogo ?? form.logoUrl,
        coverImageUrl: savedProfile?.companyCoverImage ?? form.coverImageUrl ?? "",
      });
      toast.success(t("Company profile saved."));
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("Failed to save company profile."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppLayout rightVariant="companyProfile">
      <div className="space-y-4">
        <section className="card-elevated overflow-hidden">
          <div className="relative h-32 bg-gradient-to-r from-primary/30 via-primary/10 to-transparent">
            {form.coverImageUrl ? (
              <img src={form.coverImageUrl} alt={t("Company cover")} className="h-full w-full object-cover" />
            ) : (
              <img src={DEFAULT_PROFILE_COVER} alt={t("Default company cover")} className="absolute inset-0 h-full w-full object-cover" />
            )}
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="absolute bottom-3 right-3 bg-black/60 text-white hover:bg-black/75"
              onClick={() => coverInputRef.current?.click()}
              disabled={uploadingImage !== null || saving}
            >
              {uploadingImage === "coverImageUrl"
                ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                : <Camera className="mr-2 h-4 w-4" />}
              {t("Change cover")}
            </Button>
            <input
              ref={coverInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageUpload("coverImageUrl")}
              className="hidden"
              aria-label={t("Upload company cover image")}
            />
          </div>
          <div className="px-6 pb-6">
            <div className="flex flex-wrap items-end gap-4">
              <div className="relative -mt-10">
                <Avatar className="h-20 w-20 rounded-2xl border-4 border-card">
                  <AvatarImage src={form.logoUrl} alt={form.companyName || t("Company logo")} />
                  <AvatarFallback className="rounded-2xl bg-primary/10 text-primary">
                    <Building2 className="h-8 w-8" />
                  </AvatarFallback>
                </Avatar>
                <Button
                  type="button"
                  size="icon"
                  variant="secondary"
                  className="absolute -bottom-1 -right-1 h-8 w-8 rounded-full shadow"
                  onClick={() => logoInputRef.current?.click()}
                  disabled={uploadingImage !== null || saving}
                  aria-label={t("Change company logo")}
                  title={t("Change company logo")}
                >
                  {uploadingImage === "logoUrl"
                    ? <Loader2 className="h-4 w-4 animate-spin" />
                    : <Camera className="h-4 w-4" />}
                </Button>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload("logoUrl")}
                  className="hidden"
                  aria-label={t("Upload company logo")}
                />
              </div>
              <div className="min-w-0 flex-1 pb-1">
                <h1 className="truncate text-2xl font-bold">
                  {form.companyName || t("Your Company")}
                </h1>
                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  {form.industry && <span>{form.industry}</span>}
                  {(form.location.city || form.location.country) && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {[form.location.city, form.location.country].filter(Boolean).join(", ")}
                    </span>
                  )}
                  {form.website && (
                    <span className="inline-flex items-center gap-1">
                      <Globe className="h-3.5 w-3.5" />
                      {form.website}
                    </span>
                  )}
                </div>
              </div>
              <Badge variant="secondary" className="mb-1">{t("Company Profile")}</Badge>
            </div>
          </div>
        </section>

        <form onSubmit={handleSave} className="card-elevated space-y-5 p-6">
          <div>
            <h2 className="text-xl font-bold">{t("Company details")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("Manage the information candidates see about your organization.")}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="company-name">{t("Company name")}</Label>
              <Input
                id="company-name"
                className="mt-1"
                value={form.companyName}
                onChange={(event) => setForm({ ...form, companyName: event.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="company-industry">{t("Industry")}</Label>
              <Input
                id="company-industry"
                className="mt-1"
                value={form.industry}
                onChange={(event) => setForm({ ...form, industry: event.target.value })}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>{t("Company size")}</Label>
              <Select
                value={form.companySize}
                onValueChange={(value) => {
                  const companySize = companySizes.find((size) => size === value);
                  if (companySize) setForm({ ...form, companySize });
                }}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {companySizes.map((size) => (
                    <SelectItem key={size} value={size}>
                      {size} {t("employees")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="company-website">{t("Website URL")}</Label>
              <Input
                id="company-website"
                className="mt-1"
                value={form.website}
                onChange={(event) => setForm({ ...form, website: event.target.value })}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="company-logo">{t("Logo image URL or upload using the logo button")}</Label>
            <Input
              id="company-logo"
              className="mt-1"
              value={form.logoUrl}
              onChange={(event) => setForm({ ...form, logoUrl: event.target.value })}
            />
          </div>

          <div>
            <Label htmlFor="company-description">{t("Company description")}</Label>
            <Textarea
              id="company-description"
              rows={5}
              className="mt-1 text-sm leading-relaxed"
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="company-city">{t("City")}</Label>
              <Input
                id="company-city"
                className="mt-1"
                value={form.location.city}
                onChange={(event) => setForm({
                  ...form,
                  location: { ...form.location, city: event.target.value },
                })}
              />
            </div>
            <div>
              <Label htmlFor="company-country">{t("Country")}</Label>
              <Input
                id="company-country"
                className="mt-1"
                value={form.location.country}
                onChange={(event) => setForm({
                  ...form,
                  location: { ...form.location, country: event.target.value },
                })}
              />
            </div>
          </div>

          <div className="flex justify-end border-t border-border pt-4">
            <Button type="submit" disabled={saving || uploadingImage !== null} className="glow-gold">
              {saving ? t("Saving...") : t("Save Company Profile")}
            </Button>
          </div>
        </form>
      </div>
    </AppLayout>
  );
};

export default CompanyProfile;
