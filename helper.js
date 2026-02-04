const axios = require("axios");
const fs = require("fs");
const { BASE_URL, REPORT_FILE, AUTH } = require("./config");

let token = "";
let isRefreshingToken = false;

const REPORT = [];

/**
 * Authenticate and store JWT token.
 * Here to prevent code duplication (used in initial authentication and 401 response).
 */
const authenticate = async () => {
  const response = await axios.post(`${BASE_URL}/api/auth/login`, {
    username: AUTH.USERNAME,
    password: AUTH.PASSWORD,
  });

  token = response.data.token;
};
/**
 * Creates axios instance with predefined configuration, to avoid repeating this for every call.
 */

const axiosInstance = () => {
  const instance = axios.create({
    baseURL: BASE_URL,
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  // This is used to handle the case where the JWT token expires.
  instance.interceptors.response.use(
    (response) => response,
    async (error) => {
      const status = error.response?.status;

      // Prevent infinite retry loop.
      if (status === 401 && !isRefreshingToken) {
        isRefreshingToken = true;

        logger("Authentication", "INFO", "Token expired. Re-authenticating...");
        //Try to authenticate once more.
        try {
          await authenticate();
          error.config.headers.Authorization = `Bearer ${token}`;
          isRefreshingToken = false;

          return instance.request(error.config);
        } catch (authError) {
          isRefreshingToken = false;
          return Promise.reject(authError);
        }
      }

      return Promise.reject(error);
    },
  );

  return instance;
};
/**
 * Updates the report array with information about the step,status and details + timestamp.
 * After that logs to the console the same thing live during execution.
 */
const logger = (step, status, details = "") => {
  REPORT.push({
    step,
    status,
    details,
    timestamp: new Date().toISOString(),
  });

  console.log(`[${status}] ${step}`);
};

/**
 * Use the report array to write down the information in the file (file name comest from config.js).
 */
const saveReport = () => {
  fs.writeFileSync(REPORT_FILE, JSON.stringify(REPORT, null, 2));
};
/**
 *
 * @param {*} deviceToken
 * @param {*} count Should use the value from config.js
 * @returns Average Ms for all requests
 */
const runTelemetryPerformanceTest = async (deviceToken, count) => {
  const start = Date.now();

  const requests = [];

  for (let i = 0; i < count; i++) {
    requests.push(
      axiosInstance().post(`/api/v1/${deviceToken}/telemetry`, {
        temperature: 20 + i,
        humidity: 50 + i,
      }),
    );
  }

  try {
    await Promise.all(requests);
  } catch (error) {
    throw new Error(
      `Bulk telemetry failed: ${error.response?.status || error.message}`,
    );
  }

  return (Date.now() - start) / count;
};

/**
 * Export everything from the helper.js file, to be available in the other modules.
 */

module.exports = {
  authenticate,
  axiosInstance,
  logger,
  saveReport,
  runTelemetryPerformanceTest,
};
