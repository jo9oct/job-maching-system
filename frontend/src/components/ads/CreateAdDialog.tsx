import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Megaphone, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { advertisementApi, type AdvertisementAvailability } from "@/lib/advertisementApi";
import { subscriptionApi } from "@/lib/subscriptionApi";
import { useApp } from "@/store/AppStore";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/errorMessage";
import { useT } from "@/lib/language";

interface CreateAdDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isAdmin?: boolean;
  onCreated?: () => void;
}

const today = () => new Date().toISOString().slice(0, 10);
const emptyForm = () => ({
  title: "",
  description: "",
  targetUrl: "",
  imageUrl: "",
  placement: "feed" as AdPlacement,
  packageDays: 7 as 7 | 15 | 30,
  startDate: today(),
  targetRoles: "",
  targetLocations: "",
  phoneNumber: "",
});
type AdPlacement = "feed" | "jobs" | "sidebar";
const placements: Array<{ value: AdPlacement; label: string }> = [
  { value: "feed", label: "Community feed" },
  { value: "jobs", label: "Jobs" },
  { value: "sidebar", label: "Right sidebar" },
];
const isValidHttpUrl = (value: string) => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

const hasHttpStatus = (error: unknown, status: number) => {
  if (typeof error !== "object" || error === null || !("response" in error)) return false;
  const { response } = error;
  return (
    typeof response === "object" &&
    response !== null &&
    "status" in response &&
    response.status === status
  );
};

