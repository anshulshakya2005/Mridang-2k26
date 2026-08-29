import { Router } from "express";

import {
    getCatalogue,
    createProofUploadSignature,
    placeMerchOrder,
    getMyMerchOrders,
} from "../controllers/merchOrder.controller.js";

import { protect } from "../middlewares/auth.middleware.js";

const router = Router();

// Public: prices come from the server so the UI cannot disagree with
// what actually gets charged.
router.get(
    "/catalogue",
    getCatalogue
);

/*
 * Declared BEFORE "/orders" is not required here (different methods and
 * paths), but the signature route is kept adjacent to the order routes
 * because it is only ever used as the first step of placing one.
 */
router.post(
    "/orders/upload-signature",
    protect,
    createProofUploadSignature
);

router.get(
    "/orders/mine",
    protect,
    getMyMerchOrders
);

router.post(
    "/orders",
    protect,
    placeMerchOrder
);

export default router;
