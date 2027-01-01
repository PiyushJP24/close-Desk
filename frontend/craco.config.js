// craco.config.js
const path = require("path");
require("dotenv").config();

const enableHealthCheck = process.env.ENABLE_HEALTH_CHECK === "true";
let healthPlugin;
let setupHealthEndpoints;
if (enableHealthCheck) {
  const WebpackHealthPlugin = require("./plugins/health-check/webpack-health-plugin");
  setupHealthEndpoints = require("./plugins/health-check/health-endpoints");
  healthPlugin = new WebpackHealthPlugin();
}

// CRA 5 passes webpack-dev-server v4 options; translate them for v5.
function devServerV5(config) {
  const { https, onAfterSetupMiddleware, onBeforeSetupMiddleware, onListening, setupMiddlewares, ...rest } = config;
  rest.server = typeof https === "object" ? { type: "https", options: https } : https ? "https" : "http";
  if (onBeforeSetupMiddleware || setupMiddlewares) {
    rest.setupMiddlewares = (middlewares, devServer) => {
      if (onBeforeSetupMiddleware) onBeforeSetupMiddleware(devServer);
      return setupMiddlewares ? setupMiddlewares(middlewares, devServer) : middlewares;
    };
  }
  rest.onListening = (devServer) => {
    devServer.close ??= (cb) => devServer.stopCallback(cb);
    if (onListening) onListening(devServer);
    if (onAfterSetupMiddleware) onAfterSetupMiddleware(devServer);
  };
  return rest;
}

module.exports = {
  eslint: {
    configure: {
      extends: ["plugin:react-hooks/recommended"],
      rules: {
        "react-hooks/rules-of-hooks": "error",
        "react-hooks/exhaustive-deps": "warn",
      },
    },
  },
  webpack: {
    alias: { "@": path.resolve(__dirname, "src") },
    configure: (webpackConfig) => {
      webpackConfig.watchOptions = {
        ...webpackConfig.watchOptions,
        ignored: ["**/node_modules/**", "**/.git/**", "**/build/**", "**/dist/**", "**/coverage/**", "**/public/**"],
      };
      if (healthPlugin) webpackConfig.plugins.push(healthPlugin);
      return webpackConfig;
    },
  },
  devServer: (config) => {
    const devServerConfig = devServerV5(config);
    if (healthPlugin) {
      const original = devServerConfig.setupMiddlewares;
      devServerConfig.setupMiddlewares = (middlewares, devServer) => {
        if (original) middlewares = original(middlewares, devServer);
        setupHealthEndpoints(devServer, healthPlugin);
        return middlewares;
      };
    }
    return devServerConfig;
  },
};