export const CreateAdDialog = ({
  open,
  onOpenChange,
  onCreated,
}: CreateAdDialogProps) => {
  const t = useT();
  const { refreshAds } = useApp();
  const [form, setForm] = useState(emptyForm);
  const [prices, setPrices] = useState<Record<string, Record<string, number>> | null>(null);
  const [currency, setCurrency] = useState("ETB");
  const [proDiscountPercent, setProDiscountPercent] = useState(15);
  const [isProAccount, setIsProAccount] = useState(false);
  const [isLoadingPrices, setIsLoadingPrices] = useState(false);
  const [pricingError, setPricingError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [availability, setAvailability] = useState<AdvertisementAvailability | null>(null);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [availabilityError, setAvailabilityError] = useState("");

  const loadPricing = useCallback(async () => {
    setIsLoadingPrices(true);
    setPricingError(false);
    try {
      const [result, access] = await Promise.all([
        advertisementApi.getPricing(),
        subscriptionApi.getAccess(),
      ]);
      setPrices(result.prices);
      setCurrency(result.currency);
      setProDiscountPercent(result.proDiscountPercent ?? 15);
      setIsProAccount(access.data.plan === "pro");
    } catch (error: unknown) {
      setPrices(null);
      setPricingError(true);
      toast.error(getErrorMessage(error, t("Could not load advertising prices.")));
    } finally {
      setIsLoadingPrices(false);
    }
  }, [t]);

  useEffect(() => {
    if (!open) return;
    setPrices(null);
    void loadPricing();
  }, [open, loadPricing]);

  useEffect(() => {
    if (!open || !form.startDate) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      setAvailabilityLoading(true);
      setAvailabilityError("");
      try {
        const result = await advertisementApi.checkAvailability({
          placement: form.placement,
          startDate: form.startDate,
          packageDays: form.packageDays,
        });
        if (active) setAvailability(result);
      } catch (error: unknown) {
        if (active) {
          setAvailability(null);
          setAvailabilityError(getErrorMessage(error, t("Could not check placement availability.")));
        }
      } finally {
        if (active) setAvailabilityLoading(false);
      }
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open, form.placement, form.startDate, form.packageDays, t]);

  const selectedPrice = prices?.[form.placement]?.[String(form.packageDays)];
  const price = typeof selectedPrice === "number" && Number.isFinite(selectedPrice) && selectedPrice > 0
    ? selectedPrice
    : null;
  const payablePrice = price === null
    ? null
    : isProAccount
      ? Math.round((price * (100 - proDiscountPercent) / 100 + Number.EPSILON) * 100) / 100
      : price;
  const endDate = useMemo(() => {
    const start = new Date(`${form.startDate}T00:00:00`);
    if (Number.isNaN(start.getTime())) return "";
    start.setDate(start.getDate() + form.packageDays);
    return start.toISOString().slice(0, 10);
  }, [form.startDate, form.packageDays]);

  const handleCreateSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const title = form.title.trim();
    const description = form.description.trim();
    const targetUrl = form.targetUrl.trim();
    const imageUrl = form.imageUrl.trim();

    if (title.length < 3 || description.length < 10) {
      toast.error(t("Enter a title of at least 3 characters and description of at least 10 characters."));
      return;
    }
    if (!isValidHttpUrl(targetUrl) || (imageUrl && !isValidHttpUrl(imageUrl))) {
      toast.error(t("Enter valid HTTP or HTTPS destination and image URLs."));
      return;
    }
    if (!price || price <= 0) {
      toast.error(t("This placement and package price has not been configured by an administrator."));
      return;
    }
    if (availabilityLoading || !availability) {
      toast.error(t("Wait for placement availability to finish checking."));
      return;
    }
    if (!availability.available) {
      toast.error(t("Choose one of the suggested available dates before creating this ad."));
      return;
    }
    if (form.phoneNumber && !/^0[79]\d{8}$/.test(form.phoneNumber.trim())) {
      toast.error(t("Enter a valid Ethiopian phone number or leave it blank."));
      return;
    }

    setIsSubmitting(true);
    try {
      const currentAvailability = await advertisementApi.checkAvailability({
        placement: form.placement,
        startDate: form.startDate,
        packageDays: form.packageDays,
      });
      setAvailability(currentAvailability);
      if (!currentAvailability.available) {
        toast.error(t("Those dates were just booked. Choose one of the suggested dates."));
        return;
      }

      const created = await advertisementApi.createAd({
        title,
        description,
        targetUrl,
        image: imageUrl || null,
        placement: form.placement,
        packageDays: form.packageDays,
        startDate: form.startDate,
        metadata: {
          targetRoles: form.targetRoles.split(",").map((item) => item.trim()).filter(Boolean),
          targetLocations: form.targetLocations.split(",").map((item) => item.trim()).filter(Boolean),
        },
      });

      try {
        const payment = await advertisementApi.startCheckout(created.data._id, form.phoneNumber.trim() || undefined);
        if (!payment.checkoutUrl) throw new Error(t("The payment provider did not return a checkout link."));
        await refreshAds();
        onCreated?.();
        onOpenChange(false);
        setForm(emptyForm());
        window.location.assign(payment.checkoutUrl);
      } catch (paymentError: unknown) {
        await refreshAds();
        onCreated?.();
        onOpenChange(false);
        toast.error(
          getErrorMessage(
            paymentError,
            t("The advertisement is saved but payment could not start. Retry payment from your campaign list."),
          ),
        );
      }
    } catch (error: unknown) {
      if (hasHttpStatus(error, 409)) {
        try {
          setAvailability(await advertisementApi.checkAvailability({
            placement: form.placement,
            startDate: form.startDate,
            packageDays: form.packageDays,
          }));
        } catch (availabilityCheckError: unknown) {
          setAvailability(null);
          setAvailabilityError(
            getErrorMessage(
              availabilityCheckError,
              t("Could not refresh placement availability."),
            ),
          );
        }
      }
      toast.error(getErrorMessage(error, t("Could not create the advertisement.")));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <form onSubmit={handleCreateSubmit}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-primary" />
              {t("Create Paid Advertisement")}
            </DialogTitle>
            <DialogDescription>
              {t("Payment is required before admin review. A verified payment is still not published until approved.")}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-5 py-4 md:grid-cols-[1fr_280px]">
            <div className="max-h-[65vh] space-y-3.5 overflow-y-auto pr-1 text-xs">
              <div>
                <Label>{t("Advertisement title")} *</Label>
                <Input className="mt-1" value={form.title} maxLength={150} required onChange={(event) => setForm({ ...form, title: event.target.value })} />
              </div>
              <div>
                <Label>{t("Description")} *</Label>
                <Textarea className="mt-1" rows={3} value={form.description} maxLength={2000} required onChange={(event) => setForm({ ...form, description: event.target.value })} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label>{t("Destination URL")} *</Label>
                  <Input className="mt-1" type="url" placeholder={t("https://…")} value={form.targetUrl} required onChange={(event) => setForm({ ...form, targetUrl: event.target.value })} />
                </div>
                <div>
                  <Label>{t("Placement")} *</Label>
                  <Select
                    value={form.placement}
                    onValueChange={(placement) => setForm({ ...form, placement: placement as typeof form.placement })}
                  >
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {placements.map((placement) => <SelectItem key={placement.value} value={placement.value}>{t(placement.label)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div aria-live="polite" className="rounded-md border border-border/70 bg-background p-3 text-xs">
                {availabilityLoading ? (
                  <p className="flex items-center gap-2 text-muted-foreground">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    {t("Checking placement availability...")}
                  </p>
                ) : availabilityError ? (
                  <p className="text-destructive">{availabilityError}</p>
                ) : availability?.available ? (
                  <p className="text-emerald-600">
                    {t("Available")}: {availability.peakOccupancy} / {availability.capacity.maxAds} {t("ads reserved")}
                  </p>
                ) : availability ? (
                  <div className="space-y-2 text-destructive">
                    <p>{t("Those dates are fully booked. Choose an available alternative.")}</p>
                    <div className="flex flex-wrap gap-2">
                      {availability.alternatives.map((alternative) => (
                        <Button
                          key={alternative.startDate}
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs text-foreground"
                          onClick={() => setForm((current) => ({ ...current, startDate: alternative.startDate }))}
                        >
                          {alternative.startDate}
                        </Button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-muted-foreground">{t("Select dates to check availability.")}</p>
                )}
              </div>
              <div>
                <Label>{t("Banner image URL")}</Label>
                <Input className="mt-1" type="url" placeholder={t("https://…")} value={form.imageUrl} onChange={(event) => setForm({ ...form, imageUrl: event.target.value })} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label>{t("Campaign duration")} *</Label>
                  <Select
                    value={String(form.packageDays)}
                    onValueChange={(days) => setForm({ ...form, packageDays: Number(days) as 7 | 15 | 30 })}
                  >
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {[7, 15, 30].map((days) => <SelectItem key={days} value={String(days)}>{days} {t("days")}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>{t("Start date")} *</Label>
                  <Input className="mt-1" type="date" value={form.startDate} required onChange={(event) => setForm({ ...form, startDate: event.target.value })} />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label>{t("Target roles (optional)")}</Label>
                  <Input className="mt-1" placeholder={t("Designer, Engineer")} value={form.targetRoles} onChange={(event) => setForm({ ...form, targetRoles: event.target.value })} />
                </div>
                <div>
                  <Label>{t("Target locations (optional)")}</Label>
                  <Input className="mt-1" placeholder={t("Addis Ababa, Remote")} value={form.targetLocations} onChange={(event) => setForm({ ...form, targetLocations: event.target.value })} />
                </div>
              </div>
              <div>
                <Label>{t("Billing phone (optional)")}</Label>
                <Input className="mt-1" inputMode="tel" placeholder="0911223344" value={form.phoneNumber} onChange={(event) => setForm({ ...form, phoneNumber: event.target.value })} />
              </div>
            </div>

            <aside className="space-y-3 rounded-lg border border-border/70 bg-muted/20 p-3">
              <p className="text-xs font-semibold">{t("Live Preview")}</p>
              <div className="overflow-hidden rounded-md border bg-card">
                {form.imageUrl && isValidHttpUrl(form.imageUrl) ? (
                  <img src={form.imageUrl} alt={form.title || t("Advertisement preview")} className="h-32 w-full object-cover" />
                ) : (
                  <div className="flex h-32 items-center justify-center bg-muted text-xs text-muted-foreground">{t("Banner preview")}</div>
                )}
                <div className="space-y-1 p-3">
                  <p className="line-clamp-1 text-sm font-semibold">{form.title || t("Advertisement title")}</p>
                  <p className="line-clamp-3 text-xs text-muted-foreground">{form.description || t("Your ad description will appear here.")}</p>
                </div>
              </div>
              <div className="space-y-1 rounded-md bg-background p-3 text-xs">
                <p>{t("Duration")}: <strong>{form.packageDays} {t("days")}</strong></p>
                <p>{t("Ends")}: <strong>{endDate || t("Choose start date")}</strong></p>
                {isProAccount && proDiscountPercent > 0 && price !== null && (
                  <p className="pt-1 text-xs text-muted-foreground">
                    {t("List price")}: <span className="line-through">{price.toLocaleString()} {currency}</span>
                    {" · "}{proDiscountPercent}% {t("Pro discount")}
                  </p>
                )}
                <p className="pt-1 text-base font-bold text-primary">
                  {isLoadingPrices
                    ? t("Loading package price…")
                    : payablePrice !== null
                      ? `${payablePrice.toLocaleString()} ${currency}`
                      : t("Price not configured")}
                </p>
                <p className="text-[11px] text-muted-foreground">{t("Price due before publication.")}</p>
                {!isLoadingPrices && !price && (
                  <p role="status" className="pt-1 text-[11px] text-destructive">
                    {pricingError
                      ? t("Could not load prices. Retry below.")
                      : t("An admin must save rates in Admin Dashboard → Advertisement Package Prices before checkout.")}
                  </p>
                )}
              </div>
            </aside>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{t("Cancel")}</Button>
            {!price && !isLoadingPrices && (
              <Button type="button" variant="outline" onClick={() => void loadPricing()} disabled={isLoadingPrices}>
                <RefreshCw className="mr-2 h-4 w-4" />
                {t("Refresh price")}
              </Button>
            )}
            <Button type="submit" disabled={isSubmitting || isLoadingPrices || !price}>
              {isSubmitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />{t("Starting payment…")}</> : t("Continue to Payment")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
