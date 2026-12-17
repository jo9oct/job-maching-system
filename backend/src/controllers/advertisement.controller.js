import asyncHandler from '../utils/asyncHandler.js';
import advertisementService from '../services/advertisement.service.js';
import {
  successResponse,
} from '../utils/response.js';

const getAdId = (req) => req.params.id || req.params.advertisementId;

const createAdvertisement = asyncHandler(async (req, res) => {
  const advertisement = await advertisementService.createAdvertisement(
    req.user._id,
    req.body,
  );

  return successResponse(res, {
    statusCode: 201,
    message: 'Advertisement created successfully.',
    data: advertisement,
  });
});

const checkAdvertisementAvailability = asyncHandler(async (req, res) => {
  const availability = await advertisementService.checkAdvertisementAvailability(req.query);
  return successResponse(res, {
    statusCode: 200,
    message: availability.available
      ? 'The selected advertisement dates are available.'
      : 'The selected advertisement dates are unavailable.',
    data: availability,
  });
});

const getAdvertisement = asyncHandler(async (req, res) => {
  const advertisement = await advertisementService.getAdvertisement(
    getAdId(req),
    req.user._id,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Advertisement retrieved successfully.',
    data: advertisement,
  });
});

const listMyAdvertisements = asyncHandler(async (req, res) => {
  const result = await advertisementService.listMyAdvertisements(
    req.user._id,
    req.query,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Advertisements retrieved successfully.',
    data: result.advertisements,
    meta: result.meta,
  });
});

const updateAdvertisement = asyncHandler(async (req, res) => {
  const advertisement = await advertisementService.updateAdvertisement(
    getAdId(req),
    req.user._id,
    req.body,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Advertisement updated successfully.',
    data: advertisement,
  });
});

const deleteAdvertisement = asyncHandler(async (req, res) => {
  await advertisementService.deleteAdvertisement(
    getAdId(req),
    req.user._id,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Advertisement deleted successfully.',
    data: null,
  });
});

const submitAdvertisement = asyncHandler(async (req, res) => {
  const advertisement = await advertisementService.submitAdvertisement(
    getAdId(req),
    req.user._id,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Advertisement submitted for review.',
    data: advertisement,
  });
});

const pauseAdvertisement = asyncHandler(async (req, res) => {
  const advertisement = await advertisementService.pauseAdvertisement(
    getAdId(req),
    req.user._id,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Advertisement paused successfully.',
    data: advertisement,
  });
});

const resumeAdvertisement = asyncHandler(async (req, res) => {
  const advertisement = await advertisementService.resumeAdvertisement(
    getAdId(req),
    req.user._id,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Advertisement resumed successfully.',
    data: advertisement,
  });
});

const listActiveAdvertisements = asyncHandler(async (req, res) => {
  const result = await advertisementService.listActiveAdvertisements(req.query);

  return successResponse(res, {
    statusCode: 200,
    message: 'Active advertisements retrieved successfully.',
    data: result.advertisements,
    meta: result.meta,
  });
});

const recordImpression = asyncHandler(async (req, res) => {
  const advertisement = await advertisementService.recordImpression(
    getAdId(req),
    req.body.visitorId,
  );

  return successResponse(res, {
    statusCode: 200,
    message: advertisement
      ? 'Advertisement impression recorded.'
      : 'Advertisement impression was not recorded.',
    data: {
      recorded: Boolean(advertisement),
    },
  });
});

const recordClick = asyncHandler(async (req, res) => {
  const advertisement = await advertisementService.recordClick(
    getAdId(req),
    req.body.visitorId,
  );

  return successResponse(res, {
    statusCode: 200,
    message: advertisement
      ? 'Advertisement click recorded.'
      : 'Advertisement click was not recorded.',
    data: {
      recorded: Boolean(advertisement),
    },
  });
});

const startAdvertisementCheckout = asyncHandler(async (req, res) => {
  const payment = await advertisementService.startAdvertisementCheckout(
    getAdId(req),
    req.user._id,
    req.user,
    req.body.phoneNumber,
  );
  return successResponse(res, {
    statusCode: 200,
    message: 'Advertisement payment checkout is ready.',
    data: payment,
  });
});

const activateAdvertisement = asyncHandler(async (req, res) => {
  const advertisement = await advertisementService.activateAdvertisement(getAdId(req));

  return successResponse(res, {
    statusCode: 200,
    message: 'Advertisement activated successfully.',
    data: advertisement,
  });
});

const rejectAdvertisement = asyncHandler(async (req, res) => {
  const advertisement = await advertisementService.rejectAdvertisement(getAdId(req));

  return successResponse(res, {
    statusCode: 200,
    message: 'Advertisement rejected.',
    data: advertisement,
  });
});

export {
  createAdvertisement,
  checkAdvertisementAvailability,
  startAdvertisementCheckout,
  getAdvertisement,
  listMyAdvertisements,
  updateAdvertisement,
  deleteAdvertisement,
  submitAdvertisement,
  pauseAdvertisement,
  resumeAdvertisement,
  listActiveAdvertisements,
  recordImpression,
  recordClick,
  activateAdvertisement,
  rejectAdvertisement,
};

export default {
  createAdvertisement,
  checkAdvertisementAvailability,
  startAdvertisementCheckout,
  getAdvertisement,
  listMyAdvertisements,
  updateAdvertisement,
  deleteAdvertisement,
  submitAdvertisement,
  pauseAdvertisement,
  resumeAdvertisement,
  listActiveAdvertisements,
  recordImpression,
  recordClick,
  activateAdvertisement,
  rejectAdvertisement,
};
