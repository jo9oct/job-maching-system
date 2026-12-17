import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { adminApi } from "@/lib/adminApi";
import type {
  AdminAdvertisementScheduleItem,
  AdminPlacementAvailability,
  AdvertisementPlacementCapacity,
} from "@/lib/adminApi";
import { getErrorMessage } from "@/lib/errorMessage";
import { toast } from "sonner";
import { useT } from "@/lib/language";

const placements = ["feed", "jobs", "sidebar"] as const;
const placementLabels = {
  feed: "Community feed",
  jobs: "Jobs",
  sidebar: "Right sidebar",
} as const;
const packageDays = [7, 15, 30] as const;
type PriceMatrix = Record<string, Record<string, number>>;
type CapacityMatrix = Record<string, AdvertisementPlacementCapacity>;

const emptyCapacities = (): CapacityMatrix =>
  Object.fromEntries(placements.map((placement) => [
    placement,
    { type: "exclusive", maxAds: 1 },
  ]));

const emptyMatrix = (): PriceMatrix =>
  Object.fromEntries(placements.map((placement) => [
    placement,
    Object.fromEntries(packageDays.map((days) => [String(days), 0])),
  ]));

export const AdvertisementPricingPanel = () => {
  const t = useT();
  const [prices, setPrices] = useState<PriceMatrix>(emptyMatrix);
  const [capacities, setCapacities] = useState<CapacityMatrix>(emptyCapacities);
  const [scheduleItems, setScheduleItems] = useState<AdminAdvertisementScheduleItem[]>([]);
  const [placementAvailability, setPlacementAvailability] = useState<AdminPlacementAvailability[]>([]);
  const [currency, setCurrency] = useState("ETB");
  const [proDiscountPercent, setProDiscountPercent] = useState(15);
  const [loading, setLoading] = useState(false);
  const [capacityConfigured, setCapacityConfigured] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const startDate = new Date();
      startDate.setUTCHours(0, 0, 0, 0);
      const endDate = new Date(startDate.getTime() + 30 * 86400000);
      const [result, schedule] = await Promise.all([
        adminApi.getAdvertisementPricing(),
        adminApi.listAdvertisementSchedule({
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
        }),
      ]);
      if (result.prices) setPrices({ ...emptyMatrix(), ...result.prices });
      const hasCapacities = placements.every((placement) => Boolean(result.capacities?.[placement]));
      setCapacityConfigured(hasCapacities);
      setCapacities({ ...emptyCapacities(), ...result.capacities });
      setScheduleItems(schedule.data);
      setPlacementAvailability(schedule.meta?.placements || []);
      setCurrency(result.currency);
      setProDiscountPercent(result.proDiscountPercent ?? 15);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("Could not load ad package prices.")));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    if (placements.some((placement) => packageDays.some((days) => {
      const amount = Number(prices[placement]?.[String(days)]);
      return !Number.isFinite(amount) || amount <= 0;
    }))) {
      toast.error(t("Set a positive price for each placement and package before saving."));
      return;
    }
    try {
      setLoading(true);
      const result = await adminApi.saveAdvertisementPricing(
        prices,
        capacities,
        proDiscountPercent,
      );
      if (!result.prices) throw new Error(t("The server did not return the saved price table."));
      setPrices(result.prices);
      setCapacities({ ...emptyCapacities(), ...result.capacities });
      setCapacityConfigured(placements.every((placement) => Boolean(result.capacities?.[placement])));
      setCurrency(result.currency);
      setProDiscountPercent(result.proDiscountPercent ?? 15);
      await load();
      toast.success(t("Advertisement package prices saved."));
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("Could not save ad package prices.")));
    } finally {
      setLoading(false);
    }
  };

  const conflictIds = useMemo(() => {
    const conflicts = new Set<string>();
    for (const placement of placements) {
      const capacity = capacities[placement]?.maxAds;
      if (!capacity) continue;
      const items = scheduleItems.filter((item) =>
        (item.placement === placement || (placement === "sidebar" && item.placement === "search")) &&
        item.paymentStatus === "verified" &&
        ["pending_approval", "scheduled", "active", "paused"].includes(item.status),
      );
      const boundaries = [...new Set(items.flatMap((item) => [
        new Date(item.startDate || item.startsAt || "").getTime(),
        new Date(item.endDate || item.endsAt || "").getTime(),
      ]))].filter(Number.isFinite).sort((a, b) => a - b);
      for (let index = 0; index < boundaries.length - 1; index += 1) {
        const segmentStart = boundaries[index];
        const segmentEnd = boundaries[index + 1];
        const overlapping = items.filter((item) =>
          new Date(item.startDate || item.startsAt || "").getTime() < segmentEnd &&
          new Date(item.endDate || item.endsAt || "").getTime() > segmentStart,
        );
        if (overlapping.length > capacity) {
          overlapping.forEach((item) => conflicts.add(item._id));
        }
      }
    }
    return conflicts;
  }, [capacities, scheduleItems]);

  return (
    <section className="card-elevated space-y-4 p-5">
      <div>
        <h2 className="font-semibold">{t("Advertiser Package Prices")}</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {t("Configure the amount charged for each placement and campaign duration, plus the Pro discount. Currency follows the platform billing setting")} ({currency}).
          {t("Unconfigured rates cannot be checked out. Configure a capacity for every placement to enable bookings.")}
        </p>
      </div>
      <div className="max-w-xs space-y-1">
        <label htmlFor="pro-ad-discount" className="text-sm font-medium">
          {t("Pro advertiser discount")} (%)
        </label>
        <Input
          id="pro-ad-discount"
          type="number"
          min="0"
          max="99.99"
          step="0.1"
          value={proDiscountPercent}
          disabled={loading}
          onChange={(event) => setProDiscountPercent(Number(event.target.value))}
        />
        <p className="text-xs text-muted-foreground">
          {t("Applied to campaign payments for active Pro subscribers.")}
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="p-2">{t("Placement")}</th>
              {packageDays.map((days) => <th className="p-2" key={days}>{days} {t("days")} ({currency})</th>)}
              <th className="p-2">{t("Capacity type")}</th>
              <th className="p-2">{t("Maximum ads")}</th>
            </tr>
          </thead>
          <tbody>
            {placements.map((placement) => (
              <tr className="border-t border-border/60" key={placement}>
                <td className="p-2">{t(placementLabels[placement])}</td>
                {packageDays.map((days) => (
                  <td className="p-2" key={days}>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={prices[placement]?.[String(days)] ?? 0}
                      disabled={loading}
                      onChange={(event) => setPrices((current) => ({
                        ...current,
                        [placement]: { ...current[placement], [String(days)]: Number(event.target.value) },
                      }))}
                      aria-label={`${placement} ${days}-day ${t("price")}`}
                    />
                  </td>
                ))}
                <td className="p-2">
                  <Select
                    value={capacities[placement]?.type || "exclusive"}
                    disabled={loading}
                    onValueChange={(type: "exclusive" | "shared") => setCapacities((current) => ({
                      ...current,
                      [placement]: {
                        type,
                        maxAds: type === "exclusive" ? 1 : Math.max(2, current[placement]?.maxAds || 2),
                      },
                    }))}
                  >
                    <SelectTrigger aria-label={`${placement} ${t("capacity type")}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="exclusive">{t("Exclusive")}</SelectItem>
                      <SelectItem value="shared">{t("Shared")}</SelectItem>
                    </SelectContent>
                  </Select>
                </td>
                <td className="p-2">
                  <Input
                    type="number"
                    min="1"
                    max="10000"
                    step="1"
                    value={capacities[placement]?.maxAds ?? 1}
                    disabled={loading || capacities[placement]?.type === "exclusive"}
                    onChange={(event) => setCapacities((current) => ({
                      ...current,
                      [placement]: {
                        ...current[placement],
                        maxAds: Number(event.target.value),
                      },
                    }))}
                    aria-label={`${placement} ${t("maximum ads")}`}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!capacityConfigured && (
        <p role="status" className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700">
          {t("Placement capacities are not configured yet. Save this table before advertisers can book dates.")}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => void load()} disabled={loading}>{t("Reload")}</Button>
        <Button type="button" onClick={() => void save()} disabled={loading}>
          {loading ? t("Saving...") : t("Save Package Prices")}
        </Button>
      </div>
      <div className="space-y-3 border-t border-border/60 pt-4">
        <div>
          <h3 className="font-semibold">{t("Placement availability")}</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {placementAvailability.map((item) => (
              <Badge key={item.placement} variant="outline">
                {item.placement}: {item.configured
                  ? `${item.peakOccupancy}/${item.capacity?.maxAds} ${t("peak reserved")}`
                  : t("Capacity not configured")}
              </Badge>
            ))}
          </div>
        </div>
        <div>
          <h3 className="font-semibold">{t("Upcoming and active campaigns")}</h3>
          <p className="text-xs text-muted-foreground">{t("Schedule window: the next 30 days. Over-capacity placements are highlighted.")}</p>
        </div>
        {scheduleItems.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("No campaigns are scheduled in this window.")}</p>
        ) : (
          <div className="space-y-2">
            {scheduleItems.map((item) => (
              <div key={item._id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/60 p-3 text-sm">
                <div>
                  <p className="font-medium">{item.title} <span className="text-xs text-muted-foreground">({item.placement})</span></p>
                  <p className="text-xs text-muted-foreground">
                    {(item.startDate || item.startsAt || "").slice(0, 10)} - {(item.endDate || item.endsAt || "").slice(0, 10)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {conflictIds.has(item._id) && <Badge variant="destructive">{t("Capacity conflict")}</Badge>}
                  <Badge variant="outline">{t(item.status)}</Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
