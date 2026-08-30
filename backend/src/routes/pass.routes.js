import { Router } from "express";

import {
    getPassCatalogue,
    createPassProofUploadSignature,
    placePassOrder,
    getMyPasses,
} from "../controllers/passOrder.controller.js";

import { protect } from "../middlewares/auth.middleware.js";

const router = Router();

// Public: prices and the allowed group sizes come from the server, so
// the cards cannot advertise a rate the checkout would not charge.
router.get(
    "/catalogue",
    getPassCatalogue
);

/*
 * Only ever used as the first step of a purchase, so it is kept adjacent
 * to the order routes.
 */
router.post(
    "/orders/upload-signature",
    protect,
    createPassProofUploadSignature
);

router.get(
    "/orders/mine",
    protect,
    getMyPasses
);

router.post(
    "/orders",
    protect,
    placePassOrder
);

export default router;
