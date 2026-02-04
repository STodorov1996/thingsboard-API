require("dotenv").config();
module.exports = {
  BASE_URL: "https://demo.thingsboard.io",

  AUTH: {
    USERNAME: process.env.TB_USERNAME,
    PASSWORD: process.env.TB_PASSWORD,
  },

  DEVICE: {
    NAME: "testDevice",
    TYPE: "default",
    ATTRIBUTES: {
      location: "Laboratory",
      owner: "Stanislav",
    },
  },
  TELEMETRYBULK: {
    BULK_COUNT: 10,
    MAX_AVG_RESPONSE_MS: 500,
  },

  TELEMETRY: {
    FIRST: {
      temperature: 23.7,
      humidity: 70,
    },
    SECOND: {
      temperature: 27.2,
      humidity: 57,
    },
  },

  REPORT_FILE: "test-report.json",
};
