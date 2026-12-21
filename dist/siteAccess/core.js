"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.useTripleTap = exports.BackgroundTapCatcher = exports.EmergencyLoginCard = exports.withTokenParam = exports.unlockErrorMessage = exports.readUnlockResponse = exports.tokenExpiry = exports.isTokenFresh = exports.isSiteLockedBody = exports.isSiteAccessEndpoint = exports.isApiRequest = exports.DEFAULT_BASE_PATH = exports.SITE_LOCKED_ERROR = exports.SITE_ACCESS_QUERY = exports.SITE_ACCESS_HEADER = exports.createBreakGlassClient = exports.useSiteAccessForm = exports.DefaultSiteAccessScreen = exports.SiteAccessGate = exports.createSiteAccessClient = void 0;
/**
 * `@iris/auth/site-access-core`: the site lock's client WITHOUT the iris sign-in (no firebaseSiteAccount), so an app
 * with its own Firebase sign-in can use the gate without pulling in the rest of iris-auth (expo-auth-session etc.).
 * It brings its own `SiteAccessAccount`. Everything else is the same as `@iris/auth/site-access`.
 */
var client_1 = require("./client");
Object.defineProperty(exports, "createSiteAccessClient", { enumerable: true, get: function () { return client_1.createSiteAccessClient; } });
var SiteAccessGate_1 = require("./SiteAccessGate");
Object.defineProperty(exports, "SiteAccessGate", { enumerable: true, get: function () { return SiteAccessGate_1.SiteAccessGate; } });
var DefaultSiteAccessScreen_1 = require("./DefaultSiteAccessScreen");
Object.defineProperty(exports, "DefaultSiteAccessScreen", { enumerable: true, get: function () { return DefaultSiteAccessScreen_1.DefaultSiteAccessScreen; } });
var useSiteAccessForm_1 = require("./useSiteAccessForm");
Object.defineProperty(exports, "useSiteAccessForm", { enumerable: true, get: function () { return useSiteAccessForm_1.useSiteAccessForm; } });
var breakGlass_1 = require("./breakGlass");
Object.defineProperty(exports, "createBreakGlassClient", { enumerable: true, get: function () { return breakGlass_1.createBreakGlassClient; } });
var pure_1 = require("./pure");
Object.defineProperty(exports, "SITE_ACCESS_HEADER", { enumerable: true, get: function () { return pure_1.SITE_ACCESS_HEADER; } });
Object.defineProperty(exports, "SITE_ACCESS_QUERY", { enumerable: true, get: function () { return pure_1.SITE_ACCESS_QUERY; } });
Object.defineProperty(exports, "SITE_LOCKED_ERROR", { enumerable: true, get: function () { return pure_1.SITE_LOCKED_ERROR; } });
Object.defineProperty(exports, "DEFAULT_BASE_PATH", { enumerable: true, get: function () { return pure_1.DEFAULT_BASE_PATH; } });
Object.defineProperty(exports, "isApiRequest", { enumerable: true, get: function () { return pure_1.isApiRequest; } });
Object.defineProperty(exports, "isSiteAccessEndpoint", { enumerable: true, get: function () { return pure_1.isSiteAccessEndpoint; } });
Object.defineProperty(exports, "isSiteLockedBody", { enumerable: true, get: function () { return pure_1.isSiteLockedBody; } });
Object.defineProperty(exports, "isTokenFresh", { enumerable: true, get: function () { return pure_1.isTokenFresh; } });
Object.defineProperty(exports, "tokenExpiry", { enumerable: true, get: function () { return pure_1.tokenExpiry; } });
Object.defineProperty(exports, "readUnlockResponse", { enumerable: true, get: function () { return pure_1.readUnlockResponse; } });
Object.defineProperty(exports, "unlockErrorMessage", { enumerable: true, get: function () { return pure_1.unlockErrorMessage; } });
Object.defineProperty(exports, "withTokenParam", { enumerable: true, get: function () { return pure_1.withTokenParam; } });
var EmergencyLogin_1 = require("../components/EmergencyLogin");
Object.defineProperty(exports, "EmergencyLoginCard", { enumerable: true, get: function () { return EmergencyLogin_1.EmergencyLoginCard; } });
Object.defineProperty(exports, "BackgroundTapCatcher", { enumerable: true, get: function () { return EmergencyLogin_1.BackgroundTapCatcher; } });
Object.defineProperty(exports, "useTripleTap", { enumerable: true, get: function () { return EmergencyLogin_1.useTripleTap; } });
