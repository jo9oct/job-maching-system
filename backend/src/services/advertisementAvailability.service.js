import advertisementRepository from '../repositories/advertisement.repository.js';
import advertisementPricingService from './advertisementPricing.service.js';

const getPeakOccupancy = (advertisements, requestedStart, requestedEnd) => {
  let occupancy = 0;
  const events = [];

  for (const advertisement of advertisements) {
    const startValue = advertisement.startDate || advertisement.startsAt;
    const endValue = advertisement.endDate || advertisement.endsAt;
    const start = new Date(startValue).getTime();
    const end = new Date(endValue).getTime();
    if (!(start < requestedEnd.getTime() && end > requestedStart.getTime())) continue;

    if (start <= requestedStart.getTime()) occupancy += 1;
    else events.push({ time: start, delta: 1 });
    if (end > requestedStart.getTime() && end < requestedEnd.getTime()) {
      events.push({ time: end, delta: -1 });
    }
  }

  let peak = occupancy;
  events.sort((left, right) => left.time - right.time || left.delta - right.delta);
  for (const event of events) {
    occupancy += event.delta;
    peak = Math.max(peak, occupancy);
  }
  return peak;
};

const getAvailabilityForRange = async (
  placement,
  startDate,
  endDate,
  { excludeId, capacity } = {},
) => {
  const placementCapacity = capacity || await advertisementPricingService.getCapacity(placement);
  const existing = await advertisementRepository.findScheduleOverlaps(
    placement,
    startDate,
    endDate,
    excludeId,
  );
  const peakOccupancy = getPeakOccupancy(existing, startDate, endDate);

  return {
    available: peakOccupancy < placementCapacity.maxAds,
    placement,
    capacity: placementCapacity,
    peakOccupancy,
    remainingCapacity: Math.max(0, placementCapacity.maxAds - peakOccupancy),
    startDate: startDate.toISOString().slice(0, 10),
    endDate: endDate.toISOString().slice(0, 10),
  };
};

export {
  getAvailabilityForRange,
  getPeakOccupancy,
};
