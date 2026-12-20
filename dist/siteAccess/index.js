"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.withTokenParam = exports.unlockErrorMessage = exports.readUnlockResponse = exports.tokenExpiry = exports.isTokenFresh = exports.isSiteLockedBody = exports.isSiteAccessEndpoint = exports.isApiRequest = exports.DEFAULT_BASE_PATH = exports.SITE_LOCKED_ERROR = exports.SITE_ACCESS_QUERY = exports.SITE_ACCESS_HEADER = exports.createBreakGlassClient = exports.firebaseSiteAccount = exports.useSiteAccessForm = exports.DefaultSiteAccessScreen = exports.SiteAccessGate = exports.createSiteAccessClient = void 0;
/**
 * `@iris/auth/site-access`: the client half of the iris site password (pre-launch / staging lock). The security lives
 * on the server (`@iris/site-access-server`); this keeps the token, gates the app and shows the splash. Each app brings
 * its own splash with `renderScreen` (+ `useSiteAccessForm`), or styles the default one. See iris-auth/SITE_ACCESS.md.
 */
var client_1 = require("./client");
Object.defineProperty(exports, "createSiteAccessClient", { enumerable: true, get: function () { return client_1.createSiteAccessClient; } });
var SiteAccessGate_1 = require("./SiteAccessGate");
Object.defineProperty(exports, "SiteAccessGate", { enumerable: true, get: function () { return SiteAccessGate_1.SiteAccessGate; } });
var DefaultSiteAccessScreen_1 = require("./DefaultSiteAccessScreen");
Object.defineProperty(exports, "DefaultSiteAccessScreen", { enumerable: true, get: function () { return DefaultSiteAccessScreen_1.DefaultSiteAccessScreen; } });
var useSiteAccessForm_1 = require("./useSiteAccessForm");
Object.defineProperty(exports, "useSiteAccessForm", { enumerable: true, get: function () { return useSiteAccessForm_1.useSiteAccessForm; } });
var firebaseSiteAccount_1 = require("./firebaseSiteAccount");
Object.defineProperty(exports, "firebaseSiteAccount", { enumerable: true, get: function () { return firebaseSiteAccount_1.firebaseSiteAccount; } });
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
