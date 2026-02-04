const {
  authenticate,
  axiosInstance,
  logger,
  saveReport,
  runTelemetryPerformanceTest,
} = require("./helper");
const { DEVICE, TELEMETRY, TELEMETRYBULK } = require("./config");

(async () => {
  let deviceId = "";

  try {
    // ---------------------------
    // 1. Authentication
    // ---------------------------
    await authenticate();
    logger("Authentication", "PASS");

    // ---------------------------
    // 2. Create Device and get deviceId and deviceToken
    // ---------------------------
    const createDeviceResponse = await axiosInstance().post("/api/device", {
      name: DEVICE.NAME,
      type: DEVICE.TYPE,
    });

    deviceId = createDeviceResponse.data.id.id;
    logger("Device Creation", "PASS", `Device ID: ${deviceId}`);

    //Used in telemetry endpoints
    const deviceCredentials = await axiosInstance().get(
      `/api/device/${deviceId}/credentials`,
    );
    const deviceToken = deviceCredentials.data.credentialsId;

    // ---------------------------
    // 3. Update Device Attributes
    // ---------------------------
    await axiosInstance().post(
      `/api/plugins/telemetry/DEVICE/${deviceId}/attributes/SERVER_SCOPE`,
      DEVICE.ATTRIBUTES,
    );

    logger("Update Device Attributes", "PASS");

    // ---------------------------
    // 4. Retrieve & Validate Attributes
    // ---------------------------
    const attributesResponse = await axiosInstance().get(
      `/api/plugins/telemetry/DEVICE/${deviceId}/values/attributes`,
    );

    const locationAttr = attributesResponse.data.find(
      (attr) => attr.key === "location",
    );

    if (locationAttr?.value === DEVICE.ATTRIBUTES.location) {
      logger("Attribute Validation", "PASS");
    } else {
      logger(
        "Attribute Validation",
        "FAIL",
        JSON.stringify(attributesResponse.data),
      );
    }

    // ---------------------------
    // 5. Send Telemetry
    // ---------------------------

    await axiosInstance().post(
      `/api/v1/${deviceToken}/telemetry`,
      TELEMETRY.FIRST,
    );
    await axiosInstance().post(
      `/api/v1/${deviceToken}/telemetry`,
      TELEMETRY.SECOND,
    );

    logger("Send Telemetry", "PASS");

    // ---------------------------
    // 6. Retrieve & Validate Telemetry
    // ---------------------------
    const telemetryResponse = await axiosInstance().get(
      `/api/plugins/telemetry/DEVICE/${deviceId}/values/timeseries?keys=temperature,humidity`,
    );
    // Gets the temp and humidity using optional chaining. This prevents runtime errors.
    const temperature = telemetryResponse.data.temperature?.[0]?.value;
    const humidity = telemetryResponse.data.humidity?.[0]?.value;

    //
    if (temperature && humidity) {
      logger(
        "Telemetry Validation",
        "PASS",
        `temperature=${temperature}, humidity=${humidity}`,
      );
    } else {
      logger(
        "Telemetry Validation",
        "FAIL",
        JSON.stringify(telemetryResponse.data),
      );
    }
    // ---------------------------
    // 7. Performance check on bulk telemetry submission
    // ---------------------------
    const avgMs = await runTelemetryPerformanceTest(
      deviceToken,
      TELEMETRYBULK.BULK_COUNT,
    );

    logger(
      "Bulk telemetry performance",
      avgMs <= TELEMETRYBULK.MAX_AVG_RESPONSE_MS ? "PASS" : "FAIL",
      `Average ${avgMs.toFixed(2)} ms and it should be under ${TELEMETRYBULK.MAX_AVG_RESPONSE_MS} ms`,
    );
  } catch (error) {
    logger(
      "Test Execution",
      "FAIL",
      `Status: ${error.response?.status || "N/A"}, Message: ${JSON.stringify(
        error.response?.data || error.message,
      )}`,
    );
    //Always gets executed, making sure we have a report save in test-report.json.
  } finally {
    // ---------------------------
    // 8. Delete Device (Cleanup) (Added in finally to make sure device gets deleted even when there is a failure in the code in the try block)
    // ---------------------------
    await axiosInstance().delete(`/api/device/${deviceId}`);
    logger("Device Deletion", "PASS");
    saveReport();
    console.log("\n📄 Test execution report saved.");
  }
})();
