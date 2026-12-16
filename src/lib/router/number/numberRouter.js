const express = require("express");
const axios = require("axios");
const router = express.Router();
const {
  aidapayAccessToken,
  networkProviderMatchesPhone,
  networkTimeout,
  normalizeNigerianPhoneNumber,
  resolveFallbackProviderCodeForNetwork,
} = require("../../helper");

const AIDAPAY_BASE_URL = "https://aidapay.ng/api/v1";

// GET /api/number/check-number?phone=08012345678&provider=mtn-airtime
router.get("/check-number", async (req, res) => {
  console.log("check number endpoint hit")

  const phone = String(req.query.phone || "").trim();
  const provider = String(req.query.provider || "mtn-airtime").trim();
  const normalizedPhone = normalizeNigerianPhoneNumber(phone);
  const providerCode = resolveFallbackProviderCodeForNetwork("", provider);

  if (!normalizedPhone) {
    return res.status(400).json({
      success: false,
      verified: false,
      message: "Enter a valid Nigerian mobile number.",
    });
  }

  if (!providerCode) {
    return res.status(400).json({
      success: false,
      verified: false,
      message: "A valid service provider is required.",
    });
  }

  // if (!networkProviderMatchesPhone(normalizedPhone, providerCode)) {
  //   return res.status(400).json({
  //     success: false,
  //     verified: false,
  //     message: "This phone number does not belong to the selected network.",
  //   });
  // }

  if (!aidapayAccessToken) {
    return res.status(503).json({
      success: false,
      verified: false,
      message: "Phone verification is temporarily unavailable.",
    });
  }

  try {
    const response = await axios.get(
      `${AIDAPAY_BASE_URL}/validation/${encodeURIComponent(
        providerCode
      )}/${encodeURIComponent(normalizedPhone)}`,
      {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${aidapayAccessToken}`,
        },
        timeout: networkTimeout,
      }
    );

    const aidapayPayload = response.data || {};
    console.log(aidapayPayload)

    const aidapayData =
      aidapayPayload.data && typeof aidapayPayload.data === "object"
        ? aidapayPayload.data
        : aidapayPayload;
    const verified =
      aidapayData.verified ??
      aidapayPayload.verified ??
      aidapayData.success ??
      aidapayPayload.success;
    const success =
      aidapayPayload.success !== false &&
      aidapayData.success !== false &&
      aidapayPayload.verified !== false &&
      aidapayData.verified !== false &&
      verified !== false;

    const payload = {
      ...aidapayPayload,
      success,
      verified: Boolean(verified) && success,
      phone: normalizedPhone,
      provider: providerCode,
      message: success
        ? aidapayPayload.message ||
          aidapayData.message ||
          "Phone number verified successfully."
        : aidapayData.message ||
          aidapayPayload.message ||
          "Unable to verify phone number.",
      data: aidapayData,
    };

    return res.status(success ? 200 : 400).json(payload);
  } catch (err) {
    const providerError = err.response?.data;
    console.error("AidaPay check-number error:", providerError || err.message);

    return res.status(err.response?.status || 502).json({
      success: false,
      verified: false,
      message:
        providerError?.message ||
        providerError?.error ||
        "Unable to verify this phone number right now.",
    });
  }
});

module.exports = router;
