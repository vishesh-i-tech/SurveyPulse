import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Capacitor } from '@capacitor/core';

import {
  setNativeAuthBridge,
  startNativeGoogleAuth,
  getNativeAccessToken,
  disconnectNativeGoogleAuth,
  NativeAuthError,
  normalizeNativeError,
  DRIVE_APPDATA_SCOPE,
} from '../src/services/nativeGoogleAuth.js';

import {
  configureGoogleAuth,
  setTokenProvider,
  setActiveSession,
  getConnectedAccount,
  getValidAccessToken,
  disconnectGoogleAccount,
  connectGoogleAccount,
  uploadBackup,
  listBackups,
  GoogleAuthError,
  GoogleDriveApiError,
  DRIVE_API_BASE,
  DRIVE_UPLOAD_BASE,
} from '../src/services/googleDriveService.js';

import { createBackupPayload } from '../src/services/backupEngine.js';

describe('Phase 6A: Native Android Google Drive Authorization', () => {
  const originalFetch = globalThis.fetch;
  const originalIsNativePlatform = Capacitor.isNativePlatform;
  const originalGetPlatform = Capacitor.getPlatform;

  beforeEach(() => {
    setActiveSession(null);
    setTokenProvider(null);
    setNativeAuthBridge(null);
    configureGoogleAuth({ clientId: 'test-native-client-id.apps.googleusercontent.com' });
    // Reset Capacitor to Web default for safety
    Capacitor.isNativePlatform = () => false;
    Capacitor.getPlatform = () => 'web';
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    Capacitor.isNativePlatform = originalIsNativePlatform;
    Capacitor.getPlatform = originalGetPlatform;
    setActiveSession(null);
    setTokenProvider(null);
    setNativeAuthBridge(null);
  });

  // =========================================================================
  // 1. Android vs Web Platform Routing
  // =========================================================================
  describe('1. Platform Routing (Web vs Android)', () => {
    it('should route through native bridge when on Android platform', async () => {
      Capacitor.isNativePlatform = () => true;
      Capacitor.getPlatform = () => 'android';

      let bridgeCalled = false;
      let requestedScope = null;
      let passedServerClientId = null;

      setNativeAuthBridge({
        signIn: async ({ serverClientId, scope }) => {
          bridgeCalled = true;
          requestedScope = scope;
          passedServerClientId = serverClientId;
          return {
            accessToken: 'ya29.native-mock-token-12345',
            email: 'surveyor@example.com',
            name: 'Surveyor Field Android',
            picture: 'https://example.com/avatar.png',
          };
        },
      });

      const account = await connectGoogleAccount();

      assert.equal(bridgeCalled, true, 'Native bridge signIn must be called on Android');
      assert.equal(requestedScope, DRIVE_APPDATA_SCOPE, 'Must request drive.appdata scope');
      assert.equal(passedServerClientId, 'test-native-client-id.apps.googleusercontent.com');
      assert.equal(account.connected, true);
      assert.equal(account.account.email, 'surveyor@example.com');
      assert.equal(account.account.name, 'Surveyor Field Android');

      // Verify token is in memory and valid
      const token = await getValidAccessToken();
      assert.equal(token, 'ya29.native-mock-token-12345');
    });

    it('should fallback to Web Google Identity Services when not on Android', async () => {
      Capacitor.isNativePlatform = () => false;
      Capacitor.getPlatform = () => 'web';

      let initTokenClientCalled = false;
      globalThis.window = {
        google: {
          accounts: {
            oauth2: {
              initTokenClient: ({ client_id, scope, callback }) => {
                initTokenClientCalled = true;
                assert.equal(client_id, 'test-native-client-id.apps.googleusercontent.com');
                assert.equal(scope, DRIVE_APPDATA_SCOPE);
                return {
                  requestAccessToken: () => {
                    callback({
                      access_token: 'ya29.web-gis-token-67890',
                      expires_in: 3600,
                    });
                  },
                };
              },
            },
          },
        },
      };

      globalThis.fetch = async (url) => {
        if (url.includes('userinfo')) {
          return {
            ok: true,
            json: async () => ({ email: 'webuser@example.com', name: 'Web User' }),
          };
        }
        return { ok: false };
      };

      const account = await connectGoogleAccount();
      assert.equal(initTokenClientCalled, true, 'Web GIS initTokenClient must be called on web');
      assert.equal(account.connected, true);
      assert.equal(account.account.email, 'webuser@example.com');
    });
  });

  // =========================================================================
  // 2. Cancellation and Permission Denial Handling
  // =========================================================================
  describe('2. User Cancellation & Permission Denial Handling', () => {
    it('should handle user cancellation gracefully with CANCELLED code', async () => {
      Capacitor.isNativePlatform = () => true;
      Capacitor.getPlatform = () => 'android';

      setNativeAuthBridge({
        signIn: async () => {
          const err = new Error('User cancelled Google sign in');
          err.code = 'CANCELLED';
          throw err;
        },
      });

      await assert.rejects(
        async () => {
          await connectGoogleAccount();
        },
        (err) => {
          assert.ok(err instanceof GoogleAuthError);
          assert.equal(err.code, 'CANCELLED');
          assert.match(err.message, /cancelled/i);
          return true;
        }
      );

      // Verify no dangling session was established
      assert.equal(getConnectedAccount(), null);
    });

    it('should handle Drive appdata permission denial with PERMISSION_DENIED code', async () => {
      Capacitor.isNativePlatform = () => true;
      Capacitor.getPlatform = () => 'android';

      setNativeAuthBridge({
        signIn: async () => {
          const err = new Error('Permission to access Google Drive appDataFolder was denied by the user');
          err.code = 'PERMISSION_DENIED';
          throw err;
        },
      });

      await assert.rejects(
        async () => {
          await connectGoogleAccount();
        },
        (err) => {
          assert.ok(err instanceof GoogleAuthError);
          assert.equal(err.code, 'PERMISSION_DENIED');
          assert.match(err.message, /denied/i);
          return true;
        }
      );

      assert.equal(getConnectedAccount(), null);
    });

    it('should handle network failure during native sign in with NETWORK_ERROR code', async () => {
      Capacitor.isNativePlatform = () => true;
      Capacitor.getPlatform = () => 'android';

      setNativeAuthBridge({
        signIn: async () => {
          const err = new Error('Network error during Google sign in');
          err.code = 'NETWORK_ERROR';
          throw err;
        },
      });

      await assert.rejects(
        async () => {
          await connectGoogleAccount();
        },
        (err) => {
          assert.ok(err instanceof GoogleAuthError);
          assert.equal(err.code, 'NETWORK_ERROR');
          return true;
        }
      );
    });
  });

  // =========================================================================
  // 3. Native Plugin Unavailability
  // =========================================================================
  describe('3. Native Plugin Unavailability', () => {
    it('should reject with PLUGIN_UNAVAILABLE when bridge methods are missing', async () => {
      Capacitor.isNativePlatform = () => true;
      Capacitor.getPlatform = () => 'android';

      // Set bridge with missing methods
      setNativeAuthBridge({});

      await assert.rejects(
        async () => {
          await connectGoogleAccount();
        },
        (err) => {
          assert.ok(err instanceof GoogleAuthError);
          assert.equal(err.code, 'PLUGIN_UNAVAILABLE');
          return true;
        }
      );
    });
  });

  // =========================================================================
  // 4. Token Expiry & Silent Native Refresh
  // =========================================================================
  describe('4. Token Expiry & Silent Refresh', () => {
    it('should silently refresh expired token via getAccessToken on Android', async () => {
      Capacitor.isNativePlatform = () => true;
      Capacitor.getPlatform = () => 'android';

      // Set initial session that is expired (in past)
      setActiveSession({
        accessToken: 'ya29.expired-token',
        expiresAt: Date.now() - 10000,
        account: { email: 'surveyor@example.com', name: 'Surveyor Field' },
      });

      let refreshCalled = false;
      setNativeAuthBridge({
        getAccessToken: async () => {
          refreshCalled = true;
          return {
            accessToken: 'ya29.refreshed-token-999',
            expiresIn: 3600,
          };
        },
      });

      const token = await getValidAccessToken();
      assert.equal(refreshCalled, true, 'getNativeAccessToken must be called to refresh');
      assert.equal(token, 'ya29.refreshed-token-999');
    });

    it('should purge session and throw AUTH_EXPIRED if native refresh fails', async () => {
      Capacitor.isNativePlatform = () => true;
      Capacitor.getPlatform = () => 'android';

      setActiveSession({
        accessToken: 'ya29.expired-token',
        expiresAt: Date.now() - 10000,
      });

      setNativeAuthBridge({
        getAccessToken: async () => {
          throw new Error('User revoked access');
        },
      });

      await assert.rejects(
        async () => {
          await getValidAccessToken();
        },
        (err) => {
          assert.ok(err instanceof GoogleAuthError);
          assert.equal(err.code, 'AUTH_EXPIRED');
          return true;
        }
      );

      assert.equal(getConnectedAccount(), null, 'Invalid session must be purged');
    });
  });

  // =========================================================================
  // 5. In-Memory Security Guarantee
  // =========================================================================
  describe('5. In-Memory Security & Persistence Isolation', () => {
    it('should never write tokens to storage or preferences', async () => {
      Capacitor.isNativePlatform = () => true;
      Capacitor.getPlatform = () => 'android';

      const secretToken = 'ya29.super-sensitive-token-never-persist';

      setNativeAuthBridge({
        signIn: async () => ({
          accessToken: secretToken,
          email: 'agent@example.com',
          name: 'Agent',
        }),
      });

      await connectGoogleAccount();

      // Ensure localStorage has no trace of token
      if (typeof localStorage !== 'undefined') {
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          const val = localStorage.getItem(key);
          assert.ok(!val.includes(secretToken), `Token must not exist in localStorage key ${key}`);
        }
      }

      // Ensure sessionStorage has no trace of token
      if (typeof sessionStorage !== 'undefined') {
        for (let i = 0; i < sessionStorage.length; i++) {
          const key = sessionStorage.key(i);
          const val = sessionStorage.getItem(key);
          assert.ok(!val.includes(secretToken), `Token must not exist in sessionStorage key ${key}`);
        }
      }

      // Disconnect and ensure in-memory token is destroyed
      await disconnectGoogleAccount();
      assert.equal(getConnectedAccount(), null);

      await assert.rejects(
        async () => {
          await getValidAccessToken();
        },
        (err) => {
          assert.ok(err instanceof GoogleAuthError);
          assert.equal(err.code, 'NOT_CONNECTED');
          return true;
        }
      );
    });
  });

  // =========================================================================
  // 6. Google Drive API Errors (Preserving GoogleDriveApiError and GoogleAuthError)
  // =========================================================================
  describe('6. Google Drive API Error Handling', () => {
    it('should throw GoogleAuthError with AUTH_EXPIRED on 401 Unauthorized without leaking token', async () => {
      setActiveSession({
        accessToken: 'ya29.test-sensitive-token',
        expiresAt: Date.now() + 3600 * 1000,
        account: { email: 'user@example.com' },
      });

      globalThis.fetch = async (url) => {
        if (url.includes('/files')) {
          return {
            ok: false,
            status: 401,
            json: async () => ({
              error: {
                errors: [{ message: 'Invalid Credentials', reason: 'authError' }],
                code: 401,
                message: 'Invalid Credentials',
              },
            }),
          };
        }
        return { ok: false, status: 500 };
      };

      await assert.rejects(
        async () => {
          await listBackups();
        },
        (err) => {
          assert.ok(err instanceof GoogleAuthError);
          assert.equal(err.code, 'AUTH_EXPIRED');
          assert.ok(!err.message.includes('ya29.test-sensitive-token'), 'Error message must never contain the token');
          return true;
        }
      );

      // Verify session was cleared on 401
      assert.equal(getConnectedAccount(), null);
    });

    it('should throw GoogleDriveApiError on 403 without leaking token', async () => {
      setActiveSession({
        accessToken: 'ya29.test-sensitive-token',
        expiresAt: Date.now() + 3600 * 1000,
      });

      globalThis.fetch = async () => {
        return {
          ok: false,
          status: 403,
          json: async () => ({
            error: {
              errors: [{ reason: 'storageQuotaExceeded' }],
              code: 403,
              message: 'The user has exceeded their Drive storage quota',
            },
          }),
        };
      };

      const mockPayload = await createBackupPayload({
        appData: { consignments: [] },
        settings: {},
      });

      await assert.rejects(
        async () => {
          await uploadBackup(mockPayload);
        },
        (err) => {
          assert.ok(err instanceof GoogleDriveApiError);
          assert.equal(err.status, 403);
          assert.equal(err.code, 'DRIVE_API_ERROR');
          assert.match(err.message, /quota/i);
          assert.ok(!err.message.includes('ya29.test-sensitive-token'));
          return true;
        }
      );
    });

    it('should throw GoogleDriveApiError on 500 server error', async () => {
      setActiveSession({
        accessToken: 'ya29.test-token',
        expiresAt: Date.now() + 3600 * 1000,
      });

      globalThis.fetch = async () => {
        return {
          ok: false,
          status: 500,
          json: async () => ({
            error: {
              code: 500,
              message: 'Backend Error',
            },
          }),
        };
      };

      await assert.rejects(
        async () => {
          await listBackups();
        },
        (err) => {
          assert.ok(err instanceof GoogleDriveApiError);
          assert.equal(err.status, 500);
          assert.equal(err.code, 'DRIVE_API_ERROR');
          return true;
        }
      );
    });
  });
});
